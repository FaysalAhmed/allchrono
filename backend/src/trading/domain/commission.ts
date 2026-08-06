import { Money } from './money';

export const COMMISSION_RATE = 0.07;

export class Commission {
  constructor(private readonly gross: Money) {}

  static of(gross: number): Commission {
    return new Commission(Money.of(gross));
  }

  rate(): number {
    return COMMISSION_RATE;
  }

  amount(): Money {
    return this.gross.times(COMMISSION_RATE);
  }

  netPayout(): Money {
    return this.gross.minus(this.amount());
  }
}

export function computeCommission(gross: number): number {
  return Commission.of(gross).amount().getAmount();
}

export function computeNetPayout(gross: number): number {
  return Commission.of(gross).netPayout().getAmount();
}
