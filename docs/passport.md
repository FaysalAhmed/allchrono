# How the Passport Works in AllChrono

**Date:** 2026-08-05
**Scope:** `backend/src/passport/*`, `backend/prisma/schema.prisma` (Passport + LedgerEntry), related migrations.

---

## 1. Overview

The Passport is a tamper-evident, append-only history record for each watch. Every meaningful event in a watch's life — authentication, servicing, re-authentication, transfer of ownership — is appended to the passport's ledger. Each entry is cryptographically chained to the previous one via SHA-256 hashes, so any modification, deletion, or reordering is detectable on read.

The system deliberately does **not** use a real blockchain. The ledger is a PostgreSQL table with a hash chain (see `docs/adr/003-passport-hash-chain-in-postgres.md`).

## 2. Domain Model

```prisma
model Passport {
  id           String   @id @default(uuid())
  serialNumber String   @unique
  watch        Watch?            // 1:1 — Watch.passportId owns the link
  entries      LedgerEntry[]     // the hash-chained ledger
}

model LedgerEntry {
  id        String   @id @default(uuid())
  eventId   String   @unique @default(uuid())   // caller-supplied idempotency key
  type      String   @db.VarChar(50)            // AUTHENTICATED, SERVICED, ...
  payload   Json                                // event-specific data
  prevHash  String                              // SHA-256 of previous entry's canonical JSON
  thisHash  String                              // SHA-256 of this entry's canonical JSON
  signer    String                              // signer id derived from the static keypair
  createdAt DateTime @default(now())
  passportId String
  passport   Passport @relation(..., onDelete: Restrict)
}
```

- A `Passport` is created together with its `Watch` in a transaction (`watches.service.ts` / `seed.ts`).
- The ledger lives in the `ledger_entries` table. It is **append-only**: a DB trigger rejects any `UPDATE` or `DELETE` (migration `20260804120000_ledger_append_only`).

### Allowed entry types

Defined in `passport.service.ts` (`PASSPORT_ENTRY_TYPES`):

| Type | Meaning |
|------|---------|
| `AUTHENTICATED` | Watch verified against factory records |
| `RE_AUTHENTICATED` | Re-verified before resale |
| `SERVICED` | Service/maintenance event |
| `TRANSFERRED` | Ownership changed; payload carries `{ to: userId }` |
| `REJECTED` | Authentication failed |

An unsupported type is rejected with a `400 BadRequestException`.

## 3. The Hash Chain

### Signer identity

The `PASSPORT_SIGNER_PRIVATE_KEY` env var holds a static EC private key (PEM). At startup (`passport.module.ts`), the module derives the **signer id** as:

```
signerId = SHA-256( publicKey SPKI DER )
```

(`loadSignerIdFromPrivateKey` in `passport-signer.service.ts`.) The signer id is stored on every entry in the `signer` column; the private key itself is never persisted.

### Canonical JSON

Hashes are computed over a **canonical form** of the entry content so that two logically identical entries hash identically, regardless of key order or Date serialization:

```ts
canonicalize(value) =
  JSON.stringify(normalize(value))
// normalize: sort object keys recursively, Dates → ISO-8601 strings
```

### Genesis

The first entry of every passport chains off the genesis hash instead of a previous `thisHash`:

```
GENESIS_PREV_HASH = "0".repeat(64)
```

### Hashing

Each entry's `thisHash` is:

```
thisHash = SHA-256( canonical( { type, payload, signer, createdAt } ) )
prevHash = lastEntry.thisHash   // or GENESIS_PREV_HASH for the first entry
```

## 4. Appending an Entry (Write Path)

`PassportService.appendEntry(passportId, type, payload, eventId)` runs inside a single DB transaction:

1. **Type gate** — unsupported `type` → `400`.
2. **Idempotency check** — if `eventId` is supplied and already exists:
   - same type + same canonical payload → return the existing entry (replay, no double-write);
   - different body → `409 Conflict`.
3. **Row lock** — `SELECT id FROM passports WHERE id = ... FOR UPDATE` serializes concurrent appends to the same passport, so two racing writers can never read the same tail.
4. **Read the tail** — last entry ordered by `createdAt DESC, id DESC`; `prevHash = tail.thisHash ?? GENESIS_PREV_HASH`.
5. **Insert** — `thisHash` computed from canonical content; `eventId` stored.
6. **Race recovery** — if the unique `eventId` index trips (P2002) anyway, re-fetch the row and return it via the replay-or-conflict logic (handles the case where a concurrent request won the insert).

### Database-level guarantees

| Mechanism | Migration | Guarantee |
|-----------|-----------|-----------|
| `BEFORE UPDATE OR DELETE` trigger | `20260804120000` | ledger is append-only — no edits, no deletes |
| `@@unique(eventId)` | `20260804150000` | appends are idempotent on `eventId` |
| `@@unique([passportId, prevHash])` | `20260804150000` | a chain fork is structurally impossible |
| FK `ON DELETE RESTRICT` | `20260804150000` | deleting a passport can never drop ledger history |

## 5. Reading and Verifying (Read Path)

### Public endpoint

```
GET /passport/by-serial/:serial?offset=0&limit=50
```

`passport.controller.ts` → `PassportService.getBySerial`. Public — no auth required.

### Verification algorithm (`walkChain`)

1. Build a `Map<prevHash, entry>`.
2. **Fork detection** — if two entries share the same `prevHash`, the chain is inconsistent → `verified: false`.
3. **Walk the chain** — start at `GENESIS_PREV_HASH` and follow `thisHash` links, producing a canonical `ordered` list.
4. **Integrity check** — `verified = true` only if every entry was consumed *and* every entry's recomputed `thisHash` matches what is stored.

Order-independence matters: the chain is reconstructed from the `prevHash`/`thisHash` links, not from `createdAt`, so even if rows are read out of order the walk is correct — but any tampering with a row's content, `thisHash`, or links flips `verified` to `false`.

### Tampered data

Tampered rows never cause the endpoint to throw. `verified` is simply `false`; the caller decides how to treat the passport. This satisfies the AGENTS.md invariant: *"Tampered rows must return `verified=false` without throwing."*

### Current owner

`findCurrentOwner` scans the ordered chain from the most recent entry backwards and returns the `to` field of the last `TRANSFERRED` entry, or `null` if the watch was never transferred. Exposed as `currentOwnerId` on the public response.

### Response shape

```jsonc
{
  "serial": "AC-SN-0003",
  "verified": true,
  "currentOwnerId": "3487c7e0-...",
  "entries": [
    { "id": "...", "type": "TRANSFERRED", "payload": { "to": "..." },
      "prevHash": "...", "thisHash": "...", "signer": "...", "createdAt": "..." }
  ],
  "pagination": { "total": 4, "offset": 0, "limit": 50 }
}
```

`limit` is clamped to `[1, 50]`, `offset` to `>= 0`. Hashes are returned for transparency but are not shown to buyers as secrets.

## 6. Seed Data

The seed script creates a `RELEASED` trade whose watch (`AC-SN-0003`) has a fully populated passport with four entries:

1. `AUTHENTICATED` — verdict PASS
2. `SERVICED` — full movement service + pressure test
3. `RE_AUTHENTICATED` — pre-sale re-authentication
4. `TRANSFERRED` — `to: buyerId`

Each append uses a fixed `eventId` (`seed:passport:<id>:authenticated`, etc.), so re-running the seed is idempotent — the entries are replayed, not duplicated.

## 7. Testing

`passport.service.spec.ts` covers:

- genesis `prevHash` on the first entry;
- chaining (`prevHash` = previous `thisHash`);
- idempotent replay on repeated `eventId`;
- `409` on replayed `eventId` with a different body;
- recovery of a raced duplicate insert;
- fork detection → `verified: false`;
- broken links and tampered `thisHash` → `verified: false`.

## 8. Flow Diagrams

### 8.1 Passport lifecycle

```mermaid
flowchart LR
    W[Watch created\n+ Passport] --> E1[AUTHENTICATED]
    E1 --> E2[SERVICED]
    E2 --> E3[RE_AUTHENTICATED]
    E3 --> E4[TRANSFERRED\nowner: buyer]
    E4 -.->|later resale| E5[RE_AUTHENTICATED]
    E5 --> E6[TRANSFERRED\nnext owner]
    E1 -.->|auth failed| E7[REJECTED]
```

Every event appends a new `ledger_entries` row. Entries are never edited or deleted.

### 8.2 Append flow (write path)

```mermaid
sequenceDiagram
    participant S as Service (other modules / seed)
    participant PS as PassportService.appendEntry
    participant DB as PostgreSQL

    S->>PS: appendEntry(passportId, type, payload, eventId)
    alt unsupported type
        PS-->>S: 400 Bad Request
    end
    PS->>DB: BEGIN
    alt eventId already exists
        PS->>DB: SELECT entry WHERE eventId = ?
        alt same type + same canonical payload
            PS-->>S: return existing entry (replay)
        else different body
            PS-->>S: 409 Conflict
        end
    end
    PS->>DB: SELECT id FROM passports WHERE id = ? FOR UPDATE
    PS->>DB: SELECT thisHash FROM ledger_entries WHERE passportId = ? ORDER BY createdAt DESC, id DESC LIMIT 1
    Note over PS: prevHash = tail.thisHash ?? GENESIS_PREV_HASH
    Note over PS: thisHash = SHA-256(canonical(type, payload, signer, createdAt))
    PS->>DB: INSERT ledger_entry (…, prevHash, thisHash, eventId)
    alt unique violation on eventId (P2002)
        PS->>DB: SELECT entry WHERE eventId = ? (the winner's row)
        PS-->>S: replay or 409 Conflict
    else committed
        PS-->>S: return created entry
    end
    PS->>DB: COMMIT
```

### 8.3 Read & verify flow

```mermaid
flowchart TD
    A["GET /passport/by-serial/:serial"] --> B{"passport found?"}
    B -- "no" --> C["404 Not Found"]
    B -- "yes" --> D["Load entries ORDER BY createdAt, id"]
    D --> E["Build Map prevHash -> entry"]
    E --> F{"duplicate prevHash? fork detected"}
    F -- "yes" --> G["verified = false, ordered = []"]
    F -- "no" --> H["Walk chain from GENESIS following thisHash links"]
    H --> I{"all entries consumed AND every thisHash matches recompute?"}
    I -- "yes" --> J["verified = true"]
    I -- "no" --> K["verified = false"]
    H --> L["Scan last TRANSFERRED entry -> currentOwnerId"]
    J --> M["Paginate entries offset/limit"]
    K --> M
    G --> M
    M --> N["Return { verified, currentOwnerId, entries, pagination }"]
```

The endpoint never throws on tampered data — it simply returns `verified: false`.

## 9. Known Trade-off

Chain verification is **O(n)** on every read: the full chain is re-hashed from scratch. For long-lived passports this gets expensive. A future improvement would add a materialized summary (e.g., a Merkle-tree root or accumulated hash column per entry) so reads could short-circuit instead of replaying the whole chain (see `docs/walkthrough.md`, "One Thing I'm Not Proud Of").
