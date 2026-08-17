# ⌚ AllChrono — Project Overview & Purpose

## 🎯 Main Purpose

**AllChrono** is a high-trust, peer-to-peer transaction platform designed specifically for the **secondary luxury watch market** (e.g., Rolex, Patek Philippe, Audemars Piguet).

High-value P2P luxury watch transactions carry severe risks of counterfeiting, fraud, non-delivery, and payment disputes. AllChrono acts as a regulated digital intermediary by orchestrating a secure escrow pipeline, mandatory physical authentication, seller payouts, and an append-only digital provenance passport for every watch.

---

## 🏛️ What We Are Building

```text
 [ Seller Watch Listing ]
          │
          ▼
 [ Mandatory Authentication ] ──(PASS)──> [ Escrow Funding ]
                                                  │
 [ Cryptographic Passport Ledger ] <──(SHA-256)───┼──> [ Tracked Delivery ]
 (PostgreSQL Append-Only Trigger)                 │
                                                  ▼
                                         [ Seller Net Payout ]
                                         (Fixed 7% Commission)
```

### 1. 🔄 14-State Escrow Trade Pipeline
The trade lifecycle strictly regulates state transitions within the `Trade` aggregate root:

$$\text{DRAFT} \longrightarrow \text{PENDING\_AUTH} \longrightarrow \text{AUTH\_PASSED} \longrightarrow \text{ESCROW\_FUNDED} \longrightarrow \text{SHIPPED} \longrightarrow \text{DELIVERED} \longrightarrow \text{RELEASED}$$

* **Unhappy Paths & Terminals**: `AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`.
* **7% Gross Commission**: Automatically calculates $Net = Gross \times 0.93$.
* **Role Payment Isolation**: Neither party sees the other's sensitive payment data (seller sees net payout and commission; buyer sees funded amount and dispute deadlines).
* **Single Active Trade Invariant**: PostgreSQL partial unique index ensures at most one non-terminal trade exists per watch at any time.

---

### 2. 🛡️ Idempotent Escrow Payment Engine
* Protects buyers against accidental double-charging via `Idempotency-Key` headers on `POST /trades/:id/fund-escrow`.
* Hashes canonical request payloads with SHA-256 to ensure identical re-submissions replay safely while payload modifications return `409 Conflict`.

---

### 3. 📜 Append-Only Cryptographic Watch Passport
* Serves as the watch's immutable digital history (ownership transfers, service records, authentication reports).
* Uses SHA-256 hash chains (`prev_hash` $\rightarrow$ `this_hash`) signed with asymmetric RSA keypairs.
* Enforced by a raw PostgreSQL `BEFORE UPDATE OR DELETE` database trigger (`trg_ledger_entries_append_only`) to guarantee strict append-only immutability.
* Public lookup endpoint (`GET /passport/by-serial/:serial`) verifies the entire hash chain on read and returns `verified: boolean`.

---

### 4. 🌐 Dual Frontend Surfaces (Next.js 16 App Router)
* **Seller Console**: Authenticated dashboard to create listings, track trade SLA countdowns, and view net payouts.
* **Buyer Catalogue & Checkout**: SEO-optimized public catalogue (RSC), watch detail page with live passport verification status, and idempotent checkout UI with post-delivery dispute/release triggers.

---

## 🛠️ Technology Stack & Infrastructure

* **Backend API**: NestJS + Prisma ORM + PostgreSQL ([`backend/`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/))
* **Frontend App**: Next.js 16 App Router + Vanilla CSS ([`frontend/`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/))
* **Orchestration**: Single-command startup via [`docker-compose.yml`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docker-compose.yml) (`docker compose up --build`)
