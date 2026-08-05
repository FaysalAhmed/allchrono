# Product Manager (PM) Tasklist & Release Roadmap — AllChrono

## Overview
This document outlines the Product Management execution plan, release roadmap, PR integration order, quality assurance checklist, and final deliverable audit for the **AllChrono Take-Home Project**.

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

- [ ] **Step 1: Issue #9 — Database Schema (`feature/9-database-schema`)**
  - Verify Prisma schema models (`Watch`, `Passport`, `Trade`, `LedgerEntry`, `User`, `AuthenticationReport`).
  - Verify idempotent seed script and initial migrations.
- [ ] **Step 2: Issue #6 — Passport Module (`feature/6-passport-module`)**
  - Verify SHA-256 canonical JSON hash chain implementation.
  - Verify `GET /passport/by-serial/:serial` returning `verified: boolean`.
- [ ] **Step 3: Issue #10 — Authentication Module (`feature/10-authentication-module`)**
  - Verify admin verdict stub endpoint (`POST /trades/:id/authentication-verdict`).
- [ ] **Step 4: Issue #7 — Escrow & Trading Module (`feature/7-escrow-module`)**
  - Verify `POST /trades/:id/fund-escrow` with `Idempotency-Key` header.
  - Verify payout isolation invariant (seller credited strictly via `RELEASED`).
  - Verify 7% commission calculation (`Gross * 0.93`).
- [ ] **Step 5: Issue #11 — Buyer Checkout Surface (`feature/11-buyer-checkout`)**
  - Verify SEO tags, canonical URL, OpenGraph, JSON-LD structured data.
  - Verify client-side checkout idempotency key generation.
  - Verify public watch detail page with passport history display.
- [ ] **Step 6: Issue #13 — Integration & E2E Tests (`feature/13-integration-tests`)**
  - Verify Supertest lifecycle tests (happy path + unhappy paths).
  - Verify test case for hash tampering (`verified: false` without 500 error).
- [ ] **Step 7: Issue #14 — Infrastructure & Docs (`feature/14-docker-compose-readme`)**
  - Verify single-command `docker-compose up` setup.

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

Prepare the 1-page written summary or 5-minute Loom video deliverable required by the submission guidelines:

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
- [ ] **Seed Script Verification:** Verify database seed populates:
  - 1 Seller, 1 Buyer, 1 Authenticator.
  - Watch #1 in `DRAFT`.
  - Watch #2 in active `SHIPPED` trade.
  - Watch #3 in `RELEASED` trade with a populated verified passport.
- [ ] **Architecture Decision Records (ADRs):** Verify minimum 2 ADRs in `docs/adr/`.
- [ ] **README Verification:** Verify `README.md` includes setup instructions, top 3 architectural decisions, and top 3 future improvements.
