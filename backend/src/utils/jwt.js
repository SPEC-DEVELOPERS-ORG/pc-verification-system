import jwt from "jsonwebtoken";
import { getJwtConfig } from "../config/env.js";
import { ApiError } from "./apiError.js";

const JWT_ALGORITHM = "HS256";

export const signAccessToken = (user) => {
    const { secret, expiresIn } = getJwtConfig();
    if (!secret) {
        throw new ApiError(503, "Authentication service is not configured.", "CONFIG_ERROR");
    }

    return jwt.sign(
        {
            sub: String(user.id),
            username: user.username,
            fullName: user.fullName,
            role: user.role
        },
        secret,
        {
            algorithm: JWT_ALGORITHM,
            expiresIn
        }
    );
};

export const verifyAccessToken = (token) => {
    const { secret } = getJwtConfig();
    if (!secret) {
        throw new ApiError(503, "Authentication service is not configured.", "CONFIG_ERROR");
    }

    return jwt.verify(token, secret, { algorithms: [JWT_ALGORITHM] });
};
