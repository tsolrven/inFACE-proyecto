import { apiFetch } from '@/shared/api/client';
import { buildQuery } from '@/shared/api/buildQuery';

// grupo: varios tipos a la vez ('eliminaciones'); afectado: id de un usuario;
// contenido: tipo de contenido; origen y clase: de las eliminaciones
// admin: quién decidió; desde y hasta: días (AAAA-MM-DD), incluidos.
export async function listarHistorial({
  tipo,
  grupo,
  afectado,
  contenido,
  origen,
  clase,
  admin,
  desde,
  hasta,
  pagina = 1,
  limite = 20,
  signal,
} = {}) {
  const qs = buildQuery({
    tipo,
    grupo,
    afectado,
    contenido,
    origen,
    clase,
    admin,
    desde,
    hasta,
    pagina,
    limite,
  });
  const res = await apiFetch(`/admin/historial?${qs}`, { signal });
  return { items: res.data, meta: res.meta };
}

// GET /admin/historial/moderadoras: quienes han tomado decisiones
export async function listarModeradoras({ signal } = {}) {
  const res = await apiFetch('/admin/historial/moderadoras', { signal });
  return res.data;
}

export async function obtenerAccion(id, { signal } = {}) {
  const res = await apiFetch(`/admin/historial/${id}`, { signal });
  return res.data;
}