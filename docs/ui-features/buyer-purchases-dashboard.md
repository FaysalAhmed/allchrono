# 🛍️ Buyer Purchases & Past Checkouts Dashboard

This document details the architecture, routing, trade state filtering, and CTA workflows for the **Buyer Purchases & Past Checkouts Dashboard** in **AllChrono**.

---

## 🎯 Purpose & Workflow Overview

The **My Purchases** dashboard (`/purchases`) provides buyers with a centralized portal to monitor active watch purchases, fund escrow when timepieces pass authentication inspection, track shipments in real-time, and view historical completed checkouts.

---

## 💻 Technical Implementation Details

### 1. Page Component ([`purchases/page.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/purchases/page.tsx))
* **Route**: `/purchases`
* **Protection**: Guarded by `<RequireAuth>` (redirects unauthenticated users to `/login`).
* **API Call**: `api.listTrades()` (fetches trades where the logged-in user is the buyer).

### 2. State Categorization & Actions

Trades are partitioned into two main sections based on state:

#### A. Active Checkouts & Orders (`ACTIVE_STATES`)
Includes states requiring ongoing buyer attention or tracking:
- **`AUTH_PASSED`**: Displays a prominent **"💳 Fund Escrow Now"** CTA button linking directly to `/checkout/:tradeId`.
- **`DELIVERED`**: Displays a **"✅ Confirm & Release Payout"** CTA button linking directly to `/checkout/:tradeId` for confirmation or dispute creation.
- **`ESCROW_FUNDED` / `SHIPPED` / `DISPUTED`**: Displays **"View Order Status"** with live tracking status.

#### B. Completed & Past Purchases History
Includes terminal and closed states:
- **`RELEASED`**: Completed purchase (funds released to seller).
- **`REFUNDED_PRE_SHIP`** / **`REFUNDED_POST_DELIVERY`**: Refunded trades.
- **`AUTH_FAILED`** / **`CANCELLED`** / **`EXPIRED`**: Terminated trades.

---

## 🧭 Navigation Integration ([`Header.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/Header.tsx))

Added **My Purchases** (`/purchases`) to `NAV_LINKS` in `Header.tsx` for instant single-click access across all application pages.

---

## 🔑 Demo & Local Testing

1. Log in as a buyer at `/login`:
   - **Email**: `buyer@allchrono.dev`
   - **Password**: `password123`
2. Click **My Purchases** in the top navigation bar or visit `http://localhost:3000/purchases`.
3. View active checkouts (e.g. `AUTH_PASSED` trades awaiting escrow funding) and completed trade history.
