export const COMMISSION_RATE = 0.07;

export interface PriceBreakdown {
  gross: number;
  commission: number;
  sellerReceives: number;
}

export function computePriceBreakdown(gross: number): PriceBreakdown {
  const commission = Math.round(gross * COMMISSION_RATE * 100) / 100;
  const sellerReceives = Math.round((gross - commission) * 100) / 100;
  return { gross, commission, sellerReceives };
}
