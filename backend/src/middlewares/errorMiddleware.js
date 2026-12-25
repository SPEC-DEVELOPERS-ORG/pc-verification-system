import { ApiError } from "../utils/apiError.js";
import { isProduction } from "../config/env.js";

const UNAVAILABLE_DB_CODES = new Set([
    "ECONNREFUSED",
    "ETIMEDOUT",
    "EHOSTUNREACH",
    "ENOTFOUND",
    "PROTOCOL_CONNECTION_LOST",
    "ER_CON_COUNT_ERROR"
]);
const mapMySqlError = (err) => {
    switch (err.errno) {
        case 1062:
            return new ApiError(409, "A record with that unique value already exists.", "DUPLICATE_ENTRY");
        case 1048:
        case 1364:
            return new ApiError(400, "A required field is missing.", "MISSING_FIELD");
        case 1451:
            return new ApiError(
                409,
                "Cannot delete this record because related records exist. Remove them first.",
                "FK_RESTRICT"
            );
        case 1452:
            return new ApiError(404, "Referenced student record was not found.", "STUDENT_NOT_FOUND");
        case 1406:
            return new ApiError(400, "One of the provided fields exceeds its maximum length.", "DATA_TOO_LONG");
        default:
            return null;
    }
};

export const notFoundHandler = (req, res, next) => {
    next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
};

export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            code: "INVALID_JSON",
            message: "Invalid JSON request body."
        });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            code: "PAYLOAD_TOO_LARGE",
            message: "Request body is too large."
        });
    }

    if (err instanceof ApiError) {
        return res.status(err.statusCode).json({
            success: false,
            ...(err.code ? { code: err.code } : {}),
            message: err.message
        });
    }

    const parserStatus = err.status ?? err.statusCode;
    if (typeof err.type === "string" && Number.isInteger(parserStatus) && parserStatus >= 400 && parserStatus <= 499) {
        return res.status(parserStatus).json({
            success: false,
            code: err.type === "charset.unsupported" ? "UNSUPPORTED_CHARSET" : "INVALID_REQUEST_BODY",
            message: err.type === "charset.unsupported"
                ? "The request body uses an unsupported character set."
                : "The request body could not be processed."
        });
    }

    if (err && typeof err.code === "string" && UNAVAILABLE_DB_CODES.has(err.code)) {
        console.error("Database connectivity error:", err.code, err.message);
        return res.status(503).json({
            success: false,
            code: "DATABASE_UNAVAILABLE",
            message: "The registry database is temporarily unavailable. Please try again shortly."
        });
    }
    if (typeof err?.errno === "number") {
        const mapped = mapMySqlError(err);
        if (mapped) {
            return res.status(mapped.statusCode).json({
                success: false,
                code: mapped.code,
                message: mapped.message
            });
        }
    }

    console.error("Unhandled server error:", err);

    return res.status(500).json({
        success: false,
        code: "INTERNAL_ERROR",
        message: isProduction()
            ? "An unexpected server error occurred."
            : err.message || "An unexpected server error occurred."
    });
};
