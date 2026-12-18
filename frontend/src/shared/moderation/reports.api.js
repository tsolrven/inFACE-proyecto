import { apiFetch } from '@/shared/api/client';

export async function reportar(tipoContenido, contenidoId, payload) {
  const res = await apiFetch(`/reportes/${tipoContenido}/${contenidoId}`, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

// Solo administradoras: elimina contenido ajeno con su motivo. `payload`:
// { clase, motivo, nota }.
export async function eliminarPorModeracion(
  tipoContenido,
  contenidoId,
  payload,
) {
  const res = await apiFetch(
    `/reportes/contenido/${tipoContenido}/${contenidoId}/eliminar`,
    { method: 'POST', body: payload },
  );
  return res.data;
}

export async function listarMisReportes() {
  const res = await apiFetch('/reportes/me');
  return res.data;
}

export async function ocultarMiReporte(reporteId) {
  const res = await apiFetch(`/reportes/me/${reporteId}/ocultar`, {
    method: 'POST',
  });
  return res.data;
}