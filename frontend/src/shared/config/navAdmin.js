// Navegación de Administración (solo superadmin). Archivo aparte para no
// tocar navigation.js, que también usa la página Inicio.
// Para añadir un apartado: un ítem acá y su ruta en adminRoutes (routes.js).

export const navAdmin = {
  title: 'Administración',
  items: [
    { path: '/admin/reportes', label: 'Reportes', icon: 'ti-flag' },
    { path: '/admin/usuarios', label: 'Usuarios', icon: 'ti-users' },
    {
      path: '/admin/solicitudes',
      label: 'Solicitudes de cargo',
      icon: 'ti-id-badge-2',
    },
    { path: '/admin/sugerencias', label: 'Sugerencias', icon: 'ti-bulb' },
    { path: '/admin/historial', label: 'Historial', icon: 'ti-history' },
  ],
};