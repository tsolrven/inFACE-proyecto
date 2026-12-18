// Estados y respuestas de los reportes. Única fuente de verdad: el texto de la
// respuesta elegida se guarda en Reporte.nota_resolucion y es el que recibe
// por correo quien reportó.
const ESTADOS_REPORTE = Object.freeze({
  PENDIENTE: 'pendiente',
  RESUELTO: 'resuelto',
  DESCARTADO: 'descartado',
  CONTENIDO_ELIMINADO: 'contenido_eliminado',
});

// Estado del correo al reportante (Reporte.notificacion_estado).
// null = el reporte sigue abierto.
// enviando: reclamado por un envío en curso (evita correos duplicados).
const ESTADOS_NOTIFICACION = Object.freeze({
  PENDIENTE: 'pendiente',
  ENVIANDO: 'enviando',
  ENVIADA: 'enviada',
  FALLIDA: 'fallida',
  OMITIDA: 'omitida',
});

// Quién eliminó el contenido de un reporte (Reporte.eliminado_por).
const ORIGENES_ELIMINACION = Object.freeze({
  AUTOR: 'autor',
  MODERACION: 'moderacion',
  ARRASTRE: 'arrastre',
});

// Etiquetas de los motivos para el correo. Deben coincidir con las de
// frontend/src/shared/moderation/reportReasons.js.
const ETIQUETAS_MOTIVO = Object.freeze({
  spam: 'Spam',
  acoso: 'Acoso',
  odio: 'Discurso de odio',
  contenido_inapropiado: 'Contenido inapropiado',
  plagio: 'Plagio',
  informacion_falsa: 'Información falsa',
  fuera_de_lugar: 'Fuera de lugar',
  datos_personales: 'Datos personales de terceros',
  otro: 'Otro',
});

// Tipos cuyo snapshot y vista previa son un título (publicaciones). En
// comentario y párrafo son el texto mismo: no se le vuelve a mostrar a quien
// reportó, ni en «Mis reportes» ni en el correo.
const TIPOS_CON_TITULO = new Set([
  'apunte',
  'hilo',
  'anuncio',
  'obra',
  'producto',
  'proyecto',
]);

// Respuestas predeterminadas, indexadas por el estado con que se cierra el reporte.
const RESPUESTAS_PREDETERMINADAS = Object.freeze({
  [ESTADOS_REPORTE.DESCARTADO]:
    'Se revisó el contenido y no se encontraron incumplimientos de las normas.',
  [ESTADOS_REPORTE.CONTENIDO_ELIMINADO]:
    'Se revisó el contenido y se eliminó por incumplir las normas de la plataforma.',
  [ESTADOS_REPORTE.RESUELTO]:
    'Se revisó el reporte y el problema fue solucionado. Gracias por ayudarnos a mantener la comunidad.',
});

// Cómo se llegó a una eliminación por moderación (AccionAdmin.detalle.origen).
const ORIGENES_MODERACION = Object.freeze({
  REPORTES: 'reportes', // desde la pantalla de reportes
  DIRECTA: 'directa', // desde el menú «Eliminar (moderación)»
});

// Por qué se elimina. `normas` usa los motivos de los reportes; `limpieza` es
// mantenimiento (sin falta del autor) y tiene los suyos.
const CLASES_ELIMINACION = Object.freeze({
  NORMAS: 'normas',
  LIMPIEZA: 'limpieza',
});
const MOTIVOS_LIMPIEZA = Object.freeze([
  'desactualizado',
  'duplicado',
  'sin_contenido',
  'otro',
]);

// Respuesta a quienes habían reportado algo que se retiró por limpieza: la
// predeterminada de contenido_eliminado diría que incumplió las normas.
const RESPUESTA_LIMPIEZA =
  'Se revisó el contenido y se retiró como parte del mantenimiento de la plataforma.';

export {
  ORIGENES_MODERACION,
  CLASES_ELIMINACION,
  MOTIVOS_LIMPIEZA,
  RESPUESTA_LIMPIEZA,
  TIPOS_CON_TITULO,
  ESTADOS_REPORTE,
  ESTADOS_NOTIFICACION,
  ORIGENES_ELIMINACION,
  RESPUESTAS_PREDETERMINADAS,
  ETIQUETAS_MOTIVO,
};