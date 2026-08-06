'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Trade } from '@/lib/api';
import DisputeCountdown from './DisputeCountdown';

const STATE_LABELS: Record<string, string> = {
  DRAFT: 'Awaiting authentication submission',
  PENDING_AUTH: 'Awaiting authentication',
  AUTH_PASSED: 'Ready to fund escrow',
  ESCROW_FUNDED: 'Escrow funded — awaiting shipment',
  SHIPPED: 'In transit',
  DELIVERED: 'Delivered — dispute window open',
  RELEASED: 'Released to seller',
  AUTH_FAILED: 'Authentication failed',
  DISPUTED: 'Disputed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  REFUNDED_PRE_SHIP: 'Refunded before shipment',
  REFUNDED_POST_DELIVERY: 'Refunded after delivery',
  LOST_IN_TRANSIT: 'Lost in transit',
};

export default function PostPurchaseView({
  trade,
  onUpdated,
}: {
  trade: Trade;
  onUpdated: (trade: Trade) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  async function release() {
    setBusy('release');
    setError(null);
    try {
      const updated = await api.release(trade.id);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Release failed.');
    } finally {
      setBusy(null);
    }
  }

  async function dispute() {
    if (!disputeReason.trim()) {
      setError('Enter a reason for the dispute.');
      return;
    }
    setBusy('dispute');
    setError(null);
    try {
      const updated = await api.dispute(trade.id, disputeReason.trim());
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Dispute failed.');
    } finally {
      setBusy(null);
    }
  }

  const canRelease = ['DELIVERED', 'SHIPPED', 'ESCROW_FUNDED'].includes(
    trade.state,
  );
  const canDispute = trade.state === 'DELIVERED';

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-6">
        <p className="text-sm uppercase tracking-wide text-slate-500">
          {trade.watch.brand} · Ref {trade.watch.referenceNumber}
        </p>
        <h2 className="text-xl font-semibold text-slate-900">
          {trade.watch.model}
        </h2>
        <p className="text-sm text-slate-600">
          State: <span className="font-medium">{STATE_LABELS[trade.state] ?? trade.state}</span>
        </p>

        {trade.state === 'DELIVERED' && trade.disputeDeadline && (
          <DisputeCountdown deadline={trade.disputeDeadline} />
        )}

        <dl className="mt-2 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Gross price</dt>
            <dd className="font-medium text-slate-900">
              ${Number(trade.grossPrice).toLocaleString('en-US')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Escrow funded</dt>
            <dd className="font-medium text-slate-900">
              {trade.buyerFundedAmount != null
                ? `$${Number(trade.buyerFundedAmount).toLocaleString('en-US')}`
                : '—'}
            </dd>
          </div>
          {trade.trackingNumber && (
            <div>
              <dt className="text-slate-500">Tracking</dt>
              <dd className="font-mono text-slate-900">{trade.trackingNumber}</dd>
            </div>
          )}
          {trade.deliveredAt && (
            <div>
              <dt className="text-slate-500">Delivered</dt>
              <dd className="text-slate-900">
                {new Date(trade.deliveredAt).toLocaleDateString()}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {(canRelease || canDispute) && (
        <div className="flex max-w-sm flex-col gap-3 rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="font-medium text-slate-900">Post-purchase actions</h3>
          {canDispute && (
            <textarea
              aria-label="Dispute reason"
              value={disputeReason}
              onChange={(event) => setDisputeReason(event.target.value)}
              placeholder="Describe the problem with this purchase"
              rows={3}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
            />
          )}
          <div className="flex gap-3">
            {canDispute && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={dispute}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy === 'dispute' ? 'Raising dispute…' : 'Raise dispute'}
              </button>
            )}
            {canRelease && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={release}
                className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {busy === 'release' ? 'Releasing…' : 'Release to seller'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
