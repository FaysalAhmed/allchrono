'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CreateWatchDto, WatchListParams } from '@/lib/api';

export function useWatches(params: WatchListParams = {}) {
  return useQuery({
    queryKey: ['watches', params],
    queryFn: () => api.listWatches(params),
  });
}

export function useCreateWatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateWatchDto) => api.createWatch(dto),
    onSuccess: (watch) => {
      queryClient.setQueryData(['watch', watch.id], watch);
      queryClient.invalidateQueries({ queryKey: ['watches'] });
    },
  });
}
