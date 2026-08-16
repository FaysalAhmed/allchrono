'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RequireAuth } from '@/components/RequireAuth';
import { api, getAuthToken, type Trade } from '@/lib/api';

const ACTIVE_STATES = [
  'DRAFT',
  'PENDING_AUTH',
  'AUTH_PASSED',
  'ESCROW_FUNDED',
  'SHIPPED',
  'DELIVERED',
  'DISPUTED',
];

function StateBadge({ state }: { state: string }) {
  switch (state) {
    case 'AUTH_PASSED':
      return (
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300 animate-pulse">
          ⚡ AUTH PASSED · Action Required
        </span>
      );
    case 'ESCROW_FUNDED':
      return (
        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 border border-blue-200">
          🔒 Escrow Funded
        </span>
      );
    case 'SHIPPED':
      return (
        <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-800 border border-purple-200">
          📦 Shipped (In Transit)
        </span>
      );
    case 'DELIVERED':
      return (
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 border border-indigo-200">
          📍 Delivered · Release Pending
        </span>
      );
    case 'RELEASED':
      return (
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
          ✅ Completed & Payout Released
        </span>
      );
    case 'DISPUTED':
      return (
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 border border-amber-300">
          ⚠️ Under Dispute
        </span>
      );
    case 'PENDING_AUTH':
      return (
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 border border-amber-200">
          🔍 Authentication Pending
        </span>
      );
    default:
      return (
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {state}
        </span>
      );
  }
}

function PurchasesDashboard() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = getAuthToken() ?? undefined;
      const data = await api.listTrades(token);
      setTrades(Array.isArray(data) ? (data as unknown as Trade[]) : []);
    } catch {
      setError('Failed to load past checkouts and purchases.');
      setTrades([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const activePurchases = (trades || []).filter((t) =>
    ACTIVE_STATES.includes(t?.state),
  );
  const historyPurchases = (trades || []).filter(
    (t) => !ACTIVE_STATES.includes(t?.state),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">
          My Purchases & Checkouts
        </h1>
        <p className="mt-1 text-slate-600">
          Track your luxury watch purchases, fund escrow, monitor shipments, and
          view transaction history.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm">
          Loading your checkouts...
        </div>
      ) : (
        <>
          {/* Active Purchases Section */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <span>Active Checkouts & Orders</span>
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                {activePurchases.length}
              </span>
            </h2>

            {activePurchases.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
                You have no active checkouts. Explore the{' '}
                <Link
                  href="/"
                  className="font-semibold text-brand-600 hover:underline"
                >
                  Watch Catalogue
                </Link>{' '}
                to discover verified luxury timepieces.
              </div>
            ) : (
              <div className="grid gap-4">
                {activePurchases.map((trade) => {
                  const watch = trade.watch;
                  const formattedPrice = new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'USD',
                    maximumFractionDigits: 0,
                  }).format(trade.grossPrice || 0);

                  return (
                    <div
                      key={trade.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border p-6 shadow-sm transition-all ${
                        trade.state === 'AUTH_PASSED'
                          ? 'border-emerald-300 bg-emerald-50/30 ring-1 ring-emerald-300'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <StateBadge state={trade.state} />
                          <span className="font-mono text-xs text-slate-400">
                            Trade #{trade.id ? trade.id.slice(0, 8) : ''}
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900">
                          {watch
                            ? `${watch.brand} ${watch.model}`
                            : 'Watch Checkout'}
                        </h3>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                          {watch?.referenceNumber && (
                            <span>
                              Ref:{' '}
                              <strong className="text-slate-800">
                                {watch.referenceNumber}
                              </strong>
                            </span>
                          )}
                          {watch?.serialNumber && (
                            <span>
                              Serial:{' '}
                              <strong className="text-slate-800">
                                {watch.serialNumber}
                              </strong>
                            </span>
                          )}
                          <span>
                            Price:{' '}
                            <strong className="text-brand-700">
                              {formattedPrice}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 sm:mt-0 flex items-center gap-3">
                        {trade.state === 'AUTH_PASSED' && (
                          <Link
                            href={`/checkout/${trade.id}`}
                            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-emerald-700"
                          >
                            💳 Fund Escrow Now ({formattedPrice})
                          </Link>
                        )}

                        {trade.state === 'DELIVERED' && (
                          <Link
                            href={`/checkout/${trade.id}`}
                            className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-brand-700"
                          >
                            ✅ Confirm & Release Payout
                          </Link>
                        )}

                        {trade.state !== 'AUTH_PASSED' &&
                          trade.state !== 'DELIVERED' && (
                            <Link
                              href={`/checkout/${trade.id}`}
                              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                            >
                              View Order Status
                            </Link>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Past Purchases History */}
          <section className="space-y-4 pt-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Completed & Past Purchases History ({historyPurchases.length})
            </h2>

            {historyPurchases.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
                No past completed purchases.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                {historyPurchases.map((trade) => {
                  const watch = trade.watch;
                  const formattedPrice = new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'USD',
                    maximumFractionDigits: 0,
                  }).format(trade.grossPrice || 0);

                  return (
                    <div
                      key={trade.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-5 text-sm hover:bg-slate-50/50"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-400">
                            #{trade.id ? trade.id.slice(0, 8) : ''}
                          </span>
                          <StateBadge state={trade.state} />
                        </div>
                        <h4 className="font-semibold text-slate-900">
                          {watch
                            ? `${watch.brand} ${watch.model}`
                            : 'Watch Purchase'}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {watch?.referenceNumber &&
                            `Ref: ${watch.referenceNumber} · `}
                          Gross Amount: {formattedPrice}
                        </p>
                      </div>

                      <Link
                        href={`/checkout/${trade.id}`}
                        className="mt-3 sm:mt-0 text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                      >
                        View Receipt & Ledger →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function PurchasesPage() {
  return (
    <RequireAuth>
      <PurchasesDashboard />
    </RequireAuth>
  );
}
