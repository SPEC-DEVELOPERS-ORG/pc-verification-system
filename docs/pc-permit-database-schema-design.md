# Database Schema Design – Revision 3
## Digital PC Verification System

**Database:** MySQL 8.0.16+  
**Storage Engine:** InnoDB  
**Tables:** `admins`, `students`, `computers`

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

| Feature | Security Officer | Administrator |
|---|---|---|
| Login | Shared credentials | Individual credentials |
| Verify students | Yes | Yes |
| Register new computers | Yes | Yes |
| Create student records | No | No |
| Edit student records | No | No |
| Manage admin accounts | No | Yes, subject to authorization |

Student records must come from the university's existing student database, an authorized import, or another approved source. Neither officers nor administrators can create or edit student records through this application.

---

## 2. Database Tables

The database contains exactly three permanent tables:

1. `admins`
2. `students`
3. `computers`

There is no separate table for officer accounts because officers share one set of login credentials.

There is also no verification history table in this revision. Verification attempts are not saved in the database.

---

## 3. Admins Table

The `admins` table stores individual administrator accounts.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PRIMARY KEY, AUTO_INCREMENT | Unique admin identifier |
| `username` | VARCHAR(50) | NOT NULL, UNIQUE | Admin username |
| `password_hash` | VARCHAR(255) | NOT NULL | Hashed admin password |
| `full_name` | VARCHAR(100) | NOT NULL | Administrator's full name |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Indicates whether the account is active |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Account creation date |

### Rules
- Every administrator must have a unique username.
- Passwords must be hashed before storage.
- Inactive administrators cannot log in.
- Multiple administrator accounts are supported.

---

## 4. Students Table

The `students` table stores student information obtained from the university's student database or another authorized source.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PRIMARY KEY, AUTO_INCREMENT | Internal student identifier |
| `university_id` | VARCHAR(30) | NOT NULL, UNIQUE | Unique university student ID |
| `full_name` | VARCHAR(100) | NOT NULL | Student's full name |
| `department` | VARCHAR(100) | NOT NULL | Student's department |
| `academic_year` | VARCHAR(20) | NOT NULL | Student's academic year |
| `profile_photo` | VARCHAR(500) | NULL | Path or URL of the student's profile photo |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Indicates whether the student is currently active |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Record creation date |

### Rules
- Every student must have a unique university ID.
- Student records cannot be created or edited by administrators or security officers through this application.
- Student information must come from an authorized university data source.
- Student profile photos are used to identify students during computer verification.
- Inactive student records must be retained rather than deleted.
- ID card photos, issue dates, and expiry dates are not required.

---

## 5. Computers Table

The `computers` table stores information about registered computers and their associated students.

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | INT UNSIGNED | PRIMARY KEY, AUTO_INCREMENT | Unique computer record identifier |
| `serial_number` | VARCHAR(100) | NOT NULL, UNIQUE | Computer's unique serial number |
| `brand` | VARCHAR(50) | NOT NULL | Computer manufacturer or brand |
| `model` | VARCHAR(100) | NOT NULL | Computer model |
| `student_id` | INT UNSIGNED | NOT NULL, FOREIGN KEY | Student who owns the computer |
| `created_by_admin_id` | INT UNSIGNED | NULL, FOREIGN KEY | Admin who registered the computer, if applicable |
| `created_via` | ENUM('ADMIN','GATE') | NOT NULL | Indicates whether registration came from the admin dashboard or security gate |
| `status` | ENUM('ACTIVE','INACTIVE') | NOT NULL, DEFAULT 'ACTIVE' | Registration status of the computer |
| `registered_at` | TIMESTAMP | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Computer registration date |
| `active_student_id` | INT UNSIGNED | GENERATED, UNIQUE | Enforces one active computer per student |

### Special Column: `active_student_id`

This is a generated column used to enforce the one-active-computer-per-student rule.

Its logic is:

- If `status = 'ACTIVE'`, its value is `student_id`.
- If `status = 'INACTIVE'`, its value is `NULL`.

A UNIQUE constraint on this column ensures that one student cannot have two active computers at the same time. MySQL allows multiple `NULL` values in a UNIQUE index.

### Rules
- Every computer must belong to an existing student.
- Every computer must have a serial number, brand, and model.
- Serial numbers must be unique.
- A student can have multiple computer records over time.
- A student can have only one active computer at a time.
- Both administrators and security officers can register computers.
- When an administrator registers a computer, `created_via` is `ADMIN` and `created_by_admin_id` contains the authenticated admin's ID.
- When a security officer registers a computer, `created_via` is `GATE` and `created_by_admin_id` is `NULL`.
- The system must derive the registration source and administrator ID from the authenticated session, not trust values submitted by the frontend.
- Administrators can edit computer information, including
  transferring ownership to another student.
- Only active computers can have their ownership transferred.
- The new student must exist, be active, and have no other
  active computer.
- Ownership transfers must be performed inside a database
  transaction.
- Administrators can permanently delete computer records.
- Permanent deletion removes the computer record completely
  and cannot be reversed.
- Deleting a computer must not delete its associated student.

---

## 6. Relationships Between Tables

### 6.1 Admins and Computers
- One administrator can register multiple computers.
- A computer registered by an administrator references that administrator.
- A computer registered by a security officer has no admin reference.

### 6.2 Students and Computers
- One student can have multiple computer records over time.
- Each computer belongs to exactly one student.
- Only one computer belonging to a student can be active at a time.

### 6.3 Admins and Students
- There is no direct relationship between admins and students.
- Administrators cannot create or edit student records.

---

## 7. Database Relationship Diagram

```text
+------------------+
|      ADMINS      |
+------------------+
| id (PK)          |
| username         |
| password_hash    |
| full_name        |
| is_active        |
| created_at       |
+------------------+
         |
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
| created_by_admin_id (FK, NULL)
| created_via      |
| status           |
| registered_at    |
| active_student_id|
+------------------+
         |
         | 0..*
         |
         | 1
+------------------+
|     STUDENTS     |
+------------------+
| id (PK)          |
| university_id    |
| full_name        |
| department       |
| academic_year    |
| profile_photo    |
| is_active        |
| created_at       |
+------------------+
```

---

## 8. Main Business Rules

### 8.1 Student Verification
1. The user enters the student's university ID.
2. The backend checks the `students` table.
3. If the student does not exist, display **Student Not Found**.
4. If the student is inactive, registration must be rejected.
5. If the student exists and is active, display **Student Found** and allow computer information entry.

### 8.2 Computer Registration
1. The user enters the computer's brand, model, and serial number.
2. The backend checks whether the serial number already exists.
3. The backend checks whether the student already has an active computer.
4. If all checks pass, the computer is registered.
5. The system displays the student's information and registered computer details.

### 8.3 Computer Verification
1. The security officer manually enters the computer's serial number.
2. The backend validates and normalizes the serial number.
3. The backend searches the `computers` table.
4. If a matching active computer is found, the system retrieves its associated student information.
5. The system displays the student's profile photo and relevant computer information.
6. If no valid active registration is found, display an appropriate result, such as **PC Not Registered**.

Verification attempts are not stored in the database.

## Computer Management

### Computer Editing and Ownership Transfer

Administrators can update registered computer information.

They can also transfer computer ownership from one student
to another.

Before transferring ownership, the backend must:
1. Verify that the computer exists and is active.
2. Verify that the new student exists and is active.
3. Check that the new student has no other active computer.
4. Update the computer's student_id inside a transaction.

Only administrators can perform ownership transfers.

### Permanent Computer Deletion

Administrators can permanently delete registered computers.

Rules:
- Only administrators can delete computers.
- Security officers cannot delete computers.
- The system must request confirmation before deletion.
- Deleting a computer must not delete its associated student.
- Permanently deleted computers cannot be recovered.
- Deleted computers will no longer appear in verification results.

### 8.4 Student Leaving the University
When a student permanently graduates, withdraws, or otherwise leaves the university:
- Set `students.is_active = FALSE`.
- Set the student's active computer status to `INACTIVE`.
- Perform both updates in one database transaction.
- Retain the student and computer records.

Passing through a security gate does not automatically change the student's or computer's status.

---

## 9. Database Integrity and Security

The database must enforce the following:

1. Unique administrator usernames.
2. Unique student university IDs.
3. Unique computer serial numbers.
4. Valid foreign-key relationships.
5. Required computer model.
6. Only one active computer per student.
7. Consistent computer registration source and creator information.
8. Securely hashed administrator passwords.

The backend must additionally:
- Enforce role-based authorization.
- Prevent officers and administrators from creating or editing student records.
- Use prepared statements to prevent SQL injection.
- Validate all incoming data.
- Use database transactions for operations involving multiple related updates.
- Protect the shared officer password using secure backend configuration.

**MySQL compatibility:** Use MySQL 8.0.16 or later so that CHECK constraints are enforced.

---

## 10. Final Table Summary

| Table | Purpose |
|---|---|
| `admins` | Stores individual administrator accounts |
| `students` | Stores authorized university student records and profile photos |
| `computers` | Stores registered computers and their student ownership |

**Final design:** Three permanent tables, one shared backend, one MySQL database, and two frontend interfaces.

No officer account table, ID card photo column, verification history table, or gate password table is required in this revision.