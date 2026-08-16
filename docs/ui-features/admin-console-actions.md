# 🛠️ Admin Console State-Action Permissions

This document explains which trade state transitions the **Admin Console** UI can
drive and how the backend authorizes those actions.

---

## 🎯 Purpose

The Admin Console (`/admin` and `/admin/trades/:id`) renders **state-aware
transition controls** for every trade so an administrator can keep a trade
moving end-to-end on behalf of the seller or buyer (e.g. when a seller is
unresponsive or a buyer cannot complete a step).

The admin's read view also exposes the full financial breakdown (`commission`,
`netPayout`, `buyerFundedAmount`) via the `projection: 'ADMIN'` trade
projection (see `backend/src/trading/domain/trade-projection.ts`).

---

## ✅ Authorized Admin Actions

| Trade state        | Admin action shown        | Backend route                                    | Service guard        |
|--------------------|---------------------------|--------------------------------------------------|----------------------|
| `DRAFT`            | Submit for auth           | `POST /trades/:id/submit-for-auth`               | `assertSeller` (admin-bypass) |
| `PENDING_AUTH`     | Record verdict            | `POST /trades/:id/authentication-verdict`        | non-participant check         |
| `ESCROW_FUNDED`    | Refund pre-ship           | `POST /trades/:id/refund-pre-ship`               | `assertBuyerOrAdmin` (escrow) |
| `SHIPPED`          | Mark delivered            | `POST /trades/:id/mark-delivered`                | `assertAdmin` (escrow)        |
| `DELIVERED`        | Release to seller         | `POST /trades/:id/release`                       | `assertBuyerOrAdmin` (escrow) |
| `DISPUTED`         | Release / refund post     | `POST /trades/:id/release`, `.../refund-post-delivery` | `assertBuyerOrAdmin` (escrow) |

> The admin console is purely an *operator* surface: every action still passes
> through the Trade aggregate state machine, so an admin **cannot** perform an
> illegal transition (e.g. `DRAFT` → `RELEASED`). Only valid transitions are
> accepted.

---

## 🧩 Authorization Layers

### 1. Controller role gate (`trading.controller.ts` / `escrow.controller.ts`)
`@Roles(...)` gates each route (e.g. `@Roles('SELLER', 'ADMIN')` on
`submit-for-auth` and `mark-shipped`; `@Roles('BUYER', 'ADMIN')` on
`create`, `dispute`, and the escrow refund/release routes).

### 2. Service-level participant guards (`trading.service.ts`)
- `assertParticipant` — allows an admin to **read** any trade.
- `assertSeller` — allows the seller **or an admin** to perform
  seller-scoped actions (`submitForAuth`, `markShipped`, `cancel`).
- `assertBuyer` — allows the buyer **or an admin** to perform
  buyer-scoped actions (`dispute`).

The admin bypass was added so the Admin Console buttons work as the UI and
controller role declarations advertise. Without it, an admin clicking
"Submit for auth" on a `DRAFT` trade received `403 Forbidden` because the
service guard rejected anyone who was not the literal seller.

### 3. Escrow guards (`escrow.service.ts`)
`assertBuyerOrAdmin` (release, refund-pre-ship, refund-post-delivery) and
`assertAdmin` (mark-delivered) already permitted administrators.

---

## 🔐 Invariants Preserved

- The Trade state machine (`backend/src/trading/domain/trade-state-machine.ts`)
  still rejects any illegal transition regardless of the caller's role.
- Escrow funds still flow to the seller **only** via `RELEASED` from
  `ESCROW_FUNDED`; refunds only via `REFUNDED_PRE_SHIP` /
  `REFUNDED_POST_DELIVERY`.
- Buyer and seller projections remain isolated; the admin projection is the
  only view that combines both sides' financial fields.
- Event listeners (`trade.*` events) record the acting caller id, so an
  admin-driven transition is fully auditable.

---

## 🧪 Tests

`backend/src/trading/trading.service.spec.ts` covers the new behavior:

- *"lets an admin submit for auth on behalf of the seller"* — admin drives
  `DRAFT` → `PENDING_AUTH`.
- *"forbids the buyer from submitting for auth"* — non-admin, non-seller still
  rejected.
- *"lets an admin raise a dispute on behalf of the buyer"* — admin drives
  `DELIVERED` → `DISPUTED`.
