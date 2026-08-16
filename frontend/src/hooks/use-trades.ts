'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  api,
  ApiError,
  getStoredIdempotencyKey,
  newIdempotencyKey,
  storeIdempotencyKey,
} from '@/lib/api';
import type { Trade } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';

export function useTrades() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['trades'],
    queryFn: () => api.listTrades(token ?? undefined),
    enabled: Boolean(token),
  });
}

export function useTrade(tradeId: string | undefined) {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['trade', tradeId],
    queryFn: () => api.getTrade(tradeId as string, token ?? undefined),
    enabled: Boolean(token && tradeId),
    retry: false,
  });
}

export function usePassport(serial: string | null | undefined) {
  return useQuery({
    queryKey: ['passport', serial],
    queryFn: () => api.getPassportBySerial(serial as string),
    enabled: Boolean(serial),
    retry: false,
  });
}

function useTradeCacheUpdater() {
  const queryClient = useQueryClient();
  return (trade: Trade) => {
    queryClient.setQueryData(['trade', trade.id], trade);
    queryClient.invalidateQueries({ queryKey: ['trades'] });
  };
}

export function useSubmitForAuth() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: (tradeId: string) => api.submitForAuth(tradeId),
    onSuccess: cacheTrade,
  });
}

export function useMarkShipped() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: ({
      tradeId,
      trackingNumber,
    }: {
      tradeId: string;
      trackingNumber: string;
    }) => api.markShipped(tradeId, trackingNumber),
    onSuccess: cacheTrade,
  });
}

export function useFundEscrow() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: ({ tradeId, amount }: { tradeId: string; amount: number }) => {
      let idempotencyKey = getStoredIdempotencyKey(tradeId);
      if (!idempotencyKey) {
        idempotencyKey = newIdempotencyKey();
        storeIdempotencyKey(tradeId, idempotencyKey);
      }
      return api
        .fundEscrow(tradeId, amount, idempotencyKey)
        .catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 409) {
            idempotencyKey = newIdempotencyKey();
            storeIdempotencyKey(tradeId, idempotencyKey);
            return api.fundEscrow(tradeId, amount, idempotencyKey);
          }
          throw err;
        });
    },
    onSuccess: cacheTrade,
  });
}

export function useRelease() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: (tradeId: string) => api.release(tradeId),
    onSuccess: cacheTrade,
  });
}

export function useRefundPreShip() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: (tradeId: string) => api.refundPreShip(tradeId),
    onSuccess: cacheTrade,
  });
}

export function useMarkDelivered() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: (tradeId: string) => api.markDelivered(tradeId),
    onSuccess: cacheTrade,
  });
}

export function useRefundPostDelivery() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: (tradeId: string) => api.refundPostDelivery(tradeId),
    onSuccess: cacheTrade,
  });
}

export function useDispute() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: ({ tradeId, reason }: { tradeId: string; reason: string }) =>
      api.dispute(tradeId, reason),
    onSuccess: cacheTrade,
  });
}

export function useRecordAuthVerdict() {
  const cacheTrade = useTradeCacheUpdater();
  return useMutation({
    mutationFn: ({
      tradeId,
      verdict,
      notes,
      photoHashes,
    }: {
      tradeId: string;
      verdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
      notes?: string;
      photoHashes?: string[];
    }) =>
      api.recordAuthVerdict(tradeId, {
        verdict,
        notes: notes || undefined,
        photoHashes: photoHashes && photoHashes.length > 0 ? photoHashes : undefined,
      }),
    onSuccess: cacheTrade,
  });
}

export function useCreateTrade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (watchId: string) => api.createTrade(watchId),
    onSuccess: (trade) => {
      queryClient.setQueryData(['trade', trade.id], trade);
      queryClient.invalidateQueries({ queryKey: ['trades'] });
    },
  });
}
