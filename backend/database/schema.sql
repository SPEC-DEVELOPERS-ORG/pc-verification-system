-- ============================================================================
-- Jimma University Digital PC Verification System
-- Shared Application Database Schema (MySQL 8+)
--
-- Used by BOTH:
--   1. Security Officer Frontend
--   2. Admin Dashboard Frontend
-- ============================================================================

CREATE DATABASE IF NOT EXISTS jimma_pc_verification
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE jimma_pc_verification;

-- ----------------------------------------------------------------------------
-- 1. Users Table (Security Officers & Administrators)
-- Each active account signs in with a username and password.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(80) UNIQUE NULL,
  email VARCHAR(160) UNIQUE NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('officer', 'admin') NOT NULL DEFAULT 'officer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. Mock Student Records Table (Demo substitute until University SIS integration)
-- Separate from users so officer accounts and student identities never mix.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(36) PRIMARY KEY,
  university_id VARCHAR(64) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  department VARCHAR(150) NOT NULL,
  academic_year VARCHAR(80) NULL,
  photo_url VARCHAR(255) NULL,
  sis_external_ref VARCHAR(120) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. Registered Computers Table (Future PC Registration & Serial Verification)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS computers (
  id VARCHAR(36) PRIMARY KEY,
  serial_number VARCHAR(120) NOT NULL UNIQUE,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(120) NOT NULL,
  student_id VARCHAR(36) NOT NULL,
  registered_by_user_id VARCHAR(36) NOT NULL,
  registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_computers_student
    FOREIGN KEY (student_id) REFERENCES students(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_computers_registered_by_user
    FOREIGN KEY (registered_by_user_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
