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
