# Data Model

Owner: Tolera (database design)
Status: Draft, step 1 of the database work

## 1. Scope
This document describes the MySQL database of the Digital PC Permit
Verification System: its tables, rules, and design decisions.
Source: System Design & Architecture v1.0 (04 December 2026), section 7.

## 2. Design decisions

| # | Decision | Choice | Status | Reason |
|---|----------|--------|--------|--------|
| 1 | Database engine | MySQL | Proposed (stack decision pending) | Named in the architecture document |
| 2 | MySQL version | (fill in from `mysql --version`) | | Rules below need generated columns and CHECK constraints (8.0.16+) |
| 3 | Character set | utf8mb4 | Proposed | Stores any name correctly |
| 4 | Naming | snake_case, singular table names | Proposed | Matches the ER diagram |
| 5 | Table for the USER entity | user_account | Proposed | Avoids clashes with reserved words and MySQL's own user table |
| 6 | Primary keys | `<table>_id`, INT AUTO_INCREMENT | From the ER diagram | |
| 7 | Times | Stored in UTC | Proposed | One clock for every machine |
| 8 | Status values | ENUM with fixed lists | Proposed | Invalid values are rejected by the database |
| 9 | Deleting data | No hard deletes; use an inactive status | Proposed | History is kept; retention policy is still open |
| 10 | One active PC per student | Enforced by the database | From the architecture document (ADR-04) | Must be confirmed with the university |
| 11 | Serial number form | Trimmed and uppercased before storing | Proposed, agree with backend | Prevents "abc123 " and "ABC123" becoming two PCs |
| 12 | Student records | Entered by authorized staff; no university system link at first | From the architecture document | |
| 13 | Verification records | Table exists; saving them is optional until the policy is approved | From the architecture document (FR-21) | |
| 14 | Test data | Fake data only | From the architecture document | No real student data |

## 3. Open questions
- Is the stack decision final (MySQL, and which database tool)?
- Where do database files live in the backend folder?
- Who agrees the serial number rule with the backend?
- Who provides the shared development database, if one is needed?
- Retention rules for student and verification data (university policy, unknown).