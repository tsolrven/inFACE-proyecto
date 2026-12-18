import fs from 'fs';
import { prisma } from '../../config/configDb.js';
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
} from '../../errors/appError.js';
import logger from '../../lib/logger.js';
import {
  obtenerEntradaRegistro,
  obtenerPropietarioContenido,
  obtenerConfigAdjuntos,
  bloquearContenido,
  ejecutarAlQuitarArchivo,
  evaluarPermisoAdjuntos,
  evaluarPermisoLectura,
} from '../content/contentRegistry.js';
import { rutasRetenidas } from '../moderation/evidencia.js';
import { resolverRutaFisica } from './uploadsPath.js';
import { obtenerMimePorExtension } from './fileMime.helper.js';
// ────────────────────────────────────────────────────────────────────────────────────────
function formatearArchivo(archivo) {
  return {
    id: archivo.id,
    nombre_archivo: archivo.nombre_archivo,
    tipo_mime: archivo.tipo_mime,
    tamanio: archivo.tamanio,
    contador_descargas: archivo.contador_descargas,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
function datosArchivo(file) {
  const tipo_mime = obtenerMimePorExtension(file.originalname);
  if (!tipo_mime)
    throw new BadRequestError('No se reconoce el tipo de archivo');
  return {
    nombre_archivo: file.originalname,
    ruta_url: `/uploads/${file.filename}`,
    tipo_mime,
    tamanio: file.size,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Si el tipo lo pide (adjuntos.marcaEdicion), subir o quitar un archivo cuenta
// como editar la publicación: así no se pueden cambiar las imágenes sin dejar
// rastro. Va dentro de la transacción, después de bloquearContenido.
async function marcarEdicionPorArchivos(tx, tipo_contenido, contenido_id) {
  const entrada = obtenerEntradaRegistro(tipo_contenido);
  if (!entrada.adjuntos?.marcaEdicion) return;
  await tx[entrada.modelName].update({
    where: { id: contenido_id },
    data: { editado_en: new Date() },
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function subirArchivo({ tipo_contenido, contenido_id, file, usuario }) {
  const { max } = obtenerConfigAdjuntos(tipo_contenido);

  // regla propia del tipo si la definió; si no, solo el autor sube
  let permitido = await evaluarPermisoAdjuntos(
    tipo_contenido,
    contenido_id,
    usuario,
    'subir',
  );
  if (permitido === null) {
    const autor_id = await obtenerPropietarioContenido(
      tipo_contenido,
      contenido_id,
    );
    permitido = autor_id === usuario.id;
  }
  if (!permitido) {
    throw new ForbiddenError(
      'Solo el autor puede subir archivos a este contenido',
    );
  }

  const datos = datosArchivo(file);

  const archivo = await prisma.$transaction(async (tx) => {
    await bloquearContenido(tipo_contenido, contenido_id, tx);

    const cantidadActual = await tx.archivo.count({
      where: { tipo_contenido, contenido_id },
    });
    if (cantidadActual >= max) {
      throw new BadRequestError(`No puedes subir más de ${max} archivos`);
    }

    const creado = await tx.archivo.create({
      data: { tipo_contenido, contenido_id, ...datos },
    });
    await marcarEdicionPorArchivos(tx, tipo_contenido, contenido_id);
    return creado;
  });

  logger.info('Archivo subido', {
    archivo_id: archivo.id,
    tipo_contenido,
    contenido_id,
    nombre: file.originalname,
    tamanio: file.size,
  });

  return formatearArchivo(archivo);
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Aplica la regla de lectura del tipo (registry). Responde 404 y no 403: no se
// revela que el archivo existe a quien no puede leerlo.
async function exigirLectura(id, usuario) {
  const archivo = await prisma.archivo.findUnique({ where: { id } });
  if (!archivo) throw new NotFoundError('Archivo');
  const permitido = await evaluarPermisoLectura(usuario, archivo);
  if (!permitido) throw new NotFoundError('Archivo');
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Lo que necesita el controlador para enviar un archivo. Sin permisos: los
// revisa quien llama.
function prepararDescarga(archivo) {
  const rutaFisica = resolverRutaFisica(archivo.ruta_url);
  if (!fs.existsSync(rutaFisica)) {
    logger.warn('Archivo físico no encontrado al descargar', {
      archivo_id: archivo.id,
      ruta: rutaFisica,
    });
    throw new NotFoundError('Archivo');
  }
  return {
    rutaFisica,
    nombre_archivo: archivo.nombre_archivo,
    tipo_mime: archivo.tipo_mime,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function descargarArchivo(id, usuario) {
  await exigirLectura(id, usuario);
  const archivo = await prisma.archivo.findUnique({ where: { id } });
  if (!archivo) throw new NotFoundError('Archivo');

  const descarga = prepararDescarga(archivo);

  // Una descarga por usuario: el contador sube solo la primera vez. Con
  // skipDuplicates el insert es un ON CONFLICT DO NOTHING; si dos descargas
  // del mismo usuario llegan juntas, solo una inserta (count 1) y suma.
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.descargaArchivo.createMany({
      data: [{ archivo_id: id, usuario_id: usuario.id }],
      skipDuplicates: true,
    });
    if (count > 0) {
      await tx.archivo.update({
        where: { id },
        data: { contador_descargas: { increment: 1 } },
      });
    }
  });

  return descarga;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarArchivo(id, usuario) {
  const archivo = await prisma.archivo.findUnique({ where: { id } });
  if (!archivo) throw new NotFoundError('Archivo');

  // regla propia del tipo si la definió; si no, solo el autor (el superadmin
  // elimina la publicación entera, no archivos sueltos)
  let permitido = await evaluarPermisoAdjuntos(
    archivo.tipo_contenido,
    archivo.contenido_id,
    usuario,
    'eliminar',
  );
  if (permitido === null) {
    const autor_id = await obtenerPropietarioContenido(
      archivo.tipo_contenido,
      archivo.contenido_id,
    );
    permitido = autor_id === usuario.id;
  }
  if (!permitido) {
    throw new ForbiddenError('No tienes permiso para eliminar este archivo');
  }

  await prisma.$transaction(async (tx) => {

    await bloquearContenido(archivo.tipo_contenido, archivo.contenido_id, tx);

    const vigente = await tx.archivo.findUnique({ where: { id } });
    if (!vigente) throw new NotFoundError('Archivo');

    await ejecutarAlQuitarArchivo(tx, vigente);
    await tx.archivo.delete({ where: { id } });
    await marcarEdicionPorArchivos(
      tx,
      archivo.tipo_contenido,
      archivo.contenido_id,
    );
  });

  await borrarArchivosFisicos([archivo]);

  return { mensaje: 'Archivo eliminado' };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Todos los módulos borran del disco con esta función, siempre después del
// commit. Lo que un reporte conserva como evidencia no se borra: lo hace
// limpiarEvidenciaVencida al cumplirse el plazo.
async function borrarArchivosFisicos(archivos) {
  if (archivos.length === 0) return;
  let retenidas;
  try {
    retenidas = await rutasRetenidas(archivos.map((a) => a.ruta_url));
  } catch (err) {
    // ante la duda no se borra: es preferible un archivo huérfano a perder
    // evidencia
    logger.error('No se borraron archivos: falló la revisión de evidencia', {
      rutas: archivos.map((a) => a.ruta_url),
      error: err.message,
    });
    return;
  }
  await Promise.all(
    archivos
      .filter((a) => !retenidas.has(a.ruta_url))
      .map(async (archivo) => {
        try {
          await fs.promises.unlink(resolverRutaFisica(archivo.ruta_url));
        } catch (err) {
          const nivel = err.code === 'ENOENT' ? 'warn' : 'error';
          logger[nivel]('No se pudo borrar archivo físico', {
            archivo_id: archivo.id,
            ruta: archivo.ruta_url,
            code: err.code,
          });
        }
      }),
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Adjuntos de texto (.txt .md .csv .tsv .json .jsonl .xml .yaml): se pueden
// ver, pero siempre como texto plano UTF-8 (nunca como documento que el
// navegador interprete, p. ej. un XML abierto directo en la URL)
const MIME_TEXTO = [
  'application/json',
  'application/x-ndjson',
  'application/xml',
  'application/yaml',
];

function esMimeTexto(mime = '') {
  return mime.startsWith('text/') || MIME_TEXTO.includes(mime);
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerImagenParaVer(id, usuario) {
  await exigirLectura(id, usuario);
  const archivo = await prisma.archivo.findUnique({ where: { id } });
  if (!archivo) throw new NotFoundError('Archivo');
  return prepararVista(archivo);
}

// Igual que prepararDescarga, para lo que se puede ver en el navegador.
function prepararVista(archivo) {
  // PDF y texto también: se abren en otra pestaña (visor del navegador)
  const esTexto = esMimeTexto(archivo.tipo_mime);
  if (
    !archivo.tipo_mime?.startsWith('image/') &&
    !archivo.tipo_mime?.startsWith('audio/') &&
    archivo.tipo_mime !== 'application/pdf' &&
    !esTexto
  ) {
    throw new BadRequestError(
      'Solo se pueden visualizar imágenes, audios, PDF o archivos de texto',
    );
  }

  const rutaFisica = resolverRutaFisica(archivo.ruta_url);
  if (!fs.existsSync(rutaFisica)) throw new NotFoundError('Archivo');

  return {
    rutaFisica,
    tipo_mime: esTexto ? 'text/plain; charset=utf-8' : archivo.tipo_mime,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  subirArchivo,
  eliminarArchivo,
  descargarArchivo,
  borrarArchivosFisicos,
  formatearArchivo,
  datosArchivo,
  obtenerImagenParaVer,
  prepararVista,
  prepararDescarga,
};