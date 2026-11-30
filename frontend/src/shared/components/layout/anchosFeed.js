// Ancho máximo de la columna del feed cuando va agrupado con el panel
// flotante (feed + panel centrados como conjunto). Es el ancho del
// contenido de cada feed más su padding (p-4 = 32 px).
// Clases completas para que Tailwind las detecte.
export const ANCHO_FEED = {
  foro: 'max-w-[752px]', // contenido 720
  materiales: 'max-w-[1100px]', // catálogo en 2 columnas
  anuncios: 'max-w-[752px] 2xl:max-w-[1212px]', // 720 / 1180 (masonry)
};