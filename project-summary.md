Here is a summary of the **AllChrono Lead Full-Stack Engineer Take-Home Project** document:

---

## 1. Overview & Context

* **Company & Goal:** AllChrono is building infrastructure (escrow, authentication, cross-border settlement) for the secondary luxury watch market.


* **Task:** Build a vertical slice of the transactional "Trade" core—from listing a watch, through authentication and escrow funding, to shipping, delivery, and payout.


* **Target Role:** Senior / Lead Full-Stack Engineer.


* **Expected Time:** 2–4 hours.


* **Tech Stack:**
* **Backend:** NestJS, PostgreSQL (ORM of choice: TypeORM, Prisma, MikroORM, or raw SQL).


* **Frontend:** Next.js 14+ (App Router required), React 18+, TypeScript.


* **Auth:** JWT-based with role guards (`BUYER`, `SELLER`, `AUTHENTICATOR`, `ADMIN`).





---

## 2. Core Domain & Hard Invariants

### Primary Entities

* **Watch:** Physical watch listing (reference #, brand, model, asking price, condition, photos).


* **Passport:** Append-only history record for a watch that survives ownership changes.


* **Seller / Buyer:** Roles played by a `User` in a trade.


* **Trade:** Transactional aggregate managing state, money, timestamps, dispute window, and references.


* **AuthenticationReport:** Verifier’s verdict (`PASS`, `FAIL`, `INCONCLUSIVE`).


* **LedgerEntry:** Row in the append-only passport ledger (type, payload, `prev_hash`, `this_hash`, signer).



### Trade State Machine

* **States:** `DRAFT` $\rightarrow$ `PENDING_AUTH` $\rightarrow$ `AUTH_PASSED` $\rightarrow$ `ESCROW_FUNDED` $\rightarrow$ `SHIPPED` $\rightarrow$ `DELIVERED` $\rightarrow$ `RELEASED` (Happy path).


* **Unhappy / Alternate States:** `AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `DISPUTED`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`.



### Strictly Enforced Invariants

1. **Watch Locking:** A watch can be in **at most one non-terminal trade** at a time.


2. **Payout Protection:** Funds flow to seller balance **only** via the `RELEASED` transition from `ESCROW_FUNDED` (or subsequent valid states).


3. **Immutable Ledger:** Passport is strictly **append-only**. Every entry's `prev_hash` must equal the SHA-256 canonical JSON of the previous entry.


4. **Role Projections:** Buyers see funded amounts and dispute deadlines; sellers see net payouts and shipment SLAs. Payment details are hidden between parties.


5. **Idempotency:** Escrow funding requires an `Idempotency-Key` header. Identical keys with different bodies return `409`.


6. **Fixed Commission:** Strictly **7% of gross** price.



---

## 3. What Needs to be Built

### Backend (NestJS + Postgres)

* **Modules:** `trading`, `watches`, `passport`, `authentication` (stub admin endpoint), `escrow`, and `identity`.


* **API Endpoints:** Authentication, watch creation/listing/details, trade lifecycle actions (`submit-for-auth`, `fund-escrow`, `mark-shipped`, `release`, `dispute`), and public passport chain lookups.



### Frontend (Next.js App Router)

* **Surface A: Seller Console (Authenticated)**
* Dashboard with state-aware trade actions.


* Multi-step create-listing form with optimistic UI updates.


* Trade detail view displaying seller projections (net payout, commission, shipment SLA).




* **Surface B: Buyer Checkout (Public Browse / Authenticated Purchase)**
* SEO-optimized public catalogue (Server Component with URL search param pagination).


* Public watch detail page featuring public passport chain history.


* Authenticated checkout flow with client-side idempotency handling.


* Post-purchase view with dispute window countdown and release/dispute actions.





### Passport Ledger (Simplified "Blockchain")

* Hash-chain implemented directly in a Postgres table (SHA-256 of canonical JSON signed with an env static keypair).


* The `/passport/by-serial/:serial` endpoint must verify the chain integrity on read and return a `verified: boolean` flag.



---

## 4. Submissions & Deliverables

1. **Git Repository:** Monorepo or dual folder layout with full `.git` history.


2. **`docker-compose.yml`:** Single-command setup from setup to running app.


3. **Seed Script:** Populates DB with 1 seller, 1 buyer, 1 authenticator, and 3 watches in different states (`DRAFT`, `SHIPPED`, `RELEASED`).


4. **Documentation:**
* **`README.md`:** Run/test instructions, top 3 design decisions, and 3 future improvements.


* **`docs/adr/`:** Minimum of two Architecture Decision Records (1 paragraph each).


* **Walkthrough:** A short video or written summary ($\le$ 5 minutes / 1 page) explaining the state machine, idempotency design, and areas for improvement.