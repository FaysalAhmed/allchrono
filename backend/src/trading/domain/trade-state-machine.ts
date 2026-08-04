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
