//! Búsqueda del Espacio creativo. Una obra coincide si CADA palabra escrita aparece en alguno de:
//! título, descripción, título de sus pistas, usuario o nombre del autor, hashtags
//! o su categoría (poema, música, artes visuales...). Sin distinguir mayúsculas ni tildes.

import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';
import { condicionTexto } from '../../shared/search/busqueda.helper.js';

const CATEGORIAS = {
  poema: ['poema'],
  poemas: ['poema'],
  poesia: ['poema'],
  verso: ['poema'],
  versos: ['poema'],
  historia: ['historia'],
  historias: ['historia'],
  relato: ['historia'],
  cuento: ['historia'],
  novela: ['historia'],
  escritura: ['poema', 'historia', 'guion'],
  guion: ['guion'],
  guiones: ['guion'],
  escena: ['guion'],
  musica: ['musica', 'album'],
  cancion: ['musica'],
  canciones: ['musica'],
  album: ['album'],
  albumes: ['album'],
  disco: ['album'],
  visual: ['visual'],
  visuales: ['visual'],
  arte: ['visual'],
  artes: ['visual'],
  foto: ['visual'],
  fotos: ['visual'],
  fotografia: ['visual'],
  ilustracion: ['visual'],
  dibujo: ['visual'],
  galeria: ['visual'],
  audiovisual: ['audiovisual'],
  video: ['audiovisual'],
  videos: ['audiovisual'],
  cortometraje: ['audiovisual'],
  corto: ['audiovisual'],
};

const sinTildes = (t) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function tiposDePalabra(palabra) {
  const p = sinTildes(palabra);
  const tipos = new Set();
  for (const [clave, lista] of Object.entries(CATEGORIAS)) {
    if (clave === p || (p.length >= 3 && clave.startsWith(p))) {
      lista.forEach((t) => tipos.add(t));
    }
  }
  return [...tipos];
}

//* ids de las obras que cumplen la búsqueda de texto (el resto de filtros se aplica fuera)
async function idsObrasPorBusqueda(texto) {
  const palabras = texto.split(/\s+/).filter(Boolean).slice(0, 6);
  if (palabras.length === 0) return [];

  const condiciones = palabras.map((palabra) => {
    const tipos = tiposDePalabra(palabra);
    return Prisma.sql`(
      ${condicionTexto(['o.titulo', 'o.descripcion', 'p.nombre_usuario', 'p.nombre_completo'], palabra)}
      OR EXISTS (
        SELECT 1 FROM "obras_hashtags" oh
        JOIN "hashtags" h ON h.id = oh.hashtag_id
        WHERE oh.obra_id = o.id AND ${condicionTexto(['h.nombre'], palabra)}
      )
      OR EXISTS (
        SELECT 1 FROM "album_pistas" ap
        WHERE ap.obra_id = o.id AND ${condicionTexto(['ap.titulo'], palabra)}
      )
      OR ${tipos.length > 0 ? Prisma.sql`o.tipo IN (${Prisma.join(tipos)})` : Prisma.sql`FALSE`}
    )`;
  });

  const filas = await prisma.$queryRaw`
    SELECT o.id
    FROM "obras" o
    LEFT JOIN "perfiles" p ON p.usuario_id = o.autor_id
    WHERE ${Prisma.join(condiciones, ' AND ')}`;
  return filas.map((f) => f.id);
}

export { idsObrasPorBusqueda };
