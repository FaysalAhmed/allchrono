/**
 * Trade aggregate root.
 *
 * Why synchronous methods instead of async events or a state-machine library:
 *
 * - **Invariant safety.** Each method validates the transition guard via
 *   {@link TradeStateMachine.assertTransition} before mutating state. If the
 *   guard fails, the aggregate throws and never enters an invalid state.
 * - **Atomic side-effects.** Methods like `markShipped` and `fundEscrow` set
 *   multiple fields (state + timestamps + SLA deadlines) in one in-memory
 *   mutation. The caller then persists the whole record in a single DB
 *   operation, keeping the write atomic.
 * - **Simple rollback.** Because mutations are in-memory until the caller
 *   explicitly saves, a failed Prisma transaction leaves the persisted record
 *   untouched.
 * - **No rehydration needed.** We do not use event sourcing, so there is no
 *   requirement to rebuild the aggregate from a stream of events. `fromRecord`
 *   hydrates directly from the current DB row.
 *
 * The 7% commission and net payout are computed at creation time and stored
 * as denormalized columns. This avoids floating-point drift on every read
 * and makes the payout invariant auditable in the database.
 */
import { TradeState } from '../enums/trade-state.enum';
import { TradeStateMachine } from './trade-state-machine';
import { Money } from './money';
import { addDays } from './utils';
import { AuthVerdict } from '../../trading/enums/auth-verdict.enum';
import { BadRequestException, ConflictException } from '@nestjs/common';

export const DISPUTE_WINDOW_DAYS = 14;
export const SHIPMENT_SLA_DAYS = 3;

export interface TradeData {
  id: string;
  state: TradeState;
  sellerId: string;
  buyerId: string;
  watchId: string;
  grossPrice: number;
  commission: number;
  netPayout: number;
  buyerFundedAmount: number | null;
  trackingNumber: string | null;
  disputeReason: string | null;
  shipmentSlaDeadline: Date | null;
  disputeDeadline: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  releasedAt: Date | null;
}

export class Trade {
  constructor(private readonly data: TradeData) {}

  static fromRecord(record: TradeData): Trade {
    return new Trade(record);
  }

  static createDraft(params: {
    id: string;
    watchId: string;
    sellerId: string;
    buyerId: string;
    grossPrice: number;
  }): Trade {
    const gross = Money.of(params.grossPrice);
    const commission = gross.times(0.07);
    const netPayout = gross.minus(commission);
    return new Trade({
      id: params.id,
      state: TradeState.DRAFT,
      watchId: params.watchId,
      sellerId: params.sellerId,
      buyerId: params.buyerId,
      grossPrice: gross.getAmount(),
      commission: commission.getAmount(),
      netPayout: netPayout.getAmount(),
      buyerFundedAmount: null,
      trackingNumber: null,
      disputeReason: null,
      shipmentSlaDeadline: null,
      disputeDeadline: null,
      shippedAt: null,
      deliveredAt: null,
      releasedAt: null,
    });
  }

  getId() {
    return this.data.id;
  }
  getState() {
    return this.data.state;
  }
  getSellerId() {
    return this.data.sellerId;
  }
  getBuyerId() {
    return this.data.buyerId;
  }
  getWatchId() {
    return this.data.watchId;
  }
  getGrossPrice() {
    return Money.of(this.data.grossPrice);
  }
  getCommission() {
    return Money.of(this.data.commission);
  }
  getNetPayout() {
    return Money.of(this.data.netPayout);
  }
  getBuyerFundedAmount() {
    return this.data.buyerFundedAmount !== null
      ? Money.of(this.data.buyerFundedAmount)
      : null;
  }
  getTrackingNumber() {
    return this.data.trackingNumber;
  }
  getDisputeReason() {
    return this.data.disputeReason;
  }
  getShipmentSlaDeadline() {
    return this.data.shipmentSlaDeadline;
  }
  getDisputeDeadline() {
    return this.data.disputeDeadline;
  }
  getShippedAt() {
    return this.data.shippedAt;
  }
  getDeliveredAt() {
    return this.data.deliveredAt;
  }
  getReleasedAt() {
    return this.data.releasedAt;
  }

  submitForAuth() {
    TradeStateMachine.assertTransition(
      this.data.state,
      TradeState.PENDING_AUTH,
    );
    this.data.state = TradeState.PENDING_AUTH;
  }

  recordAuthVerdict(verdict: AuthVerdict): TradeState {
    const to =
      verdict === AuthVerdict.PASS
        ? TradeState.AUTH_PASSED
        : TradeState.AUTH_FAILED;
    TradeStateMachine.assertTransition(this.data.state, to);
    this.data.state = to;
    return to;
  }

  markShipped(trackingNumber: string) {
    TradeStateMachine.assertTransition(this.data.state, TradeState.SHIPPED);
    this.data.state = TradeState.SHIPPED;
    this.data.trackingNumber = trackingNumber;
    this.data.shippedAt = new Date();
    this.data.shipmentSlaDeadline = addDays(new Date(), SHIPMENT_SLA_DAYS);
  }

  markDelivered() {
    TradeStateMachine.assertTransition(this.data.state, TradeState.DELIVERED);
    this.data.state = TradeState.DELIVERED;
    this.data.deliveredAt = new Date();
    this.data.disputeDeadline = addDays(new Date(), DISPUTE_WINDOW_DAYS);
  }

  dispute(reason: string) {
    TradeStateMachine.assertTransition(this.data.state, TradeState.DISPUTED);
    this.data.state = TradeState.DISPUTED;
    this.data.disputeReason = reason;
  }

  cancel() {
    TradeStateMachine.assertTransition(this.data.state, TradeState.CANCELLED);
    this.data.state = TradeState.CANCELLED;
  }

  expire() {
    TradeStateMachine.assertTransition(this.data.state, TradeState.EXPIRED);
    this.data.state = TradeState.EXPIRED;
  }

  lostInTransit() {
    TradeStateMachine.assertTransition(
      this.data.state,
      TradeState.LOST_IN_TRANSIT,
    );
    this.data.state = TradeState.LOST_IN_TRANSIT;
  }

  release() {
    if (this.data.buyerFundedAmount === null) {
      throw new ConflictException(
        'Funds can only be released to the seller from an escrow-funded trade',
      );
    }
    TradeStateMachine.assertTransition(this.data.state, TradeState.RELEASED);
    this.data.state = TradeState.RELEASED;
    this.data.releasedAt = new Date();
  }

  refundPreShip() {
    if (this.data.buyerFundedAmount === null) {
      throw new ConflictException(
        'Funds can only be refunded from an escrow-funded trade',
      );
    }
    TradeStateMachine.assertTransition(
      this.data.state,
      TradeState.REFUNDED_PRE_SHIP,
    );
    this.data.state = TradeState.REFUNDED_PRE_SHIP;
  }

  refundPostDelivery() {
    TradeStateMachine.assertTransition(
      this.data.state,
      TradeState.REFUNDED_POST_DELIVERY,
    );
    this.data.state = TradeState.REFUNDED_POST_DELIVERY;
  }

  fundEscrow(amount: number) {
    TradeStateMachine.assertTransition(
      this.data.state,
      TradeState.ESCROW_FUNDED,
    );
    if (!new Money(amount).equals(this.getGrossPrice())) {
      throw new BadRequestException(
        'Escrow amount must match the trade gross price',
      );
    }
    this.data.state = TradeState.ESCROW_FUNDED;
    this.data.buyerFundedAmount = amount;
    this.data.shipmentSlaDeadline = addDays(new Date(), SHIPMENT_SLA_DAYS);
  }

  toRecord(): TradeData {
    return { ...this.data };
  }
}
