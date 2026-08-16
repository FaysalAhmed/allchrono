'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import type { Trade } from '@/lib/api';
import TradeStateBadge from '@/components/TradeStateBadge';
import {
  useTrades,
  useSubmitForAuth,
  useRecordAuthVerdict,
  useRefundPreShip,
  useMarkDelivered,
  useRelease,
  useRefundPostDelivery,
} from '@/hooks/use-trades';

const ACTIVE_STATES = [
  'DRAFT',
  'PENDING_AUTH',
  'AUTH_PASSED',
  'ESCROW_FUNDED',
  'SHIPPED',
  'DELIVERED',
  'DISPUTED',
];

function formatUsd(value: number | null | undefined): string {
  return value != null ? `$${value.toLocaleString('en-US')}` : '—';
}

function ActionButton({
  label,
  busy,
  danger,
  onClick,
}: {
  label: string;
  busy?: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={`rounded px-3 py-1 text-xs font-medium text-white disabled:opacity-50 ${
        danger
          ? 'bg-red-600 hover:bg-red-700'
          : 'bg-brand-600 hover:bg-brand-700'
      }`}
    >
      {busy ? 'Working…' : label}
    </button>
  );
}

export function AdminDashboard() {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [verdictFor, setVerdictFor] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<'PASS' | 'FAIL' | 'INCONCLUSIVE'>(
    'PASS',
  );
  const [verdictNotes, setVerdictNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: trades,
    isLoading: loading,
    refetch: refetchTrades,
  } = useTrades();

  const submitMutation = useSubmitForAuth();
  const verdictMutation = useRecordAuthVerdict();
  const refundPreMutation = useRefundPreShip();
  const deliveredMutation = useMarkDelivered();
  const releaseMutation = useRelease();
  const refundPostMutation = useRefundPostDelivery();

  const tradeList = (trades ?? []) as Trade[];

  async function runAction(
    name: string,
    action: () => Promise<Trade>,
  ) {
    const key = `${name}`;
    setBusyKey(key);
    setActionError(null);
    try {
      await action();
      if (name === 'verdict') {
        setVerdictFor(null);
        setVerdictNotes('');
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : `${name} failed.`);
    } finally {
      setBusyKey(null);
    }
  }

  const submitVerdict = (tradeId: string) =>
    runAction('verdict', () =>
      verdictMutation.mutateAsync({
        tradeId,
        verdict,
        notes: verdictNotes.trim() || undefined,
      }),
    );

  const confirmRefund = (
    tradeId: string,
    name: 'refund-pre' | 'refund-post',
    action: () => Promise<Trade>,
  ) => {
    const label =
      name === 'refund-pre' ? 'pre-ship refund' : 'post-delivery refund';
    if (window.confirm(`Confirm the ${label} for this trade?`)) {
      void runAction(name, action);
    }
  };

  const isBusy = (name: string) => busyKey === name;

  function renderActions(trade: Trade) {
    switch (trade.state) {
      case 'DRAFT':
        return (
          <ActionButton
            label="Submit for auth"
            busy={isBusy('submit')}
            onClick={() =>
              runAction('submit', () => submitMutation.mutateAsync(trade.id))
            }
          />
        );
      case 'PENDING_AUTH':
        return verdictFor === trade.id ? (
          <div className="w-56 space-y-2">
            <select
              value={verdict}
              onChange={(e) =>
                setVerdict(
                  e.target.value as 'PASS' | 'FAIL' | 'INCONCLUSIVE',
                )
              }
              className="block w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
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
              className="block w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
            />
            <div className="flex gap-2">
              <ActionButton
                label="Submit verdict"
                busy={isBusy('verdict')}
                onClick={() => submitVerdict(trade.id)}
              />
              <button
                type="button"
                onClick={() => setVerdictFor(null)}
                className="rounded px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <ActionButton
            label="Record verdict"
            onClick={() => {
              setVerdict('PASS');
              setVerdictNotes('');
              setVerdictFor(trade.id);
            }}
          />
        );
      case 'AUTH_PASSED':
        return (
          <span className="text-xs text-slate-500 italic">
            Awaiting buyer funding
          </span>
        );
      case 'ESCROW_FUNDED':
        return (
          <ActionButton
            label="Refund pre-ship"
            danger
            busy={isBusy('refund-pre')}
            onClick={() =>
              confirmRefund(trade.id, 'refund-pre', () =>
                refundPreMutation.mutateAsync(trade.id),
              )
            }
          />
        );
      case 'SHIPPED':
        return (
          <ActionButton
            label="Mark delivered"
            busy={isBusy('delivered')}
            onClick={() =>
              runAction('delivered', () =>
                deliveredMutation.mutateAsync(trade.id),
              )
            }
          />
        );
      case 'DELIVERED':
        return (
          <ActionButton
            label="Release to seller"
            busy={isBusy('release')}
            onClick={() =>
              runAction('release', () => releaseMutation.mutateAsync(trade.id))
            }
          />
        );
      case 'DISPUTED':
        return (
          <div className="space-y-2">
            <ActionButton
              label="Release to seller"
              busy={isBusy('release')}
              onClick={() =>
                runAction('release', () => releaseMutation.mutateAsync(trade.id))
              }
            />
            <ActionButton
              label="Refund post-delivery"
              danger
              busy={isBusy('refund-post')}
              onClick={() =>
                confirmRefund(trade.id, 'refund-post', () =>
                  refundPostMutation.mutateAsync(trade.id),
                )
              }
            />
          </div>
        );
      default:
        return (
          <span className="text-xs text-slate-500 italic">Terminal state</span>
        );
    }
  }

  const activeCount = tradeList.filter((t) => ACTIVE_STATES.includes(t.state))
    .length;
  const disputedCount = tradeList.filter((t) => t.state === 'DISPUTED').length;
  const releasedCount = tradeList.filter((t) => t.state === 'RELEASED').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Operational view of every trade on the platform, with
            state-transition controls.
          </p>
        </div>
        <button
          onClick={() => refetchTrades()}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-4">
        <StatCard label="Total trades" value={tradeList.length} />
        <StatCard label="Active trades" value={activeCount} accent />
        <StatCard label="Disputed" value={disputedCount} danger />
        <StatCard label="Released" value={releasedCount} />
      </div>

      {actionError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-semibold text-slate-900">All Trades</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading trades...
          </div>
        ) : tradeList.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No trades found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Watch</th>
                  <th className="px-6 py-3">State</th>
                  <th className="px-6 py-3">Buyer / Seller</th>
                  <th className="px-6 py-3">Gross / Funded / Net</th>
                  <th className="px-6 py-3">Admin Action / Status</th>
                  <th className="px-6 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tradeList.map((trade) => (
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
                      <TradeStateBadge state={trade.state} />
                    </td>

                    <td className="px-6 py-4">
                      <div className="text-xs text-slate-600">
                        <span className="font-medium text-slate-900">
                          {trade.buyer?.firstName} {trade.buyer?.lastName}
                        </span>{' '}
                        (buyer)
                      </div>
                      <div className="text-xs text-slate-600">
                        <span className="font-medium text-slate-900">
                          {trade.seller?.firstName} {trade.seller?.lastName}
                        </span>{' '}
                        (seller)
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">
                        {formatUsd(trade.grossPrice)} gross
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatUsd(trade.buyerFundedAmount)} funded
                      </div>
                      <div className="text-xs font-semibold text-emerald-600">
                        {formatUsd(trade.netPayout)} net
                      </div>
                    </td>

                    <td className="px-6 py-4">{renderActions(trade)}</td>

                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/admin/trades/${trade.id}`}
                        className="font-medium text-brand-600 hover:text-brand-700"
                      >
                        View Trade &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
  danger,
}: {
  label: string;
  value: number;
  accent?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p
        className={`mt-2 text-3xl font-bold ${
          danger ? 'text-red-600' : accent ? 'text-brand-600' : 'text-slate-900'
        }`}
      >
        {value}
      </p>
    </div>
  );
}
