'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { api, PassportResponse, SellerTradeProjection } from '@/lib/api';
import { SlaCountdown } from '@/components/SlaCountdown';

export default function SellerTradeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [trade, setTrade] = useState<SellerTradeProjection | null>(null);
  const [passport, setPassport] = useState<PassportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mark Shipped CTA State
  const [showMarkShipped, setShowMarkShipped] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchTradeDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tradeData = await api.getTrade(params.id);
      setTrade(tradeData);

      if (tradeData.watch?.serialNumber) {
        try {
          const pass = await api.getPassportBySerial(
            tradeData.watch.serialNumber,
          );
          setPassport(pass);
        } catch {
          // Passport lookup optional if not yet minted
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trade');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchTradeDetails();
  }, [fetchTradeDetails]);

  const handleSubmitForAuth = async () => {
    if (!trade) return;
    setActionLoading(true);
    try {
      const updated = await api.submitForAuth(trade.id);
      setTrade(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Submit for auth failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkShipped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trade || !trackingNumber.trim()) return;
    setActionLoading(true);
    try {
      const updated = await api.markShipped(trade.id, trackingNumber.trim());
      setTrade(updated);
      setShowMarkShipped(false);
      setTrackingNumber('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Mark shipped failed');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-center text-sm text-slate-500">
        Loading trade projection details...
      </div>
    );
  }

  if (error || !trade) {
    return (
      <div className="mx-auto max-w-4xl rounded-lg bg-red-50 p-6 border border-red-200 text-red-700 text-sm">
        <p className="font-bold">Error loading trade</p>
        <p className="mt-1">{error ?? 'Trade not found'}</p>
        <Link
          href="/seller"
          className="mt-4 inline-block font-medium text-brand-600 hover:underline"
        >
          &larr; Return to Seller Console
        </Link>
      </div>
    );
  }

  const isDraft = trade.state === 'DRAFT';
  const isAuthPassed = trade.state === 'AUTH_PASSED';
  const isEscrowFunded = trade.state === 'ESCROW_FUNDED';
  const isShipped = trade.state === 'SHIPPED';
  const isDelivered = trade.state === 'DELIVERED';
  const isDisputed = trade.state === 'DISPUTED';
  const isReleased = trade.state === 'RELEASED';
  const isAuthFailed = trade.state === 'AUTH_FAILED';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                Trade #{trade.id.slice(0, 8)}
              </h1>
              <span
                className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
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
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Created on {new Date(trade.createdAt).toLocaleString()}
            </p>
          </div>
          <Link
            href="/seller"
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Seller Console
          </Link>
        </div>

        {/* Main Grid: Watch & Financials */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Watch Information */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 border-b pb-3">
              Watch Asset
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <span className="text-xs text-slate-500">Brand & Model</span>
                <p className="font-semibold text-slate-900">
                  {trade.watch?.brand} {trade.watch?.model}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Reference Number</span>
                <p className="font-mono text-slate-800">
                  {trade.watch?.referenceNumber}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">
                  Serial Fingerprint
                </span>
                <p className="font-mono text-slate-800">
                  {trade.watch?.serialNumber}
                </p>
              </div>
            </div>
          </div>

          {/* Seller Projection Financial Breakdown */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 border-b pb-3">
              Financial Breakdown (Seller Projection)
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Gross Asking Price</span>
                <span className="font-semibold text-slate-900">
                  ${trade.grossPrice?.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Platform Commission (7.0% fixed)</span>
                <span>-${trade.commission?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-emerald-700 font-bold">
                <span>Net Payout to Seller</span>
                <span>${trade.netPayout?.toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-slate-500 italic pt-1">
                Invariant: Net payout funds flow to seller only via RELEASED
                transition from ESCROW_FUNDED state.
              </p>
            </div>
          </div>
        </div>

        {/* State-Aware Action Banner */}
        <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Current Trade Status & Actions
          </h2>

          <div className="mt-4 text-xs space-y-3">
            {isDraft && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-medium text-slate-800">
                    Trade is in DRAFT state.
                  </p>
                  <p className="text-slate-500">
                    Submit the watch to the authenticator partner to proceed.
                  </p>
                </div>
                <button
                  onClick={handleSubmitForAuth}
                  disabled={actionLoading}
                  className="rounded-md bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {actionLoading
                    ? 'Submitting...'
                    : 'Submit for Authentication'}
                </button>
              </div>
            )}

            {isEscrowFunded && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-emerald-800">
                      ✓ Escrow Funded by Buyer!
                    </p>
                    {trade.shipmentSlaDeadline && (
                      <p className="mt-0.5 font-mono text-[11px]">
                        Shipment SLA:{' '}
                        <SlaCountdown deadline={trade.shipmentSlaDeadline} />
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => setShowMarkShipped(true)}
                    className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
                  >
                    Mark Shipped CTA
                  </button>
                </div>

                {showMarkShipped && (
                  <form
                    onSubmit={handleMarkShipped}
                    className="rounded-md bg-white p-4 border border-slate-200 space-y-3"
                  >
                    <h4 className="font-bold text-slate-900">
                      Carrier Shipment Tracking
                    </h4>
                    <input
                      type="text"
                      required
                      placeholder="Enter Tracking Number (e.g. FEDEX-823491)"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowMarkShipped(false)}
                        className="px-3 py-1.5 border border-slate-300 rounded text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={actionLoading || !trackingNumber.trim()}
                        className="px-4 py-1.5 bg-emerald-600 text-white rounded font-medium disabled:opacity-50"
                      >
                        {actionLoading ? 'Updating...' : 'Submit Tracking'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {isShipped && (
              <div>
                <p className="font-semibold text-purple-900">
                  Watch Shipped to Buyer
                </p>
                <p className="text-slate-600 mt-1">
                  Tracking Number:{' '}
                  <span className="font-mono font-bold text-purple-700">
                    {trade.trackingNumber ?? 'N/A'}
                  </span>
                </p>
                {trade.shipmentSlaDeadline && (
                  <p className="mt-1 font-mono text-[11px]">
                    Shipment SLA:{' '}
                    <SlaCountdown deadline={trade.shipmentSlaDeadline} />
                  </p>
                )}
              </div>
            )}

            {isAuthPassed && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-cyan-800">
                    ✓ Authentication Passed!
                  </p>
                  <p className="text-slate-500">
                    The buyer has been invited to fund escrow. No action needed
                    from you.
                  </p>
                </div>
                <span className="text-xs text-slate-400 italic">
                  Awaiting buyer escrow funding...
                </span>
              </div>
            )}

            {isDelivered && (
              <div>
                <p className="font-semibold text-emerald-800">
                  ✓ Delivered to Buyer
                </p>
                <p className="text-slate-600 mt-1">
                  Delivered on{' '}
                  {new Date(trade.deliveredAt!).toLocaleDateString()}. Awaiting
                  the buyer&apos;s release or dispute decision.
                </p>
              </div>
            )}

            {isDisputed && (
              <div className="rounded-md border border-red-200 bg-red-50 p-4">
                <p className="font-semibold text-red-800">Dispute Raised</p>
                {trade.disputeReason && (
                  <p className="mt-1 text-slate-700">“{trade.disputeReason}”</p>
                )}
                <p className="mt-1 text-xs text-slate-500 italic">
                  Awaiting resolution. The buyer may still release the escrow to
                  you.
                </p>
              </div>
            )}

            {isAuthFailed && (
              <div className="rounded-md border border-red-200 bg-red-50 p-4">
                <p className="font-semibold text-red-800">
                  Authentication Failed
                </p>
                <p className="mt-1 text-slate-700">
                  {trade.authReport?.notes ?? 'Verification standard not met.'}
                </p>
              </div>
            )}

            {isReleased && (
              <div className="text-emerald-800 font-semibold">
                ✓ Trade Released! Net Payout of $
                {trade.netPayout?.toLocaleString()} has been credited to seller
                balance.
              </div>
            )}
          </div>
        </div>

        {/* Watch Passport Ledger History */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Cryptographic Watch Passport History
            </h2>
            {passport && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  passport.verified
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                Chain Verified: {passport.verified ? 'TRUE' : 'FALSE'}
              </span>
            )}
          </div>

          {passport && passport.entries.length > 0 ? (
            <div className="mt-4 space-y-3">
              {passport.entries.map((entry, idx) => (
                <div
                  key={entry.id || idx}
                  className="rounded border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 font-mono"
                >
                  <div className="flex justify-between font-sans font-semibold text-slate-900">
                    <span>
                      Entry #{idx + 1} &bull; {entry.type}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Prev Hash: {entry.prevHash}
                  </div>
                  <div className="text-[11px] text-purple-700 truncate">
                    This Hash: {entry.thisHash}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Signer: {entry.signer}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500 italic">
              Passport entries will append automatically as authentication,
              service, or transfer events occur.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
