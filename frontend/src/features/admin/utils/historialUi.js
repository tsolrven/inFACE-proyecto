import { ETIQUETA_TIPO, nombreDeUsuario } from '@/shared/moderation/reportUi';
import {
  ETIQUETA_SANCION,
  formatearFechaSancion,
} from '@/shared/moderation/sancionUi';
import {
  ETIQUETA_TIPO as ETIQUETA_CARGO,
  formatearFechaCargo,
} from '@/features/cargos';

// `quien` es la frase que antecede al nombre del administrador.
export const TIPOS_HISTORIAL = {
  sancion_aplicada: {
    chip: 'Sanciones',
    titulo: 'Sanción aplicada',
    quien: 'Sanción aplicada por',
    icono: 'ti-gavel',
  },
  sancion_revocada: {
    chip: 'Revocaciones',
    titulo: 'Sanción revocada',
    quien: 'Sanción revocada por',
    icono: 'ti-circle-check',
  },
  reportes_cerrados: {
    chip: 'Reportes',
    titulo: 'Reportes cerrados',
    quien: 'Decisión tomada por',
    icono: 'ti-flag',
  },
  contenido_eliminado: {
    chip: 'Contenido',
    titulo: 'Contenido eliminado',
    quien: 'Eliminado por',
    icono: 'ti-trash',
  },
  comentario_eliminado: {
    chip: 'Comentarios',
    titulo: 'Comentario eliminado',
    quien: 'Eliminado por',
    icono: 'ti-message-circle-2',
  },
  flair_eliminado: {
    chip: 'Flairs',
    titulo: 'Flair eliminado',
    quien: 'Eliminado por',
    icono: 'ti-tag',
  },
  solicitud_aprobada: {
    chip: 'Cargos aprobados',
    titulo: 'Solicitud de cargo aprobada',
    quien: 'Aprobada por',
    icono: 'ti-user-check',
  },
  solicitud_rechazada: {
    chip: 'Cargos rechazados',
    titulo: 'Solicitud de cargo rechazada',
    quien: 'Rechazada por',
    icono: 'ti-user-x',
  },
  cargo_revocado: {
    chip: 'Cargos revocados',
    titulo: 'Cargo revocado',
    quien: 'Revocado por',
    icono: 'ti-user-minus',
  },
};

const RESULTADO = {
  resuelto: 'resueltos',
  descartado: 'descartados',
  contenido_eliminado: 'con el contenido eliminado',
};

function entreComillas(texto) {
  return texto ? ` «${texto}»` : '';
}

// «CEE en Ingeniería Comercial» (sin carrera si ya no existe)
function describirCargo(accion) {
  const d = accion.detalle ?? {};
  const cargo = ETIQUETA_CARGO[d.tipo] ?? d.tipo ?? 'Cargo';
  return accion.carrera_nombre ? `${cargo} en ${accion.carrera_nombre}` : cargo;
}

function vigenciaCargo(d) {
  return d.desde && d.hasta
    ? ` · del ${formatearFechaCargo(d.desde)} al ${formatearFechaCargo(d.hasta)}`
    : '';
}

// Texto principal de una acción (a quién o a qué afectó).
export function describirAccion(accion) {
  const d = accion.detalle ?? {};
  const afectado = nombreDeUsuario(accion.afectado);
  const tipoContenido = ETIQUETA_TIPO[accion.entidad_tipo] ?? accion.entidad_tipo;

  switch (accion.tipo) {
    case 'sancion_aplicada': {
      const etiqueta = ETIQUETA_SANCION[d.tipo_sancion] ?? d.tipo_sancion;
      const termino = d.hasta
        ? ` · hasta ${formatearFechaSancion(d.hasta)}`
        : d.tipo_sancion === 'advertencia'
          ? ''
          : ' · permanente';
      return `${etiqueta} a ${afectado}${termino}`;
    }
    case 'sancion_revocada': {
      // registros anteriores a este cambio no guardan el tipo
      if (!d.tipo_sancion) return `Se revocó una sanción de ${afectado}`;
      const etiqueta = ETIQUETA_SANCION[d.tipo_sancion] ?? d.tipo_sancion;
      return `${etiqueta} de ${afectado} revocada`;
    }
    case 'reportes_cerrados': {
      const n = d.cantidad ?? 0;
      return `${n} reporte${n === 1 ? '' : 's'} de ${tipoContenido} ${RESULTADO[d.resultado] ?? d.resultado ?? ''}`.trim();
    }
    case 'contenido_eliminado':
      return `${tipoContenido} de ${afectado}:${entreComillas(d.titulo)}`;
    case 'comentario_eliminado':
      return `Comentario de ${afectado}:${entreComillas(d.extracto)}`;
    case 'flair_eliminado': {
      // sin carrera si ya no existe (igual que en los cargos)
      const carrera = accion.carrera_nombre ? ` de ${accion.carrera_nombre}` : '';
      return `Flair${entreComillas(d.nombre)}${carrera}`;
    }
    case 'solicitud_aprobada':
      return `${describirCargo(accion)} para ${afectado}${vigenciaCargo(d)}`;
    case 'solicitud_rechazada':
      return `${describirCargo(accion)} solicitado por ${afectado}`;
    case 'cargo_revocado': {
      const motivo = d.por_suspension ? ' · por suspensión permanente' : '';
      return `${describirCargo(accion)} de ${afectado}${vigenciaCargo(d)}${motivo}`;
    }
    default:
      return accion.tipo;
  }
}