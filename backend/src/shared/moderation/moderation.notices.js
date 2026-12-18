import { recortar } from '../content/extracto.js';

// Tipo de notificación (Notificacion.tipo es texto libre): el ícono está en
// frontend/src/shared/notifications/NotificationBell.jsx
const TIPO_AVISO_ELIMINACION = 'contenido_eliminado_moderacion';

// Cómo se nombra cada tipo de contenido en el aviso ("tu …")
const NOMBRE_TIPO = {
  apunte: 'material',
  hilo: 'hilo',
  anuncio: 'anuncio',
  comentario: 'comentario',
  obra: 'obra',
  producto: 'producto',
  proyecto: 'proyecto',
};

// Aviso al autor cuando el staff elimina su contenido. Se crea con `tx`, dentro
// de la misma transacción del borrado: si el borrado se revierte, el aviso
// también. El texto es fijo a propósito: la respuesta del moderador está
// escrita para quienes reportaron y no se le muestra al autor.
// El motivo y la nota interna tampoco se le muestran: solo si fue por
// limpieza (no incumplió nada).
async function avisarEliminacionAlAutor(
  tx,
  { autor_id, tipo_contenido, texto, por_limpieza = false },
) {
  if (!autor_id) return;

  const nombre = NOMBRE_TIPO[tipo_contenido] ?? 'contenido';
  const extracto = recortar(texto ?? '', 80).texto;

  await tx.notificacion.create({
    data: {
      usuario_id: autor_id,
      tipo: TIPO_AVISO_ELIMINACION,
      titulo: `Un administrador ${por_limpieza ? 'retiró' : 'eliminó'} tu ${nombre}`,
      mensaje: `${extracto ? `«${extracto}». ` : ''}${por_limpieza
          ? 'Se retiró como parte del mantenimiento de la plataforma, no por incumplir las normas.'
          : 'Se eliminó por incumplir las normas de la plataforma.'
        }`,
      // por limpieza no hay norma que consultar
      enlace: por_limpieza ? null : '/reglas',
    },
  });
}

const TIPO_AVISO_CUARENTENA = 'contenido_en_revision';

// Ruta de cada publicación en el frontend: la misma que usan los avisos de
// comentarios de cada módulo.
const RUTA_PUBLICACION = {
  apunte: (id) => `/repositorio-materiales/${id}`,
  hilo: (id) => `/foro-por-ramos/${id}`,
  anuncio: (id) => `/anuncios-oficiales/${id}`,
  obra: (id) => `/espacio-creativo/obra/${id}`,
  producto: (id) => `/marketplace/producto/${id}`,
  proyecto: (id) => `/match-proyectos?proyecto=${id}`,
};

// Enlace a la publicación o, si es un comentario, al comentario dentro de su
// publicación, con el mismo `comentario=<id>` que usa avisarComentario: el
// frontend ya sabe abrirlo, y borrarAvisosDeComentarios borra el aviso junto
// con el comentario. Si no se puede armar, /reglas.
async function enlaceAlContenido(tx, tipo_contenido, contenido_id) {
  if (tipo_contenido !== 'comentario') {
    return RUTA_PUBLICACION[tipo_contenido]?.(contenido_id) ?? '/reglas';
  }

  const comentario = await tx.comentario.findUnique({
    where: { id: contenido_id },
    select: { tipo_contenido: true, contenido_id: true },
  });
  if (!comentario) return '/reglas';

  let tipo = comentario.tipo_contenido;
  let id = comentario.contenido_id;
  // un párrafo no tiene página propia: su comentario se abre en la obra
  if (tipo === 'parrafo') {
    const parrafo = await tx.capituloParrafo.findUnique({
      where: { id },
      select: { capitulo: { select: { obra_id: true } } },
    });
    if (!parrafo) return '/reglas';
    tipo = 'obra';
    id = parrafo.capitulo.obra_id;
  }

  const ruta = RUTA_PUBLICACION[tipo]?.(id);
  if (!ruta) return '/reglas';
  return `${ruta}${ruta.includes('?') ? '&' : '?'}comentario=${contenido_id}`;
}

// Aviso al autor cuando su contenido entra en cuarentena (lo reportaron
// UMBRAL_CUARENTENA personas). Él lo sigue viendo normal: sin este aviso no
// sabría que está oculto para los demás. Se crea con `tx`, en la misma
// transacción que el reporte. No dice quién reportó ni por qué.
async function avisarCuarentenaAlAutor(
  tx,
  { autor_id, tipo_contenido, contenido_id, texto },
) {
  if (!autor_id) return;

  const nombre = NOMBRE_TIPO[tipo_contenido] ?? 'contenido';
  const extracto = recortar(texto ?? '', 80).texto;

  await tx.notificacion.create({
    data: {
      usuario_id: autor_id,
      tipo: TIPO_AVISO_CUARENTENA,
      titulo: `Tu ${nombre} está en revisión`,
      mensaje: `${extracto ? `«${extracto}». ` : ''}Recibió varios reportes: no se mostrará a los demás hasta que la moderación los revise.`,
      enlace: await enlaceAlContenido(tx, tipo_contenido, contenido_id),
    },
  });
}

export {
  avisarEliminacionAlAutor,
  avisarCuarentenaAlAutor,
  TIPO_AVISO_ELIMINACION,
  TIPO_AVISO_CUARENTENA,
};