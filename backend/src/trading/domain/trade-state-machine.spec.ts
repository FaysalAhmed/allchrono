import { InvalidTradeTransitionException } from './trade-exceptions';
import { TradeState } from '../enums/trade-state.enum';
import {
  TERMINAL_TRADE_STATES,
  TradeStateMachine,
} from './trade-state-machine';

describe('TradeStateMachine', () => {
  describe('happy path', () => {
    it.each([
      [TradeState.DRAFT, TradeState.PENDING_AUTH],
      [TradeState.PENDING_AUTH, TradeState.AUTH_PASSED],
      [TradeState.AUTH_PASSED, TradeState.ESCROW_FUNDED],
      [TradeState.ESCROW_FUNDED, TradeState.SHIPPED],
      [TradeState.SHIPPED, TradeState.DELIVERED],
      [TradeState.DELIVERED, TradeState.RELEASED],
    ])('allows %s -> %s', (from, to) => {
      expect(TradeStateMachine.canTransition(from, to)).toBe(true);
    });
  });

  describe('unhappy paths', () => {
    it.each([
      [TradeState.DRAFT, TradeState.CANCELLED],
      [TradeState.PENDING_AUTH, TradeState.CANCELLED],
      [TradeState.PENDING_AUTH, TradeState.AUTH_FAILED],
      [TradeState.AUTH_PASSED, TradeState.EXPIRED],
      [TradeState.ESCROW_FUNDED, TradeState.REFUNDED_PRE_SHIP],
      [TradeState.SHIPPED, TradeState.LOST_IN_TRANSIT],
      [TradeState.DELIVERED, TradeState.DISPUTED],
      [TradeState.DISPUTED, TradeState.RELEASED],
      [TradeState.DISPUTED, TradeState.REFUNDED_POST_DELIVERY],
    ])('allows %s -> %s', (from, to) => {
      expect(TradeStateMachine.canTransition(from, to)).toBe(true);
    });
  });

  describe('invalid transitions', () => {
    it('rejects jumping directly to RELEASED from DRAFT', () => {
      expect(
        TradeStateMachine.canTransition(TradeState.DRAFT, TradeState.RELEASED),
      ).toBe(false);
    });

    it('rejects funding escrow before authentication', () => {
      expect(
        TradeStateMachine.canTransition(
          TradeState.DRAFT,
          TradeState.ESCROW_FUNDED,
        ),
      ).toBe(false);
    });

    it('rejects releasing from ESCROW_FUNDED', () => {
      expect(
        TradeStateMachine.canTransition(
          TradeState.ESCROW_FUNDED,
          TradeState.RELEASED,
        ),
      ).toBe(false);
    });

    it('throws InvalidTradeTransitionException for an invalid transition', () => {
      expect(() =>
        TradeStateMachine.assertTransition(
          TradeState.RELEASED,
          TradeState.SHIPPED,
        ),
      ).toThrow(InvalidTradeTransitionException);
    });
  });

  describe('terminal states', () => {
    it.each(Array.from(TERMINAL_TRADE_STATES))(
      'has no outgoing transitions from %s',
      (state) => {
        expect(TERMINAL_TRADE_STATES.has(state)).toBe(true);
        expect(
          Object.values(TradeState).every(
            (to) => !TradeStateMachine.canTransition(state, to),
          ),
        ).toBe(true);
      },
    );

    it('marks unhappy terminals as terminal and happy terminal RELEASED too', () => {
      expect(TradeStateMachine.isTerminal(TradeState.RELEASED)).toBe(true);
      expect(TradeStateMachine.isTerminal(TradeState.AUTH_FAILED)).toBe(true);
      expect(TradeStateMachine.isTerminal(TradeState.DISPUTED)).toBe(false);
      expect(TradeStateMachine.isTerminal(TradeState.SHIPPED)).toBe(false);
    });
  });
});
