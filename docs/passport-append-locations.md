# 🔍 Passport Entry Append Locations & Implementation Guide

## Overview

This document details where and how passport ledger entries are appended for a watch across the **AllChrono** codebase.

---

## 1. Primary Service Implementation

### [`PassportService.appendEntry()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L70-L121)

The application service method responsible for appending new cryptographic entries to a watch's passport chain is `appendEntry()` inside `PassportService`.

```typescript
// backend/src/passport/passport.service.ts
async appendEntry(
  passportId: string,
  type: PassportEntryType,
  payload: Record<string, unknown>,
  eventId: string,
) {
  // 1. Validate entry type ('AUTHENTICATED' | 'SERVICED' | 'TRANSFERRED' | 'RE_AUTHENTICATED' | 'REJECTED')
  // 2. Lock passport row: SELECT id FROM passports WHERE id = passportId FOR UPDATE
  // 3. Retrieve latest ledger entry to get lastEntry.thisHash
  // 4. Compute prevHash (or GENESIS_PREV_HASH if first entry) and new SHA-256 thisHash
  // 5. Create new ledgerEntry record via Prisma transaction
}
```

---

## 2. Seed Script Implementation

### [`prisma/seed.js`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/seed.js#L102-L210)

During database seeding (`npm run seed`), initial demo passport histories (`CREATED`, `AUTHENTICATED`, `TRANSFERRED`) are generated deterministically using `SEED_EPOCH` and appended directly to `ledger_entries` for demo watches.

---

## 3. Test Suites

- **Unit Tests**: [`passport.service.spec.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.spec.ts) — Tests entry append, hash linkage, and idempotency key handling (`eventId`).
- **E2E Tests**: [`passport-verification.e2e-spec.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/test/e2e/passport-verification.e2e-spec.ts) — Verifies end-to-end lookup and hash-chain verification.
