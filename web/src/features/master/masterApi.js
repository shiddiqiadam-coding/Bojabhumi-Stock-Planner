import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpClient } from '../../shared/api/httpClient.js';

export function useProdukList(jenis) {
  const path = jenis ? `/produk?jenis=${encodeURIComponent(jenis)}` : '/produk';
  return useQuery({
    queryKey: ['produk', jenis ?? 'all'],
    queryFn: async () => (await httpClient.get(path)).data.data,
  });
}

export function useCreateProduk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await httpClient.post('/produk', payload)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['produk'] }),
  });
}

export function useUpdateProduk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }) =>
      (await httpClient.patch(`/produk/${encodeURIComponent(id)}`, patch)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['produk'] }),
  });
}

export function usePemesanList() {
  return useQuery({
    queryKey: ['pemesan'],
    queryFn: async () => (await httpClient.get('/pemesan')).data.data,
  });
}

export function useCreatePemesan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await httpClient.post('/pemesan', payload)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pemesan'] }),
  });
}

export function useUpdatePemesan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }) =>
      (await httpClient.patch(`/pemesan/${encodeURIComponent(id)}`, patch)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pemesan'] }),
  });
}

export function useBahanList() {
  return useQuery({
    queryKey: ['bahan'],
    queryFn: async () => (await httpClient.get('/bahan')).data.data,
  });
}

export function useResep(produkId) {
  return useQuery({
    queryKey: ['resep', produkId],
    enabled: Boolean(produkId),
    queryFn: async () =>
      (await httpClient.get(`/produk/${encodeURIComponent(produkId)}/resep`)).data.data,
  });
}

export function useReplaceResep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ produkId, bahan, alasan }) =>
      (await httpClient.put(`/produk/${encodeURIComponent(produkId)}/resep`, { bahan, alasan }))
        .data.data,
    onSuccess: (saved, variables) => {
      const targetId = saved?.produkId ?? variables?.produkId;
      if (targetId && saved) {
        queryClient.setQueryData(['resep', targetId], saved);
      }
      queryClient.invalidateQueries({ queryKey: ['bahan'] });
    },
  });
}