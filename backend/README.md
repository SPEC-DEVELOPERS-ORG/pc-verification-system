# PC Verification System — Backend

The **single, centralized backend** for PC Verification System. Both the [dashboard](../dashboard) and [frontend](../frontend) connect to this same backend — do not create separate backends for them.

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in the required values:
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (`jimma_pc_verification`)
   - `JWT_SECRET` (strong random secret)
   - `OFFICER_PASSWORD_HASH` (generate with `npm run hash-password -- "<password>"`)
   - `ADMIN_SETUP_SECRET` (one-time secret for bootstrapping the first admin)
3. Load [database/schema.sql](database/schema.sql) into MySQL 8.0.16+.
4. Start the server:
   ```bash
   npm run dev
   ```
5. Bootstrap the first administrator account (when `admins` is empty):
   `POST /api/auth/setup-admin` with header `X-Setup-Secret: <ADMIN_SETUP_SECRET>` and JSON body `{ "fullName": "...", "username": "...", "password": "..." }`.

## API Documentation (Swagger)

When the server is running:
- Interactive Swagger UI: `http://localhost:5000/api/docs`
- OpenAPI 3.0 JSON spec: `http://localhost:5000/api/docs.json`

## Endpoints

### Health
- `GET /api/health` — Public server health check.

### Authentication (`/api/auth`)
- `POST /api/auth/login` — Unified sign-in for shared security officer (`OFFICER_USERNAME` / `OFFICER_PASSWORD_HASH`) and individual admins (`admins` table). Rate limited.
- `POST /api/auth/setup-admin` — Bootstraps the first admin account using `X-Setup-Secret` (disabled once any admin exists). Rate limited.
- `GET /api/auth/me` — Returns current authenticated user profile (verifies admin is still active in DB).
- `POST /api/auth/logout` — Acknowledges sign-out for authenticated user (stateless JWT).

## Auth Middlewares

Reusable middlewares exported from `src/middlewares/authMiddleware.js`:
- `authenticate` — Verifies Bearer JWT (`HS256`) and checks admin `is_active` status in DB.
- `requireRole(...roles)` / `requireAdmin` / `requireOfficerOrAdmin` — Role-based authorization guards for future routes.

## Testing

```bash
npm test
```

## Environment

Uses its own `.env` (see `.env.example`). Keep secrets out of version control.
