import { apiFetch } from '@/shared/api/client';
import { buildQuery } from '@/shared/api/buildQuery';

// Por orden alfabético. q y filtro son opcionales (ver FILTROS_USUARIO)
export async function listarUsuarios({
  q,
  filtro,
  pagina = 1,
  limite = 20,
  signal,
} = {}) {
  const qs = buildQuery({ q, filtro, pagina, limite });
  const res = await apiFetch(`/admin/usuarios?${qs}`, { signal });
  return { items: res.data, meta: res.meta };
}

export async function obtenerFichaUsuario(usuarioId, { signal } = {}) {
  const res = await apiFetch(`/admin/usuarios/${usuarioId}`, { signal });
  return res.data;
}

// Revoca un cargo de CEE o tutor (motivo obligatorio; ver cargosAdmin.validation.js)
export async function revocarCargo(cargoId, motivo) {
  const res = await apiFetch(`/admin/cargos/${cargoId}/revocar`, {
    method: 'POST',
    body: { motivo },
  });
  return res.data;
}