export class InvalidMoneyException extends Error {
  constructor(amount: number) {
    super(`Invalid money amount: ${amount}`);
    this.name = 'InvalidMoneyException';
  }
}

export class Money {
  constructor(private readonly amount: number) {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new InvalidMoneyException(amount);
    }
  }

  static of(amount: number): Money {
    return new Money(amount);
  }

  getAmount(): number {
    return this.amount;
  }

  equals(other: Money): boolean {
    return this.amount === other.amount;
  }

  plus(other: Money): Money {
    return new Money(this.amount + other.amount);
  }

  minus(other: Money): Money {
    return new Money(this.amount - other.amount);
  }

  times(rate: number): Money {
    return new Money(Math.round(this.amount * rate * 100) / 100);
  }
}
