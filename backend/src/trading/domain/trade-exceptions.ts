export class InvalidTradeTransitionException extends Error {
  constructor(from: string, to: string) {
    super(`Invalid trade transition from ${from} to ${to}`);
    this.name = 'InvalidTradeTransitionException';
  }
}

export class EscrowAmountMismatchException extends Error {
  constructor() {
    super('Escrow amount must match the trade gross price');
    this.name = 'EscrowAmountMismatchException';
  }
}

export class TradeNotFundedException extends Error {
  constructor(operation: string) {
    super(`Funds can only be ${operation} from an escrow-funded trade`);
    this.name = 'TradeNotFundedException';
  }
}

export class TradeAlreadyFundedException extends Error {
  constructor() {
    super('Trade has already been funded');
    this.name = 'TradeAlreadyFundedException';
  }
}

export class WatchAlreadyHasActiveTradeException extends Error {
  constructor() {
    super('Watch already has an active trade');
    this.name = 'WatchAlreadyHasActiveTradeException';
  }
}
