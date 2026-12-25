import pool from "../config/database.js";
import { formatStudent } from "../utils/formatters.js";
import { normalizeComparableText } from "../utils/validators.js";

export const verifyStudent = async (req, res, next) => {
    try {
        const { fullName, universityId } = req.validated;

        const [rows] = await pool.execute(
            `SELECT id, university_id, full_name, department, academic_year, profile_photo
             FROM students
             WHERE university_id = ?
             LIMIT 1`,
            [universityId]
        );

        if (!rows.length) {
            return res.status(200).json({
                success: true,
                matched: false,
                message: "No matching student record found."
            });
        }

        const student = rows[0];
        const nameMatches =
            normalizeComparableText(student.full_name) === normalizeComparableText(fullName);
        const idMatches =
            normalizeComparableText(student.university_id) === normalizeComparableText(universityId);

        if (!nameMatches || !idMatches) {
            return res.status(200).json({
                success: true,
                matched: false,
                message: "No matching student record found."
            });
        }

        return res.status(200).json({
            success: true,
            matched: true,
            student: formatStudent(student)
        });
    } catch (err) {
        return next(err);
    }
};
