import { prisma } from '../../config/configDb.js';
import { obtenerEntradaRegistro } from './contentRegistry.js';
import { recortar } from './extracto.js';

// Copia completa de un contenido: todo lo que se ve de él, para poder
// consultarlo cuando cambie o ya no exista. La usan los reportes (cómo estaba
// al reportarlo) y el historial (cómo estaba al eliminarlo).
//
// Cada tipo define qué leer (`select`) y cómo separarlo:
//   partes: textos largos, [etiqueta, texto]
//   datos:  valores cortos, [etiqueta, valor]
// Lo vacío se omite. Los archivos se agregan igual para todos los tipos.

// Tope de la copia, sumando todas sus partes.
const MAX_COPIA = 20000;

// Datos que pueden cambiar sin que el autor edite (moderación elimina el
// flair): no cuentan para saber si el contenido se editó.
const SIN_COMPARAR = new Set(['Flair']);

const HASHTAGS = { select: { hashtag: { select: { nombre: true } } } };
const CARGO = { cee: 'CEE', tutor: 'Tutor' };

const enLista = (valores) => [...valores].sort().join(', ');
const hashtags = (fila) =>
  enLista(fila.hashtags.map((h) => `#${h.hashtag.nombre}`));
// los valores internos (ej. «ropa_usada») se guardan legibles
const legible = (valor) => {
  const texto = valor?.replaceAll('_', ' ');
  return texto && texto.charAt(0).toUpperCase() + texto.slice(1);
};
const fecha = (f) => f?.toISOString().slice(0, 10).split('-').reverse().join('-');

const TIPOS = {
  apunte: {
    select: {
      descripcion: true,
      links: true,
      codigo_snippet: true,
      lenguaje_snippet: true,
      ramo: { select: { nombre: true } },
      hashtags: HASHTAGS,
    },
    partes: (f) => [
      [null, f.descripcion],
      ['Enlaces', f.links.join('\n')],
      [
        f.lenguaje_snippet ? `Código (${f.lenguaje_snippet})` : 'Código',
        f.codigo_snippet,
      ],
    ],
    datos: (f) => [
      ['Ramo', f.ramo?.nombre],
      ['Hashtags', hashtags(f)],
    ],
  },
  hilo: {
    select: {
      contenido: true,
      ramo: { select: { nombre: true } },
      hashtags: HASHTAGS,
    },
    partes: (f) => [[null, f.contenido]],
    datos: (f) => [
      ['Ramo', f.ramo?.nombre],
      ['Hashtags', hashtags(f)],
    ],
  },
  anuncio: {
    select: {
      contenido: true,
      cargo_autor: true,
      carrera: { select: { nombre: true } },
      flair: { select: { nombre: true } },
      hashtags: HASHTAGS,
    },
    partes: (f) => [[null, f.contenido]],
    datos: (f) => [
      ['Carrera', f.carrera?.nombre],
      ['Publicado como', CARGO[f.cargo_autor] ?? f.cargo_autor],
      ['Flair', f.flair?.nombre],
      ['Hashtags', hashtags(f)],
    ],
  },
  comentario: {
    select: { contenido: true },
    partes: (f) => [[null, f.contenido]],
    datos: () => [],
  },
  obra: {
    select: {
      tipo: true,
      descripcion: true,
      texto: true,
      firma: true,
      enlace_url: true,
      hashtags: HASHTAGS,
      // los borradores solo los ve su autor: no son parte de lo publicado
      capitulos: {
        where: { borrador: false },
        orderBy: [{ orden: 'asc' }, { id: 'asc' }],
        select: { titulo: true, contenido: true },
      },
      personajes: {
        orderBy: [{ orden: 'asc' }, { id: 'asc' }],
        select: { nombre: true, descripcion: true },
      },
      pistas: {
        orderBy: [{ orden: 'asc' }, { id: 'asc' }],
        select: { titulo: true, enlace_url: true },
      },
    },
    partes: (f) => [
      [null, f.descripcion],
      ['Texto', f.texto],
      [
        'Personajes',
        f.personajes
          .map((p) => [p.nombre, p.descripcion].filter(Boolean).join(': '))
          .join('\n'),
      ],
      [
        'Pistas',
        f.pistas
          .map((p) => [p.titulo, p.enlace_url].filter(Boolean).join(' · '))
          .join('\n'),
      ],
      // al final: son lo más largo y lo primero que recorta el tope
      ...f.capitulos.map((c) => [`Capítulo: ${c.titulo}`, c.contenido]),
    ],
    datos: (f) => [
      ['Tipo de obra', legible(f.tipo)],
      ['Firma', f.firma],
      ['Enlace', f.enlace_url],
      ['Hashtags', hashtags(f)],
    ],
  },
  producto: {
    select: {
      descripcion: true,
      precio: true,
      unidad_precio: true,
      categoria: true,
      condicion: true,
      modalidad: true,
      ubicacion: true,
      contacto_whatsapp: true,
      contacto_instagram: true,
      contacto_discord: true,
    },
    partes: (f) => [[null, f.descripcion]],
    datos: (f) => [
      [
        'Precio',
        [`$${f.precio.toLocaleString('es-CL')}`, legible(f.unidad_precio)]
          .filter(Boolean)
          .join(' · '),
      ],
      ['Categoría', legible(f.categoria)],
      ['Condición', legible(f.condicion)],
      ['Modalidad', legible(f.modalidad)],
      ['Ubicación', f.ubicacion],
      ['WhatsApp', f.contacto_whatsapp],
      ['Instagram', f.contacto_instagram],
      ['Discord', f.contacto_discord],
    ],
  },
  proyecto: {
    select: {
      descripcion_proyecto: true,
      modalidad_proyecto: true,
      fecha_inicio: true,
      fecha_fin: true,
      video_url: true,
      repositorio_url: true,
      linkedin_url: true,
      etiquetas: {
        select: { etiqueta: { select: { nombre_etiqueta: true } } },
      },
    },
    partes: (f) => [[null, f.descripcion_proyecto]],
    datos: (f) => [
      ['Modalidad', legible(f.modalidad_proyecto)],
      ['Inicio', fecha(f.fecha_inicio)],
      ['Término', fecha(f.fecha_fin)],
      ['Etiquetas', enLista(f.etiquetas.map((e) => e.etiqueta.nombre_etiqueta))],
      ['Video', f.video_url],
      ['Repositorio', f.repositorio_url],
      ['LinkedIn', f.linkedin_url],
    ],
  },
};
// ────────────────────────────────────────────────────────────────────────────────────────
// Devuelve { copia, rutas } o null si el contenido no existe (o su tipo no se
// copia).
//   copia: { partes, datos, archivos, recortado }, sin rutas del disco: se
//          puede enviar al frontend.
//   rutas: { [archivo_id]: ruta_url }. Solo para el backend.
async function copiarContenido(tipo_contenido, contenido_id, client = prisma) {
  const tipo = TIPOS[tipo_contenido];
  if (!tipo) return null;

  const { modelName } = obtenerEntradaRegistro(tipo_contenido);
  const fila = await client[modelName].findUnique({
    where: { id: contenido_id },
    select: { id: true, ...tipo.select },
  });
  if (!fila) return null;

  const archivos = await client.archivo.findMany({
    where: { tipo_contenido, contenido_id },
    orderBy: [{ ruta_url: 'asc' }], // el nombre en disco sigue el orden de subida
  });

  const partes = [];
  let disponible = MAX_COPIA;
  let recortado = false;
  for (const [etiqueta, completo] of tipo.partes(fila)) {
    if (!completo?.trim()) continue;
    const { texto, truncado } = recortar(completo, disponible);
    if (texto) partes.push({ etiqueta, texto });
    disponible -= [...texto].length;
    recortado ||= truncado;
  }

  return {
    copia: {
      partes,
      datos: tipo
        .datos(fila)
        .filter(([, valor]) => valor)
        .map(([etiqueta, valor]) => ({ etiqueta, valor })),
      archivos: archivos.map((a) => ({
        id: a.id,
        nombre_archivo: a.nombre_archivo,
        tipo_mime: a.tipo_mime,
        tamanio: a.tamanio,
      })),
      recortado,
    },
    rutas: Object.fromEntries(archivos.map((a) => [a.id, a.ruta_url])),
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Resumen comparable de una copia: dos copias iguales dan el mismo texto, sin
// depender del orden en que la BD devuelve las claves del JSON.
function huellaDeCopia(titulo, copia) {
  return JSON.stringify([
    titulo,
    copia.partes.map((p) => [p.etiqueta, p.texto]),
    copia.datos
      .filter((d) => !SIN_COMPARAR.has(d.etiqueta))
      .map((d) => [d.etiqueta, d.valor]),
    copia.archivos.map((a) => a.id),
  ]);
}

export { copiarContenido, huellaDeCopia };