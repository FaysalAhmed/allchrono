# Passport Verification — Test Suite

## Issue #74: Validate Cryptographic Service Passport

This document describes the verification tests added to ensure the append-only
SHA-256 Cryptographic Service Passport ledger correctly records, seals, and
verifies watch provenance records.

## Backend E2E Tests

**File:** `backend/test/e2e/passport-verification.e2e-spec.ts`

The e2e test suite boots the full NestJS application against a real Postgres
database and exercises the passport HTTP endpoints directly.

### Test Cases

| # | Test | What it validates |
|---|------|-------------------|
| 1 | `returns verified=true for an intact hash chain` | A 2-entry chain (AUTHENTICATED → SERVICED) linked via prevHash/thisHash returns `verified: true` through `GET /passport/by-serial/:serial` |
| 2 | `returns verified=false for an inconsistent row` | INSERTing a row with a fabricated `thisHash` (`f`.repeat(64)) causes `verified: false` — the chain re-verification on read catches the mismatch without throwing a 500 |
| 3 | `is accessible without an authentication header` | The endpoint is `@Public()` — no `Authorization` header is required; the response includes `serial`, `verified`, `entries`, and `pagination` |
| 4 | `rejects UPDATE via the append-only trigger` | A direct `UPDATE` SQL statement against `ledger_entries` raises a Postgres exception matching `/append-only/` — the DB trigger `trg_ledger_entries_append_only` blocks mutations |
| 5 | `rejects DELETE via the append-only trigger` | A direct `DELETE` SQL statement against `ledger_entries` raises the same append-only exception |
| 6 | `deterministic canonical JSON hashing` | `PassportSigner.hashEntry()` produces the same SHA-256 digest regardless of object key insertion order ( `{z:…, a:…}` vs `{a:…, z:…}` ) |
| 7 | `returns 404 for a non-existent serial` | `GET /passport/by-serial/NON-EXISTENT-SERIAL` returns HTTP 404 |
| 8 | `idempotent replay: same eventId + same body` | Calling `appendEntry` twice with the same `eventId` and identical payload returns the existing entry (no duplicate created) |
| 9 | `409 Conflict on same eventId + different body` | Calling `appendEntry` with the same `eventId` but a different payload throws `ConflictException` |
| 10 | `correctly tracks ownership via TRANSFERRED` | Two TRANSFERRED entries (→ alice, → bob) result in `currentOwnerId: "buyer-bob"` |
| 11 | `paginated entries with offset and limit` | 5 SERVICED entries, then `?offset=0&limit=2` returns 2 entries with `pagination.total: 5`; `?offset=2&limit=2` returns the next 2 |
| 12 | `full lifecycle chain` | 4 entries (AUTHENTICATED → SERVICED → RE_AUTHENTICATED → TRANSFERRED) all verify; chain links are correct; `currentOwnerId` is set |
| 13 | `every entry thisHash is a 64-char hex` | All `thisHash` and `prevHash` values match `/^[0-9a-f]{64}$/` |
| 14 | `entries in chronological order` | Entries are returned sorted by `(createdAt ASC, id ASC)` |

### Cleanup Strategy

Each test that creates its own passport+entries uses a `try/finally` block to
disable the append-only trigger, delete test rows, re-enable the trigger, and
delete the passport. The shared suite passport is cleaned up in `afterAll`.

## Backend Unit Tests

**Files:**
- `backend/src/passport/passport.service.spec.ts` — 18 tests covering
  `appendEntry` (genesis hash, chaining, locking, type validation, 404,
  idempotent replay, conflict, race recovery), `getBySerial` (verified chain,
  owner tracking, pagination, out-of-order entries, fork/tamper/broken-link
  detection, 404), `getCurrentOwner`
- `backend/src/passport/passport-signer.service.spec.ts` — 4 tests for
  `canonicalize` (deterministic key order, Date→ISO), `hash` (stable hex
  digest), `loadSignerIdFromPrivateKey` (stable per-key, unique across keys)
- `backend/src/passport/passport.controller.spec.ts` — 1 test verifying the
  controller delegates to the service with correct parameters

## Frontend Unit Tests

**File:** `frontend/src/components/PassportChain.spec.tsx`

Tests the extracted `PassportChain` client component (previously inline in the
watch detail page):

| # | Test | What it validates |
|---|------|-------------------|
| 1 | `renders the serial number` | The passport serial appears in the header |
| 2 | `Chain verified badge when verified=true` | Green badge text "Chain verified" |
| 3 | `Chain integrity FAILED badge when verified=false` | Red badge text "Chain integrity FAILED" |
| 4 | `renders all ledger entries` | Each entry type label (Authenticated, Serviced, Ownership transferred) appears |
| 5 | `entry index numbers from 1` | `#1 ·`, `#2 ·` etc. |
| 6 | `shows payload JSON` | Verdict payload rendered in `<pre>` block |
| 7 | `hides payload for empty payloads` | No payload block when `payload: {}` |
| 8 | `displays truncated thisHash` | `thisHash: <hash>` text for each entry |
| 9 | `No ledger entries yet for empty` | Fallback message when `entries: []` |
| 10 | `ENTRY_TYPE_LABELS mapping` | All 4 types mapped correctly |
| 11 | `falls back to raw type for unknown` | Unknown type string rendered as-is |
| 12 | `entries as ordered list` | `<ol>` with correct child count |

## Component Refactor

The `PassportChain` component was extracted from
`frontend/src/app/watches/[id]/page.tsx` into its own file
`frontend/src/components/PassportChain.tsx` (with `'use client'` directive).
The watch detail page now imports it. This makes the component independently
testable and reusable.

## Running the Tests

```bash
# Backend unit tests (passport module)
docker compose exec backend npm run test -- --testPathPattern=passport

# Backend e2e tests (requires running DB)
docker compose exec backend npm run test:e2e -- --testPathPattern=passport-verification

# Frontend unit tests (PassportChain component)
docker compose exec frontend npm test -- --testPathPattern=PassportChain
```

## Verification Checklist (Issue #74)

- [x] **Public Verification Lookup** — `GET /passport/by-serial/:serial` is
  publicly accessible and recalculates hash-chain integrity on read (e2e test #3)
- [x] **Append-Only Database Constraint** — DB trigger prevents UPDATE/DELETE
  on `ledger_entries` (e2e tests #4, #5)
- [x] **Tamper Resilience** — `verified: false` returned without 500 when
  `thisHash` is fabricated (e2e test #2, unit test `detects payload edited`)
- [x] **Canonical JSON Hashing** — deterministic SHA-256 via sorted keys and
  ISO date normalization (e2e test #6, signer unit tests)
- [x] **UI Passport Timeline** — `PassportChain` component renders verified
  badge, entry list, payloads, and hashes (12 frontend unit tests)
