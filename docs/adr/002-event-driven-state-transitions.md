# ADR 002: Event-Driven State Transitions

## Status

Accepted

## Context

The Trade aggregate has a complex state machine with strict transition guards and hard invariants. The team must decide how to implement state transitions: synchronous method calls within the aggregate, an event-sourcing pattern, or an event-driven approach with domain events.

## Decision

We will use **synchronous state transition methods within the Trade aggregate**, with domain events emitted for side effects (e.g., sending notifications, updating projections). We will not use event sourcing.

## Rationale

1. **Simplicity**: The state machine has a well-defined set of transitions with guards. Synchronous methods within the aggregate root are the simplest way to enforce these guards and maintain invariants.
2. **Transactional integrity**: The aggregate mutation is persisted atomically via `Prisma.$transaction()`. Note that the **side effects** (domain events) are *not* committed in the same transaction — they are emitted after the write (see [Known Gaps](#known-gaps) below).
3. **Debuggability**: Synchronous transitions are easier to trace in logs and debug than asynchronous event chains. The state of a Trade at any point is always consistent.
4. **No event store needed**: The project does not require an audit trail of every state change beyond the Passport ledger. The Passport module already provides append-only history for the watch.
5. **Domain events for side effects**: Emitting domain events (e.g., `TradeStateChangedEvent`) allows the application layer to react to state changes (e.g., send email notifications, update search indexes) without coupling the side effects to the aggregate logic.

## Alternatives Considered

- **Event sourcing**: Would provide a complete audit log but adds significant complexity (event store, snapshotting, rehydration) that is not justified for this exercise.
- **State machine library (e.g., XState)**: Provides formal state machine verification but introduces an external dependency and abstraction that may obscure the domain logic for reviewers.
- **Pure event-driven**: Events trigger state changes asynchronously, which risks eventual consistency issues and makes it harder to enforce hard invariants.

## Consequences

- The `trading` module exposes methods like `submitForAuth()`, `recordAuthVerdict()`, `fundEscrow()`, `markShipped()`, etc. on the Trade aggregate.
- Each method validates the transition guard and throws if invalid.
- Domain events are emitted after successful transitions for application-layer handlers.
- Domain events (`trade.state.changed`, `auth.verdict.recorded`, `trade.shipped`, …) are emitted via `@nestjs/event-emitter`'s `EventEmitter2` from `TradeApplicationService` **after** the Prisma write, and are consumed synchronously by in-process listeners.

## Known Gaps

The following deviations between this ADR and the current implementation are deliberate scope cuts for the take-home, but must not be mistaken for full production eventing:

1. **Side effects are not atomic.** Events are emitted post-commit, outside the `Prisma.$transaction()`. Only `recordAuthVerdict()` wraps both writes and emits, and even there listeners write through the injected `PrismaService` rather than the transaction client. A crash between commit and emit drops the event. There is **no transactional outbox**; the safe long-term fix is an outbox table consumed by a relay (see `docs/interview/interview-preparation.md` Tradeoff 3).
2. **The Passport ledger is not wired to trade events.** The consequence above — *"Passport ledger entries are created synchronously within the same transaction as the state transition"* — is **not implemented**. `PassportService.appendEntry()` (`backend/src/passport/passport.service.ts`) is invoked only by the seed script and e2e tests; no `passport` module listener subscribes to trade events, and runtime watch creation (`backend/src/watches/watches.service.ts`) creates a passport without a genesis ledger entry. The `eventId`-based idempotency plumbing in `appendEntry` is production-ready but currently dormant.
3. **Event consumers are logging-only stubs.** Three listeners exist under `backend/src/trading/events/listeners/`: `TradeLoggingListener` (plain logs), and `TradeNotificationListener` / `TradeSearchIndexListener`, which are explicit **stubs** that only `logger.debug` a `[Notification stub]` / `[Search index stub]` line. Real email/notification or search-index side effects are not implemented.
4. **`@Transaction()` decorator is not used.** The codebase relies on `Prisma.$transaction()` throughout; the NestJS `@Transaction()` decorator mentioned in the original rationale does not exist in this stack.