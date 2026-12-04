import { apiFetch } from '@/shared/api/client';

// { restriccion: { motivo, hasta } | null }
export async function obtenerMiRestriccion() {
  const res = await apiFetch('/sanciones/me');
  return res.data;
}