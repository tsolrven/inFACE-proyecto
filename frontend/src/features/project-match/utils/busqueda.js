//* Búsqueda general de proyectos. Sirve igual en todas las pestañas de Match.
//* Sin distinguir mayúsculas ni tildes. Cada palabra escrita debe aparecer en alguno de estos datos:
//* título, descripción, creador (usuario y nombre), integrantes y categorías (etiquetas).
export const normalizarBusqueda = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function coincideProyecto(proyecto, busqueda) {
  const palabras = normalizarBusqueda(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizarBusqueda(
    [
      proyecto.titulo,
      proyecto.descripcion,
      proyecto.creador?.nombre_usuario,
      proyecto.creador?.nombre_completo,
      ...(proyecto.integrantes ?? []).map((i) => i.nombre_usuario),
      ...(proyecto.etiquetas ?? []).flatMap((e) => [e.nombre, e.tipo]),
    ]
      .filter(Boolean)
      .join(' '),
  );
  return palabras.every((p) => texto.includes(p));
}
