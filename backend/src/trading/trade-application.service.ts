import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { Trade } from './domain/trade';
import { TradeState } from './enums/trade-state.enum';
import { AuthVerdict } from './enums/auth-verdict.enum';
import {
  formatTradeProjection,
  TRADE_INCLUDE,
  TradeWithRelations,
} from './domain/trade-projection';

export type { TradeWithRelations } from './domain/trade-projection';

export {
  InvalidTradeTransitionException,
  EscrowAmountMismatchException,
  TradeNotFundedException,
  TradeAlreadyFundedException,
  WatchAlreadyHasActiveTradeException,
} from './domain/trade-exceptions';

export interface TradeApplicationResult {
  replayed: boolean;
  data: unknown;
}

import {
  TradeCreatedEvent,
  TradeDisputedEvent,
  TradeExpiredEvent,
  TradeFundedEvent,
  TradeLostInTransitEvent,
  TradeRefundedEvent,
  TradeReleasedEvent,
  TradeShippedEvent,
  TradeStateChangedEvent,
  AuthVerdictRecordedEvent,
  TradeDeliveredEvent,
  TradeCancelledEvent,
} from './events/trade.events';

@Injectable()
export class TradeApplicationService {
  private cachedTrade: TradeWithRelations | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  setCachedTrade(trade: TradeWithRelations | null): void {
    this.cachedTrade = trade;
  }

  getTradeCached(): TradeWithRelations {
    if (!this.cachedTrade) {
      throw new NotFoundException('Trade not loaded');
    }
    return this.cachedTrade;
  }

  tradeFromRecord(record: TradeWithRelations): Trade {
    return Trade.fromRecord({
      id: record.id,
      state: record.state as TradeState,
      sellerId: record.sellerId,
      buyerId: record.buyerId,
      watchId: record.watchId,
      grossPrice: Number(record.grossPrice),
      commission: Number(record.commission),
      netPayout: Number(record.netPayout),
      buyerFundedAmount: record.buyerFundedAmount
        ? Number(record.buyerFundedAmount)
        : null,
      trackingNumber: record.trackingNumber,
      disputeReason: record.disputeReason,
      shipmentSlaDeadline: record.shipmentSlaDeadline,
      disputeDeadline: record.disputeDeadline,
      shippedAt: record.shippedAt,
      deliveredAt: record.deliveredAt,
      releasedAt: record.releasedAt,
    });
  }

  async getTrade(tradeId: string): Promise<TradeWithRelations> {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: TRADE_INCLUDE,
    });

    if (!trade) {
      throw new NotFoundException('Trade not found');
    }

    return trade;
  }

  async createDraft(params: {
    watchId: string;
    sellerId: string;
    buyerId: string;
    grossPrice: number;
  }) {
    const aggregate = Trade.createDraft({
      id: crypto.randomUUID(),
      watchId: params.watchId,
      sellerId: params.sellerId,
      buyerId: params.buyerId,
      grossPrice: params.grossPrice,
    });

    const created = await this.prisma.trade.create({
      data: {
        watchId: params.watchId,
        sellerId: params.sellerId,
        buyerId: params.buyerId,
        state: aggregate.getState(),
        grossPrice: aggregate.getGrossPrice().getAmount(),
        commission: aggregate.getCommission().getAmount(),
        netPayout: aggregate.getNetPayout().getAmount(),
      },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.created',
      new TradeCreatedEvent(
        created.id,
        params.sellerId,
        params.buyerId,
        params.watchId,
        aggregate.getGrossPrice().getAmount(),
      ),
    );

    return created;
  }

  async submitForAuth(
    tradeId: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.submitForAuth();

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );

    return updated;
  }

  async recordAuthVerdict(
    tradeId: string,
    verdict: AuthVerdict,
    authenticatorId: string,
    notes?: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    const to = aggregate.recordAuthVerdict(verdict);

    return this.prisma.$transaction(async (tx) => {
      await tx.authenticationReport.create({
        data: {
          tradeId,
          authenticatorId,
          verdict,
          notes: notes ?? null,
          photoHashes: [],
        },
      });

      const updated = await tx.trade.update({
        where: { id: tradeId },
        data: { state: to },
        include: TRADE_INCLUDE,
      });

      this.eventEmitter.emit(
        'trade.state.changed',
        new TradeStateChangedEvent(tradeId, previousState, to, authenticatorId),
      );
      this.eventEmitter.emit(
        'auth.verdict.recorded',
        new AuthVerdictRecordedEvent(tradeId, verdict, authenticatorId),
      );

      return updated;
    });
  }

  async markShipped(
    tradeId: string,
    trackingNumber: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.markShipped(trackingNumber);

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: {
        state: aggregate.getState(),
        trackingNumber: aggregate.getTrackingNumber(),
        shippedAt: aggregate.getShippedAt(),
      },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.shipped',
      new TradeShippedEvent(tradeId, trade.sellerId, trackingNumber),
    );

    return updated;
  }

  async markDelivered(tradeId: string): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.markDelivered();

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: {
        state: aggregate.getState(),
        deliveredAt: aggregate.getDeliveredAt(),
        disputeDeadline: aggregate.getDisputeDeadline(),
      },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        undefined,
      ),
    );
    this.eventEmitter.emit(
      'trade.delivered',
      new TradeDeliveredEvent(
        tradeId,
        aggregate.getDisputeDeadline() ?? new Date(),
      ),
    );

    return updated;
  }

  async dispute(
    tradeId: string,
    reason: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.dispute(reason);

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: {
        state: aggregate.getState(),
        disputeReason: aggregate.getDisputeReason(),
      },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.disputed',
      new TradeDisputedEvent(tradeId, trade.buyerId, reason),
    );

    return updated;
  }

  async cancel(tradeId: string, callerId: string): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.cancel();

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.cancelled',
      new TradeCancelledEvent(tradeId, callerId),
    );

    return updated;
  }

  async expire(tradeId: string): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.expire();

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        undefined,
      ),
    );
    this.eventEmitter.emit('trade.expired', new TradeExpiredEvent(tradeId));

    return updated;
  }

  async lostInTransit(tradeId: string): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.lostInTransit();

    const updated = await this.prisma.trade.update({
      where: { id: tradeId },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        undefined,
      ),
    );
    this.eventEmitter.emit(
      'trade.lost_in_transit',
      new TradeLostInTransitEvent(tradeId),
    );

    return updated;
  }

  async release(
    tradeId: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);

    const aggregate = this.tradeFromRecord(trade);
    aggregate.release();

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.trade.updateMany({
        where: {
          id: tradeId,
          state: { in: [TradeState.DELIVERED, TradeState.DISPUTED] },
        },
        data: {
          state: aggregate.getState(),
          releasedAt: aggregate.getReleasedAt(),
        },
      });

      if (result.count === 0) {
        throw new ConflictException(
          'Trade state changed while processing the release',
        );
      }

      await tx.sellerPayout.create({
        data: {
          tradeId,
          sellerId: trade.sellerId,
          amount: trade.netPayout,
        },
      });

      return tx.trade.findUniqueOrThrow({
        where: { id: tradeId },
        include: TRADE_INCLUDE,
      });
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        trade.state,
        TradeState.RELEASED,
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.released',
      new TradeReleasedEvent(tradeId, trade.sellerId, Number(trade.netPayout)),
    );

    return updated;
  }

  async refundPreShip(
    tradeId: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.refundPreShip();

    const updated = await this.refundTransition(
      trade,
      TradeState.ESCROW_FUNDED,
      aggregate.getState(),
    );

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.refunded',
      new TradeRefundedEvent(
        tradeId,
        trade.buyerId,
        Number(trade.buyerFundedAmount ?? 0),
        'REFUNDED_PRE_SHIP',
      ),
    );

    return updated;
  }

  async refundPostDelivery(
    tradeId: string,
    callerId: string,
  ): Promise<TradeWithRelations> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    const previousState = aggregate.getState();
    aggregate.refundPostDelivery();

    const updated = await this.refundTransition(
      trade,
      TradeState.DISPUTED,
      aggregate.getState(),
    );

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        aggregate.getState(),
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.refunded',
      new TradeRefundedEvent(
        tradeId,
        trade.buyerId,
        Number(trade.buyerFundedAmount ?? 0),
        'REFUNDED_POST_DELIVERY',
      ),
    );

    return updated;
  }

  async fundEscrow(
    tradeId: string,
    amount: number,
    callerId: string,
  ): Promise<TradeApplicationResult> {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.fundEscrow(amount);
    const previousState = trade.state;

    const result = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.trade.updateMany({
        where: { id: tradeId, state: TradeState.AUTH_PASSED },
        data: {
          state: aggregate.getState(),
          buyerFundedAmount:
            aggregate.getBuyerFundedAmount()?.getAmount() ?? null,
          shipmentSlaDeadline: aggregate.getShipmentSlaDeadline(),
        },
      });

      const updated = await tx.trade.findUniqueOrThrow({
        where: { id: tradeId },
        include: TRADE_INCLUDE,
      });

      if (
        updateResult.count === 0 &&
        updated.state !== TradeState.ESCROW_FUNDED
      ) {
        throw new ConflictException(
          'Trade state changed while processing the funding',
        );
      }

      const response = formatTradeProjection(updated, callerId);

      return {
        replayed: updateResult.count === 0,
        data: response,
      };
    });

    this.eventEmitter.emit(
      'trade.state.changed',
      new TradeStateChangedEvent(
        tradeId,
        previousState,
        TradeState.ESCROW_FUNDED,
        callerId,
      ),
    );
    this.eventEmitter.emit(
      'trade.funded',
      new TradeFundedEvent(tradeId, trade.buyerId, amount),
    );

    return result;
  }

  formatTradeProjection(
    trade: TradeWithRelations,
    callerId?: string,
  ): Record<string, unknown> {
    return formatTradeProjection(trade, callerId);
  }

  private async refundTransition(
    trade: TradeWithRelations,
    from: TradeState,
    newState: TradeState,
  ): Promise<TradeWithRelations> {
    const refundAmount = trade.buyerFundedAmount;
    if (refundAmount == null) {
      throw new ConflictException(
        'Funds can only be refunded from an escrow-funded trade',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.trade.updateMany({
        where: { id: trade.id, state: from },
        data: { state: newState },
      });

      if (result.count === 0) {
        throw new ConflictException(
          'Trade state changed while processing the refund',
        );
      }

      await tx.buyerRefund.create({
        data: {
          tradeId: trade.id,
          buyerId: trade.buyerId,
          amount: refundAmount,
        },
      });

      return tx.trade.findUniqueOrThrow({
        where: { id: trade.id },
        include: TRADE_INCLUDE,
      });
    });
  }
}
