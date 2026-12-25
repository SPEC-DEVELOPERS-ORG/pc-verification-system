import crypto from "crypto";

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;
const MAX_BCRYPT_BYTES = 72;

export const normalizeText = (value) =>
    String(value ?? "")
        .trim()
        .replace(/\s+/g, " ");

export const isNonEmptyString = (value) =>
    typeof value === "string" && value.trim().length > 0;

export const validateUsername = (rawUsername) => {
    const username = normalizeText(rawUsername);
    if (!username) {
        return { valid: false, message: "Username is required." };
    }
    if (username.length < 3 || username.length > 50) {
        return { valid: false, message: "Username must be between 3 and 50 characters." };
    }
    if (!USERNAME_PATTERN.test(username)) {
        return {
            valid: false,
            message: "Username may only contain letters, numbers, dots, underscores, and hyphens."
        };
    }
    return { valid: true, value: username };
};

export const validateFullName = (rawFullName) => {
    const fullName = normalizeText(rawFullName);
    if (!fullName) {
        return { valid: false, message: "Full name is required." };
    }
    if (fullName.length < 2 || fullName.length > 100) {
        return { valid: false, message: "Full name must be between 2 and 100 characters." };
    }
    return { valid: true, value: fullName };
};

export const validateNewPassword = (rawPassword) => {
    if (typeof rawPassword !== "string" || !rawPassword) {
        return { valid: false, message: "Password is required." };
    }
    if (rawPassword.length < 8) {
        return { valid: false, message: "Password must be at least 8 characters long." };
    }
    if (Buffer.byteLength(rawPassword, "utf8") > MAX_BCRYPT_BYTES) {
        return { valid: false, message: "Password must not exceed 72 bytes." };
    }
    return { valid: true, value: rawPassword };
};

export const safeStringEqual = (a, b) => {
    const left = crypto.createHash("sha256").update(String(a ?? ""), "utf8").digest();
    const right = crypto.createHash("sha256").update(String(b ?? ""), "utf8").digest();
    return crypto.timingSafeEqual(left, right);
};
