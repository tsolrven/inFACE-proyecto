// Deben coincidir con backend/src/modules/announcements/announcements.validation.js
export const TITULO_MIN = 3;
export const TITULO_MAX = 150;
export const CONTENIDO_MAX = 10000; // se mide sobre el markdown serializado
export const ADJUNTOS_MAX = 10; // contentRegistry: anuncio.adjuntos.max
export const ADJUNTOS_EXTENSIONES = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
]; // contentRegistry: anuncio.adjuntos.extensiones
export const ADJUNTO_MAX_MB = 20; // multer.helper.js (backend)
export const ADJUNTO_MAX_BYTES = ADJUNTO_MAX_MB * 1024 * 1024;
export const FLAIR_NOMBRE_MAX = 30; // flairs.validation.js (NOMBRE_MAX)
export const FLAIRS_MAX = 15; // flairs.validation.js (MAX_FLAIRS), por carrera