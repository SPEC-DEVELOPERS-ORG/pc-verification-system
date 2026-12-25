import crypto from "crypto";
import bcrypt from "bcrypt";
import pool from "../config/database.js";
import { getAdminSetupSecret, getOfficerConfig } from "../config/env.js";
import { signAccessToken } from "../utils/jwt.js";
import { ApiError } from "../utils/apiError.js";
import {
    isNonEmptyString,
    normalizeText,
    safeStringEqual,
    validateFullName,
    validateNewPassword,
    validateUsername
} from "../utils/validators.js";

const BCRYPT_ROUNDS = 12;
let dummyHashPromise = null;

const getDummyHash = () => {
    if (!dummyHashPromise) {
        dummyHashPromise = bcrypt.hash(crypto.randomBytes(16).toString("hex"), BCRYPT_ROUNDS);
    }
    return dummyHashPromise;
};

const verifyOfficerPassword = async (password) => {
    const officerConfig = getOfficerConfig();
    if (!officerConfig.passwordHash) {
        throw new ApiError(
            503,
            "Officer login is not configured on the server.",
            "OFFICER_AUTH_NOT_CONFIGURED"
        );
    }

    const isMatch = await bcrypt.compare(password, officerConfig.passwordHash);
    if (!isMatch) {
        throw new ApiError(401, "Invalid username or password.", "INVALID_CREDENTIALS");
    }

    return {
        id: "officer",
        username: officerConfig.username,
        fullName: officerConfig.fullName,
        role: "officer"
    };
};

const verifyAdminCredentials = async (username, password) => {
    const [rows] = await pool.execute(
        "SELECT id, username, password_hash, full_name, is_active FROM admins WHERE username = ? LIMIT 1",
        [username]
    );

    if (!rows.length) {
        await bcrypt.compare(password, await getDummyHash());
        throw new ApiError(401, "Invalid username or password.", "INVALID_CREDENTIALS");
    }

    const admin = rows[0];
    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
        throw new ApiError(401, "Invalid username or password.", "INVALID_CREDENTIALS");
    }

    if (!admin.is_active) {
        throw new ApiError(
            403,
            "This administrator account has been deactivated.",
            "ACCOUNT_INACTIVE"
        );
    }

    return {
        id: admin.id,
        username: admin.username,
        fullName: admin.full_name,
        role: "admin"
    };
};

export const login = async (req, res, next) => {
    try {
        const body = req.body ?? {};
        const username = normalizeText(body.username);
        const password = body.password;

        if (!username || !isNonEmptyString(password)) {
            throw new ApiError(400, "Username and password are required.", "VALIDATION_ERROR");
        }

        const officerConfig = getOfficerConfig();
        const isOfficerUsername =
            username.toLowerCase() === officerConfig.username.toLowerCase();

        const user = isOfficerUsername
            ? await verifyOfficerPassword(password)
            : await verifyAdminCredentials(username, password);

        const token = signAccessToken(user);

        return res.status(200).json({
            success: true,
            message: "Sign in successful.",
            token,
            user
        });
    } catch (err) {
        return next(err);
    }
};

export const getMe = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user
    });
};

export const logout = async (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Signed out successfully."
    });
};

export const setupAdmin = async (req, res, next) => {
    try {
        const configuredSecret = getAdminSetupSecret();
        if (!configuredSecret) {
            throw new ApiError(
                503,
                "Initial administrator setup is not configured.",
                "SETUP_NOT_CONFIGURED"
            );
        }

        const body = req.body ?? {};
        const providedSecret = req.headers["x-setup-secret"] ?? body.setupSecret;
        if (!isNonEmptyString(providedSecret) || !safeStringEqual(providedSecret, configuredSecret)) {
            throw new ApiError(403, "Invalid setup secret.", "INVALID_SETUP_SECRET");
        }

        const [countRows] = await pool.execute("SELECT COUNT(*) AS total FROM admins");
        if (Number(countRows[0]?.total) > 0) {
            throw new ApiError(
                409,
                "Initial administrator setup has already been completed.",
                "SETUP_ALREADY_COMPLETED"
            );
        }

        const fullNameCheck = validateFullName(body.fullName);
        if (!fullNameCheck.valid) {
            throw new ApiError(400, fullNameCheck.message, "VALIDATION_ERROR");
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

        const user = {
            id: result.insertId,
            username: usernameCheck.value,
            fullName: fullNameCheck.value,
            role: "admin"
        };

        const token = signAccessToken(user);

        return res.status(201).json({
            success: true,
            message: "Initial administrator account created successfully.",
            token,
            user
        });
    } catch (err) {
        if (err?.errno === 1062) {
            return next(
                new ApiError(409, "An administrator with this username already exists.", "DUPLICATE_ENTRY")
            );
        }
        return next(err);
    }
};
