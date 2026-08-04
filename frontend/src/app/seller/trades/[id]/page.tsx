import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Trade details',
};

export default function SellerTradeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="font-medium text-slate-900">Trade #{params.id}</h2>
      <p className="mt-1 text-sm text-slate-500">
        The seller projection (net payout, commission, shipment SLA, and
        state-aware actions) lands in the trading workstream. This page is a
        placeholder for that surface.
      </p>
    </div>
  );
}
