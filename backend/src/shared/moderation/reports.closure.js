import {
  obtenerEntradaRegistro,
  textoPreview,
} from '../content/contentRegistry.js';
import { copiarContenido } from '../content/copiaContenido.js';
import { ConflictError } from '../../errors/appError.js';
import {
  ESTADOS_REPORTE,
  ESTADOS_NOTIFICACION,
  ORIGENES_ELIMINACION,
  RESPUESTAS_PREDETERMINADAS,
} from './reports.constants.js';

const MAX_EXTRACTO = 280;

function recortar(texto) {
  const caracteres = Array.from(texto ?? '');
  if (caracteres.length <= MAX_EXTRACTO) return caracteres.join('');
  return `${caracteres.slice(0, MAX_EXTRACTO - 1).join('')}…`;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Título con que se guarda un contenido. Un comentario que es solo imagen se
// guarda como "[Imagen]", no vacío.
function tituloDeCopia(entrada, fila) {
  return recortar(
    entrada.eliminadoField && fila[entrada.eliminadoField]
      ? fila[entrada.previewField]
      : textoPreview(entrada, fila[entrada.previewField]),
  );
}

// Datos del contenido que guarda cada reporte, para conservar el historial de
// moderación cuando el original cambie o ya no exista.
//   conCopia: al reportar. Agrega la copia completa y las rutas de sus archivos,
//   que desde ese momento son evidencia (ver evidencia.js). Al cerrar por
//   eliminación no: solo completa los reportes anteriores a la copia.
// El alcance depende del tipo: apunte e hilo cuelgan de un ramo (que puede
// estar en varias carreras), el anuncio tiene carrera, el comentario tiene a
// su padre.
async function armarSnapshot(
  tx,
  tipo_contenido,
  contenido_id,
  { conCopia = false } = {},
) {
  const entrada = obtenerEntradaRegistro(tipo_contenido);
  const fila = await tx[entrada.modelName].findUnique({
    where: { id: contenido_id },
  });
  if (!fila) return null;

  const archivos = await tx.archivo.count({
    where: { tipo_contenido, contenido_id },
  });

  return {
    tipo: tipo_contenido,
    titulo: tituloDeCopia(entrada, fila),
    autor_id: fila[entrada.ownerField],
    creado_en: fila[entrada.createdField ?? 'creado_en'].toISOString(),
    archivos,
    ...(fila.ramo_id && { ramo_id: fila.ramo_id }),
    ...(fila.carrera_id && { carrera_id: fila.carrera_id }),
    ...(tipo_contenido === 'comentario' && {
      padre: { tipo: fila.tipo_contenido, id: fila.contenido_id },
    }),
    ...(conCopia && (await copiarContenido(tipo_contenido, contenido_id, tx))),
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// La pantalla de reportes solo elimina si todavía queda algo que cerrar: si
// otro moderador cerró los reportes mientras tanto, no se borra (409).
// Va DENTRO de la transacción del borrado, después de bloquear el contenido.
async function exigirReportesPendientes(tx, tipo_contenido, contenido_id) {
  const pendientes = await tx.reporte.count({
    where: {
      tipo_contenido,
      contenido_id,
      estado: ESTADOS_REPORTE.PENDIENTE,
    },
  });
  if (pendientes === 0) {
    throw new ConflictError(
      'Otro moderador ya cerró los reportes de este contenido, así que no se eliminó. Revisa su estado actual.',
    );
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cierra los reportes de contenidos que se están eliminando. Debe llamarse
// DENTRO de la transacción del borrado y ANTES de borrar las filas (el
// snapshot las lee).
//
// - Todos los reportes del contenido (también los ya cerrados) reciben el
//   snapshot, si aún no lo tienen.
// - Los pendientes pasan a `contenido_eliminado`.
//   · por_moderacion: se registra al revisor, se guarda la respuesta
//     predeterminada y el correo queda `pendiente` (lo envía R3 tras el commit).
//   · borrado por el autor: nadie revisó nada, no hay revisor ni correo (`omitida`).
//
// Devuelve los ids de reportes cuyo correo hay que enviar tras el commit.
async function cerrarReportesPorEliminacion(
  tx,
  {
    tipo_contenido,
    ids,
    por_moderacion,
    por_arrastre = false,
    revisor_id = null,
    respuesta = null,
  },
) {
  const reportes_a_notificar = [];
  if (ids.length === 0) return { reportes_a_notificar };

  const reportes = await tx.reporte.findMany({
    where: { tipo_contenido, contenido_id: { in: ids } },
    select: {
      id: true,
      contenido_id: true,
      estado: true,
      contenido_snapshot: true,
    },
  });
  if (reportes.length === 0) return { reportes_a_notificar };

  const porContenido = new Map();
  for (const r of reportes) {
    if (!porContenido.has(r.contenido_id)) porContenido.set(r.contenido_id, []);
    porContenido.get(r.contenido_id).push(r);
  }

  const ahora = new Date();

  // quién eliminó: la moderación manda; el arrastre es de los comentarios que
  // caen con su publicación; lo demás es borrado del autor
  let origen = ORIGENES_ELIMINACION.AUTOR;
  if (por_moderacion) origen = ORIGENES_ELIMINACION.MODERACION;
  else if (por_arrastre) origen = ORIGENES_ELIMINACION.ARRASTRE;

  for (const [contenido_id, grupo] of porContenido) {
    // no se sobrescribe un snapshot previo (ej: comentario ya borrado por su autor)
    const sinSnapshot = grupo
      .filter((r) => r.contenido_snapshot === null)
      .map((r) => r.id);
    if (sinSnapshot.length > 0) {
      const snapshot = await armarSnapshot(tx, tipo_contenido, contenido_id);
      if (snapshot) {
        await tx.reporte.updateMany({
          where: { id: { in: sinSnapshot } },
          data: { contenido_snapshot: snapshot },
        });
      }
    }

    const pendientes = grupo
      .filter((r) => r.estado === ESTADOS_REPORTE.PENDIENTE)
      .map((r) => r.id);
    if (pendientes.length === 0) continue;

    await tx.reporte.updateMany({
      where: { id: { in: pendientes }, estado: ESTADOS_REPORTE.PENDIENTE },
      data: {
        estado: ESTADOS_REPORTE.CONTENIDO_ELIMINADO,
        revisado_en: ahora,
        eliminado_por: origen,
        ...(por_moderacion
          ? {
            revisado_por: revisor_id,
            nota_resolucion:
              respuesta?.texto ??
              RESPUESTAS_PREDETERMINADAS[ESTADOS_REPORTE.CONTENIDO_ELIMINADO],
            respuesta_personalizada: respuesta?.personalizada ?? false,
            notificacion_estado: ESTADOS_NOTIFICACION.PENDIENTE,
          }
          : { notificacion_estado: ESTADOS_NOTIFICACION.OMITIDA }),
      },
    });

    if (por_moderacion) reportes_a_notificar.push(...pendientes);
  }

  return { reportes_a_notificar };
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  armarSnapshot,
  tituloDeCopia,
  cerrarReportesPorEliminacion,
  exigirReportesPendientes,
};