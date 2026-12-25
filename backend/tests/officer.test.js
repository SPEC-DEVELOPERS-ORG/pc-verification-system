import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import http from "node:http";
import jwt from "jsonwebtoken";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-for-officer-api-suite-123456";
process.env.JWT_EXPIRES_IN = "1h";

import app from "../src/app.js";
import pool from "../src/config/database.js";

const SAMPLE_STUDENT = {
    id: 1,
    university_id: "UGR/4821/14",
    full_name: "Abebe Girma",
    department: "Computer Science & Engineering",
    academic_year: "4th Year Undergraduate",
    profile_photo: "https://example.edu/photos/abebe.jpg"
};

const SAMPLE_COMPUTER_ROW = {
    computer_id: 10,
    serial_number: "SN-DELL-88421",
    brand: "Dell",
    model: "XPS 15",
    status: "ACTIVE",
    registered_at: new Date("2026-12-20T09:00:00.000Z"),
    student_id: 1,
    university_id: "UGR/4821/14",
    full_name: "Abebe Girma",
    department: "Computer Science & Engineering",
    academic_year: "4th Year Undergraduate",
    profile_photo: "https://example.edu/photos/abebe.jpg"
};

const originalExecute = pool.execute;
let server;
let baseUrl;
let officerToken;
let adminToken;
let executeCalls = [];
let mockExecuteImpl;

const makeToken = (payload, options = {}) =>
    jwt.sign(payload, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h",
        ...options
    });

const request = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        }
    });
    const text = await response.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = null;
    }
    return { status: response.status, json, headers: response.headers };
};

before(async () => {
    officerToken = makeToken({
        sub: "officer",
        username: "officer",
        fullName: "Security Officer",
        role: "officer"
    });
    adminToken = makeToken({
        sub: "7",
        username: "admin1",
        fullName: "Main Admin",
        role: "admin"
    });

    pool.execute = async (sql, params = []) => {
        executeCalls.push({ sql, params });
        return mockExecuteImpl(sql, params);
    };

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
    pool.execute = originalExecute;
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

beforeEach(() => {
    executeCalls = [];
    mockExecuteImpl = async () => [[]];
});

describe("Officer API — Auth & RBAC", () => {
    it("allows unauthenticated access to GET /api/health", async () => {
        const res = await request("/api/health");
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
    });

    it("rejects missing bearer token with 401 AUTH_REQUIRED", async () => {
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421");
        assert.equal(res.status, 401);
        assert.equal(res.json.success, false);
        assert.equal(res.json.code, "AUTH_REQUIRED");
    });

    it("rejects malformed Authorization header with 401 AUTH_REQUIRED", async () => {
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: "Basic abc123" }
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.code, "AUTH_REQUIRED");
    });

    it("rejects invalid JWT with 401 INVALID_TOKEN", async () => {
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: "Bearer not-a-real-token" }
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.code, "INVALID_TOKEN");
    });

    it("rejects expired JWT with 401 TOKEN_EXPIRED", async () => {
        const expired = makeToken(
            { sub: "officer", username: "officer", role: "officer" },
            { expiresIn: -10 }
        );
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${expired}` }
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.code, "TOKEN_EXPIRED");
    });

    it("rejects unsupported role with 401 INVALID_TOKEN", async () => {
        const badRole = makeToken({ sub: "1", username: "stud", role: "student" });
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: { Authorization: `Bearer ${badRole}` },
            body: JSON.stringify({ fullName: "Abebe Girma", universityId: "UGR/4821/14" })
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.code, "INVALID_TOKEN");
    });

    it("allows active admin token on officer endpoints", async () => {
        mockExecuteImpl = async (sql) => {
            if (sql.includes("FROM admins")) {
                return [[{ id: 7, username: "admin1", full_name: "Main Admin", is_active: 1 }]];
            }
            return [[SAMPLE_COMPUTER_ROW]];
        };
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.found, true);
    });

    it("rejects deactivated admin token with 403 ACCOUNT_INACTIVE", async () => {
        mockExecuteImpl = async () => [[{ id: 7, username: "admin1", full_name: "Main Admin", is_active: 0 }]];
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(res.status, 403);
        assert.equal(res.json.code, "ACCOUNT_INACTIVE");
    });

    it("rejects deleted admin token with 401 ACCOUNT_NOT_FOUND", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.code, "ACCOUNT_NOT_FOUND");
    });
});

describe("GET /api/computers/lookup", () => {
    it("returns 400 when serialNumber is missing or empty", async () => {
        const res = await request("/api/computers/lookup?serialNumber=%20%20", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("returns 400 for malformed serial characters", async () => {
        const res = await request(
            `/api/computers/lookup?serialNumber=${encodeURIComponent("' OR 1=1 --")}`,
            { headers: { Authorization: `Bearer ${officerToken}` } }
        );
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("normalizes padded lowercase serial and returns active computer + student", async () => {
        mockExecuteImpl = async () => [[SAMPLE_COMPUTER_ROW]];
        const res = await request(
            `/api/computers/lookup?serialNumber=${encodeURIComponent("  sn-dell-88421  ")}`,
            { headers: { Authorization: `Bearer ${officerToken}` } }
        );
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.found, true);
        assert.equal(res.json.active, true);
        assert.equal(res.json.computer.serialNumber, "SN-DELL-88421");
        assert.equal(res.json.computer.status, "ACTIVE");
        assert.equal(res.json.student.universityId, "UGR/4821/14");
        assert.equal(res.json.student.studentPhoto, SAMPLE_STUDENT.profile_photo);
        assert.deepEqual(executeCalls[0].params, ["SN-DELL-88421"]);
    });

    it("returns found=true and active=false for inactive computer", async () => {
        mockExecuteImpl = async () => [[{ ...SAMPLE_COMPUTER_ROW, status: "INACTIVE" }]];
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.found, true);
        assert.equal(res.json.active, false);
        assert.equal(res.json.computer.status, "INACTIVE");
        assert.ok(res.json.message);
    });

    it("returns 200 found=false when serial is not registered", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request("/api/computers/lookup?serialNumber=sn-unreg-90412", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.found, false);
        assert.equal(res.json.serialNumber, "SN-UNREG-90412");
    });

    it("returns 503 DATABASE_UNAVAILABLE when MySQL is unreachable", async () => {
        mockExecuteImpl = async () => {
            const err = new Error("connect ECONNREFUSED 127.0.0.1:3306");
            err.code = "ECONNREFUSED";
            throw err;
        };
        const res = await request("/api/computers/lookup?serialNumber=SN-DELL-88421", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 503);
        assert.equal(res.json.code, "DATABASE_UNAVAILABLE");
    });
});

describe("POST /api/students/verify", () => {
    it("returns 400 when fullName or universityId is missing", async () => {
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({ fullName: "Abebe Girma" })
        });
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("matches student ignoring case and extra whitespace", async () => {
        mockExecuteImpl = async () => [[SAMPLE_STUDENT]];
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                fullName: "  abebe   girma ",
                universityId: "  ugr/4821/14 "
            })
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.matched, true);
        assert.equal(res.json.student.fullName, "Abebe Girma");
        assert.equal(res.json.student.studentPhoto, SAMPLE_STUDENT.profile_photo);
        assert.deepEqual(executeCalls[0].params, ["UGR/4821/14"]);
    });

    it("returns matched=false when universityId exists but fullName mismatches", async () => {
        mockExecuteImpl = async () => [[SAMPLE_STUDENT]];
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                fullName: "Wrong Name",
                universityId: "UGR/4821/14"
            })
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.matched, false);
        assert.equal(res.json.student, undefined);
    });

    it("returns matched=false when universityId does not exist", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                fullName: "Daniel Tesfaye",
                universityId: "UGR/9999/16"
            })
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.matched, false);
    });
});

describe("POST /api/computers", () => {
    it("returns 400 when required fields are missing or invalid", async () => {
        const res = await request("/api/computers", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                studentFullName: "Abebe Girma",
                universityId: "UGR/4821/14",
                brand: "D",
                model: "XPS 15",
                serialNumber: "SN-NEW-1"
            })
        });
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("returns 404 STUDENT_NOT_FOUND when student does not exist", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request("/api/computers", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                studentFullName: "Ghost Student",
                universityId: "UGR/0000/00",
                brand: "Dell",
                model: "Latitude",
                serialNumber: "SN-GHOST-1"
            })
        });
        assert.equal(res.status, 404);
        assert.equal(res.json.code, "STUDENT_NOT_FOUND");
    });

    it("returns 404 STUDENT_NOT_FOUND when student name does not match ID", async () => {
        mockExecuteImpl = async () => [[SAMPLE_STUDENT]];
        const res = await request("/api/computers", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                studentFullName: "Different Person",
                universityId: "UGR/4821/14",
                brand: "Dell",
                model: "Latitude",
                serialNumber: "SN-MISMATCH-1"
            })
        });
        assert.equal(res.status, 404);
        assert.equal(res.json.code, "STUDENT_NOT_FOUND");
    });

    it("returns 409 DUPLICATE_SERIAL when serial number already exists", async () => {
        mockExecuteImpl = async (sql) => {
            if (sql.includes("FROM students")) {
                return [[SAMPLE_STUDENT]];
            }
            const err = new Error("Duplicate entry");
            err.errno = 1062;
            throw err;
        };
        const res = await request("/api/computers", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                studentFullName: "Abebe Girma",
                universityId: "UGR/4821/14",
                brand: "Dell",
                model: "XPS 15",
                serialNumber: "sn-dell-88421"
            })
        });
        assert.equal(res.status, 409);
        assert.equal(res.json.code, "DUPLICATE_SERIAL");
    });

    it("registers a computer and normalizes serial number (supports multiple active PCs)", async () => {
        mockExecuteImpl = async (sql) => {
            if (sql.includes("FROM students")) {
                return [[SAMPLE_STUDENT]];
            }
            if (sql.startsWith("INSERT INTO computers")) {
                return [{ insertId: 42 }];
            }
            return [
                [
                    {
                        id: 42,
                        serial_number: "SN-LEN-77205",
                        brand: "Lenovo",
                        model: "ThinkPad X1 Carbon",
                        status: "ACTIVE",
                        registered_at: new Date("2026-12-25T10:00:00.000Z")
                    }
                ]
            ];
        };

        const res = await request("/api/computers", {
            method: "POST",
            headers: { Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
                studentFullName: "  abebe  girma ",
                universityId: "ugr/4821/14",
                brand: "  Lenovo ",
                model: " ThinkPad   X1 Carbon ",
                serialNumber: "  sn-len-77205  "
            })
        });

        assert.equal(res.status, 201);
        assert.equal(res.json.success, true);
        assert.equal(res.json.computer.id, 42);
        assert.equal(res.json.computer.serialNumber, "SN-LEN-77205");
        assert.equal(res.json.computer.brand, "Lenovo");
        assert.equal(res.json.computer.model, "ThinkPad X1 Carbon");
        assert.equal(res.json.computer.status, "ACTIVE");
        assert.equal(res.json.student.universityId, "UGR/4821/14");
        assert.deepEqual(executeCalls[1].params, [
            "SN-LEN-77205",
            "Lenovo",
            "ThinkPad X1 Carbon",
            1
        ]);
    });
});

describe("Additional Officer Endpoints & Error Handling", () => {
    it("GET /api/computers returns a student's registered computers with optional status filter", async () => {
        mockExecuteImpl = async (sql) => {
            if (sql.includes("FROM students")) {
                return [[SAMPLE_STUDENT]];
            }
            return [
                [
                    {
                        id: 10,
                        serial_number: "SN-DELL-88421",
                        brand: "Dell",
                        model: "XPS 15",
                        status: "ACTIVE",
                        registered_at: new Date("2026-12-20T09:00:00.000Z")
                    }
                ]
            ];
        };

        const res = await request(
            `/api/computers?universityId=${encodeURIComponent("ugr/4821/14")}&status=active`,
            { headers: { Authorization: `Bearer ${officerToken}` } }
        );
        assert.equal(res.status, 200);
        assert.equal(res.json.success, true);
        assert.equal(res.json.count, 1);
        assert.equal(res.json.computers[0].serialNumber, "SN-DELL-88421");
        assert.deepEqual(executeCalls[1].params, [1, "ACTIVE"]);
    });

    it("GET /api/computers rejects invalid status filter with 400", async () => {
        const res = await request(
            `/api/computers?universityId=${encodeURIComponent("UGR/4821/14")}&status=DELETED`,
            { headers: { Authorization: `Bearer ${officerToken}` } }
        );
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("GET /api/computers returns 404 when student does not exist", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request(
            `/api/computers?universityId=${encodeURIComponent("UGR/9999/16")}`,
            { headers: { Authorization: `Bearer ${officerToken}` } }
        );
        assert.equal(res.status, 404);
        assert.equal(res.json.code, "STUDENT_NOT_FOUND");
    });

    it("GET /api/computers/stats returns numeric counts including zero defaults", async () => {
        mockExecuteImpl = async (sql) => {
            if (sql.includes("FROM computers")) {
                return [[{ total_computers: 0, active_computers: null, inactive_computers: null }]];
            }
            return [[{ total_students: 3 }]];
        };
        const res = await request("/api/computers/stats", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 200);
        assert.deepEqual(res.json.stats, {
            totalComputers: 0,
            activeComputers: 0,
            inactiveComputers: 0,
            totalStudents: 3
        });
    });

    it("GET /api/computers/:id validates positive integer ID", async () => {
        const res = await request("/api/computers/not-a-number", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "VALIDATION_ERROR");
    });

    it("GET /api/computers/:id returns 404 when computer is missing", async () => {
        mockExecuteImpl = async () => [[]];
        const res = await request("/api/computers/999", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 404);
        assert.equal(res.json.code, "COMPUTER_NOT_FOUND");
    });

    it("GET /api/computers/:id returns computer and student details", async () => {
        mockExecuteImpl = async () => [[SAMPLE_COMPUTER_ROW]];
        const res = await request("/api/computers/10", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.active, true);
        assert.equal(res.json.computer.id, 10);
        assert.equal(res.json.student.fullName, "Abebe Girma");
        assert.deepEqual(executeCalls[0].params, [10]);
    });

    it("returns 400 INVALID_JSON on malformed JSON body", async () => {
        const res = await request("/api/students/verify", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${officerToken}`,
                "Content-Type": "application/json"
            },
            body: "{bad json"
        });
        assert.equal(res.status, 400);
        assert.equal(res.json.code, "INVALID_JSON");
    });

    it("returns 404 NOT_FOUND on unknown route", async () => {
        const res = await request("/api/does-not-exist", {
            headers: { Authorization: `Bearer ${officerToken}` }
        });
        assert.equal(res.status, 404);
        assert.equal(res.json.code, "NOT_FOUND");
    });
});
