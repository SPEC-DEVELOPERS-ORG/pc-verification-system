# Database Schema Design – Revision 4

## Digital PC Verification System

**Database:** MySQL 8.0.16+ (tested on 8.0.46)  
**Database name:** `jimma_pc_verification` (matches `backend/.env.example`)  
**Storage Engine:** InnoDB  
**Tables:** `admins`, `students`, `computers`  
**Date:** 24 December 2026  
**Status:** Proposed, awaiting team approval. Replaces Revision 3.

Revision 4 is Revision 3 with six changes.

| #   | Change from Revision 3                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A student **may own several active computers**. The one-active-computer rule and the `active_student_id` column are not used                                  |
| 2   | The database name is `jimma_pc_verification`, the name in `backend/.env.example`                                                                              |
| 3   | `students.profile_photo` is **required** (NOT NULL)                                                                                                           |
| 4   | Registration history is not stored. `computers.created_via` and `computers.created_by_admin_id` are removed, so `admins` and `computers` are no longer linked |
| 5   | A student who leaves the university is **permanently deleted** (computers first, then the student). `students.is_active` is therefore removed                 |
| 6   | `students.academic_year` stays **required**, as in Revision 3                                                                                                 |

---

## 1. System Overview

The Digital PC Verification System manages university student information and registered computers. It allows authorized security officers and administrators to verify computers and register new computers for existing students.

The system uses:

- One shared backend API.
- One MySQL database.
- Two frontend interfaces: Security Officer and Admin Dashboard.

### 1.1 Authentication

**Security Officers**

- All security officers use one shared username and password.
- The backend verifies these shared credentials.
- Officer credentials are not stored in the MySQL database.
- The shared password should be stored securely as a hash in backend environment configuration.

**Administrators**

- Each administrator has an individual username and password.
- Admin accounts are stored in the `admins` table.
- Passwords must be stored as secure hashes, never as plaintext.

### 1.2 Permissions

| Feature                            | Security Officer   | Administrator                 |
| ---------------------------------- | ------------------ | ----------------------------- |
| Login                              | Shared credentials | Individual credentials        |
| Verify students and computers      | Yes                | Yes                           |
| Register new computers             | Yes                | Yes                           |
| Edit computers, transfer ownership | No                 | Yes                           |
| Permanently delete computers       | No                 | Yes                           |
| Create or edit student records     | No                 | No                            |
| Manage admin accounts              | No                 | Yes, subject to authorization |

Student records must come from the university's existing student database, an authorized import, or another approved source. Neither officers nor administrators can create or edit student records through this application.

---

## 2. Database Tables

The database contains exactly three permanent tables: `admins`, `students` and `computers`.

There is no table for officer accounts, no verification history table, and no registration log. Verification attempts and registration history are not saved.

---

## 3. Admins Table

| Column          | Data Type    | Constraints                         | Description                   |
| --------------- | ------------ | ----------------------------------- | ----------------------------- |
| `id`            | INT UNSIGNED | PRIMARY KEY, AUTO_INCREMENT         | Unique admin identifier       |
| `username`      | VARCHAR(50)  | NOT NULL, UNIQUE                    | Admin username                |
| `password_hash` | VARCHAR(255) | NOT NULL                            | Hashed admin password         |
| `full_name`     | VARCHAR(100) | NOT NULL                            | Administrator's full name     |
| `is_active`     | BOOLEAN      | NOT NULL, DEFAULT TRUE              | Whether the account is active |
| `created_at`    | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Account creation date         |

Rules: unique usernames, hashed passwords, inactive administrators cannot log in, multiple administrators are supported. This table has no links to the others.

---

## 4. Students Table

| Column          | Data Type    | Constraints                         | Description                                |
| --------------- | ------------ | ----------------------------------- | ------------------------------------------ |
| `id`            | INT UNSIGNED | PRIMARY KEY, AUTO_INCREMENT         | Internal student identifier                |
| `university_id` | VARCHAR(30)  | NOT NULL, UNIQUE                    | Unique university student ID               |
| `full_name`     | VARCHAR(100) | NOT NULL                            | Student's full name                        |
| `department`    | VARCHAR(100) | NOT NULL                            | Student's department                       |
| `academic_year` | VARCHAR(20)  | NOT NULL                            | Student's academic year                    |
| `profile_photo` | VARCHAR(500) | **NOT NULL**                        | Path or URL of the student's profile photo |
| `created_at`    | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Record creation date                       |

Rules:

- Every student has a unique university ID, an academic year and a profile photo.
- A student who leaves the university is permanently deleted (see 7.5), so there is no inactive student.
- The photo is used to identify the student during computer verification.
- Student records cannot be created or edited through this application. They come from an authorized university source, so the import must supply a photo for every student.
- ID card photos, issue dates and expiry dates are not required.

---

## 5. Computers Table

| Column          | Data Type                 | Constraints                            | Description                       |
| --------------- | ------------------------- | -------------------------------------- | --------------------------------- |
| `id`            | INT UNSIGNED              | PRIMARY KEY, AUTO_INCREMENT            | Unique computer record identifier |
| `serial_number` | VARCHAR(100)              | NOT NULL, UNIQUE                       | Computer's unique serial number   |
| `brand`         | VARCHAR(50)               | NOT NULL                               | Manufacturer or brand             |
| `model`         | VARCHAR(100)              | NOT NULL                               | Computer model                    |
| `student_id`    | INT UNSIGNED              | NOT NULL, FOREIGN KEY to `students.id` | Student who owns the computer     |
| `status`        | ENUM('ACTIVE','INACTIVE') | NOT NULL, DEFAULT 'ACTIVE'             | Registration status               |
| `registered_at` | TIMESTAMP                 | NOT NULL, DEFAULT CURRENT_TIMESTAMP    | Registration date                 |

Foreign key: `ON DELETE RESTRICT`, `ON UPDATE RESTRICT`.

Rules:

- Every computer belongs to one existing student, and has a serial number, brand and model.
- Serial numbers are unique (compared without regard to case).
- A student can own **several** computers, **including several active ones**.
- Both administrators and security officers can register computers. The database does not record who registered a computer.
- Administrators can edit computers, including transferring ownership. Only active computers can be transferred, and the new student must exist.
- Ownership transfers are done inside a database transaction.
- Administrators can permanently delete computer records. Deletion cannot be reversed and does not delete the student.

---

## 6. Relationships

- One student can own many computers. Each computer belongs to exactly one student.
- `admins` is separate. No table points to it, and administrators have no relationship with students or computers.

```text
+------------------+            +------------------+
|      ADMINS      |            |     STUDENTS     |
| (no links)       |            +------------------+
+------------------+            | id (PK)          |
                                | university_id    |
                                | full_name        |
                                | department       |
                                | academic_year    |
                                | profile_photo    |
                                | created_at       |
                                +------------------+
                                         | 1
                                         |
                                         | 0..*
                                +------------------+
                                |    COMPUTERS     |
                                +------------------+
                                | id (PK)          |
                                | serial_number    |
                                | brand            |
                                | model            |
                                | student_id (FK)  |
                                | status           |
                                | registered_at    |
                                +------------------+
```

---

## 7. Main Business Rules

### 7.1 Student verification

1. The user enters the student's university ID.
2. The backend checks the `students` table.
3. If the student does not exist, show **Student Not Found**.
4. If the student exists, show **Student Found** and allow computer information entry.

### 7.2 Computer registration

1. The user enters brand, model and serial number.
2. The backend checks that the serial number does not already exist.
3. If it passes, the computer is registered as `ACTIVE`.
4. The system shows the student's information and the registered computer.

### 7.3 Computer verification

1. The security officer manually enters the computer's serial number.
2. The backend trims and validates it.
3. The backend searches `computers` with an **exact match**, using a prepared statement.
4. If an active computer is found, the system retrieves its student and shows the student's profile photo and the computer's information.
5. If no valid active registration is found, show a result such as **PC Not Registered**.

Verification attempts are not stored.

### 7.4 Transfer and deletion (administrators only)

- **Transfer:** check that the computer exists and is active, that the new student exists, then update `student_id` in a transaction.
- **Delete:** require confirmation. The record is removed permanently and no longer appears in verification results.

### 7.5 Student leaving the university

When a student graduates, withdraws or otherwise leaves the university, the student's information is **permanently deleted**:

1. In one transaction, delete the student's computers, then delete the student. (The foreign key is `RESTRICT`, so the student cannot be deleted while computers remain.)
2. Afterwards the backend deletes the stored photo file, because `profile_photo` holds only its path.
3. Deleted data cannot be recovered.

Passing through the gate never changes or deletes anything.

---

## 8. Database Integrity and Security

**Enforced by the database:** unique admin usernames, university IDs and serial numbers; valid student for every computer; required academic year, model and photo; no deleting a student who still owns computers.

**The backend must also:**

- Enforce role-based authorization.
- Prevent officers and administrators from creating or editing students.
- Reject an **empty** serial number and an **empty** photo path (the database accepts an empty string), and trim the serial before saving or searching.
- Use prepared statements and validate all incoming data.
- Use a transaction for ownership transfer and for deleting a leaving student, and delete the photo file afterwards.
- Never send `created_via` or `created_by_admin_id`; those columns no longer exist.
- Protect the shared officer password in secure backend configuration.

| MySQL error | Cause                                              | Message to show                        |
| ----------- | -------------------------------------------------- | -------------------------------------- |
| 1062        | duplicate serial number, username or university ID | Already registered or already exists   |
| 1048 / 1364 | missing model or photo                             | Required field is missing              |
| 1451        | deleting a student who owns computers              | Delete or transfer the computers first |
| 1452        | unknown student                                    | Student not found                      |

---

## 9. Test Results

`schema.sql` ran without errors on MySQL 8.0.46 with fake data. Results:

- Student without a photo (empty value or not given): rejected.
- Duplicate university ID, duplicate serial (also by case), missing model, unknown student: rejected.
- Three active computers for one student: accepted.
- Deleting a student who owns computers: rejected.
- The old `created_via` column: no longer exists.
- Verify query and ownership transfer: work.
- Deleting a leaving student: refused while computers exist; deleting the computers and then the student in one transaction works.
- **Accepted, so the backend must prevent it:** an empty photo path.

---

## 10. Open Points

1. **Fenet's `schema.sql` (PR #15)** still has `users`, text IDs and `registered_by_user_id`. It must be replaced by this `schema.sql`.
2. **`docs/data-model.md`** on `staging` is an old draft that contradicts this design. Delete it.
3. **Architecture document, AT-04 and Abenezar's A3 check** assume one active computer per student and must be updated.
4. **`.env.example`** on `staging` still says `DB_NAME=pc_verification`. It becomes `jimma_pc_verification` when PR #15 merges. Make sure they agree.
5. **`OFFICER_PASSWORD_HASH`** in PR #15's `.env.example` matches this design (shared officer login) and should stay.
6. **Who deletes a leaving student?** Students are not edited in the application, so the team must decide whether this is an admin action in the dashboard or a university maintenance process.
7. **`computers.status`.** Nothing changes a computer to `INACTIVE` any more except an administrator editing it. If the team never uses `INACTIVE`, the column can be dropped later.

---

## 11. Final Table Summary

| Table       | Purpose                                                           |
| ----------- | ----------------------------------------------------------------- |
| `admins`    | Individual administrator accounts                                 |
| `students`  | Authorized university student records and required profile photos |
| `computers` | Registered computers and their student ownership                  |

**Final design:** three permanent tables, one shared backend, one MySQL database, and two frontend interfaces.
