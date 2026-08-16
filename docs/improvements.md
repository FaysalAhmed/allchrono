# AllChrono — Technical Improvement & Architecture Roadmap

This document outlines key technical, architectural, operational, and UX improvements for the **AllChrono Secondary Luxury Watch Platform**. The proposals are structured to elevate the project from a functional domain prototype to an enterprise-grade, high-concurrency, production-ready platform.

---

## 🎯 Executive Summary & Prioritization Matrix

| Area | Improvement Proposal | Priority | Effort | Key Benefit |
|---|---|---|---|---|
| **Ledger** | O(1) Passport Hash-Chain Checkpointing | 🔴 High | Medium | Eliminates read-performance degradation as passport history grows |
| **State Machine** | Background Job Workers for Automated SLA Enforcers | 🔴 High | Medium | Auto-executes cancellations on shipment breach and auto-releases on dispute window expiry |
| **Concurrency** | Optimistic/Pessimistic Locking on Trade Aggregate | 🔴 High | Low | Prevents race conditions during simultaneous state transitions |
| **Data Integrity** | Outbox Pattern for Domain Event Dispatching | 🟡 Medium | Medium | Guarantees At-Least-Once delivery of event side-effects across process restarts |
| **Escrow** | Idempotency Key Pruning & Redis Layering | 🟡 Medium | Low | Prevents unbounded PostgreSQL table growth and reduces read latency |
| **Security** | Hardware Key Management (KMS) & Signature Key Rotation | 🟡 Medium | High | Protects passport signing keys and supports cryptographic key lifecycle |
| **Security** | API Rate Limiting & Throttling | 🔴 High | Low | Prevents DoS on public passport lookup & auth endpoints |
| **Frontend UI** | Real-Time Live Status Updates (WebSockets / SSE) | 🟡 Medium | Medium | Provides instant feedback for buyers/sellers without manual refresh |
| **Frontend UX** | Playwright End-to-End Browser Test Suite | 🟡 Medium | Medium | Validates full multi-actor workflows in simulated browser sessions |
| **Observability** | Structured JSON Logging & OpenTelemetry Metrics | 🟢 Low | Medium | Enables distributed tracing and APM performance monitoring |
| **Infrastructure** | Multi-Stage Docker Builds & PgBouncer Pooling | 🟢 Low | Medium | Production-grade containerization and connection handling |

---

## 🏛️ 1. Core Aggregate & State Machine Enhancements

### 1.1 Automated SLA Monitoring & Expiration Workers (BullMQ / Cron)
* **Current Limitation**: `shipmentSlaDeadline` and `disputeDeadline` timestamps are written to PostgreSQL during transitions, but expiration enforcement is passive or requires manual API triggers.
* **Proposed Solution**: Introduce background job queueing (e.g., using **BullMQ + Redis** or NestJS `@nestjs/schedule` cron workers):
  * **Shipment SLA Worker**: Periodically checks for `ESCROW_FUNDED` trades where `now() > shipmentSlaDeadline`. Automatically triggers transition to `CANCELLED` / `REFUNDED_PRE_SHIP` and issues buyer refund.
  * **Dispute Deadline Worker**: Periodically checks for `DELIVERED` trades where `now() > disputeDeadline` without active disputes. Automatically transitions state to `RELEASED` and executes seller payout.
* **Architecture Diagram**:
```
  [ Trade Aggregate ] ──(Set SLA)──> [ PostgreSQL ]
                                           ▲
  [ BullMQ / Cron Worker ] ──(Poll/Job)───┘
         │
         ▼ (Deadline Expired)
  [ Execute State Transition ] ──> [ Issue Refund / Release Payout ]
```

### 1.2 Optimistic Concurrency Control (OCC) for Trade State Transitions
* **Current Limitation**: High concurrent API hits targeting the same trade ID (e.g., simultaneous dispute trigger and seller release) rely on application-level checks in NestJS services.
* **Proposed Solution**: 
  * Add a `version Int @default(1)` column to the `Trade` model in `schema.prisma`.
  * Update transitions to use atomic `UPDATE trades SET state = :newState, version = version + 1 WHERE id = :id AND version = :currentVersion`.
  * Throw a `499 Concurrent Modification / 409 Conflict` exception if version check fails, requiring client retry.

### 1.3 Transactional Outbox Pattern for Reliable Domain Events
* **Current Limitation**: Domain events are emitted in-memory after database transaction commit (`this.eventEmitter.emit(...)`). If the application crashes immediately following DB commit, downstream listeners (notifications, search indexing) are lost.
* **Proposed Solution**:
  * Implement the **Outbox Pattern**: write domain event payloads to an `outbox_events` table within the same database transaction as the aggregate state update.
  * A separate background poller reads unprocessed outbox records and dispatches them to a broker (RabbitMQ / NATS / AWS SQS) with guaranteed At-Least-Once delivery.

---

## 📜 2. Cryptographic Passport Ledger Enhancements

### 2.1 O(1) Checkpointed / Merkle-Tree Passport Verification
* **Current Limitation**: `GET /passport/by-serial/:serial` performs sequential $O(N)$ hash-chain verification from the genesis entry to the latest entry on every read request. For passports with dozens of entries, this slows down response time.
* **Proposed Solution**:
  * Store a `verified_checkpoint_hash` and `verified_up_to_entry_id` snapshot in a cached store or passport summary column.
  * On read, perform incremental verification starting from the last trusted checkpoint rather than genesis.
  * Alternatively, implement a **Merkle Tree Root** for each passport version, enabling $O(\log N)$ inclusion proofs.

### 2.2 KMS Integration & Key Rotation for Passport Signers
* **Current Limitation**: `PASSPORT_SIGNER_PRIVATE_KEY` uses a static Ed25519/RSA private key passed via environment variable.
* **Proposed Solution**:
  * Interface with **AWS KMS**, **HashiCorp Vault**, or **GCP Cloud KMS** for hardware-backed signing operations (`signAsAuthenticator`).
  * Include a `kid` (Key ID) header in each ledger entry payload to support seamless signature key rotation while maintaining backward verification compatibility for older entries.

---

## 🔒 3. API Security & Idempotency Optimizations

### 3.1 Idempotency Key TTL & Redis Caching Layer
* **Current Limitation**: `idempotency_keys` table in PostgreSQL grows indefinitely without expiration or cleanup mechanisms.
* **Proposed Solution**:
  * Add an `expiresAt DateTime` column (e.g. 24-48 hours TTL) to `IdempotencyKey` model.
  * Add an automated PostgreSQL `pg_cron` schedule or NestJS cleanup task: `DELETE FROM idempotency_keys WHERE createdAt < NOW() - INTERVAL '48 hours'`.
  * For sub-millisecond check latency, cache active idempotency keys in Redis with strict TTLs, falling back to PostgreSQL for audit history.

### 3.2 API Throttling & Public Endpoint Rate Limiting
* **Current Limitation**: Unauthenticated public lookup endpoints like `GET /passport/by-serial/:serial` are susceptible to scraping and Denial of Service (DoS) attacks.
* **Proposed Solution**:
  * Integrate `@nestjs/throttler` with a Redis storage backend.
  * Apply rate limits on public endpoints (e.g. 30 requests/minute per IP) and strict limits on authentication/checkout endpoints (e.g. 5 requests/minute).

---

## 💻 4. Frontend & User Experience Improvements

### 4.1 Real-Time Status Updates via WebSockets / Server-Sent Events (SSE)
* **Current Limitation**: The Next.js frontend relies on manual page reloads or interval polling to detect trade status changes.
* **Proposed Solution**:
  * Implement a NestJS Gateway (`@WebSocketGateway()`) or SSE endpoint (`GET /trades/:id/stream`).
  * Subscribe Next.js client components to trade events so state changes (e.g., `AUTH_PASSED`, `ESCROW_FUNDED`, `DELIVERED`) update the UI reactively in real time.

### 4.2 Optimistic UI Mutations & SWR / React Query Integration
* **Current Limitation**: Actions like marking a watch as shipped or funding escrow block on full server HTTP response before updating state.
* **Proposed Solution**:
  * Upgrade frontend data fetching to **TanStack Query (React Query)** or **SWR**.
  * Use optimistic UI mutations to render immediate state transitions locally, reverting gracefully with toast alerts if the API returns an error.

### 4.3 End-to-End Browser Testing with Playwright
* **Current Limitation**: Testing currently covers NestJS unit/integration specs and React component tests, but lacks full browser E2E test coverage.
* **Proposed Solution**:
  * Add a **Playwright** test suite under `frontend/e2e/`.
  * Automate multi-role browser scenarios:
    1. Seller creates listing -> Watch enters `DRAFT`.
    2. Buyer initiates trade -> Trade enters `PENDING_AUTH`.
    3. Authenticator submits `PASS` verdict -> Trade enters `AUTH_PASSED`.
    4. Buyer funds escrow -> Trade enters `ESCROW_FUNDED`.
    5. Seller inputs tracking number -> Trade enters `SHIPPED`.
    6. Delivery & release flow completion.

---

## 📊 5. Observability & Operations

### 5.1 Structured Logging & Correlation IDs
* **Current Limitation**: Logs use standard `ConsoleLogger`, making cross-service tracing difficult in multi-container setups.
* **Proposed Solution**:
  * Replace standard logger with **Pino** or **Winston** configured for structured JSON output.
  * Introduce an HTTP Interceptor that generates a unique `X-Request-ID` header per request, propagating it through NestJS services, Prisma DB queries, and frontend requests.

### 5.2 OpenTelemetry Metrics & APM Dashboard
* **Current Limitation**: Operational metrics like state machine transition throughput, dispute rates, and escrow latency are unmonitored.
* **Proposed Solution**:
  * Add `@opentelemetry/sdk-node` and Prometheus metrics exporter.
  * Track custom metrics:
    * `allchrono_trades_total{state}` (Counter)
    * `allchrono_escrow_funding_duration_seconds` (Histogram)
    * `allchrono_passport_verification_duration_seconds` (Histogram)
    * `allchrono_disputes_total` (Counter)

---

## 🐳 6. Infrastructure & Deployment

### 6.1 Production Multi-Stage Dockerfiles
* **Current Limitation**: Development Docker setup mounts local volumes and runs development server tools.
* **Proposed Solution**:
  * Create multi-stage production `Dockerfile`s using lightweight Alpine Node images.
  * Leverage Next.js `output: 'standalone'` mode to reduce frontend docker image size from ~1GB to <150MB.

### 6.2 Connection Pooling with PgBouncer
* **Current Limitation**: Direct Node.js connections to PostgreSQL can exhaust database connection pools during traffic spikes.
* **Proposed Solution**:
  * Add **PgBouncer** service into `docker-compose.yml` operating in transaction pooling mode.
  * Update backend `DATABASE_URL` to route through PgBouncer, ensuring optimal database scaling.

---

## ✅ 7. Implemented: Frontend Performance Optimization (issue #64)

Shipped as PR targeting `develop`:

- `next/image` across `WatchCard` and the watch-detail page (AVIF/WebP via
  `images.formats`, `remotePatterns` allow-list, responsive `sizes`,
  `minimumCacheTTL: 86400`, LCP `priority` preload for the first card + detail
  photo).
- `sharp` added for the production Image Optimization API (Next falls back to
  a slower built-in encoder otherwise).
- Immutable `Cache-Control` headers for static `public/` assets; confirmed the
  built-in one-year immutable caching of hashed `/_next/static/` assets.
- `compress: true` and `reactStrictMode: true` explicitly set; `swcMinify`
  intentionally omitted (default in production; removed key in Next 16).
- Render-blocking font reduction via self-hosted `next/font/google` Inter
  (`display: swap`, `subsets: ['latin']`, CSS variable) — see the preload-link
  caveat (React 18.3 lacks `preloadFont`) in
  [frontend-performance-optimization.md](./architecture/frontend-performance-optimization.md).

The Docker image (`node:22-alpine`) installs sharp's prebuilt musl binaries
cleanly; the container serves SSR pages and AVIF images (200) on smoke test.

---

## 🔗 Related Documentation
* [System Walkthrough (`docs/walkthrough.md`)](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/walkthrough.md)
* [System Architecture Document (`docs/requirements/SAD.md`)](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/requirements/SAD.md)
* [Architecture Decision Records (`docs/adr/`)](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/adr/)
