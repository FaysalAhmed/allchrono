export const COMMISSION_RATE = 0.07;

export function commissionFor(gross: number): number {
  return Math.round(gross * COMMISSION_RATE * 100) / 100;
}

export function netFor(gross: number): number {
  return Math.round((gross - commissionFor(gross)) * 100) / 100;
}

export default function PriceBreakdown({ gross }: { gross: number }) {
  const commission = commissionFor(gross);
  const net = netFor(gross);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
      <dl className="space-y-2">
        <div className="flex items-center justify-between">
          <dt className="text-slate-600">Asking price</dt>
          <dd className="font-medium text-slate-900">
            {formatUsd(gross)}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-slate-600">AllChrono escrow commission (7%)</dt>
          <dd className="text-slate-600">−{formatUsd(commission)}</dd>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-2">
          <dt className="text-slate-600">Seller receives</dt>
          <dd className="font-semibold text-slate-900">{formatUsd(net)}</dd>
        </div>
      </dl>
    </div>
  );
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}
