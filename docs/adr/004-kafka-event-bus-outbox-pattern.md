# ADR 004: Kafka Event Bus with Transactional Outbox Pattern

## Status

Accepted

## Context

The Trade aggregate emits domain events via an in-process `EventEmitter2` bus after each state transition. While this works for application-layer handlers within the same NestJS process, it has two critical limitations:

1. **No cross-service decoupling**: Events cannot be consumed by external services (search indexing, notification workers, analytics pipelines) without tight coupling to the NestJS runtime.
2. **No transactional atomicity guarantee**: If the application crashes after the DB commit but before the `eventEmitter.emit()` call, the event is silently lost. There is no durable record that an event was generated.

The team must decide how to introduce a durable event bus that provides transactional safety and supports future microservice decomposition.

## Decision

We will adopt **Apache Kafka (via Redpanda)** as the external event bus, backed by the **Transactional Outbox Pattern** with a polling-based relay.

### Components

| Component | Implementation |
|-----------|---------------|
| Message broker | Redpanda (Kafka API-compatible, single container) |
| Kafka client | `kafkajs` library |
| Outbox table | `outbox_events` in PostgreSQL (same DB as domain entities) |
| Relay | `OutboxRelayService` — polls `PENDING` rows every 2 seconds, publishes to Kafka, marks `PROCESSED` |
| Event writer | `OutboxService.createEvent(tx, event)` — called within the same `$transaction` as the state change |

### Architecture

```
┌─────────────────────────────────────────────────────┐
│  NestJS Backend                                     │
│                                                     │
│  TradeApplicationService                            │
│    $transaction {                                   │
│      UPDATE trade SET state = ...;                  │
│      INSERT INTO outbox_events (...);  ◄── atomic   │
│    }                                                │
│    eventEmitter.emit(...)  ◄── in-process (kept)    │
│                                                     │
│  OutboxRelayService (poll every 2s)                 │
│    SELECT * FROM outbox_events WHERE status='PENDING│
│    → kafkaProducer.publish(allchrono.trade-events)  │
│    UPDATE status = 'PROCESSED'                      │
└──────────────────────┬──────────────────────────────┘
                       │ Kafka API
                ┌──────▼──────┐
                │   Redpanda   │
                │ (Kafka compat│
                └─────────────┘
```

### Outbox Event Schema

```sql
CREATE TABLE outbox_events (
  id            UUID PRIMARY KEY,
  aggregateType VARCHAR(50) NOT NULL,   -- TRADE, ESCROW, WATCH
  aggregateId   TEXT NOT NULL,
  eventType     VARCHAR(100) NOT NULL,  -- TRADE_CREATED, TRADE_SHIPPED, etc.
  payload       JSONB NOT NULL,
  status        VARCHAR(20) DEFAULT 'PENDING',  -- PENDING, PROCESSED, FAILED
  createdAt     TIMESTAMP DEFAULT NOW(),
  processedAt   TIMESTAMP
);
```

### Kafka Topics

| Topic | Content |
|-------|---------|
| `allchrono.trade-events` | All trade lifecycle events (created, state changes, funded, shipped, etc.) |
| `allchrono.escrow-events` | Reserved for future escrow-specific events |
| `allchrono.passport-events` | Reserved for passport ledger events |

### Event Types

| Event Type | Aggregate | Trigger |
|-----------|-----------|---------|
| `TRADE_CREATED` | TRADE | New draft created |
| `TRADE_SUBMITTED_FOR_AUTH` | TRADE | Seller submits for authentication |
| `TRADE_AUTH_PASSED` | TRADE | Authenticator passes |
| `TRADE_AUTH_FAILED` | TRADE | Authenticator fails |
| `TRADE_FUNDED` | TRADE | Buyer funds escrow |
| `TRADE_SHIPPED` | TRADE | Seller ships watch |
| `TRADE_DELIVERED` | TRADE | Watch delivered |
| `TRADE_DISPUTED` | TRADE | Buyer raises dispute |
| `TRADE_RELEASED` | TRADE | Seller receives payout |
| `TRADE_REFUNDED` | TRADE | Buyer receives refund |
| `TRADE_CANCELLED` | TRADE | Trade cancelled |
| `TRADE_EXPIRED` | TRADE | Trade expired |
| `TRADE_LOST_IN_TRANSIT` | TRADE | Watch lost in transit |

## Rationale

1. **Transactional atomicity**: Writing the outbox event inside the same `$transaction` as the state change guarantees that either both succeed or neither persists. The relay is decoupled — Kafka availability does not affect DB transactions.

2. **Resilient relay**: The polling relay handles Kafka outages gracefully. Failed publishes are retried on the next poll cycle. No events are lost if the broker is temporarily unavailable.

3. **Redpanda over Kafka**: Redpanda is a single-binary, Kafka API-compatible broker that requires no Zookeeper/KRaft setup. It fits in a single ~50MB Docker container, making it ideal for development and demonstration. Production deployments can swap to a real Kafka cluster without code changes.

4. **`kafkajs` over `@nestjs/microservices`**: `kafkajs` is a lightweight, well-maintained Kafka client without the overhead of NestJS's microservices transport layer. It provides idempotent producer support out of the box.

5. **Preserves in-process events**: The existing `EventEmitter2` bus and `@OnEvent` listeners remain unchanged. They serve as the in-process notification mechanism for logging, while Kafka is the external event bus for cross-service communication.

6. **Polling over CDC**: Change Data Capture (e.g., Debezium) would provide lower latency but requires additional infrastructure (Kafka Connect, plugin installation). Polling is simpler, well-understood, and sufficient for the current scale (< 1 event/second).

## Alternatives Considered

- **Direct Kafka publish (no outbox)**: Simpler but creates a dual-write problem — if the DB commit succeeds but the Kafka publish fails, the system is inconsistent. The outbox pattern eliminates this.
- **PostgreSQL LISTEN/NOTIFY**: Lower latency than polling but requires persistent connections and does not integrate with Kafka. Would need a separate bridge.
- **Debezium CDC**: Production-grade outbox relay but adds significant infrastructure complexity (Kafka Connect, Debezium connector, plugin) that is not justified at this scale.
- **Redis Streams / Bull**: Alternative message brokers but do not provide the Kafka ecosystem compatibility needed for future microservice decomposition.

## Consequences

- **All state transitions must be wrapped in `$transaction`**: Methods in `TradeApplicationService` that were not previously transactional (e.g., `createDraft`, `submitForAuth`, `markShipped`) are now wrapped in `Prisma.$transaction` to ensure atomic outbox writes.
- **New infrastructure dependency**: The `docker-compose.yml` now includes a Redpanda container. The backend requires `KAFKA_BROKERS` environment variable.
- **Outbox table growth**: Processed events accumulate in `outbox_events`. A cleanup job should be added for production (not required for demo).
- **Relay is best-effort**: Failed events are retried but not dead-lettered. For production, consider adding a `FAILED` status with a dead-letter queue.
