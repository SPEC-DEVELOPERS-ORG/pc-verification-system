import bcrypt from "bcrypt";
import pool from "../config/database.js";
import { getOfficerConfig } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";
import {
    normalizeText,
    validateFullName,
    validateNewPassword,
    validateUsername
} from "../utils/validators.js";

// Matches BCRYPT_ROUNDS in src/controllers/authController.js.
const BCRYPT_ROUNDS = 12;

const ALLOWED_COMPUTER_STATUSES = new Set(["ACTIVE", "INACTIVE"]);

const MAX_LENGTHS = {
    serialNumber: 100,
    brand: 50,
    model: 100,
    universityId: 30
};

const parsePositiveId = (rawId, label = "Record") => {
    const value = String(rawId ?? "").trim();
    if (!/^\d+$/.test(value)) {
        throw new ApiError(400, `${label} ID must be a positive integer.`, "VALIDATION_ERROR");
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new ApiError(400, `${label} ID must be a positive integer.`, "VALIDATION_ERROR");
    }
    return id;
};

const requirePlainObject = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new ApiError(400, "Request body must be a JSON object.", "VALIDATION_ERROR");
    }
    return body;
};

const validateRequiredText = (rawValue, label, maxLength, { collapseSpaces = true } = {}) => {
    if (typeof rawValue !== "string") {
        throw new ApiError(400, `${label} is required and must be text.`, "VALIDATION_ERROR");
    }
    const value = collapseSpaces ? normalizeText(rawValue) : rawValue.trim();
    if (!value) {
        throw new ApiError(400, `${label} is required.`, "VALIDATION_ERROR");
    }
    if (value.length > maxLength) {
        throw new ApiError(
            400,
            `${label} must not exceed ${maxLength} characters.`,
            "VALIDATION_ERROR"
        );
    }
    return value;
};

const validateComputerStatus = (rawStatus, label = "Status") => {
    if (rawStatus === undefined) {
        return undefined;
    }
    if (typeof rawStatus !== "string") {
        throw new ApiError(
            400,
            `${label} must be either ACTIVE or INACTIVE.`,
            "VALIDATION_ERROR"
        );
    }
    const normalized = rawStatus.trim().toUpperCase();
    if (!ALLOWED_COMPUTER_STATUSES.has(normalized)) {
        throw new ApiError(
            400,
            `${label} must be either ACTIVE or INACTIVE.`,
            "VALIDATION_ERROR"
        );
    }
    return normalized;
};

const validateOptionalExpectedText = (rawValue, label, maxLength) => {
    if (rawValue === undefined) {
        return undefined;
    }
    if (typeof rawValue !== "string") {
        throw new ApiError(400, `${label} must be text.`, "VALIDATION_ERROR");
    }
    const value = rawValue.trim();
    if (!value) {
        throw new ApiError(400, `${label} must not be empty.`, "VALIDATION_ERROR");
    }
    if (value.length > maxLength) {
        throw new ApiError(
            400,
            `${label} must not exceed ${maxLength} characters.`,
            "VALIDATION_ERROR"
        );
    }
    return value;
};

const validateUpdateComputerInput = (rawBody) => {
    const body = requirePlainObject(rawBody);

    const serialNumber = validateRequiredText(
        body.serialNumber,
        "Serial number",
        MAX_LENGTHS.serialNumber,
        { collapseSpaces: false }
    );
    const brand = validateRequiredText(body.brand, "Brand", MAX_LENGTHS.brand);
    const model = validateRequiredText(body.model, "Model", MAX_LENGTHS.model);
    const status = validateComputerStatus(body.status);
    const expectedStatus = validateComputerStatus(body.expectedStatus, "Expected status");

    const hasUniversityId = body.universityId !== undefined;
    const hasStudentName = body.studentFullName !== undefined;
    let universityId;
    let studentFullName;

    if (hasUniversityId || hasStudentName) {
        universityId = validateRequiredText(
            body.universityId,
            "University ID",
            MAX_LENGTHS.universityId,
            { collapseSpaces: false }
        );

        if (typeof body.studentFullName !== "string") {
            throw new ApiError(
                400,
                "Student full name is required and must be text.",
                "VALIDATION_ERROR"
            );
        }
        const studentNameCheck = validateFullName(body.studentFullName);
        if (!studentNameCheck.valid) {
            throw new ApiError(
                400,
                studentNameCheck.message.replace(/^Full name/, "Student full name"),
                "VALIDATION_ERROR"
            );
        }
        studentFullName = studentNameCheck.value;
    }

    return {
        serialNumber,
        brand,
        model,
        status,
        expectedStatus,
        universityId,
        studentFullName
    };
};

const formatTimestamp = (value) => {
    if (value instanceof Date) {
        return value.toISOString();
    }
    return value ?? null;
};

const safeRollback = async (connection) => {
    if (!connection) return false;
    try {
        await connection.rollback();
        return false;
    } catch {
        // Destroy the connection when rollback fails so uncommitted state is never pooled.
        try {
            connection.destroy?.();
        } catch {
            // Ignore destroy failure so the original error is preserved.
        }
        return true;
    }
};

export const getOverview = async (req, res, next) => {
    try {
        const [[computerRows], [adminRows]] = await Promise.all([
            pool.execute("SELECT COUNT(*) AS total FROM computers"),
            pool.execute("SELECT COUNT(*) AS total FROM admins")
        ]);

        return res.status(200).json({
            success: true,
            message: "Dashboard overview loaded successfully.",
            counts: {
                computers: Number(computerRows[0]?.total ?? 0),
                admins: Number(adminRows[0]?.total ?? 0)
            }
        });
    } catch (err) {
        return next(err);
    }
};

export const listComputers = async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT
                c.id,
                c.serial_number,
                c.brand,
                c.model,
                c.status,
                s.full_name AS student_full_name,
                s.university_id,
                s.department,
                s.academic_year,
                c.registered_at
            FROM computers c
            INNER JOIN students s ON c.student_id = s.id
            ORDER BY c.registered_at DESC, c.id DESC`
        );

        const computers = rows.map((row) => ({
            id: row.id,
            serialNumber: row.serial_number,
            brand: row.brand,
            model: row.model,
            status: row.status,
            studentFullName: row.student_full_name,
            universityId: row.university_id,
            department: row.department,
            academicYear: row.academic_year,
            registeredAt: formatTimestamp(row.registered_at)
        }));

        return res.status(200).json({
            success: true,
            message: "Registered computers loaded successfully.",
            computers
        });
    } catch (err) {
        return next(err);
    }
};

export const updateComputer = async (req, res, next) => {
    let connection;
    let inTransaction = false;
    let connectionDestroyed = false;

    try {
        const computerId = parsePositiveId(req.params.id, "Computer");
        const input = validateUpdateComputerInput(req.body);

        connection = await pool.getConnection();
        await connection.beginTransaction();
        inTransaction = true;

        const [computerRows] = await connection.execute(
            "SELECT id, student_id, status FROM computers WHERE id = ? LIMIT 1 FOR UPDATE",
            [computerId]
        );

        if (!computerRows.length) {
            throw new ApiError(404, "Computer registration not found.", "COMPUTER_NOT_FOUND");
        }

        const existingComputer = computerRows[0];

        if (
            input.expectedStatus !== undefined &&
            input.expectedStatus !== existingComputer.status
        ) {
            throw new ApiError(
                409,
                "This computer's status changed since you opened it. Refresh the list and try again.",
                "STALE_STATUS"
            );
        }

        let targetStudentId = existingComputer.student_id;
        let isTransfer = false;

        if (input.universityId !== undefined) {
            const [studentRows] = await connection.execute(
                "SELECT id, university_id, full_name FROM students WHERE university_id = ? LIMIT 1",
                [input.universityId]
            );

            if (!studentRows.length) {
                throw new ApiError(
                    404,
                    "No student found with that university ID.",
                    "STUDENT_NOT_FOUND"
                );
            }

            const student = studentRows[0];

            if (
                normalizeText(input.studentFullName).toLowerCase() !==
                normalizeText(student.full_name).toLowerCase()
            ) {
                throw new ApiError(
                    400,
                    "Student full name does not match the stored university record. Student records are read-only.",
                    "STUDENT_NAME_MISMATCH"
                );
            }

            isTransfer = Number(student.id) !== Number(existingComputer.student_id);
            if (isTransfer && existingComputer.status !== "ACTIVE") {
                throw new ApiError(
                    409,
                    "Only ACTIVE computers can be transferred to another student.",
                    "TRANSFER_NOT_ALLOWED"
                );
            }

            targetStudentId = student.id;
        }

        const nextStatus = input.status ?? existingComputer.status;

        await connection.execute(
            `UPDATE computers
            SET serial_number = ?, brand = ?, model = ?, status = ?, student_id = ?
            WHERE id = ?`,
            [input.serialNumber, input.brand, input.model, nextStatus, targetStudentId, computerId]
        );

        await connection.commit();
        inTransaction = false;

        return res.status(200).json({
            success: true,
            message: isTransfer
                ? "Computer registration updated and ownership transferred successfully."
                : "Computer registration updated successfully."
        });
    } catch (err) {
        if (inTransaction) {
            connectionDestroyed = await safeRollback(connection);
        }

        if (err?.errno === 1062) {
            return next(
                new ApiError(
                    409,
                    "A computer with this serial number is already registered.",
                    "DUPLICATE_ENTRY"
                )
            );
        }
        if (err?.errno === 1452) {
            return next(
                new ApiError(404, "Referenced student record was not found.", "STUDENT_NOT_FOUND")
            );
        }
        return next(err);
    } finally {
        if (connection && !connectionDestroyed) {
            connection.release();
        }
    }
};

export const deleteComputer = async (req, res, next) => {
    let connection;
    let inTransaction = false;
    let connectionDestroyed = false;

    try {
        const computerId = parsePositiveId(req.params.id, "Computer");
        const expectedSerialNumber = validateOptionalExpectedText(
            req.query?.expectedSerialNumber,
            "Expected serial number",
            MAX_LENGTHS.serialNumber
        );
        const expectedUniversityId = validateOptionalExpectedText(
            req.query?.expectedUniversityId,
            "Expected university ID",
            MAX_LENGTHS.universityId
        );

        if (expectedSerialNumber === undefined && expectedUniversityId === undefined) {
            const [result] = await pool.execute("DELETE FROM computers WHERE id = ?", [computerId]);

            if (!result.affectedRows) {
                throw new ApiError(404, "Computer registration not found.", "COMPUTER_NOT_FOUND");
            }

            return res.status(200).json({
                success: true,
                message: "Computer registration deleted permanently."
            });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();
        inTransaction = true;

        const [rows] = await connection.execute(
            `SELECT c.id, c.serial_number, s.university_id
            FROM computers c
            INNER JOIN students s ON c.student_id = s.id
            WHERE c.id = ?
            LIMIT 1
            FOR UPDATE`,
            [computerId]
        );

        if (!rows.length) {
            throw new ApiError(404, "Computer registration not found.", "COMPUTER_NOT_FOUND");
        }

        const current = rows[0];
        const serialMismatch =
            expectedSerialNumber !== undefined &&
            current.serial_number.trim().toLowerCase() !== expectedSerialNumber.toLowerCase();
        const studentMismatch =
            expectedUniversityId !== undefined &&
            current.university_id.trim().toLowerCase() !== expectedUniversityId.toLowerCase();

        if (serialMismatch || studentMismatch) {
            throw new ApiError(
                409,
                "This computer registration changed since you loaded it. Refresh the list and confirm again before deleting.",
                "STALE_RECORD"
            );
        }

        await connection.execute("DELETE FROM computers WHERE id = ?", [computerId]);
        await connection.commit();
        inTransaction = false;

        return res.status(200).json({
            success: true,
            message: "Computer registration deleted permanently."
        });
    } catch (err) {
        if (inTransaction) {
            connectionDestroyed = await safeRollback(connection);
        }
        return next(err);
    } finally {
        if (connection && !connectionDestroyed) {
            connection.release();
        }
    }
};

export const listAdmins = async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            "SELECT id, username, full_name, is_active FROM admins ORDER BY created_at DESC, id DESC"
        );

        const admins = rows.map((row) => ({
            id: row.id,
            username: row.username,
            fullName: row.full_name,
            isActive: Boolean(row.is_active)
        }));

        return res.status(200).json({
            success: true,
            message: "Administrator accounts loaded successfully.",
            admins
        });
    } catch (err) {
        return next(err);
    }
};

export const createAdmin = async (req, res, next) => {
    try {
        const body = requirePlainObject(req.body);

        if (typeof body.fullName !== "string") {
            throw new ApiError(400, "Full name is required and must be text.", "VALIDATION_ERROR");
        }
        const fullNameCheck = validateFullName(body.fullName);
        if (!fullNameCheck.valid) {
            throw new ApiError(400, fullNameCheck.message, "VALIDATION_ERROR");
        }

        if (typeof body.username !== "string") {
            throw new ApiError(400, "Username is required and must be text.", "VALIDATION_ERROR");
        }
        const usernameCheck = validateUsername(body.username);
        if (!usernameCheck.valid) {
            throw new ApiError(400, usernameCheck.message, "VALIDATION_ERROR");
        }

        const officerConfig = getOfficerConfig();
        if (usernameCheck.value.toLowerCase() === officerConfig.username.toLowerCase()) {
            throw new ApiError(
                409,
                "This username is reserved for the shared security officer login.",
                "RESERVED_USERNAME"
            );
        }

        const passwordCheck = validateNewPassword(body.password);
        if (!passwordCheck.valid) {
            throw new ApiError(400, passwordCheck.message, "VALIDATION_ERROR");
        }

        const passwordHash = await bcrypt.hash(passwordCheck.value, BCRYPT_ROUNDS);
        const [result] = await pool.execute(
            "INSERT INTO admins (username, password_hash, full_name, is_active) VALUES (?, ?, ?, TRUE)",
            [usernameCheck.value, passwordHash, fullNameCheck.value]
        );

        console.info(
            JSON.stringify({
                event: "admin_account_created",
                createdAdminId: result?.insertId ?? null,
                createdUsername: usernameCheck.value,
                createdByAdminId: req.user?.id ?? null,
                createdByUsername: req.user?.username ?? null,
                timestamp: new Date().toISOString()
            })
        );

        return res.status(201).json({
            success: true,
            message: "Administrator account created successfully."
        });
    } catch (err) {
        if (err?.errno === 1062) {
            return next(
                new ApiError(
                    409,
                    "An administrator with this username already exists.",
                    "DUPLICATE_ENTRY"
                )
            );
        }
        return next(err);
    }
};
