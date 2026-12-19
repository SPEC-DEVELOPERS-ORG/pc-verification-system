# Digital PC Permit Verification System
## Database Schema Design — Review Draft

**Document status:** Proposed design for team review  
**Database:** MySQL 8.0.16 or newer  
**Scope:** Database structure, relationships, normalization, and integrity rules

---

## 1. Purpose

This document describes the proposed database schema for the Digital PC Permit Verification System. It is intended for team review before implementation.

The database must support:
- Administrator accounts.
- Student records.
- Computer registration and ownership.
- A shared gate password used by officers.
- A record of every computer verification attempt, including unsuccessful attempts.

## 2. Confirmed architecture decisions

1. The system supports multiple administrator accounts.
2. Gate officers use a shared gate password rather than individual officer accounts.
3. A student may have multiple computer records over time, but only one computer may be active at a time.
4. Both administrators and gate officers may register students and computers.
5. Every verification attempt must be recorded, including scans of unregistered computers and invalid input.
6. A computer must belong to exactly one student.
7. Student records are retained when a student departs; the student is marked inactive.

## 3. Tables

The proposed schema contains five tables.

| Table | Purpose |
|---|---|
| `admins` | Stores administrator account information. |
| `students` | Stores student identity and account status. |
| `computers` | Stores registered computer information and student ownership. |
| `verification_history` | Stores every verification attempt and its outcome. |
| `gate_access_config` | Stores the current shared gate password hash and the administrator who last updated it. |

### 3.1 `admins`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PK, AUTO_INCREMENT | Unique admin identifier |
| `username` | VARCHAR(50) | NOT NULL, UNIQUE | Login username |
| `password_hash` | VARCHAR(255) | NOT NULL | Secure password hash |
| `full_name` | VARCHAR(100) | NOT NULL | Administrator's name |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Whether the account is enabled |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Account creation time |

### 3.2 `students`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PK, AUTO_INCREMENT | Internal student identifier |
| `university_id` | VARCHAR(30) | NOT NULL, UNIQUE | University's student ID |
| `full_name` | VARCHAR(100) | NOT NULL | Student's full name |
| `department` | VARCHAR(100) | NOT NULL | Student's department |
| `created_by_admin_id` | INT UNSIGNED | NULL, FK → `admins.id` | Admin who registered the student, if applicable |
| `created_via` | ENUM('ADMIN','GATE') | NOT NULL | Registration channel |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Whether the student is currently active |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Record creation time |

**Creator rule:** If `created_via = 'ADMIN'`, `created_by_admin_id` must contain an admin ID. If `created_via = 'GATE'`, it must be `NULL`. This does not identify an individual gate officer because officers share credentials.

### 3.3 `computers`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PK, AUTO_INCREMENT | Unique computer record identifier |
| `serial_number` | VARCHAR(100) | NOT NULL, UNIQUE | Computer serial number |
| `brand` | VARCHAR(50) | NOT NULL | Manufacturer/brand |
| `model` | VARCHAR(100) | NULL | Computer model |
| `student_id` | INT UNSIGNED | NOT NULL, FK → `students.id` | Student who owns this computer record |
| `created_by_admin_id` | INT UNSIGNED | NULL, FK → `admins.id` | Admin who registered it, if applicable |
| `created_via` | ENUM('ADMIN','GATE') | NOT NULL | Registration channel |
| `status` | ENUM('ACTIVE','INACTIVE') | NOT NULL, DEFAULT 'ACTIVE' | Current registration status |
| `registered_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Registration time |
| `active_student_id` | INT UNSIGNED | Generated, UNIQUE | Enforces one active computer per student |

**One-active-computer rule:** `active_student_id` is a generated column. It contains `student_id` when the computer is `ACTIVE`, and `NULL` when `INACTIVE`. A unique constraint on this column prevents a student from having two active computer records. MySQL permits multiple `NULL` values in a unique index.

### 3.4 `verification_history`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | Unique verification event |
| `computer_id` | INT UNSIGNED | NULL, FK → `computers.id` | Matched computer, if one exists |
| `scanned_serial_number` | VARCHAR(100) | NOT NULL | Original serial value scanned or submitted |
| `result` | ENUM('VERIFIED','INACTIVE_COMPUTER','NOT_REGISTERED','INVALID_INPUT') | NOT NULL | Verification outcome |
| `verified_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Time of attempt |

`computer_id` is nullable because an unknown serial number or invalid input may not match a computer record. The scanned value is retained so that unsuccessful attempts can also be audited.

### 3.5 `gate_access_config`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | TINYINT UNSIGNED | PK, CHECK (`id = 1`) | Restricts the table to one current configuration row |
| `password_hash` | VARCHAR(255) | NOT NULL | Hash of the shared gate password |
| `updated_by_admin_id` | INT UNSIGNED | NOT NULL, FK → `admins.id` | Admin who last changed the password |
| `updated_at` | TIMESTAMP | NOT NULL, auto-updated | Last update time |

This table stores the **current** shared gate credential, not a full history of previous passwords. A separate history table would be needed if password-change history becomes a requirement.

---

## 4. Entity relationship diagram

```mermaid
erDiagram
    ADMINS o|--o{ STUDENTS : registers
    ADMINS o|--o{ COMPUTERS : registers
    STUDENTS ||--o{ COMPUTERS : owns
    COMPUTERS o|--o{ VERIFICATION_HISTORY : matched_in
    ADMINS ||--o{ GATE_ACCESS_CONFIG : updates

    ADMINS {
        int id PK
        varchar username UK
        varchar password_hash
        varchar full_name
        boolean is_active
        datetime created_at
    }

    STUDENTS {
        int id PK
        varchar university_id UK
        varchar full_name
        varchar department
        int created_by_admin_id FK
        enum created_via
        boolean is_active
        datetime created_at
    }

    COMPUTERS {
        int id PK
        varchar serial_number UK
        varchar brand
        varchar model
        int student_id FK
        int created_by_admin_id FK
        enum created_via
        enum status
        int active_student_id UK
        datetime registered_at
    }

    VERIFICATION_HISTORY {
        bigint id PK
        int computer_id FK
        varchar scanned_serial_number
        enum result
        datetime verified_at
    }

    GATE_ACCESS_CONFIG {
        tinyint id PK
        varchar password_hash
        int updated_by_admin_id FK
        datetime updated_at
    }
```

### Relationship explanation

- **Admins → Students:** An admin may register many students. A student may have been registered by one admin or through the gate.
- **Admins → Computers:** An admin may register many computers. A computer may have been registered by one admin or through the gate.
- **Students → Computers:** Each computer belongs to exactly one student. A student may have multiple computer records over time.
- **Computers → Verification History:** A computer may be associated with many verification attempts. A history record may match zero or one computer.
- **Admins → Gate Configuration:** The configuration row records the admin who last updated the shared gate credential.

---

## 5. Normalization

The design is intended to satisfy the first three normal forms.

### 5.1 First Normal Form (1NF)

**Rule:** Each column contains a single, atomic value, and each row can be uniquely identified.

For example, do not store several computer serial numbers in one student row. Store each computer as a separate row in `computers`, linked to its student through `student_id`.

**Design result:** The proposed tables use atomic columns and primary keys.

### 5.2 Second Normal Form (2NF)

**Rule:** The table must satisfy 1NF, and every non-key attribute must depend on the whole candidate key, not just part of a composite key.

The proposed tables use single-column primary keys. Their non-key attributes describe the entity identified by the corresponding primary key.

**Design result:** No partial dependency on a composite primary key is present.

### 5.3 Third Normal Form (3NF)

**Rule:** The table must satisfy 2NF, and non-key attributes must not depend on other non-key attributes.

For example, admin names and usernames are stored in `admins`, rather than being copied into every student or computer record. Other tables refer to the admin using `created_by_admin_id`.

**Design result:** Admin, student, computer, gate configuration, and verification data are separated according to their responsibilities.

---

## 6. Key integrity and business rules

| Business rule | How it is enforced |
|---|---|
| Each admin username is unique | UNIQUE constraint on `admins.username` |
| Each university ID is unique | UNIQUE constraint on `students.university_id` |
| Each computer serial number is unique | UNIQUE constraint on `computers.serial_number` |
| Every computer belongs to one student | NOT NULL foreign key `computers.student_id` |
| A student has at most one active computer | Generated column plus UNIQUE constraint |
| Admin/gate creator attribution is consistent | `CHECK` constraint on `created_via` and `created_by_admin_id` |
| Verification can be recorded without a computer match | Nullable `verification_history.computer_id` |
| Student records are retained after departure | Set `students.is_active = FALSE`; do not delete the student |
| Gate password is stored securely | Store a password hash, never plaintext |

### Application-level responsibilities

Some rules must also be implemented in the backend:

1. Only an active student may receive a newly registered computer.
2. When a student departs, mark the student inactive and deactivate their active computer in one database transaction.
3. Record a verification-history row for every attempt, including unsuccessful scans.
4. Only authorized admins may update the gate password.
5. Validate and normalize scanned serial-number input before checking it.
6. Handle database constraint errors, including simultaneous attempts to register two active computers for the same student.

If the database itself is unavailable, the application cannot guarantee that an attempt is written to this database. If recording during outages is required, a separate durable queue or logging mechanism would be needed.

---

## 7. MySQL implementation notes

- Minimum target: **MySQL 8.0.16 or newer**, so `CHECK` constraints are enforced.
- Use InnoDB for foreign-key and transaction support.
- Generate password hashes in the application using a suitable password-hashing algorithm.
- Use transactions for multi-step operations such as student departure and computer registration.
- The `gate_access_config` table is intended to contain one row with `id = 1`.
- Foreign keys use restrictive deletion behavior for core records so historical relationships are not casually removed.

---

## 8. Questions for team review

Please review and comment on these points before implementation:

1. Are all five tables and their responsibilities correct?
2. Are the student and computer attributes sufficient for the project?
3. Are the verification outcomes (`VERIFIED`, `INACTIVE_COMPUTER`, `NOT_REGISTERED`, `INVALID_INPUT`) sufficient?
4. Is storing only the current shared gate password configuration acceptable, or is password-change history required?
5. Are there any additional reporting or audit requirements that affect the schema?

**Proposed next step:** Review this document as a team, agree on changes, then freeze the schema and implement it in MySQL.
