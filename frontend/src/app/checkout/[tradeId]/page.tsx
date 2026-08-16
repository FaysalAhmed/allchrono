'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import FundEscrowForm from '@/components/FundEscrowForm';
import PostPurchaseView from '@/components/PostPurchaseView';
import { useTrade } from '@/hooks/use-trades';
import { isUnauthorized } from '@/hooks/use-auth';
import { useAuthStore } from '@/store/auth-store';

export default function CheckoutPage({
  params,
}: {
  params: { tradeId: string };
}) {
  const router = useRouter();
  const { tradeId } = params;
  const token = useAuthStore((s) => s.token);
  const queryClient = useQueryClient();

  const { data: trade, error } = useTrade(tradeId);

  useEffect(() => {
    if (!token) {
      router.replace(`/login?next=${encodeURIComponent(`/checkout/${tradeId}`)}`);
      return;
    }
    if (error && isUnauthorized(error)) {
      router.replace(
        `/login?next=${encodeURIComponent(`/checkout/${tradeId}`)}`,
      );
    }
  }, [token, error, router, tradeId]);

  const syncTrade = (updated: typeof trade) => {
    if (updated) queryClient.setQueryData(['trade', tradeId], updated);
  };

  if (error) {
    if (isUnauthorized(error)) {
      return (
        <p className="py-8 text-sm text-slate-500" aria-busy="true">
          Redirecting to sign in…
        </p>
      );
    }
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-red-600">
        {error instanceof Error ? error.message : 'Failed to load this trade.'}
      </div>
    );
  }

  if (!trade) {
    return (
      <p className="py-8 text-sm text-slate-500" aria-busy="true">
        Loading trade…
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-6">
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
          onFunded={syncTrade}
        />
      ) : (
        <PostPurchaseView trade={trade} onUpdated={syncTrade} />
      )}
    </div>
  );
}
