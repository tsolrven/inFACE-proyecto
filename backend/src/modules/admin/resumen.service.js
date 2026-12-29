import { prisma } from '../../config/configDb.js';
import { ESTADOS_REPORTE } from '../../shared/moderation/reports.constants.js';
import { UMBRAL_CUARENTENA } from '../../shared/moderation/reportesOcultos.js';
import { entraEnCuarentena } from '../../shared/content/contentRegistry.js';
import { ESTADOS_SOLICITUD } from '../cargos/solicitudes.constants.js';
import { contarNuevas } from '../suggestions/suggestions.service.js';
import { FILTROS_USUARIO, idsDeFiltro } from './usuariosFiltros.service.js';

// Números del tablero del Inicio (superadmin). Cada uno se cuenta igual que la
// lista a la que lleva. Los reportes se cuentan por CONTENIDO (como la cola de
// moderación agrupa), no por reporte suelto.
async function obtenerResumen() {
  const [
    contenidosReportados,
    solicitudesPendientes,
    sugerenciasNuevas,
    usuariosRegistrados,
    ...porFiltro
  ] = await Promise.all([
    prisma.reporte.groupBy({
      by: ['tipo_contenido', 'contenido_id'],
      where: { estado: ESTADOS_REPORTE.PENDIENTE },
      _count: { reportado_por: true },
    }),
    prisma.solicitudRol.count({
      where: { estado: ESTADOS_SOLICITUD.PENDIENTE },
    }),
    contarNuevas(),
    // sin las cuentas eliminadas (anonimizadas). Las que tienen la eliminación
    // programada sí cuentan: aún pueden cancelarla
    prisma.usuario.count({ where: { anonimizado_en: null } }),
    ...FILTROS_USUARIO.map((filtro) => idsDeFiltro(filtro)),
  ]);

  // una persona tiene a lo más un reporte por contenido: contar filas es
  // contar personas (mismo criterio que la cola)
  const enCuarentena = contenidosReportados.filter(
    (g) =>
      entraEnCuarentena(g.tipo_contenido) &&
      g._count.reportado_por >= UMBRAL_CUARENTENA,
  );

  return {
    reportes_pendientes: contenidosReportados.length,
    en_cuarentena: enCuarentena.length,
    solicitudes_pendientes: solicitudesPendientes,
    sugerencias_nuevas: sugerenciasNuevas,
    usuarios_registrados: usuariosRegistrados,
    // { sancionados, reportados, cee, tutores, por_vencer }
    usuarios: Object.fromEntries(
      FILTROS_USUARIO.map((filtro, i) => [filtro, porFiltro[i].length]),
    ),
  };
}

export { obtenerResumen };
