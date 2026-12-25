import pool from "../config/database.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { getOfficerConfig } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

const ALLOWED_ROLES = new Set(["officer", "admin"]);

const extractBearerToken = (authHeader) => {
    if (typeof authHeader !== "string") {
        return null;
    }
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1]) {
        return null;
    }
    return parts[1];
};

export const authenticate = async (req, res, next) => {
    try {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            return next(new ApiError(401, "Authentication token is required.", "AUTH_REQUIRED"));
        }

        let payload;
        try {
            payload = verifyAccessToken(token);
        } catch (err) {
            if (err instanceof ApiError) {
                return next(err);
            }
            if (err.name === "TokenExpiredError") {
                return next(new ApiError(401, "Session has expired. Please sign in again.", "TOKEN_EXPIRED"));
            }
            return next(new ApiError(401, "Invalid authentication token.", "INVALID_TOKEN"));
        }

        if (!payload || !ALLOWED_ROLES.has(payload.role)) {
            return next(new ApiError(401, "Invalid authentication token payload.", "INVALID_TOKEN"));
        }

        if (payload.role === "officer") {
            const officerConfig = getOfficerConfig();
            req.user = {
                id: "officer",
                username: payload.username || officerConfig.username,
                fullName: payload.fullName || officerConfig.fullName,
                role: "officer"
            };
            return next();
        }

        const adminId = Number(payload.sub);
        if (!Number.isSafeInteger(adminId) || adminId <= 0) {
            return next(new ApiError(401, "Invalid administrator token.", "INVALID_TOKEN"));
        }

        const [rows] = await pool.execute(
            "SELECT id, username, full_name, is_active FROM admins WHERE id = ? LIMIT 1",
            [adminId]
        );

        if (!rows.length) {
            return next(new ApiError(401, "Administrator account no longer exists.", "ACCOUNT_NOT_FOUND"));
        }

        const admin = rows[0];
        if (!admin.is_active) {
            return next(new ApiError(403, "Administrator account is deactivated.", "ACCOUNT_INACTIVE"));
        }

        req.user = {
            id: admin.id,
            username: admin.username,
            fullName: admin.full_name,
            role: "admin"
        };
        return next();
    } catch (err) {
        return next(err);
    }
};

export const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) {
        return next(new ApiError(401, "Authentication is required.", "AUTH_REQUIRED"));
    }
    if (!roles.includes(req.user.role)) {
        return next(
            new ApiError(403, "You do not have permission to perform this action.", "FORBIDDEN")
        );
    }
    return next();
};

export const requireAdmin = requireRole("admin");
export const requireOfficerOrAdmin = requireRole("officer", "admin");
