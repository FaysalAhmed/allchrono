export class TradeCreatedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly sellerId: string,
    public readonly buyerId: string,
    public readonly watchId: string,
    public readonly grossPrice: number,
  ) {}
}

export class TradeStateChangedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly fromState: string,
    public readonly toState: string,
    public readonly userId: string | undefined,
  ) {}
}

export class AuthVerdictRecordedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly verdict: string,
    public readonly authenticatorId: string,
  ) {}
}

export class TradeFundedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly buyerId: string,
    public readonly amount: number,
  ) {}
}

export class TradeShippedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly sellerId: string,
    public readonly trackingNumber: string,
  ) {}
}

export class TradeDeliveredEvent {
  constructor(
    public readonly tradeId: string,
    public readonly disputeDeadline: Date,
  ) {}
}

export class TradeReleasedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly sellerId: string,
    public readonly netPayout: number,
  ) {}
}

export class TradeDisputedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly buyerId: string,
    public readonly reason: string,
  ) {}
}

export class TradeRefundedEvent {
  constructor(
    public readonly tradeId: string,
    public readonly buyerId: string,
    public readonly amount: number,
    public readonly reason: string,
  ) {}
}

export class TradeCancelledEvent {
  constructor(
    public readonly tradeId: string,
    public readonly userId: string | undefined,
  ) {}
}

export class TradeExpiredEvent {
  constructor(public readonly tradeId: string) {}
}

export class TradeLostInTransitEvent {
  constructor(public readonly tradeId: string) {}
}
