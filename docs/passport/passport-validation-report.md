# Passport Validation Report — Issue #74

## Overview

This document records the end-to-end validation of the Cryptographic Service
Passport system.  Every item on the verification checklist has been tested
through automated e2e tests in
`backend/test/e2e/passport-verification.e2e-spec.ts`.

## Verification Checklist & Results

| # | Checklist Item | Status | Test |
|---|---------------|--------|------|
| 1 | Public verification lookup | ✅ PASS | `returns verified=true for an intact hash chain via the public endpoint` |
| 2 | No auth required | ✅ PASS | `is accessible without an Authorization header (public endpoint)` |
| 3 | 404 for missing serial | ✅ PASS | `returns 404 for a non-existent serial` |
| 4 | Append-only UPDATE blocked | ✅ PASS | `rejects UPDATE on ledger_entries via the BEFORE UPDATE trigger` |
| 5 | Append-only DELETE blocked | ✅ PASS | `rejects DELETE on ledger_entries via the BEFORE DELETE trigger` |
| 6 | Tampered thisHash → verified=false | ✅ PASS | `returns verified=false for a wrong thisHash without throwing` |
| 7 | Tampered prevHash → verified=false | ✅ PASS | `returns verified=false for a wrong prevHash without throwing` |
| 8 | Edited payload → verified=false | ✅ PASS | `returns verified=false for an edited payload without throwing` |
| 9 | Canonical JSON determinism | ✅ PASS | `produces identical hashes for the same content regardless of key order` |
| 10 | Payload change → different hash | ✅ PASS | `produces different hashes when the payload actually differs` |
| 11 | Date normalization | ✅ PASS | `normalizes Date objects to ISO strings in the canonical form` |
| 12 | Pagination offset/limit | ✅ PASS | `returns a slice of entries with offset and limit` |
| 13 | Offset exceeds total | ✅ PASS | `returns an empty array when offset exceeds total entries` |
| 14 | Idempotent replay | ✅ PASS | `returns the existing entry when the same eventId is reused` |
| 15 | Conflict on different body | ✅ PASS | `rejects a replayed eventId with a different body as 409 Conflict` |

## Architecture Summary

### Three-Layer Protection Model

| Layer | Mechanism | Location |
|-------|-----------|----------|
| DB trigger | `BEFORE DELETE OR UPDATE` raises exception | `20260806120000_ledger_append_only_trigger` migration |
| Structural index | `@@unique([passportId, prevHash])` prevents chain forks | `20260806120000_passport_ledger_integrity` migration |
| Application verification | Full chain walk + SHA-256 recompute on every read | `passport.service.ts` `walkChain()` |

### Hash Chain Algorithm

1. **Genesis anchor:** First entry's `prevHash` = `'0'.repeat(64)`.
2. **Linking:** Each new entry's `prevHash` = previous entry's `thisHash`.
3. **Hashing:** `thisHash = SHA-256(canonicalJSON({ type, payload, signer, createdAt }))`.
4. **Canonical JSON:** Object keys sorted alphabetically, Dates → ISO 8601 strings.

### Verification on Read (Not Write)

The `walkChain()` method runs on every `GET /passport/by-serial/:serial` call:

1. Builds a `Map<prevHash, entry>` — detects forks (two entries sharing the same `prevHash`).
2. Walks forward from the genesis entry — detects gaps, cycles, disconnected chains.
3. Recomputes SHA-256 of each entry's canonical content — detects any data tampering.
4. Returns `{ verified: boolean }` without ever throwing, so clients render a
   warning badge instead of seeing a 500 error.

### Why Verify on Read?

- **Write path stays fast:** No chain traversal at insert time.
- **Tamper detection without immutability:** The DB trigger blocks SQL-level
  mutations, but a superuser or corrupted backup could bypass it. Read-time
  verification catches that at the application layer.
- **Tradeoff:** O(n) per read. Acceptable for exercise scope; production would
  use a materialized path or cached chain hash.

## Frontend Integration

The public watch detail page (`/watches/[id]`) fetches the passport via
`api.getPassportBySerial(serial)` (server-side RSC) and renders:

- **`PassportChain` component:** Ordered list of ledger entries with type labels,
  timestamps, payload JSON, and truncated `thisHash`.
- **Integrity badge:** Green "Chain verified" when `verified: true`, red "Chain
  integrity FAILED" when `verified: false`.
- **Empty state:** Graceful fallback when passport data is unavailable.

## Test File Location

```
backend/test/e2e/passport-verification.e2e-spec.ts
```

Run with:
```bash
docker compose exec backend npm run test:e2e -- --testPathPattern=passport-verification
```
