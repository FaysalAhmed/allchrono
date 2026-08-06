# AllChrono — User Guide

## Overview
AllChrono is an example marketplace for watches. This guide explains how to run the project using Docker, access the frontend and backend, use demo accounts, run tests, and troubleshoot common issues.

## Prerequisites
- Docker & Docker Compose installed and running
- Ports 3000 (frontend), 3001 (backend) and 5432 (Postgres) available

## Start the app (Docker)
From the repository root:

```bash
# Build images and start containers in detached mode
docker compose up --build -d

# Show running containers
docker compose ps
```

Services and default ports:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Postgres: localhost:5432

## Seed demo data
The repository includes a seed script that inserts demo users, watches, passport ledger entries, and sample trades.

```bash
# Run seed inside the backend container
docker compose exec backend npm run seed
```

Demo credentials (seeded):
- seller@allchrono.test / password123
- buyer@allchrono.test / password123
- auth@allchrono.test / password123

## Database and migrations
The project uses Prisma + Postgres. Migrations are in `backend/prisma/migrations`.

To apply migrations (inside the backend container):

```bash
docker compose exec backend npx prisma migrate deploy
```

If the Prisma schema and the running DB differ (P2022/P2011 errors during seed), ensure migrations were applied and regenerate the Prisma client:

```bash
docker compose exec backend npx prisma generate
```

## Running tests
Backend unit and e2e test commands are available in the backend package.json. Run them inside the backend container:

```bash
docker compose exec backend npm run test        # unit tests
docker compose exec backend npm run test:e2e   # e2e tests
```

Frontend tests:

```bash
docker compose exec frontend npm test
```

## Logs and debugging
Tail logs for all services:

```bash
docker compose logs -f
```

Tail logs for a single service (e.g., backend):

```bash
docker compose logs -f backend
```

Common issues and fixes
- Migration/schema mismatch (Prisma errors like "column does not exist"):
  1. Run `npx prisma migrate deploy` inside backend.
  2. If DB schema was manually changed, adjust the DB or the Prisma schema and create a proper migration.
  3. Run `npx prisma generate` and re-run the seed.

- Seed failing due to NOT NULL constraints: check the DB columns (psql) and apply missing columns or allow nullable values briefly, run seed, then restore constraints. Example commands (Postgres container):

```bash
# Inspect columns
docker compose exec postgres psql -U allchrono -d allchrono -c "SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name='users';"
```

- If a container fails to start, inspect container logs: `docker compose logs <service>` and `docker compose ps` for status.

## Accessing the database directly
Connect from host (if allowed):

- Host/Port: localhost:5432
- DB: allchrono
- User: allchrono
- Password: allchrono

Or use psql inside the Postgres container:

```bash
docker compose exec postgres psql -U allchrono -d allchrono
```

## Developer notes
- Backend: `backend/` (NestJS + Prisma)
- Frontend: `frontend/` (Next.js App Router)
- Use `docker compose exec <service> <command>` to run commands inside containers.

## Stopping the app

```bash
# Stop and remove containers (keeps images)
docker compose down

# Stop and remove containers, networks, volumes (use with caution)
docker compose down -v
```

## Contributing & Support
If you encounter problems not covered here, open an issue in the repository with logs and reproduction steps.

---

This file was generated to help users run and test the AllChrono demo locally using Docker.

## API Reference (short)
Base URL: http://localhost:3001

Authentication
- POST /auth/login
  - Body: { "email": "user@example.com", "password": "password" }
  - Response: { "accessToken": "<jwt>" }
- GET /auth/me
  - Header: Authorization: Bearer <token>
  - Response: current user object

Watches
- GET /watches
  - Query: pagination/filter params
  - Public: lists watches
- GET /watches/:id
  - Public: watch detail including passportId
- POST /watches
  - Roles: SELLER, ADMIN
  - Body: create watch payload (brand, model, serialNumber, askingPrice, photos...)

Trades (escrow & lifecycle)
- POST /trades
  - Roles: BUYER, ADMIN
  - Body: { watchId, ... }
- GET /trades
  - Authenticated: lists trades visible to current user
- GET /trades/:id
  - Authenticated: trade detail
- POST /trades/:id/submit-for-auth
  - Roles: SELLER, ADMIN
- POST /trades/:id/authentication-verdict
  - Roles: AUTHENTICATOR, ADMIN
  - Body: { verdict, notes }
- POST /trades/:id/fund-escrow
  - Roles: BUYER, ADMIN
  - Header: idempotency-key (recommended)
  - Body: { amount }
- POST /trades/:id/mark-shipped
  - Roles: SELLER, ADMIN
- POST /trades/:id/mark-delivered
  - Roles: ADMIN
- POST /trades/:id/release
  - Roles: BUYER, ADMIN
- POST /trades/:id/dispute
  - Roles: BUYER, ADMIN

Passport ledger
- GET /passport/by-serial/:serial
  - Public: returns passport ledger entries and verification status (verified: boolean)

Auth notes
- Use the JWT returned by /auth/login in Authorization header for protected endpoints.
- Roles determine allowed actions (SELLER, BUYER, AUTHENTICATOR, ADMIN).

Example curl (login):
```bash
curl -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" -d '{"email":"seller@allchrono.test","password":"password123"}'
```

## UI Walkthrough
The frontend (http://localhost:3000) provides the primary user surfaces.

Home / Catalogue
- Public listing of watches with search and pagination. Click a card to open the Watch Detail page.

Watch Detail (public)
- Shows photos, brand, model, asking price, passport summary and ledger verification. "Buy" button is available for authenticated buyers.

Authentication / Login
- Use the demo credentials seeded by the backend (see "Seed demo data"). After login, the UI shows role-aware menus (Buyer / Seller / Authenticator).

Buyer Checkout
1. From a watch detail, click Buy to create a trade (DRAFT).
2. Confirm checkout details; on success trade appears in buyer's Trades list.
3. Fund escrow: the buyer clicks Fund Escrow (idempotency-key used client-side to avoid duplicate charges).
4. Once funded, seller receives actions to ship.

Seller Console
- Dashboard lists seller's watches and trades. Seller can create listings (multi-step form) and, for funded trades, mark as Shipped with a tracking number.

Authenticator Console
- Authenticator users see trades submitted for auth and can record an authentication verdict (PASS/FAIL) with notes and photo hashes.

Trade Detail
- Shows state machine timeline (DRAFT → PENDING_AUTH → AUTH_PASSED → ESCROW_FUNDED → SHIPPED → DELIVERED → RELEASED). Actions are shown depending on role and state.
- Seller sees net payout and commission calculation (7%). Buyer and Seller have different projections and do not see each other's payment details.

Common UI tips
- Use browser devtools network tab to inspect API calls and JWT headers.
- If UI shows stale state after seed/migration changes, hard-refresh (Ctrl+Shift+R) or restart frontend container.

---

If you'd like a full API OpenAPI spec or screenshots for the UI walkthrough, say which one and it will be added.