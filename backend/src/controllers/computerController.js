import pool from "../config/database.js";
import { ApiError } from "../utils/apiError.js";
import { formatComputer, formatStudent } from "../utils/formatters.js";
import { normalizeComparableText } from "../utils/validators.js";

const COMPUTER_WITH_STUDENT_SELECT = `
    SELECT
        c.id AS computer_id,
        c.serial_number,
        c.brand,
        c.model,
        c.status,
        c.registered_at,
        s.id AS student_id,
        s.university_id,
        s.full_name,
        s.department,
        s.academic_year,
        s.profile_photo
    FROM computers c
    INNER JOIN students s ON s.id = c.student_id
`;

export const lookupComputerBySerial = async (req, res, next) => {
    try {
        const { serialNumber } = req.validated;

        const [rows] = await pool.execute(
            `${COMPUTER_WITH_STUDENT_SELECT}
             WHERE c.serial_number = ?
             LIMIT 1`,
            [serialNumber]
        );

        if (!rows.length) {
            return res.status(200).json({
                success: true,
                found: false,
                serialNumber,
                message: "No registered computer found with this serial number."
            });
        }

        const record = rows[0];
        const isActive = record.status === "ACTIVE";

        return res.status(200).json({
            success: true,
            found: true,
            active: isActive,
            ...(isActive
                ? {}
                : { message: "This computer record is inactive and requires manual review." }),
            computer: formatComputer(record),
            student: formatStudent(record)
        });
    } catch (err) {
        return next(err);
    }
};

export const getComputerStats = async (req, res, next) => {
    try {
        const [computerRows] = await pool.execute(
            `SELECT
                COUNT(*) AS total_computers,
                SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_computers,
                SUM(CASE WHEN status = 'INACTIVE' THEN 1 ELSE 0 END) AS inactive_computers
             FROM computers`
        );
        const [studentRows] = await pool.execute(
            "SELECT COUNT(*) AS total_students FROM students"
        );

        const counts = computerRows[0] || {};
        const studentCounts = studentRows[0] || {};

        return res.status(200).json({
            success: true,
            stats: {
                totalComputers: Number(counts.total_computers) || 0,
                activeComputers: Number(counts.active_computers) || 0,
                inactiveComputers: Number(counts.inactive_computers) || 0,
                totalStudents: Number(studentCounts.total_students) || 0
            }
        });
    } catch (err) {
        return next(err);
    }
};

export const listComputersByStudent = async (req, res, next) => {
    try {
        const { universityId, status } = req.validated;

        const [studentRows] = await pool.execute(
            `SELECT id, university_id, full_name, department, academic_year, profile_photo
             FROM students
             WHERE university_id = ?
             LIMIT 1`,
            [universityId]
        );

        if (!studentRows.length) {
            return next(new ApiError(404, "Student record was not found.", "STUDENT_NOT_FOUND"));
        }

        const student = studentRows[0];
        const params = [student.id];
        let statusClause = "";

        if (status) {
            statusClause = "AND status = ?";
            params.push(status);
        }

        const [computerRows] = await pool.execute(
            `SELECT id, serial_number, brand, model, status, registered_at
             FROM computers
             WHERE student_id = ? ${statusClause}
             ORDER BY registered_at DESC, id DESC`,
            params
        );

        const computers = computerRows.map(formatComputer);

        return res.status(200).json({
            success: true,
            student: formatStudent(student),
            count: computers.length,
            computers
        });
    } catch (err) {
        return next(err);
    }
};

export const getComputerById = async (req, res, next) => {
    try {
        const { computerId } = req.validated;

        const [rows] = await pool.execute(
            `${COMPUTER_WITH_STUDENT_SELECT}
             WHERE c.id = ?
             LIMIT 1`,
            [computerId]
        );

        if (!rows.length) {
            return next(new ApiError(404, "Computer record was not found.", "COMPUTER_NOT_FOUND"));
        }

        const record = rows[0];

        return res.status(200).json({
            success: true,
            active: record.status === "ACTIVE",
            computer: formatComputer(record),
            student: formatStudent(record)
        });
    } catch (err) {
        return next(err);
    }
};

export const registerComputer = async (req, res, next) => {
    try {
        const { studentFullName, universityId, brand, model, serialNumber } = req.validated;

        const [studentRows] = await pool.execute(
            `SELECT id, university_id, full_name, department, academic_year, profile_photo
             FROM students
             WHERE university_id = ?
             LIMIT 1`,
            [universityId]
        );

        if (!studentRows.length) {
            return next(
                new ApiError(
                    404,
                    "Verified existing student record not found. Registration rejected.",
                    "STUDENT_NOT_FOUND"
                )
            );
        }

        const student = studentRows[0];
        const nameMatches =
            normalizeComparableText(student.full_name) === normalizeComparableText(studentFullName);
        const idMatches =
            normalizeComparableText(student.university_id) === normalizeComparableText(universityId);

        if (!nameMatches || !idMatches) {
            return next(
                new ApiError(
                    404,
                    "Verified existing student record not found. Registration rejected.",
                    "STUDENT_NOT_FOUND"
                )
            );
        }

        const connection = await pool.getConnection();
        let insertResult;
        let createdRows;
        try {
            await connection.beginTransaction();
            [insertResult] = await connection.execute(
                `INSERT INTO computers (serial_number, brand, model, student_id, status)
                 VALUES (?, ?, ?, ?, 'ACTIVE')`,
                [serialNumber, brand, model, student.id]
            );
            [createdRows] = await connection.execute(
                `SELECT id, serial_number, brand, model, status, registered_at
                 FROM computers
                 WHERE id = ?
                 LIMIT 1`,
                [insertResult.insertId]
            );
            await connection.commit();
        } catch (err) {
            try {
                await connection.rollback();
            } catch {
                // Preserve the original database error.
            }
            if (err && err.errno === 1062) {
                return next(
                    new ApiError(
                        409,
                        "A computer with this serial number is already registered.",
                        "DUPLICATE_SERIAL"
                    )
                );
            }
            throw err;
        } finally {
            connection.release();
        }

        const computerRecord = createdRows.length
            ? formatComputer(createdRows[0])
            : {
                  id: insertResult.insertId,
                  serialNumber,
                  brand,
                  model,
                  status: "ACTIVE",
                  registeredAt: new Date().toISOString()
              };

        return res.status(201).json({
            success: true,
            message: "Computer registered successfully.",
            computer: computerRecord,
            student: formatStudent(student)
        });
    } catch (err) {
        return next(err);
    }
};
