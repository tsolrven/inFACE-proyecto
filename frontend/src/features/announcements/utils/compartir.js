import { MODULOS } from '@/shared/config/modulos';

// Props de BotonCompartir para un anuncio (tarjeta y detalle)
export function compartirAnuncio(anuncio) {
  return {
    path: `/anuncios-oficiales/${anuncio.id}`,
    titulo: anuncio.titulo,
    vistaPrevia: {
      icono: MODULOS.anuncios.icono,
      color: MODULOS.anuncios.color.hex,
      etiqueta: MODULOS.anuncios.label,
      subtitulo: `${anuncio.carrera?.nombre ?? ''} · u/${anuncio.autor?.nombre_usuario ?? ''}`,
    },
  };
}