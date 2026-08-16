'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { useCreateTrade } from '@/hooks/use-trades';

export default function BuyButton({ watchId }: { watchId: string }) {
  const router = useRouter();
  const createTrade = useCreateTrade();
  const [error, setError] = useState<string | null>(null);

  async function buy() {
    setError(null);
    try {
      const trade = await createTrade.mutateAsync(watchId);
      router.push(`/checkout/${trade.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/watches/${watchId}`)}`);
        return;
      }
      setError(
        err instanceof ApiError ? err.message : 'Unable to start checkout.',
      );
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={buy}
        disabled={createTrade.isPending}
        className="inline-flex items-center justify-center rounded-md bg-brand-600 px-6 py-3 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {createTrade.isPending ? 'Starting checkout…' : 'Buy now'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
