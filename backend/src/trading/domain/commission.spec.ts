import {
  computeCommission,
  computeNetPayout,
  COMMISSION_RATE,
} from './commission';

describe('commission', () => {
  it('uses a fixed 7% rate', () => {
    expect(COMMISSION_RATE).toBe(0.07);
  });

  it('computes 7% of gross', () => {
    expect(computeCommission(10000)).toBe(700);
  });

  it('computes net payout as gross minus commission', () => {
    expect(computeNetPayout(10000)).toBe(9300);
  });

  it('rounds commission to two decimals', () => {
    expect(computeCommission(3333)).toBe(233.31);
  });

  it('computes net payout for a non-round amount', () => {
    expect(computeNetPayout(3333)).toBe(3099.69);
  });

  it('nets gross minus commission consistently', () => {
    const gross = 12345.67;
    expect(computeNetPayout(gross)).toBeCloseTo(
      gross - computeCommission(gross),
      2,
    );
  });
});
