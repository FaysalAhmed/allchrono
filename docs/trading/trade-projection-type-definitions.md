# Trade Projection Type Definitions & Prisma Payload Inference

## Overview

In `backend/src/trading/domain/trade-projection.ts`, the type definition `TradeWithRelations` provides end-to-end type safety for trade projections across the application boundary.

```typescript
export const TRADE_INCLUDE = {
  watch: {
    select: {
      id: true,
      referenceNumber: true,
      brand: true,
      model: true,
      serialNumber: true,
      condition: true,
      photos: true,
    },
  },
  seller: { select: { id: true, firstName: true, lastName: true } },
  buyer: { select: { id: true, firstName: true, lastName: true } },
  authReport: {
    select: { verdict: true, notes: true, createdAt: true },
  },
} as const;

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: typeof TRADE_INCLUDE;
}>;
```

---

## Detailed Technical Breakdown

### 1. `Prisma.TradeGetPayload<T>`
`Prisma.TradeGetPayload` is a generic utility type generated automatically by Prisma Client (`@prisma/client`).
It computes the exact TypeScript runtime interface of a `Trade` model instance returned by a Prisma query given specific `include` or `select` parameters `T`.

### 2. Coupling with `TRADE_INCLUDE` (`typeof TRADE_INCLUDE`)
The object `TRADE_INCLUDE` specifies which relational tables and specific fields should be fetched from the database when querying a Trade:
- **`watch`**: Populates the associated watch record with public fields (`id`, `referenceNumber`, `brand`, `model`, `serialNumber`, `condition`, `photos`).
- **`seller`**: Populates the seller's user entity with basic name and ID fields (`id`, `firstName`, `lastName`).
- **`buyer`**: Populates the buyer's user entity with basic name and ID fields (`id`, `firstName`, `lastName`).
- **`authReport`**: Populates authentication verdict data (`verdict`, `notes`, `createdAt`).

The `as const` assertion on `TRADE_INCLUDE` ensures TypeScript treats the object property values as literal types (`true`), allowing Prisma's generic type inference to strictly know which fields are included.

### 3. Purpose of `TradeWithRelations`
- **Guaranteed Relation Availability**: Ensures that any function accepting `TradeWithRelations` (such as `formatTradeProjection()`) receives a trade object guaranteed to have `watch`, `seller`, `buyer`, and `authReport` present.
- **Compile-Time Safety**: Prevents runtime `TypeError: Cannot read properties of undefined` issues when accessing related entities without requiring manual interface maintenance or generic `any` typing.
- **Single Source of Truth**: When `TRADE_INCLUDE` changes, `TradeWithRelations` updates automatically across the entire codebase.
