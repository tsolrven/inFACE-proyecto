import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
});

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

import { seedCareers } from './careers.seed.js';
import { seedCourses } from './courses.seed.js';

import { seedBase } from './base.seed.js';
import { seedMatching } from './matching.seed.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('\nIniciando seed...\n');

  const carrerasCreadas = await seedCareers(prisma);
  await seedCourses(prisma, carrerasCreadas);

  /* 
    Las cuentas de prueba se crean SOLO si el .env lo pide!
    Producción no define SEED_DATOS_PRUEBA, así que ahí nunca se crearán usuarios de prueba 
    aunque alguien ejecute el seed (carreras, ramos y etiquetas sí).
  */
  if (process.env.SEED_DATOS_PRUEBA === 'true') {
    await seedBase(prisma, bcrypt, carrerasCreadas);
  } else {
    console.log('Usuarios de prueba omitidos (SEED_DATOS_PRUEBA no es "true")\n');
  }

  await seedMatching(prisma);

  console.log('Seed completado.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
