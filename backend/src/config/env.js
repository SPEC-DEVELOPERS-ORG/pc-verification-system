const parseCorsOrigins = (raw) => {
    if (!raw || !raw.trim()) {
        return [];
    }
    return raw
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
};

export const isProduction = () => process.env.NODE_ENV === "production";

export const getJwtConfig = () => ({
    secret: process.env.JWT_SECRET || "",
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
});

export const getOfficerConfig = () => ({
    username: (process.env.OFFICER_USERNAME || "officer").trim(),
    passwordHash: (process.env.OFFICER_PASSWORD_HASH || "").trim(),
    fullName: (process.env.OFFICER_FULL_NAME || "Security Officer").trim()
});

export const getAdminSetupSecret = () => (process.env.ADMIN_SETUP_SECRET || "").trim();

export const getCorsOrigins = () => parseCorsOrigins(process.env.CORS_ORIGIN);
