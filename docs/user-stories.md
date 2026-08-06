# User Stories — AllChrono UI Flows

**Document Version:** 1.0
**Date:** 2026-08-05
**Source of truth:** `AllChrono_TakeHome_Project.md` and `docs/requirements/SRS.md`
**Format:** Each story maps to one or more SRS requirement IDs and uses Given/When/Then acceptance criteria.

---

## 1. Overview of the UI Flow

```
                        ┌────────────────────────────────────────────┐
                        │                 AllChrono                 │
                        └────────────────────────────────────────────┘
                                    │
              ┌─────────────────────┴─────────────────────┐
              │                                           │
   ┌──────────▼──────────┐                     ┌──────────▼──────────┐
   │  SELLER CONSOLE     │                     │  BUYER CHECKOUT     │
   │  (authenticated)    │                     │  (public browse /   │
   │                     │                     │   auth purchase)    │
   └──────────┬──────────┘                     └──────────┬──────────┘
              │                                           │
   ┌──────────▼────────────────────────────────────────────▼──────────┐
   │  POST /auth/login  (JWT, role guards: SELLER / BUYER / AUTH)    │
   └───────────────────────────────────────────────────────────────────┘
```

**Seller Console**
`/login` → `/seller` (dashboard) → `/seller/list/new` (create listing) → `/seller/trades/:id` (trade detail / seller projection)

**Buyer Checkout**
`/` (catalogue, RSC) → `/watches/:id` (public detail + passport) → `/checkout/:tradeId` (initiate + fund escrow) → post-purchase actions (release / dispute)

**Shared spine:** every surface is a thin client over the Trade state machine
`DRAFT → PENDING_AUTH → AUTH_PASSED → ESCROW_FUNDED → SHIPPED → DELIVERED → RELEASED`
with unhappy terminals (`AUTH_FAILED`, `REFUNDED_PRE_SHIP`, `REFUNDED_POST_DELIVERY`, `DISPUTED`, `EXPIRED`, `CANCELLED`, `LOST_IN_TRANSIT`).

---

## 2. Common Stories

### US-AUTH-001 — Log in as a platform user
**SRS:** AUTH-001, AUTH-002, SEC-001
- **As** a seller, buyer, or authenticator,
- **I want** to log in with my email and password,
- **So that** I get a JWT and only see the surface my role permits.

**Acceptance criteria:**
- Given a registered user, when I submit valid credentials, then I am redirected to my role surface (seller → `/seller`, buyer → `/`).
- Given invalid credentials, when I submit, then I see an inline error and stay on the login page.
- Given a JWT that expires or is missing, when I visit a protected route, then I am redirected to login.
- Only the seller's own watches/trades are shown on the seller surface; a buyer never sees seller payout fields.

---

## 3. Seller Console

### US-SELLER-001 — See a dashboard of my watches and active trades
**SRS:** UI-SELLER-001, UI-SELLER-002, UI-SELLER-004
- **As** a seller,
- **I want** a dashboard listing my watches with their current trade state,
- **So that** I know which consignments need my action and which are progressing.

**Acceptance criteria:**
- Given I open `/seller`, then I see a table of my watches, each row showing watch, asking price, and current trade state.
- Given a trade is in `SHIPPED`, then the row shows a tracking link for the stored tracking number.
- Given a trade is in `AUTH_FAILED`, then the row shows the failure reason from the authentication report.
- Given a trade needs no action, then no CTA is shown on the row.
- Actions are state-aware: only transitions valid in the current state are offered.

### US-SELLER-002 — Mark an ESCROW_FUNDED trade as shipped
**SRS:** UI-SELLER-003, TRADE-005
- **As** a seller,
- **I want** a "Mark shipped" CTA with a tracking-number form on ESCROW_FUNDED trades,
- **So that** I can hand the watch to the shipping partner and start the SLA clock.

**Acceptance criteria:**
- Given a trade in `ESCROW_FUNDED`, when I click "Mark shipped", then a form asks for a tracking number.
- When I submit a valid tracking number, then the trade transitions to `SHIPPED` and the dashboard shows the tracking link.
- When I submit an empty tracking number, then I get a client-side validation error and no request is sent.
- While the request is in flight the button is disabled; on server error I see an error message and the trade stays `ESCROW_FUNDED`.

### US-SELLER-003 — Create a watch listing with a multi-step form
**SRS:** UI-SELLER-005, UI-SELLER-006, WATCH-001
- **As** a seller,
- **I want** a multi-step create-listing form with client-side validation and optimistic UI,
- **So that** I can publish a watch quickly and get immediate feedback.

**Acceptance criteria:**
- The form has distinct steps (e.g. identity/reference, condition & price, photos, review).
- Each step validates before advancing; invalid fields are marked inline.
- Given a valid submission, then the listing is created optimistically in the dashboard list; if the server returns an error, the optimistic row rolls back and an error is shown.
- After creation the listing appears on my dashboard as a `DRAFT` trade with a "Submit for authentication" action.

### US-SELLER-004 — Submit a DRAFT trade for authentication
**SRS:** TRADE-002
- **As** a seller,
- **I want** to submit a draft trade for authentication,
- **So that** the authenticator can verify the watch.

**Acceptance criteria:**
- Given a `DRAFT` trade, when I click "Submit for authentication", then the trade moves to `PENDING_AUTH`.
- A `DRAFT` trade cannot be submitted twice (button is disabled once submitted).

### US-SELLER-005 — View my trade detail with the seller projection
**SRS:** UI-SELLER-007, TRADE-009, SEC-003
- **As** a seller,
- **I want** a trade detail view showing my net payout, commission, shipment SLA, and the watch's passport history,
- **So that** I understand exactly what I will receive and when.

**Acceptance criteria:**
- The view shows gross price, a **7% commission** line item, and the net payout.
- For `ESCROW_FUNDED` and `SHIPPED`, a countdown to the shipment SLA deadline is shown (red when past due).
- The passport entry history for the watch is rendered from the public passport endpoint.
- The seller projection never shows the buyer's funded amount, payment method, or dispute-specific details.

---

## 4. Buyer Checkout

### US-BUYER-001 — Browse the public catalogue
**SRS:** UI-BUYER-001, UI-BUYER-002, WATCH-002
- **As** a visitor (authenticated or not),
- **I want** an SEO-correct, server-rendered catalogue with search-param pagination,
- **So that** I can find a watch and be confident it is a legitimate, verified listing.

**Acceptance criteria:**
- The catalogue is a Server Component with a meaningful `<title>`, meta description, canonical URL, and OpenGraph tags.
- Each listing renders structured data (e.g. JSON-LD product schema).
- Pagination is driven by search params (e.g. `?page=2`), not client state, so URLs are shareable and crawlable.
- Only watch listings without an active non-terminal trade are shown as purchasable.

### US-BUYER-002 — View a public watch detail with its passport history
**SRS:** UI-BUYER-003, PASSPORT-006, PASSPORT-004, PASSPORT-005
- **As** a visitor,
- **I want** a server-rendered watch detail page that shows the full passport history with a verified/not-verified flag,
- **So that** the passport is my trust signal before I commit funds.

**Acceptance criteria:**
- The page is server-rendered and SEO-correct (title, description, canonical, OpenGraph, structured data).
- The passport history is fetched from the public `GET /passport/by-serial/:serial` endpoint and rendered as a chronological chain.
- Given an intact ledger, the page shows a **"Verified"** badge.
- Given a tampered ledger row, the page shows **"Not verified"** without crashing.

### US-BUYER-003 — Initiate a trade (checkout start)
**SRS:** TRADE-001, UI-BUYER-003
- **As** an authenticated buyer,
- **I want** to start checkout on a watch I'm interested in,
- **So that** the authentication and escrow process begins.

**Acceptance criteria:**
- Given I am authenticated and the watch has no active non-terminal trade, when I click "Buy", then a trade is created in `DRAFT` and I am taken to the checkout page.
- Given a watch already has an active non-terminal trade, when I try to buy, then I see a "no longer available" state and cannot double-commit.
- Given I am not authenticated, when I click "Buy", then I am prompted to log in first.

### US-BUYER-004 — Fund escrow exactly once (idempotency on the client)
**SRS:** UI-BUYER-004, ESCROW-001, ESCROW-002, ESCROW-003, REL-001
- **As** an authenticated buyer,
- **I want** to fund escrow with a client-side idempotency key,
- **So that** a double-click or a flaky network can never double-charge me.

**Acceptance criteria:**
- The checkout page generates a key and sends it in the `Idempotency-Key` header on every fund-escrow request.
- Given a double-click, then only one funding request reaches the server (the button disables while in flight).
- Given a network retry with the same key and body, then the server returns the original result and no double-funding occurs.
- Given a retry with the same key but a different body, then the server returns **409 Conflict** and the UI surfaces a conflict message.
- On success the trade moves to `ESCROW_FUNDED` and the buyer sees confirmation.

### US-BUYER-005 — Track the trade after purchase
**SRS:** TRADE-009
- **As** a buyer,
- **I want** to see my trade's live state (authentication, funding, shipment, delivery),
- **So that** I know where my watch and my money are.

**Acceptance criteria:**
- The post-purchase view shows the current state along the state machine and, once shipped, the tracking link.
- The buyer projection shows the funded amount and dispute deadline but never the seller's payout, commission, or payment details.

### US-BUYER-006 — Release funds to the seller
**SRS:** TRADE-007, ESCROW-004, UI-BUYER-005
- **As** a buyer,
- **I want** a "Release funds" CTA once my watch is delivered,
- **So that** the seller is paid only when I have the watch.

**Acceptance criteria:**
- The "Release funds" CTA appears only when the trade is `DELIVERED` (or auto-releases after the window).
- Given I click release, then the trade transitions to `RELEASED` and the seller is credited exactly once (no other code path can credit them).
- The CTA is disabled once the trade leaves `DELIVERED`.

### US-BUYER-007 — Raise a dispute inside the window
**SRS:** TRADE-008, UI-BUYER-005
- **As** a buyer,
- **I want** a "Raise dispute" CTA with a reason field inside the dispute window,
- **So that** I can hold funds if the watch is not as described.

**Acceptance criteria:**
- The dispute CTA is available only while the trade is `DELIVERED` and the dispute window has not lapsed.
- A countdown to the dispute-window deadline is shown on the page.
- Given I submit a dispute with a reason, then the trade moves to `DISPUTED` and funds remain held.
- The dispute CTA is unavailable outside the window.

---

## 5. Authenticator / Admin

### US-AUTH-002 — Record an authentication verdict (stub admin endpoint)
**SRS:** TRADE-003, AUTH-003
- **As** an authenticator (or admin panel member),
- **I want** to record a PASS / FAIL / INCONCLUSIVE verdict for a pending trade,
- **So that** the trade can progress to escrow funding or fail cleanly.

**Acceptance criteria:**
- Given a trade in `PENDING_AUTH`, when I submit a verdict, then the trade moves to `AUTH_PASSED` (on PASS) or `AUTH_FAILED` (on FAIL / INCONCLUSIVE).
- On `AUTH_FAILED` the reason surfaces in the seller dashboard and on the buyer's checkout view.
- A verdict can only be recorded once per trade.

---

## 6. Mapping to SRS

| Story | SRS Requirement IDs |
|-------|--------------------|
| US-AUTH-001 | AUTH-001, AUTH-002, SEC-001 |
| US-SELLER-001 | UI-SELLER-001, UI-SELLER-002, UI-SELLER-004 |
| US-SELLER-002 | UI-SELLER-003, TRADE-005 |
| US-SELLER-003 | UI-SELLER-005, UI-SELLER-006, WATCH-001 |
| US-SELLER-004 | TRADE-002 |
| US-SELLER-005 | UI-SELLER-007, TRADE-009, SEC-003 |
| US-BUYER-001 | UI-BUYER-001, UI-BUYER-002, WATCH-002 |
| US-BUYER-002 | UI-BUYER-003, PASSPORT-004/005/006 |
| US-BUYER-003 | TRADE-001 |
| US-BUYER-004 | UI-BUYER-004, ESCROW-001/002/003, REL-001 |
| US-BUYER-005 | TRADE-009 |
| US-BUYER-006 | TRADE-007, ESCROW-004, UI-BUYER-005 |
| US-BUYER-007 | TRADE-008, UI-BUYER-005 |
| US-AUTH-002 | TRADE-003, AUTH-003 |
