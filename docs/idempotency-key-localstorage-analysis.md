# 🔐 Architectural Evaluation: Storing Idempotency Keys in LocalStorage

## Overview

A common design question in frontend architecture is whether storing an **Idempotency Key** in `window.localStorage` (as done in [`frontend/src/lib/api.ts:L246-L264`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/lib/api.ts#L246-L264) and [`FundEscrowForm.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/FundEscrowForm.tsx#L40-L58)) is considered a good or bad practice.

---

## Technical Conclusion

**No, storing an Idempotency Key in `localStorage` is NOT a bad idea.** It is a standard pattern for client-side double-submit protection.

Unlike authentication JWT tokens or sensitive session cookies, an **Idempotency Key is not a secret credential**. It is simply a randomly generated UUID (`crypto.randomUUID()`) used by the backend to identify duplicated HTTP write requests.

---

## 🟢 Advantages (Why it is useful)

1. **Survives Crashes & Network Drops**:
   - If a buyer submits an escrow payment and their browser tab crashes or network disconnects before receiving the response, the key remains in `localStorage`.
   - On page reload, retrying the operation re-uses the same key, allowing the backend to replay the cached transaction rather than double-charging.

2. **Tab Synchronization**:
   - Prevents duplicate submissions if a user opens the same trade checkout in multiple browser tabs simultaneously.

---

## ⚠️ Potential Gotchas & Best Practices

1. **Stale Keys (Unbounded Growth)**:
   - **Risk**: Keys stored permanently in `localStorage` accumulate over time.
   - **Best Practice**: Clear the key (`localStorage.removeItem()`) immediately after receiving a successful HTTP 200/201 response.

2. **Payload Change Conflict (HTTP 409)**:
   - **Risk**: Reusing a key when the user changes the funding amount triggers an HTTP 409 Conflict (`Idempotency-Key already used with a different request body`).
   - **Best Practice**: Key the storage entry by both `tradeId` and payload parameter, or generate a new key if the input form amount is modified.

3. **Multi-User / Shared Workstation Safety**:
   - **Risk**: User B logs into the same browser and accesses a trade left in `localStorage` by User A.
   - **Best Practice**: Clear idempotency keys on user logout (`clearStoredToken()`) or namespace keys by user ID (`allchrono.idempotency.<userId>.<tradeId>`).
