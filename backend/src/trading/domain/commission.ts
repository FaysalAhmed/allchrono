export const COMMISSION_RATE = 0.07;

export function computeCommission(gross: number): number {
  return Math.round(gross * COMMISSION_RATE * 100) / 100;
}

export function computeNetPayout(gross: number): number {
  return Math.round((gross - computeCommission(gross)) * 100) / 100;
}
