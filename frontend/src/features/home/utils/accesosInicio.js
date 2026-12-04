import { navSections } from '@/shared/config/navigation';
import { rutas as rutasMarketplace } from '@/features/marketplace/utils/catalogo';
import { rutas as rutasCreativo } from '@/features/creative-space/utils/espacios';
import { MODULOS } from '@/shared/config/modulos';

// Accesos (tarjetas) y atajos (píldoras) del héroe, por rol base.

// Tarjeta de acceso a un módulo: ruta, ícono y colores salen de su identidad
// (shared/config/modulos.js); el título y el texto son propios del Inicio,
// más cortos que el nombre completo del módulo.
const acceso = (modulo, titulo, texto) => ({
  to: modulo.ruta,
  icon: modulo.icono,
  titulo,
  texto,
  color: modulo.color.texto,
  fondo: `${modulo.color.fondo} ${modulo.color.borde}`,
});

const MATCH = acceso(MODULOS.match, 'Match de proyectos', 'Encuentra equipo');
const CREATIVO = acceso(MODULOS.creativo, 'Espacio creativo', 'Muestra tu arte');
const MARKETPLACE = acceso(MODULOS.marketplace, 'Marketplace', 'Compra y vende');

export const ACCESOS_ESTUDIANTE = [
  acceso(MODULOS.foro, 'Foro por ramos', 'Pregunta y responde'),
  acceso(MODULOS.materiales, 'Materiales', 'Apuntes por ramo'),
  acceso(MODULOS.anuncios, 'Anuncios', 'Avisos de tu carrera'),
  MATCH,
  CREATIVO,
  MARKETPLACE,
];

// el docente entra a lo académico por las comunidades: sus accesos son ellas
// (salen del menú, así no se duplica la lista de carreras)
const COMUNIDADES =
  navSections.find((s) => s.title === 'Comunidades')?.items ?? [];

export const ACCESOS_DOCENTE = COMUNIDADES.map((c) => ({
  to: c.path,
  icon: c.icon ?? 'ti-building',
  titulo: c.label,
  texto: 'Foro y materiales',
  color: 'text-sky-400',
  fondo: 'bg-sky-400/10 border-sky-400/25',
}));

const ACCIONES_COMUNES = [
  {
    to: '/match-proyectos?tab=mis&crear=1',
    icon: 'ti-plus',
    label: 'Publicar proyecto',
  },
  { to: rutasCreativo.nueva(), icon: 'ti-brush', label: 'Crear obra' },
  { to: rutasMarketplace.nuevo, icon: 'ti-tag', label: 'Vender algo' },
];

export const ACCIONES_ESTUDIANTE = [
  {
    to: '/foro-por-ramos?crear=hilo',
    icon: 'ti-message-question',
    label: 'Preguntar en el foro',
  },
  {
    to: '/repositorio-materiales?subir=1',
    icon: 'ti-upload',
    label: 'Subir apunte',
  },
  ...ACCIONES_COMUNES,
];

export const ACCIONES_DOCENTE = ACCIONES_COMUNES;