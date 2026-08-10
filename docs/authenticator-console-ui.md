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

## 🔑 Login Credentials for Authenticators

To test the Authenticator Console UI locally or via API:
* **Route**: `http://localhost:3000/authenticator` (or `/login`)
* **Email**: `authenticator@allchrono.dev`
* **Password**: `password123`
* **Role**: `AUTHENTICATOR`
