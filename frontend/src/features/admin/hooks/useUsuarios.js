import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  listarUsuarios,
  obtenerFichaUsuario,
  revocarCargo,
} from '@/features/admin/api/usuarios.api';
import { listarReportesDeUsuario } from '@/features/admin/api/moderacion.api';
import { obtenerResumenAdmin } from '@/features/admin/api/resumen.api';

// Raíz 'usuario': invalidar ['usuario'] alcanza búsquedas y fichas.
export const usuarioKeys = {
  lista: (filtros) => ['usuario', 'lista', filtros],
  ficha: (usuarioId) => ['usuario', 'ficha', usuarioId],
  reportes: (usuarioId, lista) => ['usuario', 'reportes', usuarioId, lista],
};
// ────────────────────────────────────────────────────────────────────────────────────────
// `q` ya viene filtrado por useBusqueda: '' si es más corto que el mínimo
export function useListaUsuarios({ q, filtro }) {
  return useInfiniteQuery({
    queryKey: usuarioKeys.lista({ q, filtro }),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listarUsuarios({ q, filtro, pagina: pageParam, signal }),
    getNextPageParam: (ultima) =>
      ultima.meta?.hasNext ? ultima.meta.page + 1 : undefined,
    staleTime: 0,
    // mientras se escribe se mantienen los resultados anteriores (sin parpadeo)
    placeholderData: keepPreviousData,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Resumen del tablero de administración.
export function useResumenAdmin() {
  return useQuery({
    queryKey: ['inicio', 'admin-resumen'],
    queryFn: ({ signal }) => obtenerResumenAdmin({ signal }),
    staleTime: 0,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
export function useFichaUsuario(usuarioId) {
  return useQuery({
    queryKey: usuarioKeys.ficha(usuarioId),
    queryFn: ({ signal }) => obtenerFichaUsuario(usuarioId, { signal }),
    enabled: !!usuarioId,
    staleTime: 0,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// `enabled`: la pestaña «Eliminados» no usa esta consulta (sale del Historial)
export function useReportesDeUsuario(usuarioId, lista, { enabled = true } = {}) {
  return useQuery({
    queryKey: usuarioKeys.reportes(usuarioId, lista),
    queryFn: ({ signal }) =>
      listarReportesDeUsuario(usuarioId, lista, { signal }),
    enabled: !!usuarioId && enabled,
    staleTime: 0,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// onSettled y no onSuccess: si da 409 (ya revocado o vencido) la ficha se
// refresca con el estado real. También el historial: queda la acción registrada.
export function useRevocarCargo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cargoId, motivo }) => revocarCargo(cargoId, motivo),
    onSettled: (_data, _error, { usuarioId }) => {
      qc.invalidateQueries({ queryKey: usuarioKeys.ficha(usuarioId) });
      qc.invalidateQueries({ queryKey: ['admin', 'historial'] });
    },
  });
}
