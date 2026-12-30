// Hoy en Chile como AAAA-MM-DD: el backend mide el vencimiento con ese calendario.
export function hoyEnChile() {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Santiago',
  });
}

// '2027-01-05' -> «5 ene 2027». En UTC, para que el día no se corra.
export function formatearFechaDestacado(fecha) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString('es-CL', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}