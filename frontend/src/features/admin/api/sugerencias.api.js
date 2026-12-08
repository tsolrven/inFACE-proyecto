import { apiFetch } from '@/shared/api/client';
import { buildQuery } from '@/shared/api/buildQuery';

//* GET /admin/sugerencias?estado=nueva|revisada&tipo=
export async function listarSugerenciasAdmin({
  estado,
  tipo,
  pagina = 1,
  limite = 20,
  signal,
} = {}) {
  const qs = buildQuery({ estado, tipo, pagina, limite });
  const res = await apiFetch(`/admin/sugerencias?${qs}`, { signal });
  return { items: res.data, meta: res.meta };
}

//* PATCH /admin/sugerencias/:id { estado }
export async function cambiarEstadoSugerencia(id, estado) {
  const res = await apiFetch(`/admin/sugerencias/${id}`, {
    method: 'PATCH',
    body: { estado },
  });
  return res.data;
}
