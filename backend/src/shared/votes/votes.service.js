import { prisma } from '../../config/configDb.js';
import {
  verificarContenidoExiste,
  bloquearContenido,
  actualizarVotosNetoContenido,
  notificarInteraccion,
  obtenerEntradaRegistro
} from '../content/contentRegistry.js';
import { BadRequestError, ForbiddenError } from '../../errors/appError.js';
import { revisarCuarentena } from '../moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// Contenido que solo vota su carrera (votaSoloSuCarrera en el registry: los
// anuncios). Quien no tiene carrera (personal institucional) no pasa.
async function exigirCarreraParaVotar(tx, tipo_contenido, id, carrera_id) {
  const { votaSoloSuCarrera, modelName } =
    obtenerEntradaRegistro(tipo_contenido);
  if (!votaSoloSuCarrera) return;

  const contenido = await tx[modelName].findUnique({
    where: { id },
    select: { carrera_id: true },
  });
  if (!carrera_id || contenido?.carrera_id !== carrera_id) {
    throw new ForbiddenError(
      'Solo quienes pertenecen a la carrera del anuncio pueden marcarlo como enterado',
    );
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Devuelve el estado final tras votar: { mensaje, votos_neto, mi_voto }.
// El cliente muestra esto tal cual; no tiene que calcular nada.
async function votar({
  usuario_id,
  rol,
  carrera_id,
  contenido_id,
  tipo_contenido,
  tipo,
}) {
  if (
    tipo === 'down' &&
    obtenerEntradaRegistro(tipo_contenido)?.soloVotosPositivos
  ) {
    throw new BadRequestError('Este contenido no admite votos negativos');
  }
  await verificarContenidoExiste(tipo_contenido, contenido_id);
  // en cuarentena: misma regla que su detalle y sus comentarios (autor,
  // participantes y staff sí; el resto, 403)
  await revisarCuarentena(tipo_contenido, contenido_id, {
    id: usuario_id,
    rol,
  });
  // un comentario de una publicación en cuarentena tampoco se vota
  if (tipo_contenido === 'comentario') {
    const comentario = await prisma.comentario.findUnique({
      where: { id: contenido_id },
      select: { tipo_contenido: true, contenido_id: true },
    });
    await revisarCuarentena(
      comentario.tipo_contenido,
      comentario.contenido_id,
      { id: usuario_id, rol },
    );
  }

  const resultado = await prisma.$transaction(async (tx) => {
    // serializa los votos sobre este contenido (evita que el contador se desfase)
    await bloquearContenido(tipo_contenido, contenido_id, tx);

    const claveVoto = {
      usuario_id_tipo_contenido_contenido_id: {
        usuario_id,
        tipo_contenido,
        contenido_id,
      },
    };

    const votoExistente = await tx.voto.findUnique({ where: claveVoto });

    let mensaje;
    let miVoto; // estado final del voto de este usuario: 'up' | 'down' | null

    if (votoExistente) {
      if (votoExistente.tipo === tipo) {
        await tx.voto.delete({ where: claveVoto });
        mensaje = 'Voto eliminado';
        miVoto = null;
      } else {
        await tx.voto.update({ where: claveVoto, data: { tipo } });
        mensaje = 'Voto registrado';
        miVoto = tipo;
      }
    } else {
      // solo al votar: quien ya lo había hecho desde otra carrera puede quitarlo
      await exigirCarreraParaVotar(
        tx,
        tipo_contenido,
        contenido_id,
        carrera_id,
      );
      await tx.voto.create({
        data: { usuario_id, tipo_contenido, contenido_id, tipo },
      });
      mensaje = 'Voto registrado';
      miVoto = tipo;
    }

    const [ups, downs] = await Promise.all([
      tx.voto.count({ where: { contenido_id, tipo_contenido, tipo: 'up' } }),
      tx.voto.count({ where: { contenido_id, tipo_contenido, tipo: 'down' } }),
    ]);
    const votosNeto = ups - downs;

    await actualizarVotosNetoContenido(
      tipo_contenido,
      contenido_id,
      votosNeto,
      tx,
    );

    return { mensaje, votos_neto: votosNeto, mi_voto: miVoto };
  });

  await notificarInteraccion(tipo_contenido, {
    clase: 'voto',
    usuario_id,
    contenido_id,
    estado: resultado.mi_voto,
  });

  return resultado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { votar };
