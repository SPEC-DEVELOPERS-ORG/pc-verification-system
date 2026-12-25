const adminOpenApiPaths = {
    "/api/admin/overview": {
        get: {
            tags: ["Admin"],
            summary: "Get dashboard counts",
            description: "Returns the total number of registered computers and administrator accounts.",
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: "Overview counts returned successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["success", "message", "counts"],
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: {
                                        type: "string",
                                        example: "Dashboard overview loaded successfully."
                                    },
                                    counts: {
                                        type: "object",
                                        required: ["computers", "admins"],
                                        properties: {
                                            computers: { type: "integer", example: 12 },
                                            admins: { type: "integer", example: 3 }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." }
            }
        }
    },
    "/api/admin/computers": {
        get: {
            tags: ["Admin"],
            summary: "List registered computers",
            description:
                "Returns all registered computers joined with their owning student, including computer status and student academic year.",
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: "Computer list returned successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["success", "message", "computers"],
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: {
                                        type: "string",
                                        example: "Registered computers loaded successfully."
                                    },
                                    computers: {
                                        type: "array",
                                        items: { $ref: "#/components/schemas/AdminComputer" }
                                    }
                                }
                            }
                        }
                    }
                },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." }
            }
        }
    },
    "/api/admin/computers/{id}": {
        put: {
            tags: ["Admin"],
            summary: "Update a computer or transfer ownership",
            description:
                "Updates computer details (serialNumber, brand, model, and optional status) inside a database transaction. Optionally transfers ownership when both universityId and studentFullName are provided (requires current status ACTIVE). Student records are never modified.",
            security: [{ bearerAuth: [] }],
            parameters: [
                {
                    name: "id",
                    in: "path",
                    required: true,
                    schema: { type: "integer", minimum: 1 },
                    description: "Computer registration ID"
                }
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: { $ref: "#/components/schemas/UpdateComputerRequest" }
                    }
                }
            },
            responses: {
                200: { description: "Computer updated successfully." },
                400: { description: "Validation failed or studentFullName does not match record." },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." },
                404: { description: "Computer or student not found." },
                409: {
                    description:
                        "Duplicate serial number, transfer of non-ACTIVE computer, or stale expectedStatus."
                }
            }
        },
        delete: {
            tags: ["Admin"],
            summary: "Permanently delete a computer",
            description:
                "Deletes the computer row only. Student records are never deleted. Accepts optional expectedSerialNumber and expectedUniversityId query parameters to reject stale confirmations with 409.",
            security: [{ bearerAuth: [] }],
            parameters: [
                {
                    name: "id",
                    in: "path",
                    required: true,
                    schema: { type: "integer", minimum: 1 },
                    description: "Computer registration ID"
                },
                {
                    name: "expectedSerialNumber",
                    in: "query",
                    required: false,
                    schema: { type: "string", maxLength: 100 },
                    description:
                        "Optional optimistic-concurrency check matching the serial number confirmed by the admin."
                },
                {
                    name: "expectedUniversityId",
                    in: "query",
                    required: false,
                    schema: { type: "string", maxLength: 30 },
                    description:
                        "Optional optimistic-concurrency check matching the student university ID confirmed by the admin."
                }
            ],
            responses: {
                200: { description: "Computer deleted permanently." },
                400: { description: "Invalid computer ID or precondition query parameter." },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." },
                404: { description: "Computer not found." },
                409: {
                    description:
                        "Registration changed since it was loaded (expectedSerialNumber or expectedUniversityId mismatch)."
                }
            }
        }
    },
    "/api/admin/admins": {
        get: {
            tags: ["Admin"],
            summary: "List administrator accounts",
            description: "Returns all administrator accounts without password hashes.",
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: "Administrator list returned successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["success", "message", "admins"],
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: {
                                        type: "string",
                                        example: "Administrator accounts loaded successfully."
                                    },
                                    admins: {
                                        type: "array",
                                        items: { $ref: "#/components/schemas/AdminAccount" }
                                    }
                                }
                            }
                        }
                    }
                },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." }
            }
        },
        post: {
            tags: ["Admin"],
            summary: "Create an administrator account",
            description:
                "Creates a new administrator using the shared auth validators and bcrypt rounds (12). Rejects reserved officer username and duplicates.",
            security: [{ bearerAuth: [] }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: { $ref: "#/components/schemas/CreateAdminRequest" }
                    }
                }
            },
            responses: {
                201: { description: "Administrator account created successfully." },
                400: { description: "Validation failed." },
                401: { description: "Missing, invalid, or expired Bearer token." },
                403: { description: "Caller is not an active administrator." },
                409: { description: "Username already exists or is reserved for the officer login." }
            }
        }
    }
};

export const adminOpenApiSchemas = {
    AdminComputer: {
        type: "object",
        required: [
            "id",
            "serialNumber",
            "brand",
            "model",
            "status",
            "studentFullName",
            "universityId",
            "department",
            "academicYear",
            "registeredAt"
        ],
        properties: {
            id: { type: "integer", example: 1 },
            serialNumber: { type: "string", example: "SN-DELL-1001" },
            brand: { type: "string", example: "Dell" },
            model: { type: "string", example: "Latitude 5420" },
            status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE" },
            studentFullName: { type: "string", example: "Abebe Kebede" },
            universityId: { type: "string", example: "RU1234/15" },
            department: { type: "string", example: "Computer Science" },
            academicYear: { type: "string", example: "4th Year" },
            registeredAt: { type: "string", format: "date-time" }
        }
    },
    UpdateComputerRequest: {
        type: "object",
        required: ["serialNumber", "brand", "model"],
        properties: {
            serialNumber: { type: "string", maxLength: 100, example: "SN-DELL-1001" },
            brand: { type: "string", maxLength: 50, example: "Dell" },
            model: { type: "string", maxLength: 100, example: "Latitude 5430" },
            status: {
                type: "string",
                enum: ["ACTIVE", "INACTIVE"],
                example: "ACTIVE",
                description: "Optional; keeps the current status if omitted."
            },
            expectedStatus: {
                type: "string",
                enum: ["ACTIVE", "INACTIVE"],
                example: "ACTIVE",
                description:
                    "Optional optimistic-concurrency check; returns 409 STALE_STATUS if the stored status no longer matches."
            },
            studentFullName: {
                type: "string",
                minLength: 2,
                maxLength: 100,
                example: "Abebe Kebede",
                description: "Optional; required together with universityId for ownership transfer."
            },
            universityId: {
                type: "string",
                maxLength: 30,
                example: "RU1234/15",
                description: "Optional; required together with studentFullName for ownership transfer."
            }
        }
    },
    AdminAccount: {
        type: "object",
        required: ["id", "username", "fullName", "isActive"],
        properties: {
            id: { type: "integer", example: 1 },
            username: { type: "string", example: "admin1" },
            fullName: { type: "string", example: "Tolera Girma" },
            isActive: { type: "boolean", example: true }
        }
    },
    CreateAdminRequest: {
        type: "object",
        required: ["fullName", "username", "password"],
        properties: {
            fullName: { type: "string", minLength: 2, maxLength: 100, example: "Tolera Girma" },
            username: { type: "string", minLength: 3, maxLength: 50, example: "tolera.admin" },
            password: { type: "string", format: "password", minLength: 8, maxLength: 72 }
        }
    }
};

export default adminOpenApiPaths;
