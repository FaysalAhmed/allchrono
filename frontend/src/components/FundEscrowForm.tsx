'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import type { Trade } from '@/lib/api';
import { useFundEscrow } from '@/hooks/use-trades';

export default function FundEscrowForm({
  tradeId,
  suggestedAmount,
  onFunded,
}: {
  tradeId: string;
  suggestedAmount: number;
  onFunded: (trade: Trade) => void;
}) {
  const [amount, setAmount] = useState(String(suggestedAmount));
  const [error, setError] = useState<string | null>(null);

  const fundEscrow = useFundEscrow();

  const numericAmount = Number(amount);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a positive amount to fund escrow.');
      return;
    }

    setError(null);

    try {
      const trade = await fundEscrow.mutateAsync({
        tradeId,
        amount: numericAmount,
      });
      onFunded(trade);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Funding escrow failed. Please try again.',
      );
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex max-w-sm flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6"
    >
      <div>
        <label
          htmlFor="fund-amount"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Escrow amount (USD)
        </label>
        <input
          id="fund-amount"
          type="number"
          min="0.01"
          step="0.01"
          required
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={fundEscrow.isPending}
        className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {fundEscrow.isPending ? 'Funding escrow…' : 'Fund escrow'}
      </button>
    </form>
  );
}
