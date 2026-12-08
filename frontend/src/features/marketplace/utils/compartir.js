import { MODULOS } from '@/shared/config/modulos';
import { rutas } from '@/features/marketplace/utils/catalogo';

export function compartirProducto(producto) {
  return {
    path: rutas.producto(producto.id),
    titulo: producto.titulo,
    vistaPrevia: {
      icono: MODULOS.marketplace.icono,
      color: MODULOS.marketplace.color.hex,
      etiqueta: MODULOS.marketplace.label,
      subtitulo: `u/${producto.vendedor?.nombre_usuario ?? ''}`,
    },
  };
}
