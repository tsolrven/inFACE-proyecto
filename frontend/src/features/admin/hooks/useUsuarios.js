import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  buscarUsuarios,
  obtenerFichaUsuario,
  revocarCargo,
} from '@/features/admin/api/usuarios.api';
import { listarReportesDeUsuario } from '@/features/admin/api/moderacion.api';
import { obtenerResumenAdmin } from '@/features/admin/api/resumen.api';

// Raíz 'usuario': invalidar ['usuario'] alcanza búsquedas y fichas.
export const usuarioKeys = {
  total: () => ['usuario', 'total'],
  busqueda: (q) => ['usuario', 'busqueda', q],
  ficha: (usuarioId) => ['usuario', 'ficha', usuarioId],
  reportes: (usuarioId, lista) => ['usuario', 'reportes', usuarioId, lista],
};
// ────────────────────────────────────────────────────────────────────────────────────────
// `q` ya viene filtrado por useBusqueda: '' si es más corto que el mínimo
export function useBuscarUsuarios(q) {
  return useQuery({
    queryKey: usuarioKeys.busqueda(q),
    queryFn: ({ signal }) => buscarUsuarios(q, { signal }),
    enabled: q !== '',
    staleTime: 0,
    // mientras se escribe se mantienen los resultados anteriores (sin parpadeo)
    placeholderData: keepPreviousData,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cuántas cuentas hay registradas (dato informativo). undefined mientras carga
// o si falla: la página simplemente no lo muestra.
export function useTotalUsuarios() {
  const { data } = useQuery({
    queryKey: usuarioKeys.total(),
    queryFn: ({ signal }) => obtenerResumenAdmin({ signal }),
    select: (resumen) => resumen.usuarios_registrados,
  });
  return data;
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
