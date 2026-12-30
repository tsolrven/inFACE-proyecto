// Deben coincidir con materials.validation.js y multer.helper.js (backend)
export const TITULO_MIN = 3;
export const TITULO_MAX = 150;
export const DESCRIPCION_MAX = 2000; // se mide sobre el markdown serializado
export const FUENTE_MAX = 150;
export const SNIPPET_MAX = 20000;
export const LINKS_MAX = 5;
export const LINK_MAX = 2048;
export const MAX_ARCHIVOS = 10; // MAX_ARCHIVOS_POR_APUNTE en el backend
export const MAX_TAMANIO_MB = 20;
export const MAX_TAMANIO_BYTES = MAX_TAMANIO_MB * 1024 * 1024;
// Deben coincidir con adjuntos.extensiones de `apunte` en
// backend/src/shared/content/contentRegistry.js
export const ADJUNTOS_EXTENSIONES = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.zip',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.txt',
  '.md',
  '.csv',
  '.tsv',
  '.json',
  '.jsonl',
  '.xml',
  '.yaml',
  '.yml',
];
