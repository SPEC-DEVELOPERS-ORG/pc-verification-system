import crypto from "crypto";

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;
const SERIAL_PATTERN = /^[A-Z0-9][A-Z0-9._:/-]{0,99}$/;
const UNIVERSITY_ID_PATTERN = /^[A-Z0-9][A-Z0-9/_.-]{1,29}$/;
const POSITIVE_INT_PATTERN = /^\d+$/;
const COMPUTER_STATUSES = new Set(["ACTIVE", "INACTIVE"]);
const MAX_BCRYPT_BYTES = 72;

export const normalizeText = (value) =>
    String(value ?? "")
        .trim()
        .replace(/\s+/g, " ");

export const normalizeComparableText = (value) =>
    normalizeText(value).toLowerCase();

export const normalizeSerialNumber = (value) =>
    String(value ?? "")
        .trim()
        .toUpperCase();

export const normalizeUniversityId = (value) =>
    String(value ?? "")
        .trim()
        .toUpperCase();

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

export const validateFullName = (rawFullName, fieldLabel = "Full name") => {
    if (typeof rawFullName !== "string") {
        return { valid: false, message: `${fieldLabel} is required.` };
    }
    const fullName = normalizeText(rawFullName);
    if (!fullName) {
        return { valid: false, message: `${fieldLabel} is required.` };
    }
    if (fullName.length < 2 || fullName.length > 100) {
        return { valid: false, message: `${fieldLabel} must be between 2 and 100 characters.` };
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

export const validateSerialNumber = (rawSerial) => {
    if (typeof rawSerial !== "string") {
        return { valid: false, message: "Computer serial number is required." };
    }
    const serialNumber = normalizeSerialNumber(rawSerial);
    if (!serialNumber) {
        return { valid: false, message: "Computer serial number is required." };
    }
    if (serialNumber.length > 100) {
        return { valid: false, message: "Serial number must not exceed 100 characters." };
    }
    if (!SERIAL_PATTERN.test(serialNumber)) {
        return {
            valid: false,
            message:
                "Serial number may only contain letters, numbers, hyphens, underscores, slashes, dots, and colons."
        };
    }
    return { valid: true, value: serialNumber };
};

export const validateUniversityId = (rawUniversityId) => {
    if (typeof rawUniversityId !== "string") {
        return { valid: false, message: "University ID is required." };
    }
    const universityId = normalizeUniversityId(rawUniversityId);
    if (!universityId) {
        return { valid: false, message: "University ID is required." };
    }
    if (universityId.length < 2 || universityId.length > 30) {
        return { valid: false, message: "University ID must be between 2 and 30 characters." };
    }
    if (!UNIVERSITY_ID_PATTERN.test(universityId)) {
        return {
            valid: false,
            message:
                "University ID may only contain letters, numbers, slashes, hyphens, underscores, and dots."
        };
    }
    return { valid: true, value: universityId };
};

export const validateComputerBrand = (rawBrand) => {
    if (typeof rawBrand !== "string") {
        return { valid: false, message: "PC brand is required." };
    }
    const brand = normalizeText(rawBrand);
    if (!brand) {
        return { valid: false, message: "PC brand is required." };
    }
    if (brand.length < 2 || brand.length > 50) {
        return { valid: false, message: "PC brand must be between 2 and 50 characters." };
    }
    return { valid: true, value: brand };
};

export const validateComputerModel = (rawModel) => {
    if (typeof rawModel !== "string") {
        return { valid: false, message: "PC model is required." };
    }
    const model = normalizeText(rawModel);
    if (!model) {
        return { valid: false, message: "PC model is required." };
    }
    if (model.length > 100) {
        return { valid: false, message: "PC model must not exceed 100 characters." };
    }
    return { valid: true, value: model };
};

export const validatePositiveIntId = (rawId, fieldLabel = "ID") => {
    const str = String(rawId ?? "").trim();
    if (!POSITIVE_INT_PATTERN.test(str)) {
        return { valid: false, message: `${fieldLabel} must be a positive integer.` };
    }
    const id = Number(str);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return { valid: false, message: `${fieldLabel} must be a positive integer.` };
    }
    return { valid: true, value: id };
};

export const validateComputerStatus = (rawStatus) => {
    if (rawStatus === undefined || rawStatus === null || String(rawStatus).trim() === "") {
        return { valid: true, value: null };
    }
    if (typeof rawStatus !== "string") {
        return { valid: false, message: "Status filter must be ACTIVE or INACTIVE." };
    }
    const status = rawStatus.trim().toUpperCase();
    if (!COMPUTER_STATUSES.has(status)) {
        return { valid: false, message: "Status filter must be ACTIVE or INACTIVE." };
    }
    return { valid: true, value: status };
};

export const safeStringEqual = (a, b) => {
    const left = crypto.createHash("sha256").update(String(a ?? ""), "utf8").digest();
    const right = crypto.createHash("sha256").update(String(b ?? ""), "utf8").digest();
    return crypto.timingSafeEqual(left, right);
};
