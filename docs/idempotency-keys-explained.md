# 🛡️ Why We Use Idempotency Keys in AllChrono

## Overview

In **AllChrono**, luxury watch trades involve significant financial deposits (often \$10,000–\$50,000+ into escrow). Under real-world network conditions, write operations like escrow funding (`POST /trades/:id/fund-escrow`) and passport entry logging (`appendEntry()`) require **Idempotency Keys** to prevent double-charging and duplicate state mutations.

---

## 1. The Real-World Problems We Solve

### Problem 1: The Network Timeout ("Lost Ack")
1. Buyer submits `$12,500` escrow payment.
2. The backend receives the request, charges the buyer, and updates state to `ESCROW_FUNDED`.
3. Before the HTTP response reaches the buyer, the buyer's Wi-Fi drops or times out.
4. The buyer's browser automatically retries the payment request.
   - **Without Idempotency Key**: The server treats the retry as a second payment $\rightarrow$ **Buyer is charged \$25,000**!
   - **With Idempotency Key**: Server detects the same `Idempotency-Key` $\rightarrow$ **Returns cached success response without double-charging**.

### Problem 2: Rapid Double-Clicking
1. Buyer clicks "Fund Escrow" twice rapidly due to UI latency.
   - **Without Idempotency Key**: Two parallel write requests hit the server $\rightarrow$ Risk of double processing or race conditions.
   - **With Idempotency Key**: Both requests share the exact same key $\rightarrow$ Second request gets the cached response instantly.

---

## 2. How the Server Handles Idempotency Keys

When a client sends an `Idempotency-Key: "key_uuid_123"` header:

```mermaid
flowchart TD
    Client[Client Request with Idempotency-Key] --> DBCheck{Key Exists in DB?}
    DBCheck -- No (First Visit) --> Process[Execute Domain Logic & Escrow Fund]
    Process --> StoreKey[Save Key + Body Hash + Response in DB]
    StoreKey --> ReturnSuccess[Return HTTP 200/201 Success]
    
    DBCheck -- Yes (Duplicate Request) --> BodyCheck{Is Request Body Identical?}
    BodyCheck -- Yes (Same Payload) --> ReturnCached[Return Cached Original Response - Safe Replay]
    BodyCheck -- No (Different Payload) --> ReturnConflict[Return HTTP 409 Conflict Exception]
```

### Response Guarantees:

1. **Exact Retry (Same Key + Same Body)**:
   Returns the previously stored HTTP response object. Zero duplicate database writes, zero double-charging.
2. **Key Misuse (Same Key + Different Body)**:
   Throws an **HTTP 409 Conflict** (`Idempotency-Key already used with a different request body`), guarding against request tampering or key collision.
