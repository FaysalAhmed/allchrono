# 🛡️ `replayOrConflict` Idempotency Logic Documentation

## Overview

The private method `replayOrConflict` inside [`PassportService`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L136-L151) enforces **idempotency invariants** when appending ledger entries to a watch's cryptographic passport chain using an `eventId` (idempotency key).

---

## 1. Code Implementation

```typescript
// backend/src/passport/passport.service.ts
private replayOrConflict(
  existing: LedgerEntry,
  type: PassportEntryType,
  payload: Record<string, unknown>,
) {
  const sameBody =
    existing.type === type &&
    this.signer.canonicalize(existing.payload) ===
      this.signer.canonicalize(payload);
  if (!sameBody) {
    throw new ConflictException(
      'Idempotency key already used for a different ledger entry',
    );
  }
  return existing;
}
```

---

## 2. Decision Logic

```mermaid
flowchart TD
    A[Incoming Append Request with eventId] --> B{Existing Ledger Entry Found?}
    B -- No --> C[Append New Ledger Entry]
    B -- Yes --> D{Is Type & Canonical Payload Identical?}
    D -- Yes (Same Body) --> E[Return Existing Entry - Safe Replay]
    D -- No (Different Body) --> F[Throw 409 Conflict Exception]
```

### Behavior Breakdown

1. **Exact Duplicate Retry (Safe Replay)**:
   - When a network timeout or retry occurs with the **same `eventId`** AND **identical payload body**, `replayOrConflict` returns the previously created `existing` entry.
   - Prevents duplicate rows from polluting the ledger or breaking hash chain verification.

2. **Idempotency Conflict (HTTP 409)**:
   - If an `eventId` is reused with a **different payload or type**, `replayOrConflict` throws a `ConflictException` (HTTP 409).
   - Guards against payload tampering or accidental reuse of event identifiers across different events.
