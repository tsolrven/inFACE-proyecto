import { apiFetch } from '@/shared/api/client';

export const TIPOS_SUGERENCIA = [
  { id: 'idea', label: 'Una idea', icono: 'ti-bulb' },
  { id: 'problema', label: 'Un problema', icono: 'ti-bug' },
  { id: 'otro', label: 'Otro comentario', icono: 'ti-message-circle' },
];
export const MENSAJE_MIN = 10;
export const MENSAJE_MAX = 1000;
export const MAX_CAPTURAS = 4;
export const MAX_BYTES_CAPTURA = 5 * 1024 * 1024;
export const EXTENSIONES_CAPTURA = ['.jpg', '.jpeg', '.png', '.webp'];

//* POST /sugerencias
export async function enviarSugerencia({ tipo, mensaje }) {
  const res = await apiFetch('/sugerencias', {
    method: 'POST',
    body: { tipo, mensaje },
  });
  return res.data;
}