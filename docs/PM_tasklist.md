# Product Manager (PM) Tasklist & Release Roadmap — AllChrono

## Overview
This document outlines the Product Management execution plan, release roadmap, PR integration order, quality assurance checklist, and final deliverable audit for the **AllChrono Take-Home Project**.

---

## 0. Current Status (2026-08-06)

- **Issues:** 10 closed / 9 open.
- **Backend:** Complete NestJS + Prisma + Postgres on `develop` — watches, trading, passport, identity, authentication, escrow, prisma modules with migrations, seed script, and unit specs.
- **Frontend:** Next.js 14 App Router scaffold + Seller Console merged; Buyer Checkout partially started (pages exist, SEO/idempotency pending).
- **Infra:** `docker-compose.yml` present; **README.md** missing.
- **Remaining work:** #7 Escrow, #8 Frontend scaffold, #11 Buyer Checkout, #13 Integration/E2E tests, #14 Docker+README, #15 Seller Console (mostly done), #30 QA sign-off, #32 DB optimization.

---

## 1. Priority 1 — PR Integration & Branch Merging Order

To avoid merge conflicts, schema mismatches, and broken builds, PRs must be reviewed and merged into `develop` in the following strict technical dependency sequence:

```
[1. #9 Database Schema] ──► [2. #6 Passport Module] ──► [3. #10 Auth Module]
                                                               │
[6. #13 E2E Tests] ◄── [5. #11 Buyer Surface] ◄── [4. #7 Escrow Module]
         │
         ▼
[7. #14 Docker & README]
```

- [x] **Step 1: Issue #9 — Database Schema (`feature/9-database-schema`)** — ✅ merged & closed
  - Verify Prisma schema models (`Watch`, `Passport`, `Trade`, `LedgerEntry`, `User`, `AuthenticationReport`).
  - Verify idempotent seed script and initial migrations.
- [x] **Step 2: Issue #6 — Passport Module (`feature/6-passport-module`)** — ✅ merged & closed
  - Verify SHA-256 canonical JSON hash chain implementation.
  - Verify `GET /passport/by-serial/:serial` returning `verified: boolean`.
- [x] **Step 3: Issue #10 — Authentication Module (`feature/10-authentication-module`)** — ✅ merged & closed
  - Verify admin verdict stub endpoint (`POST /trades/:id/authentication-verdict`).
- [ ] **Step 4: Issue #7 — Escrow & Trading Module (`feature/7-escrow-module`)** — ⏳ in progress
  - Verify `POST /trades/:id/fund-escrow` with `Idempotency-Key` header.
  - Verify payout isolation invariant (seller credited strictly via `RELEASED`).
  - Verify 7% commission calculation (`Gross * 0.93`).
  - Note: endpoints live in `trading.controller.ts`; `EscrowModule` is still an empty stub.
- [ ] **Step 5: Issue #11 — Buyer Checkout Surface (`feature/11-buyer-checkout`)** — ⏳ partial
  - Verify SEO tags, canonical URL, OpenGraph, JSON-LD structured data.
  - Verify client-side checkout idempotency key generation.
  - Verify public watch detail page with passport history display.
  - Note: `/checkout/[tradeId]` and `/watches/[id]` pages exist on `develop`.
- [ ] **Step 6: Issue #13 — Integration & E2E Tests (`feature/13-integration-tests`)** — ⏳ not started
  - Verify Supertest lifecycle tests (happy path + unhappy paths).
  - Verify test case for hash tampering (`verified: false` without 500 error).
  - Note: only unit specs merged so far; no integration/E2E suite.
- [ ] **Step 7: Issue #14 — Infrastructure & Docs (`feature/14-docker-compose-readme`)** — ⏳ partial
  - Verify single-command `docker-compose up` setup.
  - Note: `docker-compose.yml` present; `README.md` missing.

---

## 2. Priority 2 — Issue #30 Sign-off (Verification & QA Checklist)

Track and obtain sign-off on **[Issue #30](https://github.com/FaysalAhmed/allchrono/issues/30)** for critical domain edge cases:

- [ ] **Idempotency Collision (HTTP 409):** Same key + different body returns `409 Conflict`.
- [ ] **Idempotency Replay (HTTP 200/201):** Same key + same body returns cached result.
- [ ] **Tamper Resilience:** Corrupted `prev_hash` row in passport ledger returns `verified: false` without throwing exceptions.
- [ ] **Watch Locking Invariant:** Max 1 non-terminal trade per watch at any given time.
- [ ] **Seller Payout Invariant:** Funds flow to seller balance strictly via `RELEASED` state.
- [ ] **Data Masking / Role Projections:** Buyer and seller projections hide payment instrument details from each other.

---

## 3. Priority 3 — Draft Walkthrough & Demo Script

Prepare the 1-page written summary or 5-minute Loom video deliverable required by the submission guidelines. ✅ Written walkthrough drafted in `docs/walkthrough.md` (on `develop`); demo video/script still pending.

### Demo Script Breakdown (Max 5 minutes / 1 page)
1. **Introduction & System Overview (1 min):**
   - High-level overview of the Trade spine and dual surfaces (Seller Console & Buyer Checkout).
2. **Happy Path Demonstration (2 mins):**
   - Walkthrough: `DRAFT` → `PENDING_AUTH` → `AUTH_PASSED` → `ESCROW_FUNDED` → `SHIPPED` → `DELIVERED` → `RELEASED`.
   - Highlight seller payout credit and passport ownership update upon `RELEASED`.
3. **Idempotency & Passport Hash-Chain Design (1 min):**
   - Explain server/client idempotency header contract.
   - Explain Postgres SHA-256 hash-chain verification mechanism.
4. **Engineering Trade-offs & Future Improvements (1 min):**
   - Top 3 design decisions (ORM choice, event-driven state transitions, Postgres hash-chain).
   - Top 3 next steps (distributed lock for watch concurrency, real message bus, WebSocket live updates).

---

## 4. Priority 4 — Final Submission Audit

Before final repository submission:

- [ ] **Clean Clone Verification:** Clone to a fresh folder and run `docker-compose up --build`. Ensure Postgres, backend, and frontend start cleanly.
- [x] **Seed Script Verification:** Verify database seed populates:
  - 1 Seller, 1 Buyer, 1 Authenticator.
  - Watch #1 in `DRAFT`.
  - Watch #2 in active `SHIPPED` trade.
  - Watch #3 in `RELEASED` trade with a populated verified passport.
  - Note: implemented in `backend/prisma/seed.ts`.
- [x] **Architecture Decision Records (ADRs):** Verify minimum 2 ADRs in `docs/adr/`.
  - Note: 3 ADRs present (`001-orm-choice`, `002-event-driven-state-transitions`, `003-passport-hash-chain-in-postgres`).
- [ ] **README Verification:** Verify `README.md` includes setup instructions, top 3 architectural decisions, and top 3 future improvements.
