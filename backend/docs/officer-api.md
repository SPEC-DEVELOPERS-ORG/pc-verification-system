# Officer API Contract

All officer endpoints live on the single centralized backend (`/api/*`) and are aligned with database schema Revision 4 (`admins`, `students`, `computers`).

## Authentication & Access Control

Every endpoint below requires a valid Bearer JWT signed with `JWT_SECRET` (`HS256`):

```http
Authorization: Bearer <token>
```

Allowed roles: `officer` and active `admin`.
Officers have read-only access to `students` and may verify students, look up computers, list a student's registered computers, and register new computers.

## Endpoints

### 1. Look up computer by serial number
`GET /api/computers/lookup?serialNumber=SN-DELL-88421`

- Trims and uppercases `serialNumber` before querying.
- Rate limited (`120` requests / minute / IP).
- **200 (Found, ACTIVE)**: `{ success: true, found: true, active: true, computer, student }`
- **200 (Found, INACTIVE)**: `{ success: true, found: true, active: false, message, computer, student }`
- **200 (Not registered)**: `{ success: true, found: false, serialNumber, message }`
- **400**: `VALIDATION_ERROR` (missing or malformed serial number)

### 2. Registry summary counts
`GET /api/computers/stats`

- **200**: `{ success: true, stats: { totalComputers, activeComputers, inactiveComputers, totalStudents } }`

### 3. List computers for a student
`GET /api/computers?universityId=UGR/4821/14&status=ACTIVE`

- `universityId` is required (trimmed and uppercased).
- `status` is optional (`ACTIVE` or `INACTIVE`).
- Supports Revision 4 where a student may own multiple active computers.
- **200**: `{ success: true, student, count, computers }`
- **400**: `VALIDATION_ERROR`
- **404**: `STUDENT_NOT_FOUND`

### 4. Get computer details by ID
`GET /api/computers/:id`

- `:id` must be a positive integer.
- **200**: `{ success: true, active, computer, student }`
- **400**: `VALIDATION_ERROR`
- **404**: `COMPUTER_NOT_FOUND`

### 5. Register a new computer
`POST /api/computers`

- Rate limited (`30` requests / 15 minutes / IP).
- Re-verifies exact student `studentFullName` + `universityId` match on the server.
- Trims and uppercases `serialNumber`; allows multiple active PCs per student.
- Request body:
  ```json
  {
    "studentFullName": "Daniel Tesfaye",
    "universityId": "UGR/7712/13",
    "brand": "Lenovo",
    "model": "ThinkPad X1 Carbon",
    "serialNumber": "SN-LEN-77205"
  }
  ```
- **201**: `{ success: true, message, computer, student }`
- **400**: `VALIDATION_ERROR`
- **404**: `STUDENT_NOT_FOUND`
- **409**: `DUPLICATE_SERIAL`

### 6. Verify existing student (Stage 1 registration check)
`POST /api/students/verify`

- Rate limited (`30` requests / 5 minutes / IP).
- Requires exact match on both normalized `fullName` and `universityId`.
- Returns the same non-leaking response whether the ID is missing or the name mismatches.
- Request body:
  ```json
  {
    "fullName": "Daniel Tesfaye",
    "universityId": "UGR/7712/13"
  }
  ```
- **200 (Matched)**: `{ success: true, matched: true, student }`
- **200 (Not matched)**: `{ success: true, matched: false, message }`
- **400**: `VALIDATION_ERROR`

## Standard Error Codes

| HTTP | Code | Meaning |
| ---- | ---- | ------- |
| 400 | `VALIDATION_ERROR` | Missing or invalid query/path/body field |
| 400 | `INVALID_JSON` | Malformed JSON body |
| 401 | `AUTH_REQUIRED` | Missing or malformed Authorization header |
| 401 | `TOKEN_EXPIRED` | JWT has expired |
| 401 | `INVALID_TOKEN` | Invalid signature or unsupported role |
| 401 | `ACCOUNT_NOT_FOUND` | Admin account referenced by token no longer exists |
| 403 | `ACCOUNT_INACTIVE` | Admin account is deactivated |
| 403 | `FORBIDDEN` | Authenticated role lacks permission |
| 404 | `STUDENT_NOT_FOUND` | Student record not found or name/ID mismatch |
| 404 | `COMPUTER_NOT_FOUND` | Computer record not found |
| 404 | `NOT_FOUND` | Unknown route |
| 409 | `DUPLICATE_SERIAL` | Serial number is already registered |
| 429 | `RATE_LIMIT_EXCEEDED` | Rate limit hit |
| 503 | `DATABASE_UNAVAILABLE` | MySQL connectivity failure |
| 503 | `CONFIG_ERROR` | Missing `JWT_SECRET` |

## Frontend Alignment Note

In `frontend/js/mock-data.js`:
- `lookupComputerBySerial` already calls `GET /api/computers/lookup?serialNumber=...` and expects HTTP `200` with `{ success: true, found, computer, student }` (with `student.studentPhoto`).
- `registerComputer` already calls `POST /api/computers` and expects HTTP `201` with `{ success: true, computer, student }`.
- `verifyExistingStudent` can be switched from the local `MOCK_STUDENTS` check to `POST /api/students/verify` with the `Authorization: Bearer <token>` header.
