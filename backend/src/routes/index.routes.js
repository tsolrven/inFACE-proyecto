import { Router } from 'express';
import authRoutes from '../modules/identity/auth.routes.js';
import apunteRoutes from '../modules/materials/materials.routes.js';
import archivoRoutes from '../shared/files/files.routes.js';
import votoRoutes from '../shared/votes/votes.routes.js';
import comentarioRoutes from '../shared/comments/comments.routes.js';
import guardadoRoutes from '../shared/bookmarks/bookmarks.routes.js';
import actividadRoutes from '../shared/activity/activity.routes.js';
import ramoRoutes from '../modules/catalog/courses.routes.js';
import estadisticasRoutes from '../shared/statistics/statistics.routes.js';
import reporteRoutes from '../shared/moderation/reports.routes.js';
import sancionPropiaRoutes from '../shared/moderation/sanctions.me.routes.js';
import proyectoRoutes from '../modules/project-match/matchingProyecto.routes.js';
import etiquetaRoutes from '../modules/identity/etiqueta.routes.js';
import perfilRoutes from '../modules/identity/perfil.routes.js';
import hiloRoutes from '../modules/forum/forum.routes.js';
import anuncioRoutes from '../modules/announcements/announcements.routes.js';
import flairRoutes from '../modules/announcements/flairs.routes.js';
import obraRoutes from '../modules/creative/creative.routes.js';
import productoRoutes from '../modules/marketplace/marketplace.routes.js';
import notificacionRoutes from '../shared/notifications/notifications.routes.js';
import adminRoutes from './admin.routes.js';
import solicitudCargoRoutes from '../modules/cargos/solicitudes.routes.js';
import buscarRoutes from '../modules/search/search.routes.js';
import sugerenciaRoutes from '../modules/suggestions/suggestions.routes.js';

function routerApi(app) {
  const router = Router();

  app.use('/api', router);

  // auth
  router.use('/auth', authRoutes);

  // módulo 1: Repositorio de materiales
  router.use('/apuntes', apunteRoutes);
  router.use('/archivos', archivoRoutes);
  router.use('/votos', votoRoutes);
  router.use('/comentarios', comentarioRoutes);
  router.use('/guardados', guardadoRoutes);
  router.use('/actividad', actividadRoutes);   // actividad académica del perfil
  router.use('/repositorio', ramoRoutes);

  // estadísticas del panel derecho (materiales, foro y anuncios)
  router.use('/estadisticas', estadisticasRoutes);

  // módulo 2: Foro por ramos
  router.use('/hilos', hiloRoutes);

  // módulo 3: Anuncios oficiales
  router.use('/anuncios', anuncioRoutes);
  router.use('/flairs', flairRoutes);

  // solicitudes de cargo (CEE o tutor): lado del solicitante
  router.use('/solicitudes-cargo', solicitudCargoRoutes);

  // módulo: Espacio creativo / cultural
  router.use('/obras', obraRoutes);

  // módulo: Marketplace
  router.use('/productos', productoRoutes);

  // moderación (transversal a todos los módulos)
  router.use('/reportes', reporteRoutes);

  // moderación (transversal a todos los módulos)
  router.use('/reportes', reporteRoutes);
  router.use('/sanciones', sancionPropiaRoutes);

  // administración (solo superadmin)
  router.use('/admin', adminRoutes);

  router.use('/proyecto', proyectoRoutes);
  router.use('/etiquetas', etiquetaRoutes);
  router.use('/perfil', perfilRoutes);

  // búsqueda global (transversal a todos los módulos)
  router.use('/buscar', buscarRoutes);
  router.use('/sugerencias', sugerenciaRoutes);

  // notificaciones (transversal)
  router.use('/notificaciones', notificacionRoutes);
}

export { routerApi };