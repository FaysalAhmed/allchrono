/**
 * Trade state machine — synchronous guard layer.
 *
 * Why a static class with an explicit transition map instead of an external
 * state-machine library or async event chain:
 *
 * 1. **Single source of truth.** ALLOWED_TRANSITIONS is the only place that
 *    declares which moves are legal. Every state change in {@link Trade} calls
 *    `assertTransition` before mutating, so the aggregate can never enter an
 *    invalid state regardless of which controller or service triggers it.
 * 2. **Transactional integrity.** State transitions run inside Prisma
 *    transactions ($transaction in escrow/release, single-query updates
 *    elsewhere). An async event bus would introduce eventual consistency and
 *    make it harder to enforce the hard invariants atomically.
 * 3. **Debuggability.** A synchronous throw on invalid transition is easy to
 *    trace in logs and tests. There is no outbox, no retry queue, and no
 *    rehydration logic to reason about.
 * 4. **No event sourcing.** The Passport ledger already provides an append-only
 *    audit trail for the watch. Trades do not need a full event store; the
 *    current state plus the auth report is sufficient.
 *
 * @see {@link Trade} for the aggregate methods that delegate to these guards.
 */
import { ConflictException } from '@nestjs/common';
import { TradeState } from '../enums/trade-state.enum';

export const TERMINAL_TRADE_STATES: ReadonlySet<TradeState> =
  new Set<TradeState>([
    TradeState.AUTH_FAILED,
    TradeState.RELEASED,
    TradeState.REFUNDED_PRE_SHIP,
    TradeState.REFUNDED_POST_DELIVERY,
    TradeState.EXPIRED,
    TradeState.CANCELLED,
    TradeState.LOST_IN_TRANSIT,
  ]);

const ALLOWED_TRANSITIONS: Record<TradeState, TradeState[]> = {
  [TradeState.DRAFT]: [TradeState.PENDING_AUTH, TradeState.CANCELLED],
  [TradeState.PENDING_AUTH]: [
    TradeState.AUTH_PASSED,
    TradeState.AUTH_FAILED,
    TradeState.CANCELLED,
  ],
  [TradeState.AUTH_PASSED]: [TradeState.ESCROW_FUNDED, TradeState.EXPIRED],
  [TradeState.AUTH_FAILED]: [],
  [TradeState.ESCROW_FUNDED]: [
    TradeState.SHIPPED,
    TradeState.REFUNDED_PRE_SHIP,
  ],
  [TradeState.SHIPPED]: [TradeState.DELIVERED, TradeState.LOST_IN_TRANSIT],
  [TradeState.DELIVERED]: [TradeState.RELEASED, TradeState.DISPUTED],
  [TradeState.DISPUTED]: [
    TradeState.RELEASED,
    TradeState.REFUNDED_POST_DELIVERY,
  ],
  [TradeState.RELEASED]: [],
  [TradeState.REFUNDED_PRE_SHIP]: [],
  [TradeState.REFUNDED_POST_DELIVERY]: [],
  [TradeState.EXPIRED]: [],
  [TradeState.CANCELLED]: [],
  [TradeState.LOST_IN_TRANSIT]: [],
};

export class TradeStateMachine {
  static canTransition(from: TradeState, to: TradeState): boolean {
    return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
  }

  static assertTransition(from: TradeState, to: TradeState): void {
    if (!this.canTransition(from, to)) {
      throw new ConflictException(
        `Invalid trade transition from ${from} to ${to}`,
      );
    }
  }

  static isTerminal(state: TradeState): boolean {
    return TERMINAL_TRADE_STATES.has(state);
  }
}
