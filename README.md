# PC Verification System

A system to register and verify personal computers/devices, keeping records accurate and access controlled.

## Overview

The PC Verification System helps track and validate devices:

- **Device registration** — record computers/laptops and their owners.
- **Verification** — check devices against registered records (e.g., at entry/exit or inventory).
- **Records & history** — maintain logs of registrations and verifications.
- **Accounts & roles** — role-based access for users, staff, and admins.

## Status

🚧 Early development — structure and features are being defined.

## Getting Started

Setup and usage instructions will be added as the project evolves.

## Maintained by

[SPEC Developers](https://github.com/SPEC-DEVELOPERS-ORG)

## Project Structure

This project is organized as a monorepo with three applications sharing **one** centralized backend:

```
pc-verification-system/
├── backend/     # Database, auth, shared services, APIs, core business logic (single source of truth)
├── dashboard/   # Admin dashboard — own env config, administrative operations
└── frontend/    # User-facing app — user interactions and role-based access control (RBAC)
```

> **Important:** The dashboard and frontend both connect to the **same** backend. Do not create separate backends for them.

Mentors initialize each of the three applications and keep the implementation clean.
