import { MODULOS } from '@/shared/config/modulos';

// Props de BotonCompartir para un hilo (tarjeta y detalle)
export function compartirHilo(hilo) {
  return {
    path: `/foro-por-ramos/${hilo.id}`,
    titulo: hilo.titulo,
    vistaPrevia: {
      icono: MODULOS.foro.icono,
      color: MODULOS.foro.color.hex,
      etiqueta: MODULOS.foro.label,
      subtitulo: `${hilo.ramo?.nombre ?? ''} · u/${hilo.autor?.nombre_usuario ?? ''}`,
    },
  };
}