'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { Trade } from '@/lib/api';
import FundEscrowForm from '@/components/FundEscrowForm';
import PostPurchaseView from '@/components/PostPurchaseView';
import { PAGE_CONTAINER_CLASS } from '@/lib/layout';

export default function CheckoutPage({
  params,
}: {
  params: { tradeId: string };
}) {
  const router = useRouter();
  const { tradeId } = params;

  const [trade, setTrade] = useState<Trade | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTrade = useCallback(async () => {
    try {
      const result = await api.getTrade(tradeId);
      setTrade(result);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/checkout/${tradeId}`)}`);
        return;
      }
      setError(
        err instanceof ApiError ? err.message : 'Failed to load this trade.',
      );
    }
  }, [tradeId, router]);

  useEffect(() => {
    loadTrade();
  }, [loadTrade]);

  if (error) {
    return (
      <div className={PAGE_CONTAINER_CLASS}>
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-red-600">
          {error}
        </div>
      </div>
    );
  }

  if (!trade) {
    return (
      <div className={PAGE_CONTAINER_CLASS}>
        <p className="py-8 text-sm text-slate-500" aria-busy="true">
          Loading trade…
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-start gap-6 ${PAGE_CONTAINER_CLASS}`}>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Checkout · {trade.watch.brand} {trade.watch.model}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Reference {trade.watch.referenceNumber} · {trade.state}
        </p>
      </div>

      {trade.state === 'AUTH_PASSED' ? (
        <FundEscrowForm
          tradeId={trade.id}
          suggestedAmount={trade.grossPrice}
          onFunded={setTrade}
        />
      ) : (
        <PostPurchaseView trade={trade} onUpdated={setTrade} />
      )}
    </div>
  );
}
