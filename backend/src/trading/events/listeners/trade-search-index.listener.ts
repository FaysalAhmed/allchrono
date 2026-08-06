import { OnEvent } from '@nestjs/event-emitter';
import { Injectable, Logger } from '@nestjs/common';
import {
  TradeCreatedEvent,
  TradeStateChangedEvent,
  TradeReleasedEvent,
} from '../events/trade.events';

@Injectable()
export class TradeSearchIndexListener {
  private readonly logger = new Logger(TradeSearchIndexListener.name);

  @OnEvent('trade.created')
  handleCreated(event: TradeCreatedEvent) {
    this.logger.debug(
      `[Search index stub] Indexing new trade ${event.tradeId} for seller ${event.sellerId}`,
    );
  }

  @OnEvent('trade.state.changed')
  handleStateChanged(event: TradeStateChangedEvent) {
    this.logger.debug(
      `[Search index stub] Updating search index for trade ${event.tradeId} -> ${event.toState}`,
    );
  }

  @OnEvent('trade.released')
  handleReleased(event: TradeReleasedEvent) {
    this.logger.debug(
      `[Search index stub] Marking trade ${event.tradeId} as sold in search index`,
    );
  }
}
