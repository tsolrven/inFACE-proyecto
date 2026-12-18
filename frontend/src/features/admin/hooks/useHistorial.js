import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  listarHistorial,
  obtenerAccion,
} from '@/features/admin/api/historial.api';

export const historialKeys = {
  lista: (filtros) => ['admin', 'historial', filtros],
  detalle: (id) => ['admin', 'historial', 'detalle', id],
};
// ────────────────────────────────────────────────────────────────────────────────────────
export function useHistorial(filtros) {
  return useInfiniteQuery({
    queryKey: historialKeys.lista(filtros),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listarHistorial({ ...filtros, pagina: pageParam, signal }),
    getNextPageParam: (ultima) =>
      ultima.meta?.hasNext ? ultima.meta.page + 1 : undefined,
    staleTime: 0,
  });
}
// ────────────────────────────────────────────────────────────────────────────────
// staleTime 0: el estado de la sanción o del contenido puede haber cambiado
export function useAccion(id) {
  return useQuery({
    queryKey: historialKeys.detalle(id),
    queryFn: ({ signal }) => obtenerAccion(id, { signal }),
    enabled: !!id,
    staleTime: 0,
  });
}