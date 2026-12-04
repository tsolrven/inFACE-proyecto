import { MODULOS } from '@/shared/config/modulos';

// Props de BotonCompartir para un apunte (tarjeta y detalle)
export function compartirApunte(apunte) {
  return {
    path: `/repositorio-materiales/${apunte.id}`,
    titulo: apunte.titulo,
    vistaPrevia: {
      icono: MODULOS.materiales.icono,
      color: MODULOS.materiales.color.hex,
      etiqueta: MODULOS.materiales.label,
      subtitulo: `${apunte.ramo?.nombre ?? ''} · u/${apunte.autor?.nombre_usuario ?? ''}`,
    },
  };
}