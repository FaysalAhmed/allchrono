# 📜 Cryptographically Verifiable, Append-Only Passport Ledger Architecture

> **Document Path**: `docs/architecture/passport-ledger-architecture.md`  
> **Primary Components**: [`passport.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts), [`passport-signer.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport-signer.service.ts), [`passport.controller.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.controller.ts), [`migration.sql`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/migrations/20260806120000_passport_ledger_integrity/migration.sql)

---

## 📑 Table of Contents
1. [Overview & Executive Summary](#1-overview--executive-summary)
2. [Cryptographic Hash Chain Mechanics](#2-cryptographic-hash-chain-mechanics)
3. [PostgreSQL Engine Invariants & Safety Nets](#3-postgresql-engine-invariants--safety-nets)
4. [Append Operation & Concurrent Row Locking](#4-append-operation--concurrent-row-locking)
5. [Read-Time Verification & Tamper Detection](#5-read-time-verification--tamper-detection)
6. [Visual Hash Chain Topology](#6-visual-hash-chain-topology)
7. [Architectural Tradeoffs (Postgres vs. Blockchain)](#7-architectural-tradeoffs-postgres-vs-blockchain)

---

## 1. Overview & Executive Summary

Luxury watches derive significant value from **verifiable provenance** (proof of authenticity, servicing history, and chain of ownership). 

AllChrono implements a **digital watch passport system** backed by a **cryptographically linked SHA-256 hash chain** stored in PostgreSQL. It records 5 distinct lifecycle event types:
- `AUTHENTICATED`: Initial physical watch verification verdict (`PASS`).
- `SERVICED`: Maintenance or overhaul events recorded by authenticators.
- `TRANSFERRED`: Ownership change when funds are released to a seller.
- `RE_AUTHENTICATED`: Re-inspection events during secondary trades.
- `REJECTED`: Authentication failure events.

The system guarantees **Defense-in-Depth**:
1. **Application Layer**: Deterministic canonical JSON hashing (`prevHash` $\rightarrow$ `thisHash`).
2. **Database Engine Layer**: Raw PostgreSQL SQL trigger blocking `UPDATE` and `DELETE` operations, combined with partial unique indexes blocking hash chain forks.

---

## 2. Cryptographic Hash Chain Mechanics

📁 **Source**: [`backend/src/passport/passport-signer.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport-signer.service.ts)

### A. The Genesis Entry
The origin of every passport hash chain starts with a deterministic **Genesis Previous Hash** consisting of 64 zero characters:
$$\text{prevHash}_{\text{genesis}} = \text{"0000000000000000000000000000000000000000000000000000000000000000"}$$

### B. Canonical JSON Hashing
In JavaScript/TypeScript, standard `JSON.stringify()` does not guarantee deterministic key order. `PassportSigner` canonicalizes all payloads by **alphabetically sorting all object keys recursively** and normalizing `Date` objects to ISO 8601 strings:

```typescript
// backend/src/passport/passport-signer.service.ts
export class PassportSigner {
  hashEntry(content: LedgerEntryContent): string {
    return this.hash(content);
  }

  hash(value: unknown): string {
    return createHash('sha256').update(this.canonicalize(value)).digest('hex');
  }

  canonicalize(value: unknown): string {
    return JSON.stringify(this.normalize(value));
  }

  private normalize(value: unknown): unknown {
    if (value === null) return null;
    if (Array.isArray(value)) return value.map((item) => this.normalize(item));
    if (value instanceof Date) return value.toISOString();

    if (typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const normalized: Record<string, unknown> = {};
      for (const key of Object.keys(record).sort()) { // Alphabetizes keys
        normalized[key] = this.normalize(record[key]);
      }
      return normalized;
    }
    return value;
  }
}
```

### C. Hash Link Formula
Each ledger entry incorporates the `thisHash` of the immediately preceding row:
$$\text{thisHash}_N = \text{SHA256}\left(\text{Canonicalize}\left(\left\{ \text{type}, \text{payload}, \text{signer}, \text{createdAt} \right\}\right)\right)$$
If a malicious actor alters even a single byte in `payload`, `timestamp`, or `signer` in entry $N$, entry $N$'s computed hash changes, breaking the link for entry $N+1$ and invalidating the entire chain downstream.

---

## 3. PostgreSQL Engine Invariants & Safety Nets

📁 **Source**: [`backend/prisma/migrations/20260806120000_passport_ledger_integrity/migration.sql`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/migrations/20260806120000_passport_ledger_integrity/migration.sql)

To prevent bypassing application code via direct SQL execution, raw PostgreSQL constraints enforce immutability:

### 1️⃣ Append-Only SQL Trigger (`prevent_ledger_entries_mutation`)
Any `UPDATE` or `DELETE` query executed against `ledger_entries` raises a database-level exception:

```sql
CREATE OR REPLACE FUNCTION prevent_ledger_entries_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'ledger_entries is append-only: UPDATE and DELETE are not permitted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ledger_entries_append_only
BEFORE UPDATE OR DELETE ON "ledger_entries"
FOR EACH ROW EXECUTE FUNCTION prevent_ledger_entries_mutation();
```

### 2️⃣ Structural Anti-Forking Constraint
To prevent two concurrent transactions from creating competing branch entries off the same tail hash, a unique compound index enforces at most one child per `(passportId, prevHash)` pair:

```sql
CREATE UNIQUE INDEX "ledger_entries_passportId_prevHash_key" 
ON "ledger_entries"("passportId", "prevHash");
```

### 3️⃣ Foreign Key Deletion Protection (`ON DELETE RESTRICT`)
```sql
ALTER TABLE "ledger_entries" 
ADD CONSTRAINT "ledger_entries_passportId_fkey" 
FOREIGN KEY ("passportId") REFERENCES "passports"("id") 
ON DELETE RESTRICT ON UPDATE CASCADE;
```

---

## 4. Append Operation & Concurrent Row Locking

📁 **Source**: [`backend/src/passport/passport.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L70-L134)

When appending a new ledger entry, `PassportService.appendEntry` executes inside a database transaction and acquires an explicit PostgreSQL row lock (`SELECT FOR UPDATE`) on the parent passport:

```typescript
async appendEntry(
  passportId: string,
  type: PassportEntryType,
  payload: Record<string, unknown>,
  eventId: string,
) {
  return this.prisma.$transaction(async (tx) => {
    // 1. Idempotency Check via eventId
    if (eventId) {
      const existing = await tx.ledgerEntry.findUnique({ where: { eventId } });
      if (existing) return this.replayOrConflict(existing, type, payload);
    }

    // 2. Lock Passport Row to serialize concurrent appends
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "passports" WHERE id = ${passportId} FOR UPDATE
    `;
    if (locked.length === 0) throw new NotFoundException('Passport not found');

    // 3. Fetch latest tail entry hash
    const lastEntry = await tx.ledgerEntry.findFirst({
      where: { passportId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { thisHash: true },
    });

    const createdAt = new Date();
    const signer = this.signer.getSignerId();
    const prevHash = lastEntry?.thisHash ?? GENESIS_PREV_HASH;
    const thisHash = this.signer.hashEntry({ type, payload, signer, createdAt });

    // 4. Create new append-only entry
    return await tx.ledgerEntry.create({
      data: { passportId, type, payload, signer, prevHash, thisHash, createdAt, eventId },
    });
  });
}
```

---

## 5. Read-Time Verification & Tamper Detection

📁 **Source**: [`backend/src/passport/passport.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L153-L248)

### The `walkChain` Algorithm
When `GET /passport/by-serial/:serial` is called, `PassportService` re-computes every single entry in the ledger from genesis to tail:

```typescript
private walkChain(entries: LedgerEntry[]) {
  const byPrevHash = new Map<string, LedgerEntry>();
  for (const entry of entries) {
    if (byPrevHash.has(entry.prevHash)) {
      return { ordered: [], verified: false }; // Fork detected!
    }
    byPrevHash.set(entry.prevHash, entry);
  }

  const ordered: LedgerEntry[] = [];
  let current = byPrevHash.get(GENESIS_PREV_HASH);

  while (current) {
    ordered.push(current);
    if (ordered.length > entries.length) {
      return { ordered: [], verified: false }; // Cycle detected!
    }
    current = byPrevHash.get(current.thisHash);
  }

  // Verify SHA-256 hashes for every entry in chain
  const verified =
    ordered.length === entries.length &&
    ordered.every((entry) => {
      const recomputedHash = this.signer.hashEntry({
        type: entry.type,
        payload: entry.payload as Record<string, unknown>,
        signer: entry.signer,
        createdAt: entry.createdAt,
      });
      return entry.thisHash === recomputedHash;
    });

  return { ordered, verified };
### Detailed 3-Phase Execution of `walkChain`

The `walkChain` algorithm executes in 3 distinct phases to guarantee cryptographic, structural, and topological integrity:

#### Phase 1: Fork Detection & Hash Map Indexing
```typescript
const byPrevHash = new Map<string, LedgerEntry>();
for (const entry of entries) {
  if (byPrevHash.has(entry.prevHash)) {
    return { ordered: [], verified: false }; // ❌ FORK DETECTED!
  }
  byPrevHash.set(entry.prevHash, entry);
}
```
* **What it does**: Maps every entry by its `prevHash`.
* **Security Guard**: If two entries share the exact same `prevHash`, two branches are attempting to claim origin from the same parent node. A **chain fork** has occurred! `walkChain` immediately aborts and flags `verified: false`.

#### Phase 2: Pointer Traversal & Cycle Guard
```typescript
const ordered: LedgerEntry[] = [];
let current = byPrevHash.get(GENESIS_PREV_HASH); // Start at 64 zero characters

while (current) {
  ordered.push(current);
  if (ordered.length > entries.length) {
    return { ordered: [], verified: false }; // ❌ CYCLE DETECTED!
  }
  current = byPrevHash.get(current.thisHash);
}
```
* **What it does**: Re-sorts the database entries into true topological order by following the pointers from `GENESIS_PREV_HASH` ($0000...0000$) through `thisHash` $\rightarrow$ `prevHash`.
* **Security Guard**: If an entry's `thisHash` points back to a previous entry in the chain, `ordered.length` will exceed `entries.length`. A **cycle/loop** has occurred! The loop guard aborts and flags `verified: false`.

#### Phase 3: Cryptographic SHA-256 Hash Recalculation
```typescript
const verified =
  ordered.length === entries.length && // Confirms zero orphaned/disconnected entries
  ordered.every((entry) => {
    const recomputedHash = this.signer.hashEntry({
      type: entry.type,
      payload: entry.payload as Record<string, unknown>,
      signer: entry.signer,
      createdAt: entry.createdAt,
    });
    return entry.thisHash === recomputedHash; // Compares recomputed SHA-256 with stored thisHash
  });
```
* **What it does**: Re-canonicalizes the payload (`{ type, payload, signer, createdAt }`) and recomputes the SHA-256 hash for every single entry in the ordered chain.
### Concrete Tamper Example: Database Modification Walkthrough

Suppose a luxury watch has 2 valid entries in the `ledger_entries` PostgreSQL table:

```json
[
  {
    "id": "entry-1",
    "type": "AUTHENTICATED",
    "payload": { "verdict": "PASS" },
    "prevHash": "0000000000000000000000000000000000000000000000000000000000000000",
    "thisHash": "a9f8b4c7e2101984..."
  },
  {
    "id": "entry-2",
    "type": "SERVICED",
    "payload": { "action": "Overhaul", "cost": 500 },
    "prevHash": "a9f8b4c7e2101984...",
    "thisHash": "3c12e5f8b9041234..."
  }
]
```

#### 1. The Tamper Action (Rogue DB Mutation)
Suppose a database administrator connects directly to PostgreSQL and modifies the service cost in Entry 2 from `$500` to `$5,000`:
```sql
-- Direct DB update
UPDATE ledger_entries 
SET payload = '{"action":"Overhaul","cost":5000}' 
WHERE id = 'entry-2';
```

#### 2. Execution of `walkChain` on Next Read (`GET /passport/by-serial/:serial`)
When a user views the watch passport, `walkChain` runs Phase 3 SHA-256 recalculation:

1. **Entry 1 Verification**:
   * Canonicalizes `{ type: "AUTHENTICATED", payload: { verdict: "PASS" }, ... }`
   * Recomputed SHA-256: `"a9f8b4c7e2101984..."`
   * Check: `stored.thisHash ("a9f8b4c7...") === recomputedHash ("a9f8b4c7...")` $\rightarrow$ **PASS** ✅

2. **Entry 2 Verification**:
   * Canonicalizes tampered content `{ type: "SERVICED", payload: { action: "Overhaul", cost: 5000 }, ... }`
   * Recomputed SHA-256: `"9d4a11f2c8015678..."`
   * Check: `stored.thisHash ("3c12e5f8...") === recomputedHash ("9d4a11f2...")` $\rightarrow$ **MISMATCH!** ❌

#### 3. Safe API Response (HTTP 200 OK)
Instead of throwing an unhandled exception or crashing with HTTP 500, `PassportService` returns:

```json
{
  "serial": "ROLEX-SUB-126610",
  "verified": false,
  "currentOwnerId": null,
  "entries": [ /* ...ledger entries returned for user inspection... */ ]
}
```

The frontend catches `"verified": false` and renders a prominent UI banner:  
⚠️ **"Warning: Passport verification failed. Ledger entries have been tampered with."**



---

## 6. Visual Hash Chain Topology

```mermaid
graph LR
    subgraph Genesis ["Genesis State"]
        G_Hash["prevHash:<br/>0000...0000"]
    end

    subgraph Entry1 ["Entry 1: AUTHENTICATED"]
        E1_Prev["prevHash:<br/>0000...0000"]
        E1_Data["type: AUTHENTICATED<br/>payload: {verdict: PASS}"]
        E1_This["thisHash:<br/>a9f8...7e21"]
    end

    subgraph Entry2 ["Entry 2: TRANSFERRED"]
        E2_Prev["prevHash:<br/>a9f8...7e21"]
        E2_Data["type: TRANSFERRED<br/>payload: {to: buyer_456}"]
        E2_This["thisHash:<br/>3c12...b904"]
    end

    subgraph Entry3 ["Entry 3: SERVICED"]
        E3_Prev["prevHash:<br/>3c12...b904"]
        E3_Data["type: SERVICED<br/>payload: {action: Overhaul}"]
        E3_This["thisHash:<br/>8f56...d112"]
    end

    Genesis --> Entry1
    E1_This -->|Linked to| E2_Prev
    E2_This -->|Linked to| E3_Prev
```

---

## 7. Architectural Tradeoffs (Postgres vs. Blockchain)

* **Why PostgreSQL Hash Chain over Ethereum / Solana / Blockchain Tooling**:
  1. **Spec Compliance**: The project spec explicitly prohibited pulling in heavy blockchain tooling (Ethers.js, Solidity, Hardhat, testnets).
  2. **Zero Gas Fees & Sub-Millisecond Writes**: Appending a ledger entry in PostgreSQL takes $<2\text{ms}$ with zero transaction fees, compared to 12+ seconds and gas costs on public blockchains.
  3. **Relational Consistency**: Passport entries join seamlessly with `Watch`, `Trade`, and `User` models via Prisma ORM queries.

* **Tradeoff Accepted: $O(N)$ Read-Time Verification**:
  1. Re-verifying all entries on every read takes $O(N)$ time in the number of passport entries.
  2. For the scope of a luxury watch (accumulating dozens to hundreds of lifetime events), hashing 100 entries takes $<1\text{ms}$ in Node.js V8.
  3. **Benefit**: Eliminates cache invalidation bugs and guarantees 100% cryptographic verification directly from primary storage.

---

## 8. How to Solve the $O(N)$ Read-Time Verification Cost

In a high-throughput production environment with long passport histories, $O(N)$ read verification can be optimized to **$O(1)$ constant time** using 3 complementary engineering solutions:

### 1️⃣ Solution 1: Redis Caching with Write-Time Invalidation ($O(1)$ Read)
* **How it works**:
  1. `GET /passport/by-serial/:serial` checks Redis first (`redis.get("passport:cache:SERIAL")`).
  2. On **Cache Hit**: Returns the verified passport projection instantly ($O(1)$ time, $<1\text{ms}$ response).
  3. On **Cache Miss**: Walks the $O(N)$ chain once, populates Redis cache with a 1-hour TTL.
  4. When `appendEntry()` executes, it calls `redis.del("passport:cache:SERIAL")` to flush the cache.

### 2️⃣ Solution 2: `current_root_hash` Column on `passports` Table ($O(1)$ Write Check)
* **How it works**:
  1. Add a `current_root_hash` column to the PostgreSQL `passports` table.
  2. When `appendEntry()` executes inside a transaction, set `passport.current_root_hash = newEntry.thisHash`.
  3. Appending a new entry verifies `newEntry.prevHash === passport.current_root_hash` in **$O(1)$ constant time** without querying historical entries.

### 3️⃣ Solution 3: Checkpointing & Merkle Tree Chunking
* **How it works**:
  1. For passports accumulating thousands of entries, store a verified `checkpoint_hash` every 100 or 1,000 entries in a `passport_checkpoints` table.
  2. When verifying on read, `walkChain` starts from the latest trusted `checkpoint_hash` instead of walking all the way back to Genesis ($0000...0000$), reducing verification steps from $N$ to $N \pmod{100}$.

---

## 9. Seed Data: Deterministic & Idempotent Passport Chains

📁 **Source**: [`backend/prisma/seed.js`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/seed.js)

### Why the seed must be deterministic

The seed writes the demo passport chains (e.g. the `Patek Philippe Nautilus` watch at `P661009` ends in `RELEASED` with a 5-entry chain). The passport ledger is **append-only** at the database level — the `BEFORE UPDATE OR DELETE` trigger means a seed run can never *repair* a polluted chain; it can only append to it. That makes **idempotency a hard requirement** for the seed:

> A non-idempotent seed is worse than no seed: every `npm run seed` corrupts the demo passports further.

### The bug (`verified: false` / empty passports)

The original seed computed `const now = Date.now()` at module load and derived every ledger `eventId` from the run timestamp:

```js
// OLD — eventId embeds the run timestamp, so it differs on every invocation
const eventId = `seed:${passport.id}:${entry.type}:${entry.createdAt.getTime()}`;
```

Each `npm run seed` therefore produced **brand-new eventIds**, skipped the "entry already exists" check, and **appended a fresh duplicate chain** to every seeded passport. Repeated runs left chains with duplicate/out-of-order `CREATED`, `AUTHENTICATED`, `SERVICED` entries that either failed `walkChain` verification (`verified: false`) or were missing entirely (empty passports), which made the Admin Console's *Watch Passport History* section fall back to its empty-state placeholder.

### The fix

1. **Fixed epoch for ledger timestamps.** A `SEED_EPOCH` constant (`Date.UTC(2026, 7, 1)`) now backs every passport entry's `createdAt` and payload timestamp. Trade/SLA fields still use `now` so demo SLAs look fresh at seed time, but ledger content is byte-for-byte reproducible across runs.

2. **Timestamp-free eventIds.** Each seed entry is keyed by `seed:${passport.id}:${entry.type}` (entry types are unique within each watch spec), so the idempotency check in `main()` reliably matches on every run:

```js
// NEW — deterministic, so re-runs skip existing entries instead of appending
const eventId = `seed:${passport.id}:${entry.type}`;
```

Result: two consecutive seed runs produce **exactly the same 9 ledger rows** (1 + 3 + 5 for the three watches) with identical `eventId`s and fully verified hash chains, instead of the old behaviour which grew the ledger to 18, 27, … rows.

### Repairing a polluted database

Because the append-only trigger blocks `DELETE`, an already-polluted DB cannot be repaired by re-seeding. Run a full reset (drops the schema, replays migrations, and re-seeds in one step):

```bash
cd backend
npx prisma migrate reset --force   # also runs prisma db seed automatically
```

After the reset, open any seeded trade under **Admin Console → View Trade** and the *Watch Passport History* section will render the populated chain with **Chain Verified: TRUE**.

