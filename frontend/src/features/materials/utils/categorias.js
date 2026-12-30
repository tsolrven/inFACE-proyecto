// Categorías de un material. Los ids deben coincidir con CATEGORIAS_MATERIAL
// (backend, materials.validation.js).
export const CATEGORIAS = [
  { id: 'apuntes', label: 'Apuntes/Resumen', icon: 'ti-notes' },
  { id: 'guia', label: 'Guía de ejercicios', icon: 'ti-list-numbers' },
  { id: 'prueba', label: 'Prueba anterior', icon: 'ti-file-text' },
  { id: 'solucionario', label: 'Solucionario', icon: 'ti-checklist' },
  { id: 'clase', label: 'Material de clase', icon: 'ti-school' },
  { id: 'otro', label: 'Otro', icon: 'ti-dots' },
];

export function metaDeCategoria(id) {
  return CATEGORIAS.find((c) => c.id === id) ?? null;
}

// La que se muestra como chip. «Otro» no: no informa nada, y es la que tienen
// los materiales publicados antes de que existieran las categorías.
export function categoriaVisible(id) {
  return id === 'otro' ? null : metaDeCategoria(id);
}