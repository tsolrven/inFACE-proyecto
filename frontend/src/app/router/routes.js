import { lazy } from 'react';

//! cada página se descarga recién cuando el usuario entra a ella
//! tabla ruta → página. Los textos e íconos del menú están en shared/config/navigation.js

const MaterialsPage = lazy(
  () => import('@/features/materials/pages/MaterialsPage'),
);

export const protectedRoutes = [
  { path: '/', component: lazy(() => import('@/features/home/pages/Inicio')) },

  {
    path: '/foro-por-ramos',
    component: lazy(() => import('@/features/forum/pages/ForumPage')),
  },
  { path: '/repositorio-materiales', component: MaterialsPage },
  {
    path: '/anuncios-oficiales',
    component: lazy(
      () => import('@/features/announcements/pages/AnnouncementsPage'),
    ),
  },

  {
    path: '/match-proyectos',
    component: lazy(
      () => import('@/features/project-match/pages/MatchProyectos'),
    ),
  },
  {
    path: '/espacio-creativo',
    component: lazy(
      () => import('@/features/creative-space/pages/EspacioCreativo'),
    ),
  },
  {
    path: '/marketplace',
    component: lazy(() => import('@/features/marketplace/pages/Marketplace')),
  },

  {
    path: '/comunidad/cpa',
    component: lazy(
      () => import('@/features/communities/pages/ContPublicoAuditor'),
    ),
  },
  {
    path: '/comunidad/der',
    component: lazy(() => import('@/features/communities/pages/Derecho')),
  },
  {
    path: '/comunidad/icinf',
    component: lazy(
      () => import('@/features/communities/pages/IngCivilInformatica'),
    ),
  },
  {
    path: '/comunidad/ico',
    component: lazy(() => import('@/features/communities/pages/IngComercial')),
  },
  {
    path: '/comunidad/ieci',
    component: lazy(
      () => import('@/features/communities/pages/IngEjecComputacion'),
    ),
  },

  {
    path: '/ayuda',
    component: lazy(() => import('@/pages/resources/HelpPage')),
  },
  {
    path: '/sugerencias',
    component: lazy(() => import('@/features/suggestions/pages/SugerenciasPage')),
  },
  {
    path: '/reportes',
    component: lazy(() => import('@/features/reports/pages/ReportsPage')),
  },
  {
    path: '/acerca-de-inface',
    component: lazy(() => import('@/pages/resources/AboutPage')),
  },

  {
    path: '/reglas',
    component: lazy(() => import('@/pages/legal/RulesPage')),
  },
  {
    path: '/privacidad',
    component: lazy(() => import('@/pages/legal/PrivacyPolicyPage')),
  },
  {
    path: '/acuerdos-usuario',
    component: lazy(() => import('@/pages/legal/UserAgreementPage')),
  },
];

export const extraRoutes = [
  {
    path: '/hashtag/:nombre',
    component: lazy(() => import('@/features/hashtags/pages/HashtagPage')),
  },
  {
    path: '/repositorio-materiales/tag/:hashtag',
    component: lazy(
      () => import('@/features/hashtags/pages/TagMaterialesRedirect'),
    ),
  },
  {
    path: '/perfil',
    component: lazy(() => import('@/features/profile/pages/Perfil')),
  },
  {
    path: '/perfil/personaje',
    component: lazy(() => import('@/features/profile/pages/EditarPersonaje')),
  },
  {
    path: '/solicitar-cargo',
    component: lazy(
      () => import('@/features/cargos/pages/SolicitarCargoPage'),
    ),
  },
  {
    path: '/buscar',
    component: lazy(() => import('@/features/search/pages/BuscarPage')),
  },
  {
    path: '/ajustes',
    component: lazy(() => import('@/features/settings/pages/Ajustes')),
  },
  {
    path: '/perfil/usuario/:nombreUsuario',
    component: lazy(() => import('@/features/profile/pages/PerfilPublico')),
  },
  {
    path: '/repositorio-materiales/:id',
    component: lazy(
      () => import('@/features/materials/pages/MaterialDetailPage'),
    ),
  },
  {
    path: '/foro-por-ramos/:id',
    component: lazy(() => import('@/features/forum/pages/HiloDetailPage')),
  },
  {
    path: '/anuncios-oficiales/:id',
    component: lazy(
      () => import('@/features/announcements/pages/AnuncioDetailPage'),
    ),
  },
  {
    path: '/marketplace/nuevo',
    component: lazy(
      () => import('@/features/marketplace/pages/ProductoEditorPage'),
    ),
  },
  {
    path: '/marketplace/producto/:id',
    component: lazy(() => import('@/features/marketplace/pages/ProductoPage')),
  },
  {
    path: '/marketplace/producto/:id/editar',
    component: lazy(
      () => import('@/features/marketplace/pages/ProductoEditorPage'),
    ),
  },
  {
    path: '/espacio-creativo/nueva',
    component: lazy(
      () => import('@/features/creative-space/pages/ObraEditorPage'),
    ),
  },
  {
    path: '/espacio-creativo/obra/:id',
    component: lazy(() => import('@/features/creative-space/pages/ObraPage')),
  },
  {
    path: '/espacio-creativo/obra/:id/editar',
    component: lazy(
      () => import('@/features/creative-space/pages/ObraEditorPage'),
    ),
  },
  {
    path: '/espacio-creativo/hashtag/:nombre',
    component: lazy(
      () => import('@/features/creative-space/pages/HashtagPage'),
    ),
  },
  {
    path: '/espacio-creativo/:espacio',
    component: lazy(
      () => import('@/features/creative-space/pages/EspacioPage'),
    ),
  },
];

export const modalRoutes = [
  {
    path: '/repositorio-materiales/:id',
    component: lazy(
      () => import('@/features/materials/components/MaterialDetailModal'),
    ),
  },
  {
    path: '/foro-por-ramos/:id',
    component: lazy(
      () => import('@/features/forum/components/HiloDetailModal'),
    ),
  },
  {
    path: '/anuncios-oficiales/:id',
    component: lazy(
      () => import('@/features/announcements/components/AnuncioDetailModal'),
    ),
  },
];

// Rutas de Administración (solo superadmin; AppRoutes las envuelve en AdminRoute)
export const adminRoutes = [
  {
    path: '/admin/reportes',
    component: lazy(() => import('@/features/admin/pages/ModeracionPage')),
  },
  {
    path: '/admin/usuarios',
    component: lazy(() => import('@/features/admin/pages/UsuariosPage')),
  },
  {
    path: '/admin/usuarios/:id',
    component: lazy(() => import('@/features/admin/pages/UsuarioFichaPage')),
  },
  {
    path: '/admin/solicitudes',
    component: lazy(() => import('@/features/admin/pages/SolicitudesPage')),
  },
  {
    path: '/admin/sugerencias',
    component: lazy(() => import('@/features/admin/pages/SugerenciasAdminPage')),
  },
  {
    path: '/admin/historial',
    component: lazy(() => import('@/features/admin/pages/HistorialPage')),
  },
];