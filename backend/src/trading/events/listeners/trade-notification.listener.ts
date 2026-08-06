import { OnEvent } from '@nestjs/event-emitter';
import { Injectable, Logger } from '@nestjs/common';
import {
  TradeStateChangedEvent,
  TradeReleasedEvent,
  TradeDisputedEvent,
  TradeRefundedEvent,
} from '../events/trade.events';

@Injectable()
export class TradeNotificationListener {
  private readonly logger = new Logger(TradeNotificationListener.name);

  @OnEvent('trade.state.changed')
  handleStateChange(event: TradeStateChangedEvent) {
    this.logger.debug(
      `[Notification stub] Trade ${event.tradeId} transitioned to ${event.toState}`,
    );
  }

  @OnEvent('trade.released')
  handleRelease(event: TradeReleasedEvent) {
    this.logger.debug(
      `[Notification stub] Seller ${event.sellerId} notified of payout ${event.netPayout} for trade ${event.tradeId}`,
    );
  }

  @OnEvent('trade.disputed')
  handleDispute(event: TradeDisputedEvent) {
    this.logger.debug(
      `[Notification stub] Dispute opened on trade ${event.tradeId} by buyer ${event.buyerId}: ${event.reason}`,
    );
  }

  @OnEvent('trade.refunded')
  handleRefund(event: TradeRefundedEvent) {
    this.logger.debug(
      `[Notification stub] Refund of ${event.amount} issued to buyer ${event.buyerId} for trade ${event.tradeId}`,
    );
  }
}
