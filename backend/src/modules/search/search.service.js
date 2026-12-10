//! Búsqueda global de InFACE. Reúne lo que ya buscan los demás módulos (con sus mismas reglas de
//! visibilidad y de reportes) y lo entrega en grupos: personas, espacio creativo, proyectos,
//! materiales, foro, anuncios y marketplace. Cada grupo falla por separado: si uno se cae,
//! el resto de la búsqueda sigue funcionando.

import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';
import logger from '../../lib/logger.js';
import { condicionTexto } from '../../shared/search/busqueda.helper.js';
import { listarObras } from '../creative/creative.service.js';
import { obtenerProyectos } from '../project-match/matchingProyecto.service.js';
import { listarApuntes } from '../materials/materials.service.js';
import { listarHilos } from '../forum/forum.service.js';
import { listarAnuncios } from '../announcements/announcements.service.js';
import { listarProductos } from '../marketplace/marketplace.service.js';

const CATEGORIAS = [
  'usuarios',
  'obras',
  'proyectos',
  'materiales',
  'foro',
  'anuncios',
  'marketplace',
];

const resumen = (texto, max = 160) => {
  const limpio = String(texto ?? '')
    .replace(/[#*_`>~[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return limpio.length > max ? `${limpio.slice(0, max).trimEnd()}…` : limpio;
};

async function buscarUsuarios(texto, { pagina, limite }) {
  // los resultados muestran el nombre de usuario: un @ inicial no es parte de él
  const palabras = texto
    .split(/\s+/)
    .map((p) => p.replace(/^@+/, ''))
    .filter(Boolean)
    .slice(0, 5);
  // ej. «@@»: no queda nada que buscar (y Prisma.join no acepta una lista vacía)
  if (palabras.length === 0) return { items: [], total: 0 };
  const condiciones = palabras.map(
    (p) =>
      Prisma.sql`${condicionTexto(['pf.nombre_usuario', 'pf.nombre_completo'], p)}`,
  );
  const filas = await prisma.$queryRaw`
    SELECT pf.usuario_id AS id
    FROM "perfiles" pf
    JOIN "usuarios" u ON u.id = pf.usuario_id
    WHERE u.esta_activo = true AND ${Prisma.join(condiciones, ' AND ')}
    ORDER BY pf.nombre_usuario ASC`;
  const ids = filas.map((f) => f.id);
  const pagina_ids = ids.slice((pagina - 1) * limite, pagina * limite);
  if (pagina_ids.length === 0) return { items: [], total: ids.length };

  const perfiles = await prisma.perfil.findMany({
    where: { usuario_id: { in: pagina_ids } },
    include: {
      usuario: {
        include: { usuario_carrera: { include: { carrera: true }, take: 1 } },
      },
    },
  });
  const porId = new Map(perfiles.map((p) => [p.usuario_id, p]));
  const items = pagina_ids
    .map((id) => porId.get(id))
    .filter(Boolean)
    .map((p) => {
      const carrera = p.usuario.usuario_carrera?.[0]?.carrera;
      return {
        id: p.usuario_id,
        nombre_usuario: p.nombre_usuario,
        nombre_completo: p.nombre_completo,
        avatar: p.avatar ?? null,
        carrera: carrera
          ? { codigo: carrera.codigo, nombre: carrera.nombre }
          : null,
        campus: p.campus,
        cargo: p.cargo,
      };
    });
  return { items, total: ids.length };
}

async function buscarObras(texto, { pagina, limite, usuario }) {
  const { obras, total } = await listarObras({
    busqueda: texto,
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total,
    items: obras.map((o) => ({
      id: o.id,
      titulo: o.titulo,
      resumen: resumen(o.descripcion ?? o.texto),
      subtipo: o.tipo,
      autor: o.autor,
      fecha: o.creado_en,
      portada_id: o.portada_id ?? null,
    })),
  };
}

async function buscarProyectos(texto, { pagina, limite, usuario }) {
  const r = await obtenerProyectos({
    busqueda: texto,
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total: r.total,
    items: r.datos.map((p) => ({
      id: p.id,
      titulo: p.titulo,
      resumen: resumen(p.descripcion),
      subtipo: p.estado,
      autor: p.creador,
      fecha: p.fecha_creacion,
      etiquetas: (p.etiquetas ?? []).slice(0, 3).map((e) => e.nombre),
    })),
  };
}

async function buscarMateriales(texto, { pagina, limite, usuario }) {
  const { apuntes, total } = await listarApuntes({
    busqueda: texto,
    alcance: 'facultad',
    porPalabras: true,
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total,
    items: apuntes.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      resumen: resumen(a.descripcion),
      detalle: a.ramo?.nombre ?? null,
      // siglas de la carrera (las del ramo; uno compartido tiene varias)
      carreras: a.ramo?.carreras ?? [],
      autor: a.autor,
      fecha: a.creado_en,
    })),
  };
}

async function buscarForo(texto, { pagina, limite, usuario }) {
  const { hilos, total } = await listarHilos({
    busqueda: texto,
    alcance: 'facultad',
    porPalabras: true,
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total,
    items: hilos.map((h) => ({
      id: h.id,
      titulo: h.titulo,
      resumen: resumen(h.contenido),
      detalle: h.ramo?.nombre ?? null,
      carreras: h.ramo?.carreras ?? [],
      subtipo: h.resuelto ? 'resuelto' : null,
      autor: h.autor,
      fecha: h.creado_en,
    })),
  };
}

async function buscarAnuncios(texto, { pagina, limite, usuario }) {
  const { anuncios, total } = await listarAnuncios({
    busqueda: texto,
    // todas las carreras, como foro y materiales (y el docente, sin carrera,
    // también encuentra anuncios)
    alcance: 'facultad',
    porPalabras: true,
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total,
    items: anuncios.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      resumen: resumen(a.contenido),
      carreras: a.carrera ? [a.carrera.codigo] : [],
      autor: a.autor,
      fecha: a.creado_en,
    })),
  };
}

async function buscarMarketplace(texto, { pagina, limite, usuario }) {
  const { productos, total } = await listarProductos({
    busqueda: texto,
    estado: 'disponible',
    pagina,
    limite,
    usuario_id: usuario.id,
  });
  return {
    total,
    items: productos.map((p) => ({
      id: p.id,
      titulo: p.titulo,
      resumen: resumen(p.descripcion),
      subtipo: p.categoria,
      detalle: p.precio != null ? `$${Number(p.precio).toLocaleString('es-CL')}` : null,
      autor: p.vendedor,
      fecha: p.creado_en,
    })),
  };
}

const BUSCADORES = {
  usuarios: buscarUsuarios,
  obras: buscarObras,
  proyectos: buscarProyectos,
  materiales: buscarMateriales,
  foro: buscarForo,
  anuncios: buscarAnuncios,
  marketplace: buscarMarketplace,
};

// categoria 'todo': unos pocos resultados de cada grupo. Una categoría concreta: lista paginada de ese grupo.
async function buscarGlobal({ q, categoria = 'todo', pagina = 1, usuario }) {
  const texto = q.trim();
  const nombres = categoria === 'todo' ? CATEGORIAS : [categoria];
  const limite = categoria === 'todo' ? 4 : 20;

  const entradas = await Promise.all(
    nombres.map(async (nombre) => {
      try {
        const r = await BUSCADORES[nombre](texto, {
          pagina: categoria === 'todo' ? 1 : pagina,
          limite,
          usuario,
        });
        return [nombre, r];
      } catch (err) {
        logger.error('Falló un grupo de la búsqueda global', {
          grupo: nombre,
          error: err.message,
        });
        return [nombre, { items: [], total: 0, error: true }];
      }
    }),
  );

  return {
    q: texto,
    categoria,
    pagina,
    limite,
    grupos: Object.fromEntries(entradas),
  };
}

export { buscarGlobal, CATEGORIAS };
