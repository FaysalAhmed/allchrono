'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import type { PassportResponse, Trade } from '@/lib/api';
import TradeStateBadge from '@/components/TradeStateBadge';
import { SlaCountdown } from '@/components/SlaCountdown';

export default function AdminTradeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [trade, setTrade] = useState<Trade | null>(null);
  const [passport, setPassport] = useState<PassportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<'PASS' | 'FAIL' | 'INCONCLUSIVE'>(
    'PASS',
  );
  const [verdictNotes, setVerdictNotes] = useState('');

  const fetchTrade = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTrade(params.id);
      setTrade(data);
      if (data.watch?.serialNumber) {
        try {
          setPassport(await api.getPassportBySerial(data.watch.serialNumber));
        } catch {
          setPassport(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trade');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchTrade();
  }, [fetchTrade]);

  async function runAction(name: string, action: () => Promise<Trade>) {
    if (!trade) return;
    setBusy(name);
    setError(null);
    try {
      setTrade(await action());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `${name} failed.`);
    } finally {
      setBusy(null);
    }
  }

  const confirmRefund = (
    name: 'refund-pre' | 'refund-post',
    label: string,
    action: () => Promise<Trade>,
  ) => {
    if (window.confirm(`Confirm the ${label} for this trade?`)) {
      void runAction(name, action);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-center text-sm text-slate-500">
        Loading admin trade view...
      </div>
    );
  }

  if (error || !trade) {
    return (
      <div className="mx-auto max-w-4xl rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-bold">Error loading trade</p>
        <p className="mt-1">{error ?? 'Trade not found'}</p>
        <Link
          href="/admin"
          className="mt-4 inline-block font-medium text-brand-600 hover:underline"
        >
          &larr; Return to Admin Console
        </Link>
      </div>
    );
  }

  const state = trade.state;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                Trade #{trade.id.slice(0, 8)}
              </h1>
              <TradeStateBadge state={state} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Created on {new Date(trade.createdAt).toLocaleString()}
            </p>
          </div>
          <Link
            href="/admin"
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Admin Console
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="border-b pb-3 text-sm font-bold text-slate-900">
              Trade Parties & Asset
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Watch</dt>
                <dd className="font-semibold text-slate-900">
                  {trade.watch?.brand} {trade.watch?.model}
                </dd>
                <dd className="font-mono text-xs text-slate-500">
                  Ref {trade.watch?.referenceNumber} · Serial{' '}
                  {trade.watch?.serialNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Buyer</dt>
                <dd className="text-slate-900">
                  {trade.buyer?.firstName} {trade.buyer?.lastName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Seller</dt>
                <dd className="text-slate-900">
                  {trade.seller?.firstName} {trade.seller?.lastName}
                </dd>
              </div>
              {trade.trackingNumber && (
                <div>
                  <dt className="text-xs text-slate-500">Tracking</dt>
                  <dd className="font-mono text-slate-900">
                    {trade.trackingNumber}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="border-b pb-3 text-sm font-bold text-slate-900">
              Financial Breakdown (Admin View)
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Gross</dt>
                <dd className="font-semibold text-slate-900">
                  ${trade.grossPrice?.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between text-red-600">
                <dt>Commission (7%)</dt>
                <dd>-${trade.commission?.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>Net payout</dt>
                <dd className="font-bold">
                  ${trade.netPayout?.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Funded by buyer</dt>
                <dd className="font-medium text-slate-900">
                  $
                  {trade.buyerFundedAmount != null
                    ? trade.buyerFundedAmount.toLocaleString()
                    : '—'}
                </dd>
              </div>
              {trade.disputeReason && (
                <div>
                  <dt className="text-xs text-slate-500">Dispute reason</dt>
                  <dd className="text-red-700">“{trade.disputeReason}”</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            State Transition Controls
          </h2>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="mt-4 space-y-4 text-sm">
            {state === 'DRAFT' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-slate-600">
                  Trade is in DRAFT. Submit to the authenticator partner.
                </p>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    runAction('submit', () => api.submitForAuth(trade.id))
                  }
                  className="rounded-md bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {busy === 'submit'
                    ? 'Submitting…'
                    : 'Submit for Authentication'}
                </button>
              </div>
            )}

            {state === 'PENDING_AUTH' && (
              <div className="space-y-3">
                <p className="text-slate-600">
                  Record the authentication verdict.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={verdict}
                    onChange={(e) =>
                      setVerdict(
                        e.target.value as 'PASS' | 'FAIL' | 'INCONCLUSIVE',
                      )
                    }
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                    <option value="INCONCLUSIVE">INCONCLUSIVE</option>
                  </select>
                  <input
                    type="text"
                    value={verdictNotes}
                    onChange={(e) => setVerdictNotes(e.target.value)}
                    placeholder="Notes (optional)"
                    className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      runAction('verdict', () =>
                        api.recordAuthVerdict(
                          trade.id,
                          verdict,
                          verdictNotes.trim() || undefined,
                        ),
                      )
                    }
                    className="rounded-md bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    {busy === 'verdict' ? 'Submitting…' : 'Submit Verdict'}
                  </button>
                </div>
              </div>
            )}

            {state === 'AUTH_PASSED' && (
              <p className="text-slate-600 italic">
                Authenticated — awaiting buyer escrow funding.
              </p>
            )}

            {state === 'ESCROW_FUNDED' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-slate-600">
                  Escrow funded. Admin may refund the buyer pre-shipment.
                </p>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    confirmRefund('refund-pre', 'pre-ship refund', () =>
                      api.refundPreShip(trade.id),
                    )
                  }
                  className="rounded-md bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {busy === 'refund-pre' ? 'Processing…' : 'Refund Pre-Ship'}
                </button>
              </div>
            )}

            {state === 'SHIPPED' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-slate-600">
                    Shipped to buyer. Confirm delivery to open the dispute
                    window.
                  </p>
                  {trade.shipmentSlaDeadline && (
                    <p className="mt-1 font-mono text-[11px]">
                      Shipment SLA:{' '}
                      <SlaCountdown deadline={trade.shipmentSlaDeadline} />
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    runAction('delivered', () => api.markDelivered(trade.id))
                  }
                  className="rounded-md bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {busy === 'delivered' ? 'Updating…' : 'Mark Delivered'}
                </button>
              </div>
            )}

            {state === 'DELIVERED' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-slate-600">
                  Delivered — release escrow to the seller to complete the
                  trade.
                </p>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    runAction('release', () => api.release(trade.id))
                  }
                  className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy === 'release' ? 'Releasing…' : 'Release to Seller'}
                </button>
              </div>
            )}

            {state === 'DISPUTED' && (
              <div className="space-y-3">
                <p className="text-red-700 font-medium">
                  Dispute raised — resolve by releasing to the seller or
                  refunding the buyer.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      runAction('release', () => api.release(trade.id))
                    }
                    className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busy === 'release' ? 'Releasing…' : 'Release to Seller'}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      confirmRefund('refund-post', 'post-delivery refund', () =>
                        api.refundPostDelivery(trade.id),
                      )
                    }
                    className="rounded-md bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {busy === 'refund-post'
                      ? 'Processing…'
                      : 'Refund Post-Delivery'}
                  </button>
                </div>
              </div>
            )}

            {(state === 'RELEASED' ||
              state === 'REFUNDED_PRE_SHIP' ||
              state === 'REFUNDED_POST_DELIVERY' ||
              state === 'AUTH_FAILED' ||
              state === 'EXPIRED' ||
              state === 'CANCELLED' ||
              state === 'LOST_IN_TRANSIT') && (
              <p className="text-slate-600 italic">
                Terminal state — no actions.
              </p>
            )}
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Watch Passport History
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
                  className="rounded border border-slate-200 bg-slate-50 p-3 font-mono text-xs"
                >
                  <div className="flex justify-between font-sans font-semibold text-slate-900">
                    <span>
                      Entry #{idx + 1} &bull; {entry.type}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-500">
                    Prev Hash: {entry.prevHash}
                  </div>
                  <div className="truncate text-[11px] text-purple-700">
                    This Hash: {entry.thisHash}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs italic text-slate-500">
              Passport entries will append as authentication, service, or
              transfer events occur.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
