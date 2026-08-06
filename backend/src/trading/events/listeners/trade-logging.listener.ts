import { OnEvent } from '@nestjs/event-emitter';
import { Injectable, Logger } from '@nestjs/common';
import {
  TradeCreatedEvent,
  TradeStateChangedEvent,
  AuthVerdictRecordedEvent,
  TradeFundedEvent,
  TradeShippedEvent,
  TradeDeliveredEvent,
  TradeReleasedEvent,
  TradeDisputedEvent,
  TradeRefundedEvent,
  TradeCancelledEvent,
  TradeExpiredEvent,
  TradeLostInTransitEvent,
} from '../events/trade.events';

@Injectable()
export class TradeLoggingListener {
  private readonly logger = new Logger(TradeLoggingListener.name);

  @OnEvent('trade.created')
  handleTradeCreated(event: TradeCreatedEvent) {
    this.logger.log(
      `Trade created: id=${event.tradeId}, seller=${event.sellerId}, buyer=${event.buyerId}, gross=${event.grossPrice}`,
    );
  }

  @OnEvent('trade.state.changed')
  handleTradeStateChanged(event: TradeStateChangedEvent) {
    this.logger.log(
      `Trade state changed: id=${event.tradeId}, ${event.fromState} -> ${event.toState}`,
    );
  }

  @OnEvent('auth.verdict.recorded')
  handleAuthVerdictRecorded(event: AuthVerdictRecordedEvent) {
    this.logger.log(
      `Auth verdict recorded: trade=${event.tradeId}, verdict=${event.verdict}, authenticator=${event.authenticatorId}`,
    );
  }

  @OnEvent('trade.funded')
  handleTradeFunded(event: TradeFundedEvent) {
    this.logger.log(
      `Trade funded: id=${event.tradeId}, buyer=${event.buyerId}, amount=${event.amount}`,
    );
  }

  @OnEvent('trade.shipped')
  handleTradeShipped(event: TradeShippedEvent) {
    this.logger.log(
      `Trade shipped: id=${event.tradeId}, seller=${event.sellerId}, tracking=${event.trackingNumber}`,
    );
  }

  @OnEvent('trade.delivered')
  handleTradeDelivered(event: TradeDeliveredEvent) {
    this.logger.log(
      `Trade delivered: id=${event.tradeId}, disputeDeadline=${event.disputeDeadline}`,
    );
  }

  @OnEvent('trade.released')
  handleTradeReleased(event: TradeReleasedEvent) {
    this.logger.log(
      `Trade released: id=${event.tradeId}, seller=${event.sellerId}, netPayout=${event.netPayout}`,
    );
  }

  @OnEvent('trade.disputed')
  handleTradeDisputed(event: TradeDisputedEvent) {
    this.logger.log(
      `Trade disputed: id=${event.tradeId}, buyer=${event.buyerId}, reason=${event.reason}`,
    );
  }

  @OnEvent('trade.refunded')
  handleTradeRefunded(event: TradeRefundedEvent) {
    this.logger.log(
      `Trade refunded: id=${event.tradeId}, buyer=${event.buyerId}, amount=${event.amount}, reason=${event.reason}`,
    );
  }

  @OnEvent('trade.cancelled')
  handleTradeCancelled(event: TradeCancelledEvent) {
    this.logger.log(`Trade cancelled: id=${event.tradeId}`);
  }

  @OnEvent('trade.expired')
  handleTradeExpired(event: TradeExpiredEvent) {
    this.logger.log(`Trade expired: id=${event.tradeId}`);
  }

  @OnEvent('trade.lost_in_transit')
  handleTradeLostInTransit(event: TradeLostInTransitEvent) {
    this.logger.log(`Trade lost in transit: id=${event.tradeId}`);
  }
}
