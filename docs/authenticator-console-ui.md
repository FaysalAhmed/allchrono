# 🔬 Authenticator Console & Verification Workflow

This document details the watch authentication workflow and frontend **Authenticator Console UI** implementation for horological specialists and administrators in the **AllChrono** secondary luxury watch platform.

---

## 🎯 Purpose & Workflow Overview

Before an escrow payment can be funded for a watch trade, the physical watch must undergo authentication verification by a certified specialist.

### Authentication Workflow & State Transitions
1. **Trade Creation**: Seller creates a watch trade listing (State: `DRAFT`).
2. **Submission for Authentication**: Seller submits trade for inspection (State: `PENDING_AUTH`).
3. **Inspection & Verdict**: Authenticator logs into the platform, inspects the timepiece, and records a verdict:
   - **`PASS`**: State transitions to `AUTH_PASSED` (Buyer is cleared to fund escrow).
   - **`FAIL`**: State transitions to `AUTH_FAILED` (Terminal state; watch is returned to seller).

---

## 💻 Technical Implementation Details

### 1. API Integration (`POST /trades/:id/authentication-verdict`)

#### Backend Endpoint ([`authentication.controller.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/authentication/authentication.controller.ts))
* **Route**: `POST /trades/:id/authentication-verdict`
* **Guards**: `JwtAuthGuard`, `RolesGuard` (`@Roles('AUTHENTICATOR', 'ADMIN')`)
* **Request Payload**:
  ```json
  {
    "verdict": "PASS",
    "notes": "Movement, case, and dial confirmed authentic.",
    "photoHashes": ["a3f0c9b1e5d8472a8b6f", "c81e7d2a9b04f65c3e12"]
  }
  ```
* **Database Action**: Creates an immutable record in `authentication_reports` and executes state transition (`PENDING_AUTH` $\rightarrow$ `AUTH_PASSED` or `AUTH_FAILED`).

#### Frontend API Client ([`api.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/lib/api.ts#L403))
```typescript
recordAuthVerdict(
  tradeId: string,
  payload: { verdict: 'PASS' | 'FAIL'; notes?: string; photoHashes?: string[] },
  token?: string,
): Promise<Trade> {
  return request<Trade>(
    `/trades/${encodeURIComponent(tradeId)}/authentication-verdict`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
      token,
    },
  );
}
```

---

### 2. Frontend Authenticator Console UI ([`authenticator/page.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/authenticator/page.tsx))

#### Access Control & Role Protection
Guarded using `<RequireAuth allowedRoles={['AUTHENTICATOR', 'ADMIN']}>`.

#### User Experience & Interactive Features
* **Pending Inspection Queue**: Filters and displays all trades currently in `PENDING_AUTH` state requiring physical verification.
* **Watch Details Card**: Displays brand, model, reference number, serial number, and trade ID.
* **Interactive Verdict Modal**:
  - Radio toggle for `PASS (Authentic)` vs `FAIL (Counterfeit / Rejected)`.
  - Detailed inspection notes textarea.
  - Comma-separated photo hashes input.
  - Submit CTA button with loading and success feedback indicators.

---

* **Role**: `AUTHENTICATOR`

---

## 🛠️ Data Handling & Resilience Fixes

### 1. Robust API Payload Unwrapping (`api.listTrades`)
The backend `GET /trades` endpoint returns a raw JSON array `Trade[]` rather than an object envelope `{ data: Trade[] }`.
To prevent client-side runtime errors (`TypeError: Cannot read properties of undefined (reading 'filter')`), `api.listTrades()` was updated to handle both raw array and object envelope responses:
```typescript
listTrades(token?: string): Promise<SellerTradeProjection[]> {
  return request<SellerTradeProjection[] | { data: SellerTradeProjection[] }>(
    '/trades',
    { token },
  ).then((res) => (Array.isArray(res) ? res : res?.data ?? []));
}
```

### 2. Token Synchronization & Render Safety (`authenticator/page.tsx`)
* **Token Retrieval**: Token resolution now comes from the Zustand auth store (`useAuthStore` persisted under `allchrono-auth`), injected automatically by `api.request()` — the authenticator page subscribes via `useTrades` (`hooks/use-trades.ts`) and records verdicts via `useRecordAuthVerdict`.
* **Defensive Rendering**: Secured trade array filtering with fallback checks `(trades || []).filter(...)` to guarantee the UI remains resilient during initial data fetch or network failures.

