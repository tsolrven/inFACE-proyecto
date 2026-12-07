import { MODULOS } from '@/shared/config/modulos';

export function compartirProyecto(proyecto) {
  return {
    path: `/match-proyectos?proyecto=${proyecto.id}`,
    titulo: proyecto.titulo,
    vistaPrevia: {
      icono: MODULOS.match.icono,
      color: MODULOS.match.color.hex,
      etiqueta: MODULOS.match.label,
      subtitulo: `Proyecto · u/${proyecto.creador?.nombre_usuario ?? ''}`,
    },
  };
}
