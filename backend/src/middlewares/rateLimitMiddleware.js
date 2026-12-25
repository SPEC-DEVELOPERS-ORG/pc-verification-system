import { rateLimit } from "express-rate-limit";

export const loginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        code: "TOO_MANY_ATTEMPTS",
        message: "Too many sign-in attempts. Please wait 15 minutes and try again."
    }
});

export const setupRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        code: "TOO_MANY_ATTEMPTS",
        message: "Too many setup attempts. Please try again later."
    }
});

export const officerLookupRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many lookup requests. Please wait a moment and try again."
    }
});

export const studentVerifyRateLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many student verification attempts. Please try again shortly."
    }
});

export const registerComputerRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many computer registration requests. Please try again later."
    }
});
