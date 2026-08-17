'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, getAuthUser, SellerTradeProjection, Watch } from '@/lib/api';
import { SlaCountdown } from '@/components/SlaCountdown';

const ACTIVE_STATES = [
  'DRAFT',
  'PENDING_AUTH',
  'AUTH_PASSED',
  'ESCROW_FUNDED',
  'SHIPPED',
  'DELIVERED',
  'DISPUTED',
];

export function SellerDashboard() {
  const searchParams = useSearchParams();
  const justCreated = searchParams.get('created') === '1';

  const [trades, setTrades] = useState<SellerTradeProjection[]>([]);
  const [watches, setWatches] = useState<Watch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [shippingTradeId, setShippingTradeId] = useState<string | null>(null);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tradesRes, watchesRes] = await Promise.allSettled([
        api.listTrades(),
        api.listWatches({ limit: 50 }),
      ]);

      if (tradesRes.status === 'fulfilled') {
        setTrades(tradesRes.value);
      }
      if (watchesRes.status === 'fulfilled') {
        setWatches(watchesRes.value.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmitForAuth = async (tradeId: string) => {
    setActionLoadingId(tradeId);
    try {
      const updated = await api.submitForAuth(tradeId);
      setTrades((prev) =>
        prev.map((t) => (t.id === tradeId ? updated : t)),
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Submit for auth failed');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkShipped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingTradeId || !trackingNumber.trim()) return;

    setShippingLoading(true);
    setShippingError(null);
    try {
      const updated = await api.markShipped(shippingTradeId, trackingNumber.trim());
      setTrades((prev) =>
        prev.map((t) => (t.id === shippingTradeId ? updated : t)),
      );
      setShippingTradeId(null);
      setTrackingNumber('');
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Mark shipped failed');
    } finally {
      setShippingLoading(false);
    }
  };

  const seller = getAuthUser();
  const myWatches = seller
    ? watches.filter((watch) => watch.seller.id === seller.id)
    : watches;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Seller Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage watch listings, active trade lifecycle, net payouts, and shipment SLAs.
          </p>
        </div>
        <Link
          href="/seller/list/new"
          className="rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          + Create New Listing
        </Link>
      </div>

      {justCreated && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          Listing created. A service passport was minted for the watch serial —{' '}
          submit it for authentication when it has an active trade.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            My Listings
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {myWatches.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Watches listed under your seller account
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Trades
          </p>
          <p className="mt-2 text-3xl font-bold text-brand-600">
            {trades.filter((t) => ACTIVE_STATES.includes(t.state)).length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Trades in progress
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Fixed Commission Rate
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">7.0%</p>
          <p className="mt-1 text-xs text-slate-500">
            Fixed 7% gross commission on release
          </p>
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Trades & State-Aware Actions</h2>
          <button
            onClick={fetchData}
            className="text-xs font-medium text-brand-600 hover:text-brand-700"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading trades...</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-red-600">{error}</div>
        ) : trades.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No trades found. Create a listing to initiate watch trades.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Trade ID / Watch</th>
                  <th className="px-6 py-3">State</th>
                  <th className="px-6 py-3">Gross / Net Payout</th>
                  <th className="px-6 py-3">State-Aware Action / Status</th>
                  <th className="px-6 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {trades.map((trade) => {
                  const isPendingAuth = trade.state === 'PENDING_AUTH';
                  const isAuthPassed = trade.state === 'AUTH_PASSED';
                  const isEscrowFunded = trade.state === 'ESCROW_FUNDED';
                  const isShipped = trade.state === 'SHIPPED';
                  const isDelivered = trade.state === 'DELIVERED';
                  const isDisputed = trade.state === 'DISPUTED';
                  const isAuthFailed = trade.state === 'AUTH_FAILED';
                  const isReleased = trade.state === 'RELEASED';
                  const isDraft = trade.state === 'DRAFT';

                  return (
                    <tr key={trade.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">
                          {trade.watch?.brand} {trade.watch?.model}
                        </div>
                        <div className="text-xs text-slate-500">
                          ID: {trade.id.slice(0, 8)} &bull; Ref: {trade.watch?.referenceNumber}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isReleased
                              ? 'bg-emerald-100 text-emerald-800'
                              : isAuthFailed || isDisputed
                              ? 'bg-red-100 text-red-800'
                              : isEscrowFunded
                              ? 'bg-blue-100 text-blue-800'
                              : isShipped
                              ? 'bg-purple-100 text-purple-800'
                              : isDelivered
                              ? 'bg-emerald-100 text-emerald-800'
                              : isAuthPassed
                              ? 'bg-cyan-100 text-cyan-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {trade.state}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">
                          ${trade.grossPrice?.toLocaleString()} gross
                        </div>
                        <div className="text-xs font-semibold text-emerald-600">
                          ${trade.netPayout?.toLocaleString()} net (7% comm)
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {isDraft && (
                          <button
                            onClick={() => handleSubmitForAuth(trade.id)}
                            disabled={actionLoadingId === trade.id}
                            className="rounded bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            {actionLoadingId === trade.id ? 'Submitting...' : 'Submit for Authentication'}
                          </button>
                        )}

                        {isPendingAuth && (
                          <span className="text-xs text-slate-500 italic">
                            Awaiting verifier authentication verdict...
                          </span>
                        )}

                        {isAuthPassed && (
                          <span className="text-xs text-slate-500 italic">
                            Authenticated — awaiting buyer escrow funding...
                          </span>
                        )}

                        {isEscrowFunded && (
                          <div className="space-y-1">
                            <button
                              onClick={() => {
                                setShippingTradeId(trade.id);
                                setTrackingNumber('');
                                setShippingError(null);
                              }}
                              className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              Mark Shipped CTA
                            </button>
                            {trade.shipmentSlaDeadline && (
                              <p className="font-mono text-[11px]">
                                <SlaCountdown deadline={trade.shipmentSlaDeadline} />
                              </p>
                            )}
                          </div>
                        )}

                        {isShipped && (
                          <div className="text-xs">
                            <span className="font-medium text-slate-700">Tracking: </span>
                            <span className="font-mono font-semibold text-purple-700">
                              {trade.trackingNumber ?? 'N/A'}
                            </span>
                          </div>
                        )}

                        {isDelivered && (
                          <div className="text-xs text-slate-600">
                            <span className="font-semibold text-emerald-700">
                              Delivered
                            </span>{' '}
                            — awaiting buyer release or dispute decision
                          </div>
                        )}

                        {isDisputed && (
                          <div className="text-xs text-red-700">
                            <span className="font-semibold">Dispute raised</span>
                            {trade.disputeReason && (
                              <span className="block text-slate-600">
                                “{trade.disputeReason}”
                              </span>
                            )}
                            <span className="block text-slate-500">
                              Awaiting resolution...
                            </span>
                          </div>
                        )}

                        {isAuthFailed && (
                          <div className="text-xs text-red-600">
                            <span className="font-semibold">Verdict FAIL: </span>
                            {trade.authReport?.notes ?? 'Verification standard not met.'}
                          </div>
                        )}

                        {isReleased && (
                          <div className="text-xs font-medium text-emerald-700">
                            ✓ Payout Released to Seller
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/seller/trades/${trade.id}`}
                          className="font-medium text-brand-600 hover:text-brand-700"
                        >
                          View Trade &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Seller's Watch Listings Section */}
      <section className="mt-8 rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">My Watch Listings</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              All timepieces created and listed under your seller account ({myWatches.length})
            </p>
          </div>
          <Link
            href="/seller/list/new"
            className="rounded bg-brand-emerald-deep px-3.5 py-1.5 text-xs font-semibold text-brand-ivory hover:bg-brand-emerald-mid"
          >
            + New Listing
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading watch listings...</div>
        ) : myWatches.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            You have not listed any watches yet.{' '}
            <Link href="/seller/list/new" className="font-semibold text-brand-emerald-deep underline">
              Create your first watch listing &rarr;
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Watch & Reference</th>
                  <th className="px-6 py-3">Serial Number</th>
                  <th className="px-6 py-3">Asking Price</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {myWatches.map((watch) => (
                  <tr key={watch.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">
                        {watch.brand} {watch.model}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        Ref: {watch.referenceNumber}
                      </div>
                    </td>

                    <td className="px-6 py-4 font-mono text-xs text-slate-600">
                      {watch.serialNumber}
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-display font-semibold text-brand-emerald-deep">
                        ${watch.askingPrice?.toLocaleString()}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">7% comm included</div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          watch.status === 'AVAILABLE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : watch.status === 'IN_TRADE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {watch.status}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/watches/${watch.slug ?? watch.id}`}
                        className="text-xs font-medium text-brand-emerald-deep hover:underline"
                      >
                        View Details &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {shippingTradeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Mark Trade as Shipped</h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter the carrier tracking number to notify the buyer and update the shipment SLA.
            </p>

            <form onSubmit={handleMarkShipped} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Tracking Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FEDEX-98234710293"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>

              {shippingError && (
                <p className="text-xs text-red-600">{shippingError}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShippingTradeId(null)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shippingLoading || !trackingNumber.trim()}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {shippingLoading ? 'Updating...' : 'Confirm Shipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
