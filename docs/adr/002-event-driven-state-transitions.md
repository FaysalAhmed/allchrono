# ADR 002: Event-Driven State Transitions

## Status

Proposed

## Context

The Trade aggregate has a complex state machine with strict transition guards and hard invariants. The team must decide how to implement state transitions: synchronous method calls within the aggregate, an event-sourcing pattern, or an event-driven approach with domain events.

## Decision

We will use **synchronous state transition methods within the Trade aggregate**, with domain events emitted for side effects (e.g., sending notifications, updating projections). We will not use event sourcing.

## Rationale

1. **Simplicity**: The state machine has a well-defined set of transitions with guards. Synchronous methods within the aggregate root are the simplest way to enforce these guards and maintain invariants.
2. **Transactional integrity**: NestJS supports database transactions via `@Transaction()` decorators or `Prisma.$transaction()`. State transitions and side effects can be committed atomically.
3. **Debuggability**: Synchronous transitions are easier to trace in logs and debug than asynchronous event chains. The state of a Trade at any point is always consistent.
4. **No event store needed**: The project does not require an audit trail of every state change beyond the Passport ledger. The Passport module already provides append-only history for the watch.
5. **Domain events for side effects**: Emitting domain events (e.g., `TradeStateChangeEvent`) allows the application layer to react to state changes (e.g., send email notifications, update search indexes) without coupling the side effects to the aggregate logic.

## Alternatives Considered

- **Event sourcing**: Would provide a complete audit log but adds significant complexity (event store, snapshotting, rehydration) that is not justified for this exercise.
- **State machine library (e.g., XState)**: Provides formal state machine verification but introduces an external dependency and abstraction that may obscure the domain logic for reviewers.
- **Pure event-driven**: Events trigger state changes asynchronously, which risks eventual consistency issues and makes it harder to enforce hard invariants.

## Consequences

- The `trading` module exposes methods like `submitForAuth()`, `recordAuthVerdict()`, `fundEscrow()`, `markShipped()`, etc. on the Trade aggregate.
- Each method validates the transition guard and throws if invalid.
- Domain events are emitted after successful transitions for application-layer handlers.
- The Passport ledger entries are created synchronously within the same transaction as the state transition.