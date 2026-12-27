import assert from "node:assert/strict";
import { after, before, beforeEach, describe, mock, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../src/config/database.js";
import app from "../src/app.js";
import { requireAdmin, requireOfficerOrAdmin } from "../src/middlewares/authMiddleware.js";

const TEST_JWT_SECRET = "test-jwt-secret-for-unit-tests-only-123456";
const TEST_OFFICER_PASSWORD = "OfficerTestPassword!1";
const TEST_ADMIN_PASSWORD = "AdminTestPassword!1";
const TEST_SETUP_SECRET = "test-setup-secret-xyz";

let server;
let baseUrl;
let officerHash;
let adminHash;

const request = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}${path}`, options);
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
        ? await response.json()
        : await response.text();
    return { status: response.status, headers: response.headers, data: body };
};

const jsonOptions = (method, body, headers = {}) => ({
    method,
    headers: {
        "Content-Type": "application/json",
        ...headers
    },
    body: JSON.stringify(body)
});

before(async () => {
    officerHash = await bcrypt.hash(TEST_OFFICER_PASSWORD, 4);
    adminHash = await bcrypt.hash(TEST_ADMIN_PASSWORD, 4);

    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = "1h";
    process.env.OFFICER_USERNAME = "officer";
    process.env.OFFICER_FULL_NAME = "Security Officer";
    process.env.OFFICER_PASSWORD_HASH = officerHash;
    process.env.ADMIN_SETUP_SECRET = TEST_SETUP_SECRET;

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
    process.env.OFFICER_PASSWORD_HASH = officerHash;
    process.env.ADMIN_SETUP_SECRET = TEST_SETUP_SECRET;
});

describe("Health, Swagger & error handling", () => {
    test("GET /api/health returns 200", async () => {
        const res = await request("/api/health");
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
    });

    test("GET /api/docs.json returns OpenAPI 3.0 spec with auth endpoints only", async () => {
        const res = await request("/api/docs.json");
        assert.equal(res.status, 200);
        assert.equal(res.data.openapi, "3.0.3");
        assert.deepEqual(Object.keys(res.data.paths).sort(), [
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/me",
            "/api/auth/setup-admin",
            "/api/health"
        ]);
    });

    test("GET /api/docs/ serves Swagger UI HTML", async () => {
        const res = await request("/api/docs/");
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-type") || "", /text\/html/);
        assert.match(res.data, /swagger-ui/i);
    });

    test("removed extra auth routes return 404", async () => {
        for (const [method, path] of [
            ["POST", "/api/auth/officer/login"],
            ["PATCH", "/api/auth/change-password"]
        ]) {
            const res = await request(path, { method });
            assert.equal(res.status, 404, `${method} ${path} should return 404`);
            assert.equal(res.data.code, "NOT_FOUND");
        }
    });

    test("active officer endpoints require authentication", async () => {
        for (const [method, path] of [
            ["POST", "/api/students/verify"],
            ["GET", "/api/computers/lookup?serialNumber=SN-1"]
        ]) {
            const res = await request(path, { method });
            assert.equal(res.status, 401, `${method} ${path} should require authentication`);
            assert.equal(res.data.code, "AUTH_REQUIRED");
        }
    });

    test("malformed JSON returns 400 INVALID_JSON", async () => {
        const res = await request("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{broken-json"
        });
        assert.equal(res.status, 400);
        assert.equal(res.data.code, "INVALID_JSON");
    });
});

describe("Authentication API", () => {
    test("officer can sign in via POST /api/auth/login", async () => {
        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "officer", password: TEST_OFFICER_PASSWORD })
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.token);
        assert.deepEqual(res.data.user, {
            id: "officer",
            username: "officer",
            fullName: "Security Officer",
            role: "officer"
        });
    });

    test("officer login rejects wrong password with 401", async () => {
        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "officer", password: "wrong-password" })
        );
        assert.equal(res.status, 401);
        assert.equal(res.data.code, "INVALID_CREDENTIALS");
    });

    test("officer login returns 503 when OFFICER_PASSWORD_HASH is not set", async () => {
        process.env.OFFICER_PASSWORD_HASH = "";
        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "officer", password: TEST_OFFICER_PASSWORD })
        );
        assert.equal(res.status, 503);
        assert.equal(res.data.code, "OFFICER_AUTH_NOT_CONFIGURED");
    });

    test("admin can sign in via POST /api/auth/login", async () => {
        mock.method(pool, "execute", async () => [
            [
                {
                    id: 7,
                    username: "admin1",
                    password_hash: adminHash,
                    full_name: "System Admin",
                    is_active: 1
                }
            ]
        ]);

        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "admin1", password: TEST_ADMIN_PASSWORD })
        );
        assert.equal(res.status, 200);
        assert.equal(res.data.user.role, "admin");
        assert.equal(res.data.user.id, 7);
        assert.ok(res.data.token);
    });

    test("unknown admin username returns 401 INVALID_CREDENTIALS", async () => {
        mock.method(pool, "execute", async () => [[]]);

        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "nobody", password: "some-password" })
        );
        assert.equal(res.status, 401);
        assert.equal(res.data.code, "INVALID_CREDENTIALS");
    });

    test("deactivated admin gets 403 ACCOUNT_INACTIVE after valid password", async () => {
        mock.method(pool, "execute", async () => [
            [
                {
                    id: 7,
                    username: "admin1",
                    password_hash: adminHash,
                    full_name: "System Admin",
                    is_active: 0
                }
            ]
        ]);

        const res = await request(
            "/api/auth/login",
            jsonOptions("POST", { username: "admin1", password: TEST_ADMIN_PASSWORD })
        );
        assert.equal(res.status, 403);
        assert.equal(res.data.code, "ACCOUNT_INACTIVE");
    });

    test("POST /api/auth/login validates missing fields with 400", async () => {
        const res = await request("/api/auth/login", jsonOptions("POST", { username: "officer" }));
        assert.equal(res.status, 400);
        assert.equal(res.data.code, "VALIDATION_ERROR");
    });

    test("GET /api/auth/me requires Bearer token", async () => {
        const res = await request("/api/auth/me");
        assert.equal(res.status, 401);
        assert.equal(res.data.code, "AUTH_REQUIRED");
    });

    test("GET /api/auth/me rejects expired token with 401 TOKEN_EXPIRED", async () => {
        const token = jwt.sign(
            { sub: "officer", username: "officer", fullName: "Security Officer", role: "officer" },
            TEST_JWT_SECRET,
            { algorithm: "HS256", expiresIn: -10 }
        );
        const res = await request("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` }
        });
        assert.equal(res.status, 401);
        assert.equal(res.data.code, "TOKEN_EXPIRED");
    });

    test("GET /api/auth/me returns officer profile for valid officer JWT", async () => {
        const token = jwt.sign(
            { sub: "officer", username: "officer", fullName: "Security Officer", role: "officer" },
            TEST_JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
        const res = await request("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.user.role, "officer");
    });

    test("GET /api/auth/me rejects deactivated admin token immediately", async () => {
        mock.method(pool, "execute", async () => [
            [{ id: 7, username: "admin1", full_name: "System Admin", is_active: 0 }]
        ]);

        const token = jwt.sign(
            { sub: "7", username: "admin1", fullName: "System Admin", role: "admin" },
            TEST_JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
        const res = await request("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` }
        });
        assert.equal(res.status, 403);
        assert.equal(res.data.code, "ACCOUNT_INACTIVE");
    });

    test("POST /api/auth/logout succeeds with valid Bearer token", async () => {
        const token = jwt.sign(
            { sub: "officer", username: "officer", fullName: "Security Officer", role: "officer" },
            TEST_JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );
        const res = await request("/api/auth/logout", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
    });

    test("POST /api/auth/setup-admin rejects invalid secret", async () => {
        const res = await request(
            "/api/auth/setup-admin",
            jsonOptions(
                "POST",
                { fullName: "First Admin", username: "admin", password: "StrongPassword123" },
                { "X-Setup-Secret": "wrong" }
            )
        );
        assert.equal(res.status, 403);
        assert.equal(res.data.code, "INVALID_SETUP_SECRET");
    });

    test("POST /api/auth/setup-admin creates first admin when table is empty", async () => {
        let callCount = 0;
        mock.method(pool, "execute", async () => {
            callCount += 1;
            if (callCount === 1) return [[{ total: 0 }]];
            return [{ insertId: 1 }];
        });

        const res = await request(
            "/api/auth/setup-admin",
            jsonOptions(
                "POST",
                { fullName: "First Admin", username: "rootadmin", password: "StrongPassword123" },
                { "X-Setup-Secret": TEST_SETUP_SECRET }
            )
        );
        assert.equal(res.status, 201);
        assert.equal(res.data.user.role, "admin");
        assert.ok(res.data.token);
    });

    test("POST /api/auth/setup-admin refuses once an admin already exists", async () => {
        mock.method(pool, "execute", async () => [[{ total: 1 }]]);

        const res = await request(
            "/api/auth/setup-admin",
            jsonOptions(
                "POST",
                { fullName: "Second Admin", username: "admin2", password: "StrongPassword123" },
                { "X-Setup-Secret": TEST_SETUP_SECRET }
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "SETUP_ALREADY_COMPLETED");
    });

    test("POST /api/auth/setup-admin rejects reserved officer username", async () => {
        mock.method(pool, "execute", async () => [[{ total: 0 }]]);

        const res = await request(
            "/api/auth/setup-admin",
            jsonOptions(
                "POST",
                { fullName: "Conflict Admin", username: "officer", password: "StrongPassword123" },
                { "X-Setup-Secret": TEST_SETUP_SECRET }
            )
        );
        assert.equal(res.status, 409);
        assert.equal(res.data.code, "RESERVED_USERNAME");
    });
});

describe("Role authorization middlewares", () => {
    test("requireAdmin blocks officer and allows admin", () => {
        let officerErr;
        requireAdmin({ user: { role: "officer" } }, {}, (err) => {
            officerErr = err;
        });
        assert.equal(officerErr?.statusCode, 403);

        let adminErr = "not-called";
        requireAdmin({ user: { role: "admin" } }, {}, (err) => {
            adminErr = err;
        });
        assert.equal(adminErr, undefined);
    });

    test("requireOfficerOrAdmin allows both roles and blocks unauthenticated", () => {
        let unauthErr;
        requireOfficerOrAdmin({}, {}, (err) => {
            unauthErr = err;
        });
        assert.equal(unauthErr?.statusCode, 401);

        let officerErr = "not-called";
        requireOfficerOrAdmin({ user: { role: "officer" } }, {}, (err) => {
            officerErr = err;
        });
        assert.equal(officerErr, undefined);
    });
});
