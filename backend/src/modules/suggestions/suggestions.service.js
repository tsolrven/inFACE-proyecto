import { prisma } from '../../config/configDb.js';
import { NotFoundError } from '../../errors/appError.js';
import { esStaff } from '../../shared/auth/permissions.js';
import {
  registrarPermisoAdjuntos,
  registrarPermisoLectura,
} from '../../shared/content/contentRegistry.js';

const TIPO_CONTENIDO = 'sugerencia';

async function crearSugerencia(usuario_id, { tipo, mensaje }) {
  const s = await prisma.sugerencia.create({
    data: { usuario_id, tipo, mensaje },
  });
  return { id: s.id };
}

async function listarSugerencias({ estado, tipo, pagina = 1, limite = 20 }) {
  const where = {
    ...(estado && { estado }),
    ...(tipo && { tipo }),
  };
  const [filas, total] = await Promise.all([
    prisma.sugerencia.findMany({
      where,
      orderBy: { creado_en: 'desc' },
      skip: (pagina - 1) * limite,
      take: limite,
      include: {
        usuario: {
          select: {
            id: true,
            correo: true,
            perfil: { select: { nombre_usuario: true, nombre_completo: true } },
          },
        },
      },
    }),
    prisma.sugerencia.count({ where }),
  ]);
  const archivos = filas.length
    ? await prisma.archivo.findMany({
      where: {
        tipo_contenido: TIPO_CONTENIDO,
        contenido_id: { in: filas.map((f) => f.id) },
      },
      orderBy: { nombre_archivo: 'asc' },
      select: {
        id: true,
        contenido_id: true,
        nombre_archivo: true,
        tipo_mime: true,
        tamanio: true,
      },
    })
    : [];
  return {
    total,
    items: filas.map((s) => ({
      archivos: archivos.filter((a) => a.contenido_id === s.id),
      id: s.id,
      tipo: s.tipo,
      mensaje: s.mensaje,
      estado: s.estado,
      creado_en: s.creado_en,
      revisado_en: s.revisado_en,
      autor: {
        id: s.usuario.id,
        correo: s.usuario.correo,
        nombre_usuario: s.usuario.perfil?.nombre_usuario ?? null,
        nombre_completo: s.usuario.perfil?.nombre_completo ?? null,
      },
    })),
  };
}

async function cambiarEstado(id, estado) {
  const existe = await prisma.sugerencia.findUnique({ where: { id } });
  if (!existe) throw new NotFoundError('Sugerencia');
  await prisma.sugerencia.update({
    where: { id },
    data: { estado, revisado_en: estado === 'revisada' ? new Date() : null },
  });
  return { id, estado };
}

async function contarNuevas() {
  return prisma.sugerencia.count({ where: { estado: 'nueva' } });
}


registrarPermisoAdjuntos(TIPO_CONTENIDO, async (usuario, sugerencia_id, accion) => {
  const sugerencia = await prisma.sugerencia.findUnique({
    where: { id: sugerencia_id },
    select: { usuario_id: true },
  });
  if (!sugerencia) throw new NotFoundError('Sugerencia');
  if (accion === 'eliminar' && esStaff(usuario.rol)) return true;
  if (sugerencia.usuario_id !== usuario.id) throw new NotFoundError('Sugerencia');
  return true;
});

registrarPermisoLectura(TIPO_CONTENIDO, async (usuario, archivo) => {
  if (esStaff(usuario.rol)) return true;
  const sugerencia = await prisma.sugerencia.findUnique({
    where: { id: archivo.contenido_id },
    select: { usuario_id: true },
  });
  return sugerencia?.usuario_id === usuario.id;
});

export { crearSugerencia, listarSugerencias, cambiarEstado, contarNuevas };