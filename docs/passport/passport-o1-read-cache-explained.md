# ⚡ Understanding the $O(1)$ Passport Verification Read-Cache

## Overview

This document explains the concept of the **$O(1)$ Passport Verification Read-Cache**, why the current implementation is **$O(N)$**, and how caching reduces database load and CPU usage under high traffic (1 Million+ users).

---

## 1. The Current Problem: $O(N)$ Verification Cost

Currently, whenever a public user opens a watch page (`GET /passport/by-serial/:serial`), [`PassportService.getBySerial()`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts#L153-L186) performs the following steps **on every single HTTP request**:

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant API as NestJS API
    participant DB as Postgres DB
    participant CPU as Node.js CPU

    Client->>API: GET /passport/by-serial/M882310
    API->>DB: SELECT * FROM ledger_entries WHERE passportId = ... (Fetches N rows)
    DB-->>API: Returns N entries
    loop For each entry (1 to N)
        API->>CPU: Run SHA-256 Hash Calculation (this.signer.hashEntry)
        CPU-->>API: Recomputed Hash
    end
    API-->>Client: { verified: true, entries: [...] }
```

### Why this is $O(N)$ (Linear Time):
- If a watch has $N = 50$ ledger entries (transfers, authenticity checks, service records):
  - **50 database row reads** per page load.
  - **50 CPU cryptographic SHA-256 calculations** per page load.
- With 1,000,000 users browsing watches, the system runs tens of millions of repetitive SHA-256 hash checks every minute, wasting CPU and saturating PostgreSQL connections.

---

## 2. The Solution: $O(1)$ Redis Read-Cache (Constant Time)

With an **$O(1)$ Read-Cache**, we place **Redis** in front of the verification algorithm:

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant API as NestJS API
    participant Redis as Redis Cache
    participant DB as Postgres DB

    Client->>API: GET /passport/by-serial/M882310
    API->>Redis: GET passport:serial:M882310
    alt Cache Hit (Sub-millisecond < 1ms)
        Redis-->>API: Pre-verified JSON Payload
        API-->>Client: Return Cached Result (O(1) Instant)
    else Cache Miss (First time or invalidated)
        Redis-->>API: null
        API->>DB: Fetch entries & verify SHA-256 chain (O(N))
        DB-->>API: Verified Result
        API->>Redis: SET passport:serial:M882310 payload EX 3600
        API-->>Client: Return Result
    end
```

### Why this is $O(1)$ (Constant Time):
- **$O(1)$ Lookup**: Fetching a key from Redis (`GET passport:serial:M882310`) takes **< 1ms**, regardless of whether the passport has 5 entries or 10,000 entries.
- **Zero CPU Hashing on Reads**: Millions of public catalogue visitors get instantaneous responses directly from Redis without hitting PostgreSQL or computing SHA-256 hashes.
- **Write-Time Cache Invalidation**: When a seller or authenticator appends a new entry via `appendEntry()`, the API executes `DEL passport:serial:M882310` in Redis so the next read re-verifies and updates the cache.
