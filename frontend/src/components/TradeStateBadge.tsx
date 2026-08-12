const BADGE_CLASSES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING_AUTH: 'bg-amber-100 text-amber-800',
  AUTH_PASSED: 'bg-cyan-100 text-cyan-800',
  AUTH_FAILED: 'bg-red-100 text-red-800',
  ESCROW_FUNDED: 'bg-blue-100 text-blue-800',
  SHIPPED: 'bg-purple-100 text-purple-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  DISPUTED: 'bg-red-100 text-red-800',
  RELEASED: 'bg-emerald-100 text-emerald-800',
  REFUNDED_PRE_SHIP: 'bg-slate-100 text-slate-600',
  REFUNDED_POST_DELIVERY: 'bg-slate-100 text-slate-600',
  EXPIRED: 'bg-slate-100 text-slate-600',
  CANCELLED: 'bg-slate-100 text-slate-600',
  LOST_IN_TRANSIT: 'bg-slate-100 text-slate-600',
};

export default function TradeStateBadge({ state }: { state: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        BADGE_CLASSES[state] ?? 'bg-slate-100 text-slate-600'
      }`}
    >
      {state}
    </span>
  );
}
