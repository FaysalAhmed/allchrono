import { TradeState } from '../enums/trade-state.enum';
import { TERMINAL_TRADE_STATES } from './trade-state-machine';
import { WatchAlreadyHasActiveTradeException } from './trade-exceptions';

export interface WatchData {
  id: string;
  sellerId: string;
  trades: { state: TradeState }[];
}

export class Watch {
  constructor(private readonly data: WatchData) {}

  static fromRecord(record: WatchData): Watch {
    return new Watch(record);
  }

  getId(): string {
    return this.data.id;
  }

  getSellerId(): string {
    return this.data.sellerId;
  }

  hasActiveTrade(): boolean {
    return this.data.trades.some(
      (trade) => !TERMINAL_TRADE_STATES.has(trade.state),
    );
  }

  assertNoActiveTrade(): void {
    if (this.hasActiveTrade()) {
      throw new WatchAlreadyHasActiveTradeException();
    }
  }
}
