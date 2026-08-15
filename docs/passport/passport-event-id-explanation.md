# 🔑 Passport Ledger `eventId` Concept & Architecture

## Overview

In the **AllChrono** Passport Ledger subsystem, an **`eventId`** is a unique idempotency key assigned to every entry in the `ledger_entries` table.

---

## 1. Schema Definition

In [`backend/prisma/schema.prisma`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/prisma/schema.prisma#L171):

```prisma
model LedgerEntry {
  id        String   @id @default(uuid())
  eventId   String   @unique @default(uuid())
  type      String   @db.VarChar(50)
  payload   Json
  prevHash  String
  thisHash  String
  signer    String
  createdAt DateTime @default(now())
  
  passportId String
  passport   Passport @relation(fields: [passportId], references: [id], onDelete: Restrict)

  @@unique([passportId, prevHash])
  @@index([passportId])
  @@map("ledger_entries")
}
```

---

## 2. Core Purposes of `eventId`

1. **Idempotency Protection**:
   - Prevents duplicate entries from being appended to the passport chain if an event handler, message queue consumer, or client retries a write operation.

2. **Deduplication & Safe Replay**:
   - When [`PassportService.appendEntry()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L81-L88) receives a request with an `eventId` that already exists:
     - **Matching Body**: Safely replays and returns the existing entry without inserting a duplicate block.
     - **Mismatched Body**: Throws HTTP 409 Conflict (`ConflictException`).

3. **Deterministic Hash Chain Verification**:
   - Enables reproducible database seeding (`seed.js`) and audit tracing across asynchronous workflows without breaking SHA-256 chain integrity.
