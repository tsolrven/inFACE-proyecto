// Color de texto de cada módulo para íconos y acentos del panel derecho
// (emerald: foro, blue: repositorio, amber: anuncios). Sin color, el rosado
// por defecto (las demás páginas). Clases completas para que Tailwind las detecte.
const TEXTO_MODULO = {
  emerald: 'text-emerald-400',
  blue: 'text-blue-400',
  amber: 'text-amber-400',
};

export function textoModulo(color) {
  return TEXTO_MODULO[color] ?? 'text-pink-500';
}