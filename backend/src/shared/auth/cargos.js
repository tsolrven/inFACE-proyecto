// Cargos de CEE y tutor por carrera (tabla AsignacionRol). Un cargo está
// vigente si no fue revocado y la fecha de hoy (calendario de Chile) está
// entre `desde` y `hasta`, ambos inclusive: vence al terminar el día `hasta`.

const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS_MINIMOS_VIGENCIA = 60;

// Vencimientos fijos por tipo, como [mes, día], en orden dentro del año.
const VENCIMIENTOS = {
  tutor: [
    [7, 25],
    [12, 25],
  ],
  cee: [[3, 15]],
};

const TIPOS_CARGO = Object.freeze({
  CEE: 'cee',
  TUTOR: 'tutor',
});

// Estados de una solicitud de cargo. Viven en shared (y modules/cargos los
// reexporta) porque la suspensión y la eliminación de cuenta también
// cancelan solicitudes (cancelarSolicitudesPendientes).
const ESTADOS_SOLICITUD = Object.freeze({
  PENDIENTE: 'pendiente',
  APROBADA: 'aprobada',
  RECHAZADA: 'rechazada',
  CANCELADA: 'cancelada',
});

// Cancela las solicitudes pendientes de un usuario que ya no podría recibir
// un cargo (suspensión permanente, eliminación de cuenta): si no, quedarían
// en la cola sin poder aprobarse. Sin aviso: la cuenta ya no entra.
// resuelta_en inicia los 30 días de conservación de los respaldos.
// Devuelve la consulta sin await: sirve dentro de una transacción
// interactiva (tx) y en un $transaction([...]) de arreglo.
function cancelarSolicitudesPendientes(client, usuario_id) {
  return client.solicitudRol.updateMany({
    where: { usuario_id, estado: ESTADOS_SOLICITUD.PENDIENTE },
    data: { estado: ESTADOS_SOLICITUD.CANCELADA, resuelta_en: new Date() },
  });
}

// Fecha de hoy en America/Santiago, como Date a medianoche UTC (así se
// compara bien con las columnas @db.Date, que Prisma entrega en ese formato).
function hoyEnChile() {
  const [anio, mes, dia] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

// Filtro de Prisma para asignaciones vigentes en la fecha `hoy`.
function filtroCargoVigente(hoy) {
  return { revocada_en: null, desde: { lte: hoy }, hasta: { gte: hoy } };
}

// Cargo vigente del usuario (req.usuario.cargos lo carga `autenticar`).
// Sin filtros devuelve el primero que exista; con { tipo, carrera_id }, el que
// coincida. Devuelve null si no hay.
function cargoVigente(usuario, { tipo, carrera_id } = {}) {
  const cargos = usuario?.cargos ?? [];
  return (
    cargos.find(
      (c) =>
        (!tipo || c.tipo === tipo) && (!carrera_id || c.carrera_id === carrera_id),
    ) ?? null
  );
}

// Primer vencimiento fijo del tipo que deje al menos `minimoDias` de vigencia
// desde `base` (Date a medianoche UTC, como hoyEnChile()). Si el próximo
// vencimiento queda a menos de 60 días, se salta al siguiente.
function calcularVencimiento(tipo, base, minimoDias = DIAS_MINIMOS_VIGENCIA) {
  const fechas = VENCIMIENTOS[tipo];
  if (!fechas) throw new Error(`Tipo de cargo desconocido: ${tipo}`);
  const anioBase = base.getUTCFullYear();
  for (let anio = anioBase; anio <= anioBase + 2; anio++) {
    for (const [mes, dia] of fechas) {
      const candidata = new Date(Date.UTC(anio, mes - 1, dia));
      if (candidata.getTime() - base.getTime() >= minimoDias * DIA_MS) {
        return candidata;
      }
    }
  }
  throw new Error('No se pudo calcular el vencimiento del cargo');
}

export {
  TIPOS_CARGO,
  ESTADOS_SOLICITUD,
  hoyEnChile,
  filtroCargoVigente,
  cargoVigente,
  calcularVencimiento,
  cancelarSolicitudesPendientes,
};