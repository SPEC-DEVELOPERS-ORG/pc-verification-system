const openApiSpec = {
    openapi: "3.0.3",
    info: {
        title: "Digital PC Verification System — Authentication API",
        version: "1.0.0",
        description:
            "Shared authentication API for Jimma University's Digital PC Verification System. Supports individual administrator accounts stored in the `admins` table and the shared security officer login configured via backend environment variables."
    },
    servers: [
        {
            url: "http://localhost:5000",
            description: "Local development server"
        }
    ],
    tags: [
        { name: "Health", description: "Service health check" },
        { name: "Auth", description: "Authentication and session endpoints" }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
                description: "JWT access token returned by POST /api/auth/login or POST /api/auth/setup-admin"
            },
            setupSecret: {
                type: "apiKey",
                in: "header",
                name: "X-Setup-Secret",
                description: "One-time bootstrap secret matching ADMIN_SETUP_SECRET in backend .env"
            }
        },
        schemas: {
            User: {
                type: "object",
                required: ["id", "username", "fullName", "role"],
                properties: {
                    id: {
                        oneOf: [{ type: "integer", example: 1 }, { type: "string", example: "officer" }],
                        description: "Numeric admin ID from `admins.id`, or `\"officer\"` for the shared officer login"
                    },
                    username: { type: "string", example: "officer" },
                    fullName: { type: "string", example: "Security Officer" },
                    role: { type: "string", enum: ["admin", "officer"], example: "officer" }
                }
            },
            LoginRequest: {
                type: "object",
                required: ["username", "password"],
                properties: {
                    username: { type: "string", example: "officer" },
                    password: { type: "string", format: "password", example: "your-password" }
                }
            },
            SetupAdminRequest: {
                type: "object",
                required: ["fullName", "username", "password"],
                properties: {
                    fullName: { type: "string", minLength: 2, maxLength: 100, example: "System Administrator" },
                    username: {
                        type: "string",
                        minLength: 3,
                        maxLength: 50,
                        pattern: "^[a-zA-Z0-9._-]+$",
                        example: "admin"
                    },
                    password: { type: "string", format: "password", minLength: 8, maxLength: 72, example: "StrongPassword123" }
                }
            },
            AuthSuccessResponse: {
                type: "object",
                required: ["success", "message", "token", "user"],
                properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Sign in successful." },
                    token: { type: "string", example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." },
                    user: { $ref: "#/components/schemas/User" }
                }
            },
            MeResponse: {
                type: "object",
                required: ["success", "user"],
                properties: {
                    success: { type: "boolean", example: true },
                    user: { $ref: "#/components/schemas/User" }
                }
            },
            MessageResponse: {
                type: "object",
                required: ["success", "message"],
                properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Signed out successfully." }
                }
            },
            ErrorResponse: {
                type: "object",
                required: ["success", "message"],
                properties: {
                    success: { type: "boolean", example: false },
                    code: { type: "string", example: "INVALID_CREDENTIALS" },
                    message: { type: "string", example: "Invalid username or password." }
                }
            }
        }
    },
    paths: {
        "/api/health": {
            get: {
                tags: ["Health"],
                summary: "Check backend health",
                responses: {
                    200: {
                        description: "Backend is running",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/MessageResponse" },
                                example: {
                                    success: true,
                                    message: "Backend is running successfully"
                                }
                            }
                        }
                    }
                }
            }
        },
        "/api/auth/login": {
            post: {
                tags: ["Auth"],
                summary: "Sign in as administrator or security officer",
                description:
                    "Verifies the shared security officer login against `OFFICER_USERNAME` / `OFFICER_PASSWORD_HASH` in backend config, or verifies individual administrator accounts against the `admins` table (`is_active` must be true). Rate limited to 15 requests per 15 minutes per IP.",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/LoginRequest" }
                        }
                    }
                },
                responses: {
                    200: {
                        description: "Sign in successful",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/AuthSuccessResponse" }
                            }
                        }
                    },
                    400: {
                        description: "Missing username or password, or invalid JSON",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    401: {
                        description: "Invalid username or password",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    403: {
                        description: "Administrator account is deactivated",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" },
                                example: {
                                    success: false,
                                    code: "ACCOUNT_INACTIVE",
                                    message: "This administrator account has been deactivated."
                                }
                            }
                        }
                    },
                    429: {
                        description: "Too many sign-in attempts",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    503: {
                        description: "Authentication service or officer hash is not configured",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    }
                }
            }
        },
        "/api/auth/setup-admin": {
            post: {
                tags: ["Auth"],
                summary: "Bootstrap the first administrator account",
                description:
                    "Creates the initial administrator in the `admins` table when no admins exist yet. Requires `ADMIN_SETUP_SECRET` via the `X-Setup-Secret` header (or `setupSecret` body field). Rate limited to 10 requests per hour per IP.",
                security: [{ setupSecret: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/SetupAdminRequest" }
                        }
                    }
                },
                responses: {
                    201: {
                        description: "Initial administrator created",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/AuthSuccessResponse" }
                            }
                        }
                    },
                    400: {
                        description: "Validation error",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    403: {
                        description: "Invalid setup secret",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    409: {
                        description: "Setup already completed or username reserved/duplicate",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    429: {
                        description: "Too many setup attempts",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    503: {
                        description: "ADMIN_SETUP_SECRET or JWT_SECRET is not configured",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    }
                }
            }
        },
        "/api/auth/me": {
            get: {
                tags: ["Auth"],
                summary: "Get the currently authenticated user",
                description:
                    "Validates the Bearer JWT. For administrator tokens, also confirms the account still exists and `is_active` is true in the `admins` table.",
                security: [{ bearerAuth: [] }],
                responses: {
                    200: {
                        description: "Authenticated user profile",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/MeResponse" }
                            }
                        }
                    },
                    401: {
                        description: "Missing, invalid, or expired token",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    403: {
                        description: "Administrator account is deactivated",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    }
                }
            }
        },
        "/api/auth/logout": {
            post: {
                tags: ["Auth"],
                summary: "Sign out the current user",
                description:
                    "Stateless JWT logout acknowledgment. Clients should clear their stored token and session data after calling this endpoint.",
                security: [{ bearerAuth: [] }],
                responses: {
                    200: {
                        description: "Signed out successfully",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/MessageResponse" }
                            }
                        }
                    },
                    401: {
                        description: "Missing, invalid, or expired token",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    },
                    403: {
                        description: "Administrator account is deactivated",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/ErrorResponse" }
                            }
                        }
                    }
                }
            }
        }
    }
};

export default openApiSpec;
