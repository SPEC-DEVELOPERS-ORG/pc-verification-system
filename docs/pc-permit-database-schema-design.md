# Digital PC Permit Verification System
## Database Schema Design: Revision 2 (three tables)

**Document status:** Revised after team review; proposed for team approval
**Database:** MySQL 8.0.16 or newer
**Scope:** Database structure, relationships, normalization, and integrity rules

### Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Review draft | Five tables: `admins`, `students`, `computers`, `verification_history`, `gate_access_config` |
| 2 | 22 December 2026 | Reduced to three tables after team review, to simplify the design. `verification_history` and `gate_access_config` were removed. See section 9. |

---

## 1. Purpose

This document describes the proposed database schema for the Digital PC Permit Verification System. It is intended for team review before implementation.

The database must support:
- Administrator accounts.
- Student records.
- Computer registration and ownership.

The database does **not** store, in this revision:
- Verification attempts (scans are looked up but not recorded).
- The shared gate password used by officers (see section 6, application-level responsibilities).

## 2. Architecture decisions

1. The system supports multiple administrator accounts.
2. Gate officers use a shared gate password rather than individual officer accounts. The database does not store this password in this revision.
3. A student may have multiple computer records over time, but only one computer may be active at a time.
4. Both administrators and gate officers may register students and computers.
5. A computer must belong to exactly one student.
6. When a student permanently leaves the university (for example, graduates or withdraws), the student record is kept and the student is marked inactive. Passing the gate with a computer does not change any status.
7. Verification attempts are **not** recorded in the database in this revision (decision after team review, to simplify the design).

## 3. Tables

The proposed schema contains three tables.

| Table | Purpose |
|---|---|
| `admins` | Stores administrator account information. |
| `students` | Stores student identity and account status. |
| `computers` | Stores registered computer information and student ownership. |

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
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Whether the student is still at the university (FALSE after leaving for good) |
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
| `status` | ENUM('ACTIVE','INACTIVE') | NOT NULL, DEFAULT 'ACTIVE' | Registration validity: INACTIVE means replaced or the owner left. It is not an on/off-campus flag |
| `registered_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Registration time |
| `active_student_id` | INT UNSIGNED | Generated, UNIQUE | Enforces one active computer per student |

**One-active-computer rule:** `active_student_id` is a generated column. It contains `student_id` when the computer is `ACTIVE`, and `NULL` when `INACTIVE`. A unique constraint on this column prevents a student from having two active computer records. MySQL permits multiple `NULL` values in a unique index.

**Creator rule:** the same rule as for students applies to `created_via` and `created_by_admin_id`.

---

## 4. Entity relationship diagram

```mermaid
erDiagram
    ADMINS o|--o{ STUDENTS : registers
    ADMINS o|--o{ COMPUTERS : registers
    STUDENTS ||--o{ COMPUTERS : owns

    ADMINS {
        int id PK
        varchar username UK
        varchar password_hash
        varchar full_name
        boolean is_active
        timestamp created_at
    }

    STUDENTS {
        int id PK
        varchar university_id UK
        varchar full_name
        varchar department
        int created_by_admin_id FK
        enum created_via
        boolean is_active
        timestamp created_at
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
        timestamp registered_at
    }
```

### Relationship explanation

- **Admins → Students:** An admin may register many students. A student may have been registered by one admin or through the gate.
- **Admins → Computers:** An admin may register many computers. A computer may have been registered by one admin or through the gate.
- **Students → Computers:** Each computer belongs to exactly one student. A student may have multiple computer records over time, but only one active.

---

## 5. Normalization

The design is intended to satisfy the first three normal forms.

### 5.1 First Normal Form (1NF)

**Rule:** Each column contains a single, atomic value, and each row can be uniquely identified.

For example, several computer serial numbers are not stored in one student row. Each computer is a separate row in `computers`, linked to its student through `student_id`.

**Design result:** The proposed tables use atomic columns and primary keys.

### 5.2 Second Normal Form (2NF)

**Rule:** The table must satisfy 1NF, and every non-key attribute must depend on the whole candidate key, not just part of a composite key.

The proposed tables use single-column primary keys. Their non-key attributes describe the entity identified by the corresponding primary key.

**Design result:** No partial dependency on a composite primary key is present.

### 5.3 Third Normal Form (3NF)

**Rule:** The table must satisfy 2NF, and non-key attributes must not depend on other non-key attributes.

For example, admin names and usernames are stored in `admins` rather than being copied into every student or computer record. Other tables refer to the admin using `created_by_admin_id`. Student details are stored in `students` rather than being copied into every computer record.

**Design result:** Admin, student, and computer data are separated according to their responsibilities.

---

## 6. Key integrity and business rules

| Business rule | How it is enforced |
|---|---|
| Each admin username is unique | UNIQUE constraint on `admins.username` |
| Each university ID is unique | UNIQUE constraint on `students.university_id` |
| Each computer serial number is unique | UNIQUE constraint on `computers.serial_number` |
| Every computer belongs to one student | NOT NULL foreign key `computers.student_id` |
| A student has at most one active computer | Generated column plus UNIQUE constraint |
| Admin/gate creator attribution is consistent | `CHECK` constraint on `created_via` and `created_by_admin_id` (both `students` and `computers`) |
| Student records are retained when a student permanently leaves the university | Set `students.is_active = FALSE`; do not delete the student |
| Admin passwords are stored securely | Store a password hash, never plaintext |

### Application-level responsibilities

Some rules must also be implemented in the backend:

1. Only an active student may receive a newly registered computer.
2. When a student permanently leaves the university, mark the student inactive and deactivate their active computer in one database transaction. Passing the gate does not trigger this.
3. Validate and normalize scanned serial-number input before looking it up. A scan is answered by looking up `computers.serial_number` and the owning student; the outcome is returned to the screen but **not stored**.
4. Handle database constraint errors, including simultaneous attempts to register two active computers for the same student.
5. **Shared gate password (not in the database):** the database no longer has a place for it, so the backend must hold and check it. It must never be stored in plaintext or committed to the repository, and how it is stored and changed must be agreed with the backend developer (for example, a hash kept in protected environment configuration). This is an open point in section 8.

---

## 7. MySQL implementation notes

- Minimum target: **MySQL 8.0.16 or newer**, so `CHECK` constraints are enforced.
- Use InnoDB for foreign-key and transaction support.
- Generate password hashes in the application using a suitable password-hashing algorithm.
- Use transactions for multi-step operations such as a student leaving the university and computer registration.
- Foreign keys use restrictive deletion behavior for core records so historical relationships are not casually removed. Computers are made inactive, not deleted.

---

## 8. Questions for team review

Please review and comment on these points before implementation:

1. Are the three tables and their responsibilities correct?
2. Are the student and computer attributes sufficient for the project?
3. **Where will the shared gate password be stored and checked, and who can change it?** (The database no longer holds it.)
4. Is it acceptable that verification attempts, including failed scans, are not recorded anywhere?
5. Are there any audit or reporting requirements that would need a table to be added back?

**Proposed next step:** Review this document as a team, agree on changes, then freeze the schema and implement it in MySQL.

---

## 9. Changes in revision 2

| Removed | What it did | Effect of removing it | Who needs to know |
|---|---|---|---|
| `verification_history` | Recorded every scan with its outcome | No audit trail of scans. The earlier requirement "every verification attempt must be recorded" is no longer met by the database | Backend developer (the verification endpoint writes nothing), tester (no test may expect a history row) |
| `gate_access_config` | Stored the shared gate password hash and who last changed it | The database cannot store or change the gate password. It must live in the backend | Backend developer (login design), whoever manages the gate password |

**Not affected:** `admins`, `students`, `computers`, the one-active-computer rule, the creator rules, and the rule for students who leave the university.

**If needed later:** either table can be added back through an approved schema change, recorded in this section.