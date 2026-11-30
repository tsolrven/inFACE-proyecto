import { apiFetch } from '@/shared/api/client';

// Sube UN archivo a un contenido existente (POST /archivos/:tipo/:id).
// El backend valida autor, extensión según el tipo y máximo de archivos.
export async function subirArchivo(tipoContenido, contenidoId, file) {
  const formData = new FormData();
  formData.append('archivo', file);
  const res = await apiFetch(`/archivos/${tipoContenido}/${contenidoId}`, {
    method: 'POST',
    body: formData,
  });
  return res.data;
}

// Uno tras otro, a propósito: así se conserva el orden en que se eligieron
// (el backend ya serializa el tope de archivos con un bloqueo).
export async function subirArchivos(tipoContenido, contenidoId, files) {
  const exitosos = [];
  const fallidos = [];
  for (const file of files) {
    try {
      exitosos.push(await subirArchivo(tipoContenido, contenidoId, file));
    } catch (error) {
      fallidos.push({ file, error });
    }
  }
  return { exitosos, fallidos };
}

export async function eliminarArchivo(id) {
  return apiFetch(`/archivos/${id}`, { method: 'DELETE' });
}

// Aplica los cambios de archivos de un contenido que ya existe. Orden por defecto:
//   1. quitar, uno tras otro, ANTES de subir (el backend compara el total
//      contra el máximo permitido);
//   2. subir, uno tras otro (ver subirArchivos).
// Con `subirPrimero` se invierte: sube y después quita. Solo es seguro si
// existentes + nuevos <= máximo (el backend cuenta TODOS los archivos actuales
// al subir). Sirve para que, si una subida falla, no se haya borrado ya lo que
// había (ej: material cuyo único contenido es un archivo).
// Un archivo que falla no detiene al resto: no lanza, devuelve el detalle para
// que quien la llama decida qué mostrar.
//   quitar: ids de archivos existentes · nuevos: File[]
export async function sincronizarArchivos(
  tipoContenido,
  contenidoId,
  { quitar = [], nuevos = [], subirPrimero = false } = {},
) {
  async function quitarTodos() {
    const quitados = [];
    const fallidosQuitar = [];
    for (const id of quitar) {
      try {
        await eliminarArchivo(id);
        quitados.push(id);
      } catch (error) {
        fallidosQuitar.push({ id, error });
      }
    }
    return { quitados, fallidosQuitar };
  }

  const subirTodos = () =>
    nuevos.length > 0
      ? subirArchivos(tipoContenido, contenidoId, nuevos)
      : Promise.resolve({ exitosos: [], fallidos: [] });

  let quitadas;
  let subidas;
  if (subirPrimero) {
    subidas = await subirTodos();
    quitadas = await quitarTodos();
  } else {
    quitadas = await quitarTodos();
    subidas = await subirTodos();
  }

  return {
    quitados: quitadas.quitados, // ids
    fallidosQuitar: quitadas.fallidosQuitar, // [{ id, error }]
    subidos: subidas.exitosos, // archivos tal como los devuelve el backend
    fallidosSubir: subidas.fallidos, // [{ file, error }]
  };
}

// Imagen para mostrar en pantalla (GET /archivos/:id/ver). A diferencia de
// /descargar, NO incrementa el contador de descargas. Devuelve un Blob.
export function obtenerImagen(id, signal) {
  return apiFetch(`/archivos/${id}/ver`, { responseType: 'blob', signal });
}

// Descarga el archivo al equipo (GET /archivos/:id/descargar, que sí cuenta
// la descarga). Recibe el objeto archivo tal como viene del backend.
export async function descargarArchivo(archivo) {
  const blob = await apiFetch(`/archivos/${archivo.id}/descargar`, {
    responseType: 'blob',
  });

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = archivo.nombre_archivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
// Tipos de texto (.txt .md .csv .json .xml .yaml…): se abren en la pestaña
// como texto plano UTF-8, para que el navegador los muestre (y no los
// descargue) y no rompa tildes ni ñ.
const MIME_TEXTO = [
  'application/json',
  'application/x-ndjson',
  'application/xml',
  'application/yaml',
];

export function esMimeTexto(mime = '') {
  return mime.startsWith('text/') || MIME_TEXTO.includes(mime);
}

export async function abrirArchivoEnPestana(archivo) {
  const pestana = window.open('', '_blank');
  try {
    const original = await obtenerImagen(archivo.id);
    const blob = esMimeTexto(archivo.tipo_mime)
      ? new Blob([original], { type: 'text/plain;charset=utf-8' })
      : original;
    const url = URL.createObjectURL(blob);
    if (pestana) pestana.location.href = url;
    else window.open(url, '_blank');
    // el visor ya cargó el archivo: se libera la memoria del blob
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
  } catch (err) {
    pestana?.close();
    throw err;
  }
}