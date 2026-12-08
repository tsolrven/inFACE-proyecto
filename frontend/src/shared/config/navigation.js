import { MODULOS } from '@/shared/config/modulos';

// Ítem del menú a partir de la identidad del módulo (ruta, nombre e ícono).
const itemModulo = (modulo, extra = {}) => ({
  path: modulo.ruta,
  label: modulo.label,
  icon: modulo.icono,
  ...extra,
});

export const topNavItems = [{ path: '/', label: 'Inicio', icon: 'ti-home' }];

export const navSections = [
  {
    title: 'Académico',
    items: [
      itemModulo(MODULOS.foro),
      itemModulo(MODULOS.materiales),
      itemModulo(MODULOS.anuncios),
    ],
  },
  {
    title: 'Cultural',
    items: [
      itemModulo(MODULOS.match),
      itemModulo(MODULOS.creativo, { beta: true }),
      itemModulo(MODULOS.marketplace, { beta: true }),
    ],
  },
  {
    title: 'Comunidades',
    items: [
      {
        path: '/comunidad/cpa',
        label: 'Cont. Público y Auditor',
        icon: 'ti-building',
      },
      {
        path: '/comunidad/der',
        label: 'Derecho',
        icon: 'ti-building',
      },
      {
        path: '/comunidad/icinf',
        label: 'Ing. Civil en Informática',
        icon: 'ti-building',
      },
      {
        path: '/comunidad/ico',
        label: 'Ing. Comercial',
        icon: 'ti-building',
      },
      {
        path: '/comunidad/ieci',
        label: 'Ing. Ejec. Computación',
        icon: 'ti-building',
      },
    ],
  },
  {
    title: 'Recursos',
    items: [
      { path: '/ayuda', label: 'Ayuda', icon: 'ti-help-circle' },
      { path: '/reportes', label: 'Reportes', icon: 'ti-flag' },
      { path: '/sugerencias', label: 'Sugerencias', icon: 'ti-bulb' },
      {
        path: '/acerca-de-inface',
        label: 'Acerca de InFACE',
        icon: 'ti-info-circle',
      },
    ],
  },
];

export const footerLinks = [
  { path: '/reglas', label: 'Reglas de InFACE' },
  { path: '/privacidad', label: 'Políticas de privacidad' },
  { path: '/acuerdos-usuario', label: 'Acuerdos de usuario' },
];