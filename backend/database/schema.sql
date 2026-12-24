-- Digital PC Verification System
-- Database Schema, Revision 4 (Revision 3 with four team changes)
-- MySQL 8.0.16+ | InnoDB
-- Run on a fresh database. No existing records are deleted.
--
-- Changes from Revision 3:
--   1. A student may own several ACTIVE computers (no one-active-computer rule).
--   2. Database name matches backend/.env.example (DB_NAME=jimma_pc_verification).
--   3. students.profile_photo is required.
--   4. Registration history is not stored: computers has no created_via or
--      created_by_admin_id, so admins and computers are no longer linked.
--   5. A student who leaves the university is permanently deleted (delete the
--      student's computers first, then the student, in one transaction), so
--      students.is_active is removed.
--   6. students.academic_year stays required.

CREATE DATABASE IF NOT EXISTS jimma_pc_verification
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE jimma_pc_verification;

-- 1. Individual administrator accounts
--    (security officers share one login kept in backend config, not here)
CREATE TABLE admins (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Student records (imported from an authorized source)
CREATE TABLE students (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  university_id VARCHAR(30) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  department VARCHAR(100) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  profile_photo VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Computers: one student may own several active computers.
CREATE TABLE computers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  serial_number VARCHAR(100) NOT NULL UNIQUE,
  brand VARCHAR(50) NOT NULL,
  model VARCHAR(100) NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_computer_student (student_id),
  INDEX idx_computer_status (status),
  CONSTRAINT fk_computer_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB;

-- 4. Verify tables
SHOW TABLES;
DESCRIBE admins;
DESCRIBE students;
DESCRIBE computers;
