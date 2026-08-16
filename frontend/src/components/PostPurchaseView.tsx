'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import type { Trade } from '@/lib/api';
import DisputeCountdown from './DisputeCountdown';
import { useRelease, useDispute, useRefundPreShip } from '@/hooks/use-trades';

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

const STATE_MESSAGES: Record<string, string> = {
  DRAFT: 'Your order is being prepared for authentication submission.',
  PENDING_AUTH: 'The watch is being inspected by an independent authenticator.',
  AUTH_PASSED: 'Authentication passed — fund escrow to continue.',
  ESCROW_FUNDED:
    'Escrow is funded. The seller has been notified and must ship the watch within the shipment SLA.',
  SHIPPED: 'The seller has shipped your watch. Track it below.',
  DELIVERED:
    'Your watch has been delivered. Release the escrow to the seller, or raise a dispute within the window.',
  RELEASED: 'Escrow released to the seller. Trade complete.',
  AUTH_FAILED: 'Authentication failed, so this order could not proceed.',
  DISPUTED:
    'A dispute has been raised on this purchase. Our team will review it.',
  EXPIRED: 'This order expired before escrow was funded.',
  CANCELLED: 'This order was cancelled.',
  REFUNDED_PRE_SHIP: 'Your escrow was refunded before shipment.',
  REFUNDED_POST_DELIVERY: 'Your escrow was refunded after delivery.',
  LOST_IN_TRANSIT: 'The package was lost in transit.',
};

function formatUsd(value: number): string {
  return `$${value.toLocaleString('en-US')}`;
}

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
  const [confirmingRefund, setConfirmingRefund] = useState(false);

  const releaseMutation = useRelease();
  const disputeMutation = useDispute();
  const refundMutation = useRefundPreShip();

  async function runAction(name: string, action: () => Promise<Trade>) {
    setBusy(name);
    setError(null);
    try {
      onUpdated(await action());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `${name} failed.`);
    } finally {
      setBusy(null);
    }
  }

  const release = () =>
    runAction('release', () => releaseMutation.mutateAsync(trade.id));

  function dispute() {
    if (!disputeReason.trim()) {
      setError('Enter a reason for the dispute.');
      return;
    }
    void runAction('dispute', () =>
      disputeMutation.mutateAsync({
        tradeId: trade.id,
        reason: disputeReason.trim(),
      }),
    );
  }

  const requestRefund = () =>
    runAction('refund', () => refundMutation.mutateAsync(trade.id));

  const canRelease = trade.state === 'DELIVERED' || trade.state === 'DISPUTED';
  const canDispute = trade.state === 'DELIVERED';
  const canRefundPreShip = trade.state === 'ESCROW_FUNDED';
  const hasActions = canRelease || canDispute || canRefundPreShip;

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
          State:{' '}
          <span className="font-medium">
            {STATE_LABELS[trade.state] ?? trade.state}
          </span>
        </p>
        <p className="text-sm text-slate-500">
          {STATE_MESSAGES[trade.state] ?? ''}
        </p>

        {trade.state === 'DELIVERED' && trade.disputeDeadline && (
          <DisputeCountdown deadline={trade.disputeDeadline} />
        )}

        <dl className="mt-2 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Gross price</dt>
            <dd className="font-medium text-slate-900">
              {formatUsd(Number(trade.grossPrice))}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Escrow funded</dt>
            <dd className="font-medium text-slate-900">
              {trade.buyerFundedAmount != null
                ? formatUsd(Number(trade.buyerFundedAmount))
                : '—'}
            </dd>
          </div>
          {trade.trackingNumber && (
            <div>
              <dt className="text-slate-500">Tracking</dt>
              <dd className="font-mono text-slate-900">{trade.trackingNumber}</dd>
            </div>
          )}
          {trade.shippedAt && (
            <div>
              <dt className="text-slate-500">Shipped</dt>
              <dd className="text-slate-900">
                {new Date(trade.shippedAt).toLocaleDateString()}
              </dd>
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
          {trade.state === 'DISPUTED' && trade.disputeReason && (
            <div className="col-span-2">
              <dt className="text-slate-500">Dispute reason</dt>
              <dd className="text-slate-900">{trade.disputeReason}</dd>
            </div>
          )}
        </dl>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {hasActions && (
        <div className="flex max-w-sm flex-col gap-3 rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="font-medium text-slate-900">Post-purchase actions</h3>

          {canRefundPreShip && !confirmingRefund && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setConfirmingRefund(true)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Request refund before shipment
            </button>
          )}

          {canRefundPreShip && confirmingRefund && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Refund {formatUsd(Number(trade.buyerFundedAmount ?? 0))} to your
                original payment method? This cancels the order.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={requestRefund}
                  className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {busy === 'refund' ? 'Processing…' : 'Confirm refund'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setConfirmingRefund(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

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
