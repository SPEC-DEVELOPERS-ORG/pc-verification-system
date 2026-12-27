import assert from "node:assert/strict";
import { after, before, beforeEach, describe, mock, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../src/config/database.js";
import app from "../src/app.js";

const TEST_JWT_SECRET = "test-admin-jwt-secret-for-unit-tests-only-987654";
const ACTIVE_ADMIN = {
    id: 1,
    username: "admin1",
    full_name: "System Admin",
    is_active: 1
};

let server;
let baseUrl;
let adminToken;
let officerToken;

const request = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}${path}`, options);
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
        ? await response.json()
        : await response.text();
    return { status: response.status, data: body };
};

const jsonOptions = (method, body, headers = {}) => ({
    method,
    headers: {
        "Content-Type": "application/json",
        ...headers
    },
    body: JSON.stringify(body)
});

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

const mockActiveAdminAuth = (handler) => {
    mock.method(pool, "execute", async (sql, params) => {
        if (String(sql).includes("SELECT id, username, full_name, is_active FROM admins WHERE id = ?")) {
            return [[ACTIVE_ADMIN]];
        }
        return handler(sql, params);
    });
};

const createFakeConnection = (handler) => {
    const state = {
        begun: false,
        committed: false,
        rolledBack: false,
        released: false,
        destroyed: false,
        queries: []
    };

    const connection = {
        async beginTransaction() {
            state.begun = true;
        },
        async execute(sql, params) {
            state.queries.push({ sql, params });
            return handler(sql, params);
        },
        async commit() {
            state.committed = true;
        },
        async rollback() {
            state.rolledBack = true;
        },
        release() {
            state.released = true;
        },
        destroy() {
            state.destroyed = true;
        }
    };

    return { connection, state };
};

before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = "1h";
    process.env.OFFICER_USERNAME = "officer";
    process.env.OFFICER_FULL_NAME = "Security Officer";

    adminToken = jwt.sign(
        { sub: String(ACTIVE_ADMIN.id), username: ACTIVE_ADMIN.username, fullName: ACTIVE_ADMIN.full_name, role: "admin" },
        TEST_JWT_SECRET,
        { algorithm: "HS256", expiresIn: "1h" }
    );

    officerToken = jwt.sign(
        { sub: "officer", username: "officer", fullName: "Security Officer", role: "officer" },
        TEST_JWT_SECRET,
        { algorithm: "HS256", expiresIn: "1h" }
    );

    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
});

after(async () => {
    mock.restoreAll();
    await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
    mock.restoreAll();
    process.env.NODE_ENV = "test";
    process.env.OFFICER_USERNAME = "officer";
});

describe("Admin API authentication & authorization", () => {
    const protectedEndpoints = [
        ["GET", "/api/admin/overview"],
        ["GET", "/api/admin/computers"],
        ["PUT", "/api/admin/computers/1"],
        ["DELETE", "/api/admin/computers/1"],
        ["GET", "/api/admin/admins"],
        ["POST", "/api/admin/admins"]
    ];

    test("all /api/admin/* endpoints return 401 without a token", async () => {
        for (const [method, path] of protectedEndpoints) {
            const res = await request(path, { method });
            assert.equal(res.status, 401, `${method} ${path} should return 401`);
            assert.equal(res.data.success, false);
            assert.ok(res.data.message);
        }
    });

    test("all /api/admin/* endpoints return 403 for an officer token", async () => {
        for (const [method, path] of protectedEndpoints) {
            const res = await request(path, {
                method,
                headers: authHeaders(officerToken)
            });
            assert.equal(res.status, 403, `${method} ${path} should return 403`);
            assert.equal(res.data.success, false);
            assert.equal(res.data.code, "FORBIDDEN");
            assert.ok(res.data.message);
        }
    });

    test("deactivated admin token returns 403", async () => {
        mock.method(pool, "execute", async () => [
            [{ ...ACTIVE_ADMIN, is_active: 0 }]
        ]);

        const res = await request("/api/admin/overview", {
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 403);
        assert.equal(res.data.success, false);
        assert.equal(res.data.code, "ACCOUNT_INACTIVE");
    });

    test("invalid Bearer token returns 401", async () => {
        const res = await request("/api/admin/overview", {
            headers: authHeaders("not-a-valid-jwt")
        });
        assert.equal(res.status, 401);
        assert.equal(res.data.success, false);
        assert.equal(res.data.code, "INVALID_TOKEN");
    });
});

describe("GET /api/admin/overview", () => {
    test("returns computer and admin counts", async () => {
        mockActiveAdminAuth(async (sql) => {
            if (sql.includes("FROM computers")) return [[{ total: 14 }]];
            if (sql.includes("FROM admins")) return [[{ total: 3 }]];
            throw new Error(`Unexpected query: ${sql}`);
        });

        const res = await request("/api/admin/overview", {
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.message);
        assert.deepEqual(res.data.counts, { computers: 14, admins: 3 });
    });
});

describe("GET /api/admin/computers", () => {
    test("returns joined camelCase computer records with status and academicYear", async () => {
        const registeredDate = new Date("2026-12-20T09:15:00.000Z");
        mockActiveAdminAuth(async () => [
            [
                {
                    id: 5,
                    serial_number: "SN-DELL-500",
                    brand: "Dell",
                    model: "Latitude 5420",
                    status: "ACTIVE",
                    student_full_name: "Abebe Kebede",
                    university_id: "RU1234/15",
                    department: "Computer Science",
                    academic_year: "4th Year",
                    registered_at: registeredDate
                }
            ]
        ]);

        const res = await request("/api/admin/computers", {
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.message);
        assert.deepEqual(res.data.computers, [
            {
                id: 5,
                serialNumber: "SN-DELL-500",
                brand: "Dell",
                model: "Latitude 5420",
                status: "ACTIVE",
                studentFullName: "Abebe Kebede",
                universityId: "RU1234/15",
                department: "Computer Science",
                academicYear: "4th Year",
                registeredAt: "2026-12-20T09:15:00.000Z"
            }
        ]);
    });

    test("returns empty array when no computers exist", async () => {
        mockActiveAdminAuth(async () => [[]]);

        const res = await request("/api/admin/computers", {
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.deepEqual(res.data.computers, []);
    });
});

describe("PUT /api/admin/computers/:id", () => {
    const dashboardBody = {
        serialNumber: "  SN-DELL-501  ",
        brand: "  Dell  ",
        model: "  Latitude   5430 ",
        status: "inactive"
    };

    const validBody = {
        serialNumber: "  SN-DELL-501  ",
        brand: "  Dell  ",
        model: "  Latitude   5430 ",
        studentFullName: "  Abebe   Kebede ",
        universityId: "  RU1234/15 "
    };

    test("updates computer details and status (dashboard PR #20 payload) without querying students", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql, params) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                assert.deepEqual(params, [5]);
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.startsWith("UPDATE computers")) {
                assert.deepEqual(params, ["SN-DELL-501", "Dell", "Latitude 5430", "INACTIVE", 10, 5]);
                return [{ affectedRows: 1 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", dashboardBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.match(res.data.message, /updated/i);
        assert.equal(fake.state.committed, true);
        assert.equal(fake.state.rolledBack, false);
        assert.equal(fake.state.released, true);
        assert.equal(
            fake.state.queries.some((q) => /students/i.test(q.sql)),
            false
        );
    });

    test("updates computer inside a transaction without touching students", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql, params) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                assert.deepEqual(params, [5]);
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.includes("FROM students WHERE university_id = ?")) {
                assert.deepEqual(params, ["RU1234/15"]);
                return [[{ id: 10, university_id: "RU1234/15", full_name: "Abebe Kebede" }]];
            }
            if (sql.startsWith("UPDATE computers")) {
                assert.deepEqual(params, ["SN-DELL-501", "Dell", "Latitude 5430", "ACTIVE", 10, 5]);
                return [{ affectedRows: 1 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.match(res.data.message, /updated/i);
        assert.equal(fake.state.begun, true);
        assert.equal(fake.state.committed, true);
        assert.equal(fake.state.rolledBack, false);
        assert.equal(fake.state.released, true);
        assert.equal(
            fake.state.queries.some((q) => /UPDATE\s+students/i.test(q.sql)),
            false
        );
    });

    test("allows ownership transfer when computer is ACTIVE", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql, params) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.includes("FROM students WHERE university_id = ?")) {
                return [[{ id: 22, university_id: "RU9999/16", full_name: "Chaltu Gemechu" }]];
            }
            if (sql.startsWith("UPDATE computers")) {
                assert.equal(params[4], 22);
                return [{ affectedRows: 1 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...validBody, studentFullName: "Chaltu Gemechu", universityId: "RU9999/16" },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.match(res.data.message, /transferred/i);
        assert.equal(fake.state.committed, true);
        assert.equal(fake.state.released, true);
    });

    test("rejects ownership transfer with 409 when computer is INACTIVE", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "INACTIVE" }]];
            }
            if (sql.includes("FROM students WHERE university_id = ?")) {
                return [[{ id: 22, university_id: "RU9999/16", full_name: "Chaltu Gemechu" }]];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...validBody, studentFullName: "Chaltu Gemechu", universityId: "RU9999/16" },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.success, false);
        assert.equal(res.data.code, "TRANSFER_NOT_ALLOWED");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("returns 404 when computer does not exist", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async () => [[]]);
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/999",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 404);
        assert.equal(res.data.code, "COMPUTER_NOT_FOUND");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("returns 404 when universityId does not exist", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            return [[]];
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 404);
        assert.equal(res.data.code, "STUDENT_NOT_FOUND");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("returns 400 when studentFullName does not match stored record", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            return [[{ id: 10, university_id: "RU1234/15", full_name: "Different Name" }]];
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 400);
        assert.equal(res.data.code, "STUDENT_NAME_MISMATCH");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("maps duplicate serial number (errno 1062) to 409", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.includes("FROM students WHERE university_id = ?")) {
                return [[{ id: 10, university_id: "RU1234/15", full_name: "Abebe Kebede" }]];
            }
            const dupErr = new Error("Duplicate entry");
            dupErr.errno = 1062;
            throw dupErr;
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "DUPLICATE_ENTRY");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("destroys connection instead of releasing when rollback fails", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not hit pool.execute after auth");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.includes("FROM students WHERE university_id = ?")) {
                return [[{ id: 10, university_id: "RU1234/15", full_name: "Abebe Kebede" }]];
            }
            const dupErr = new Error("Duplicate entry");
            dupErr.errno = 1062;
            throw dupErr;
        });
        fake.connection.rollback = async () => {
            throw new Error("Connection lost during rollback");
        };
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "DUPLICATE_ENTRY");
        assert.equal(fake.state.destroyed, true);
        assert.equal(fake.state.released, false);
    });

    test("returns 400 for invalid computer ID and validation errors", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not hit DB for invalid input");
        });

        const badId = await request(
            "/api/admin/computers/abc",
            jsonOptions("PUT", validBody, authHeaders(adminToken))
        );
        assert.equal(badId.status, 400);
        assert.equal(badId.data.code, "VALIDATION_ERROR");

        const emptySerial = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", { ...validBody, serialNumber: "   " }, authHeaders(adminToken))
        );
        assert.equal(emptySerial.status, 400);

        const tooLongBrand = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", { ...validBody, brand: "A".repeat(51) }, authHeaders(adminToken))
        );
        assert.equal(tooLongBrand.status, 400);

        const nonString = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", { ...validBody, model: 12345 }, authHeaders(adminToken))
        );
        assert.equal(nonString.status, 400);

        const badStatus = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", { ...dashboardBody, status: "DELETED" }, authHeaders(adminToken))
        );
        assert.equal(badStatus.status, 400);

        const nonStringStatus = await request(
            "/api/admin/computers/5",
            jsonOptions("PUT", { ...dashboardBody, status: 1 }, authHeaders(adminToken))
        );
        assert.equal(nonStringStatus.status, 400);

        const partialTransfer = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...dashboardBody, universityId: "RU1234/15" },
                authHeaders(adminToken)
            )
        );
        assert.equal(partialTransfer.status, 400);

        const badExpectedStatus = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...dashboardBody, expectedStatus: "ARCHIVED" },
                authHeaders(adminToken)
            )
        );
        assert.equal(badExpectedStatus.status, 400);
    });

    test("rejects update with 409 STALE_STATUS when expectedStatus does not match current status", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "INACTIVE" }]];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...dashboardBody, status: "ACTIVE", expectedStatus: "ACTIVE" },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.success, false);
        assert.equal(res.data.code, "STALE_STATUS");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("updates computer when expectedStatus matches current status", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql, params) => {
            if (sql.includes("FROM computers WHERE id = ?")) {
                return [[{ id: 5, student_id: 10, status: "ACTIVE" }]];
            }
            if (sql.startsWith("UPDATE computers")) {
                assert.deepEqual(params, ["SN-DELL-501", "Dell", "Latitude 5430", "INACTIVE", 10, 5]);
                return [{ affectedRows: 1 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5",
            jsonOptions(
                "PUT",
                { ...dashboardBody, expectedStatus: "ACTIVE" },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(fake.state.committed, true);
        assert.equal(fake.state.released, true);
    });
});

describe("DELETE /api/admin/computers/:id", () => {
    test("permanently deletes computer row only", async () => {
        const executed = [];
        mockActiveAdminAuth(async (sql, params) => {
            executed.push({ sql, params });
            return [{ affectedRows: 1 }];
        });

        const res = await request("/api/admin/computers/5", {
            method: "DELETE",
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.message);
        assert.equal(executed.length, 1);
        assert.match(executed[0].sql, /^DELETE FROM computers WHERE id = \?$/);
        assert.deepEqual(executed[0].params, [5]);
    });

    test("returns 404 when computer does not exist", async () => {
        mockActiveAdminAuth(async () => [{ affectedRows: 0 }]);

        const res = await request("/api/admin/computers/999", {
            method: "DELETE",
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 404);
        assert.equal(res.data.code, "COMPUTER_NOT_FOUND");
    });

    test("returns 400 for invalid computer ID", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not execute delete");
        });

        const res = await request("/api/admin/computers/0", {
            method: "DELETE",
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 400);
        assert.equal(res.data.code, "VALIDATION_ERROR");
    });

    test("deletes computer when expectedSerialNumber and expectedUniversityId match", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql, params) => {
            if (sql.includes("FROM computers c")) {
                assert.deepEqual(params, [5]);
                return [[{ id: 5, serial_number: "SN-DELL-500", university_id: "RU1234/15" }]];
            }
            if (sql.startsWith("DELETE FROM computers")) {
                assert.deepEqual(params, [5]);
                return [{ affectedRows: 1 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5?expectedSerialNumber=SN-DELL-500&expectedUniversityId=RU1234%2F15",
            {
                method: "DELETE",
                headers: authHeaders(adminToken)
            }
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(fake.state.committed, true);
        assert.equal(fake.state.rolledBack, false);
        assert.equal(fake.state.released, true);
    });

    test("rejects delete with 409 STALE_RECORD if computer was transferred after load", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should use transaction connection");
        });

        const fake = createFakeConnection(async (sql) => {
            if (sql.includes("FROM computers c")) {
                return [[{ id: 5, serial_number: "SN-DELL-500", university_id: "RU9999/16" }]];
            }
            throw new Error(`Should not delete stale row: ${sql}`);
        });
        mock.method(pool, "getConnection", async () => fake.connection);

        const res = await request(
            "/api/admin/computers/5?expectedSerialNumber=SN-DELL-500&expectedUniversityId=RU1234%2F15",
            {
                method: "DELETE",
                headers: authHeaders(adminToken)
            }
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.success, false);
        assert.equal(res.data.code, "STALE_RECORD");
        assert.equal(fake.state.rolledBack, true);
        assert.equal(fake.state.released, true);
    });

    test("returns 400 for empty delete precondition", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not execute delete");
        });

        const res = await request("/api/admin/computers/5?expectedUniversityId=%20%20", {
            method: "DELETE",
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 400);
        assert.equal(res.data.code, "VALIDATION_ERROR");
    });
});

describe("GET /api/admin/admins", () => {
    test("returns camelCase admin accounts without password_hash", async () => {
        mockActiveAdminAuth(async (sql) => {
            assert.equal(sql.includes("password_hash"), false);
            return [
                [
                    { id: 1, username: "admin1", full_name: "System Admin", is_active: 1 },
                    { id: 2, username: "admin2", full_name: "Backup Admin", is_active: 0 }
                ]
            ];
        });

        const res = await request("/api/admin/admins", {
            headers: authHeaders(adminToken)
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.deepEqual(res.data.admins, [
            { id: 1, username: "admin1", fullName: "System Admin", isActive: true },
            { id: 2, username: "admin2", fullName: "Backup Admin", isActive: false }
        ]);
        assert.equal("password_hash" in res.data.admins[0], false);
    });
});

describe("POST /api/admin/admins", () => {
    test("creates admin with bcrypt cost 12 and never returns password_hash", async () => {
        let insertedParams;
        mockActiveAdminAuth(async (sql, params) => {
            if (sql.startsWith("INSERT INTO admins")) {
                insertedParams = params;
                return [{ insertId: 9 }];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        });

        const plainPassword = "StrongAdminPassword!2026";
        const res = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                {
                    fullName: "  Tolera   Girma ",
                    username: "  tolera.admin  ",
                    password: plainPassword
                },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 201);
        assert.equal(res.data.success, true);
        assert.ok(res.data.message);
        assert.equal("password_hash" in res.data, false);
        assert.equal("passwordHash" in res.data, false);
        assert.equal(insertedParams[0], "tolera.admin");
        assert.equal(insertedParams[2], "Tolera Girma");
        assert.match(insertedParams[1], /^\$2[aby]\$12\$/);
        assert.equal(await bcrypt.compare(plainPassword, insertedParams[1]), true);
    });

    test("rejects reserved officer username with 409", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not insert reserved username");
        });

        const res = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                {
                    fullName: "Conflict Admin",
                    username: "OFFICER",
                    password: "StrongAdminPassword!2026"
                },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "RESERVED_USERNAME");
    });

    test("maps duplicate username (errno 1062) to 409", async () => {
        mockActiveAdminAuth(async () => {
            const dupErr = new Error("Duplicate entry");
            dupErr.errno = 1062;
            throw dupErr;
        });

        const res = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                {
                    fullName: "Duplicate Admin",
                    username: "admin1",
                    password: "StrongAdminPassword!2026"
                },
                authHeaders(adminToken)
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "DUPLICATE_ENTRY");
    });

    test("validates fullName, username, and password with 400", async () => {
        mockActiveAdminAuth(async () => {
            throw new Error("Should not insert invalid admin");
        });

        const shortName = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                { fullName: "A", username: "valid_user", password: "StrongPassword123" },
                authHeaders(adminToken)
            )
        );
        assert.equal(shortName.status, 400);

        const badUsername = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                { fullName: "Valid Name", username: "bad user!", password: "StrongPassword123" },
                authHeaders(adminToken)
            )
        );
        assert.equal(badUsername.status, 400);

        const shortPassword = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                { fullName: "Valid Name", username: "valid_user", password: "short" },
                authHeaders(adminToken)
            )
        );
        assert.equal(shortPassword.status, 400);

        const nonStringUsername = await request(
            "/api/admin/admins",
            jsonOptions(
                "POST",
                { fullName: "Valid Name", username: 12345, password: "StrongPassword123" },
                authHeaders(adminToken)
            )
        );
        assert.equal(nonStringUsername.status, 400);
    });
});
