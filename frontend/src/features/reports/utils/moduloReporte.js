import { moduloDeTipo } from '@/shared/config/modulos';

// Módulo al que pertenece el contenido reportado (tarjeta y detalle de "Mis
// reportes"), con el nombre, ícono y color de su identidad. Un comentario
// toma el módulo de la publicación donde está (padre_tipo, desde el backend);
// sin padre conocido, queda en gris.
const GRIS = 'bg-white/[0.06] text-neutral-400';

// { label, icono, clases, esComentario, tipo } — tipo: el de la publicación
// (para enlazarla en el detalle)
export function moduloDeReporte(reporte) {
  const esComentario = reporte.tipo_contenido === 'comentario';
  const tipo = esComentario ? reporte.padre_tipo : reporte.tipo_contenido;
  const modulo = moduloDeTipo(tipo);

  if (!modulo) {
    return {
      label: 'Comentario',
      icono: 'ti-message-circle-2',
      clases: GRIS,
      esComentario,
      tipo: null,
    };
  }
  return {
    label: modulo.label,
    icono: modulo.icono,
    clases: `${modulo.color.fondo} ${modulo.color.texto}`,
    esComentario,
    tipo,
  };
}