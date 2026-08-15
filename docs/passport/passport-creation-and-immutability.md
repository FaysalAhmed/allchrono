# 🛡️ Passport Creation and Append-Only Immutability

## Overview

When creating a new watch draft in AllChrono, a key design consideration is how the **Passport** entity and its cryptographic ledger are initialized and managed.

---

## 1. Where is the Passport Created?

The Passport is **CREATED** (initialized) inside `WatchesService.create()` located in [`watches.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/watches/watches.service.ts#L49-L67).

When a seller creates a watch draft:
1. `WatchesService.create()` opens a database transaction (`prisma.$transaction`).
2. It executes `tx.passport.create({ data: { serialNumber: dto.serialNumber } })` to create a brand new **`Passport` aggregate root/header** record.
3. It then executes `tx.watch.create()` attaching `passportId: passport.id`.

```typescript
// backend/src/watches/watches.service.ts
await this.prisma.$transaction(async (tx) => {
  const passport = await tx.passport.create({
    data: { serialNumber: dto.serialNumber },
  });

  return tx.watch.create({
    data: {
      referenceNumber: dto.referenceNumber,
      brand: dto.brand,
      model: dto.model,
      askingPrice: dto.askingPrice,
      condition: dto.condition,
      photos: dto.photos,
      serialNumber: dto.serialNumber,
      sellerId,
      passportId: passport.id,
    },
  });
});
```

---

## 2. Should it Create or Update?

### Answer: It must **CREATE** a new Passport record for a new watch.

#### Hard Invariant: Passports and Ledger Entries are Append-Only (Never UPDATED or DELETED)

1. **Header Record Creation (`passports` table)**:
   - Each watch is bound 1:1 to a unique `Passport` record via `serialNumber`.
   - Creating a watch draft creates the initial `Passport` shell/header.

2. **Ledger Entries (`ledger_entries` table)**:
   - Subsequent watch events during its lifecycle (e.g. `AUTHENTICATED`, `TRANSFERRED`, `SERVICED`) do **NOT** update existing rows.
   - Instead, new events are **appended** as cryptographic `LedgerEntry` blocks using `PassportService.appendEntry()`.
   - Each entry contains a SHA-256 hash link (`prev_hash` $\rightarrow$ `this_hash`).
   - A PostgreSQL trigger (`trg_ledger_entries_append_only`) strictly rejects any SQL `UPDATE` or `DELETE` on `ledger_entries` at the database level.
