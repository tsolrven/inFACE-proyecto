import { prisma } from '../../config/configDb.js';
import { notificar } from './notifications.service.js';

const PREVIEW_MAX = 120;

function recortar(texto) {
  const limpio = String(texto ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return limpio.length > PREVIEW_MAX
    ? `${limpio.slice(0, PREVIEW_MAX).trimEnd()}…`
    : limpio;
}

// Aviso por campana de un comentario: al autor del comentario respondido y al
// dueño de la publicación. El mensaje no copia el texto del comentario: se lee
// en su enlace, donde siempre está la versión actual (editada, en cuarentena…).

async function avisarComentario({
  actorId,
  comentarioId,
  padreId,
  duenoId,
  nombreContenido,
  ruta,
  dueno,
  respuesta,
  respuestaDelDueno = null,
}) {
  const [perfil, padre] = await Promise.all([
    prisma.perfil.findUnique({
      where: { usuario_id: actorId },
      select: { nombre_usuario: true },
    }),
    padreId
      ? prisma.comentario.findUnique({
        where: { id: padreId },
        select: { autor_id: true },
      })
      : null,
  ]);

  const quien = perfil?.nombre_usuario
    ? `u/${perfil.nombre_usuario}`
    : 'Alguien';
  const separador = ruta.includes('?') ? '&' : '?';
  const enlace = `${ruta}${separador}comentario=${comentarioId}`;
  const mensaje = (verbo) =>
    `${quien} ${verbo} «${recortar(nombreContenido)}»`;

  const padreAutorId = padre?.autor_id ?? null;

  if (padreAutorId) {
    const cfg =
      actorId === duenoId && respuestaDelDueno ? respuestaDelDueno : respuesta;
    await notificar({
      usuarioId: padreAutorId,
      actorId,
      tipo: cfg.tipo,
      titulo: cfg.titulo,
      mensaje: mensaje(cfg.verbo),
      enlace,
    });
  }

  if (duenoId && duenoId !== padreAutorId) {
    await notificar({
      usuarioId: duenoId,
      actorId,
      tipo: dueno.tipo,
      titulo: dueno.titulo,
      mensaje: mensaje(dueno.verbo),
      enlace,
    });
  }
}

// Borra los avisos de campana de esos comentarios: su enlace lleva
// `comentario=<id>` (ver avisarComentario) y no debe llevar a un comentario que
// ya no existe. Los avisos antiguos, además, copian su texto. Recibe `tx`:
// corre en la misma transacción que el borrado.
async function borrarAvisosDeComentarios(tx, ids) {
  if (ids.length === 0) return;
  await tx.notificacion.deleteMany({
    where: {
      OR: ids.map((id) => ({ enlace: { contains: `comentario=${id}` } })),
    },
  });
}

export { avisarComentario, borrarAvisosDeComentarios };