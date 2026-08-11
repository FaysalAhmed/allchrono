'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getAuthUser, Trade } from '@/lib/api';
import DisputeCountdown from '@/components/DisputeCountdown';

const STATE_LABELS: Record<string, string> = {
  DRAFT: 'Awaiting authentication submission',
  PENDING_AUTH: 'Awaiting authentication',
  AUTH_PASSED: 'Ready to fund escrow',
  AUTH_FAILED: 'Authentication failed',
  ESCROW_FUNDED: 'Escrow funded — awaiting shipment',
  SHIPPED: 'In transit',
  DELIVERED: 'Delivered — dispute window open',
  RELEASED: 'Released to seller',
  DISPUTED: 'Disputed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  REFUNDED_PRE_SHIP: 'Refunded before shipment',
  REFUNDED_POST_DELIVERY: 'Refunded after delivery',
  LOST_IN_TRANSIT: 'Lost in transit',
};

const STATE_BADGE: Record<string, string> = {
  RELEASED: 'bg-emerald-100 text-emerald-800',
  AUTH_FAILED: 'bg-red-100 text-red-800',
  REFUNDED_PRE_SHIP: 'bg-red-100 text-red-800',
  REFUNDED_POST_DELIVERY: 'bg-red-100 text-red-800',
  LOST_IN_TRANSIT: 'bg-red-100 text-red-800',
  DISPUTED: 'bg-orange-100 text-orange-800',
  AUTH_PASSED: 'bg-brand-100 text-brand-700',
  PENDING_AUTH: 'bg-amber-100 text-amber-800',
  DRAFT: 'bg-amber-100 text-amber-800',
  ESCROW_FUNDED: 'bg-blue-100 text-blue-800',
  SHIPPED: 'bg-purple-100 text-purple-800',
  DELIVERED: 'bg-teal-100 text-teal-800',
  EXPIRED: 'bg-slate-100 text-slate-700',
  CANCELLED: 'bg-slate-100 text-slate-700',
};

function badgeClass(state: string): string {
  return STATE_BADGE[state] ?? 'bg-slate-100 text-slate-700';
}

export function OrdersList() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await api.listTrades();
      const me = getAuthUser();
      const buyerId = me?.id;
      setTrades(
        buyerId ? all.filter((trade) => trade.buyer?.id === buyerId) : all,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your escrow-backed purchases, shipments, and dispute windows.
          </p>
        </div>
        <button
          onClick={fetchOrders}
          className="text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500" aria-busy="true">
          Loading orders…
        </p>
      ) : error ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-red-600">
          {error}
        </div>
      ) : trades.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No orders yet. Browse the catalogue and click Buy on a watch to get
          started.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Order / Watch</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Total</th>
                <th className="px-6 py-3">Escrow Funded</th>
                <th className="px-6 py-3">Shipment</th>
                <th className="px-6 py-3">Placed</th>
                <th className="px-6 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {trades.map((trade) => (
                <tr key={trade.id} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {trade.watch?.brand} {trade.watch?.model}
                    </div>
                    <div className="text-xs text-slate-500">
                      ID: {trade.id.slice(0, 8)} &bull; Ref:{' '}
                      {trade.watch?.referenceNumber}
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(
                        trade.state,
                      )}`}
                    >
                      {trade.state}
                    </span>
                    <p className="mt-1 max-w-[16rem] text-xs text-slate-500">
                      {STATE_LABELS[trade.state] ?? trade.state}
                    </p>
                    {trade.state === 'DELIVERED' &&
                      trade.disputeDeadline && (
                        <DisputeCountdown deadline={trade.disputeDeadline} />
                      )}
                  </td>

                  <td className="px-6 py-4 font-medium text-slate-900">
                    ${Number(trade.grossPrice).toLocaleString('en-US')}
                  </td>

                  <td className="px-6 py-4">
                    {trade.buyerFundedAmount != null ? (
                      <span className="font-medium text-emerald-700">
                        ${Number(trade.buyerFundedAmount).toLocaleString('en-US')}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    {trade.trackingNumber ? (
                      <span className="font-mono text-purple-700">
                        {trade.trackingNumber}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {new Date(trade.createdAt).toLocaleDateString('en-US')}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/checkout/${trade.id}`}
                      className="font-medium text-brand-600 hover:text-brand-700"
                    >
                      View Order &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
