import { COMMISSION_RATE, computePriceBreakdown } from './pricing';

describe('computePriceBreakdown', () => {
  it('applies the fixed 7% platform commission', () => {
    expect(COMMISSION_RATE).toBe(0.07);
    const result = computePriceBreakdown(10000);
    expect(result.commission).toBe(700);
    expect(result.sellerReceives).toBe(9300);
  });

  it('rounds commission to the nearest cent', () => {
    const result = computePriceBreakdown(12500);
    expect(result.commission).toBe(875);
    expect(result.sellerReceives).toBe(11625);
  });

  it('handles a price that yields fractional cents', () => {
    const result = computePriceBreakdown(3333.33);
    expect(result.commission).toBe(233.33);
    expect(result.sellerReceives).toBe(3100);
  });

  it('preserves the gross price', () => {
    expect(computePriceBreakdown(8200).gross).toBe(8200);
  });

  it('keeps gross = commission + sellerReceives', () => {
    const result = computePriceBreakdown(34000);
    expect(result.commission + result.sellerReceives).toBe(result.gross);
  });
});
