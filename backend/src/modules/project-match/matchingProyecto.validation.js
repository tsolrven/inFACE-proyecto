import { validar } from './matchingProyecto.helper.js';

const MAXIMO_INTEGRANTES = 50;
//──────────────────────────────────────────────────────────────────────────────
// ESQUEMAS
//──────────────────────────────────────────────────────────────────────────────

function esquemaCrearProyecto(body) {
  const errores = [];
  const {
    titulo_proyecto,
    descripcion_proyecto,
    modalidad_proyecto,
    maximo_integrantes,
    fecha_inicio,
    fecha_fin,
    etiqueta_ids,
  } = body;

  if (!titulo_proyecto?.trim())
    errores.push('El título del proyecto es obligatorio');
  else if (titulo_proyecto.trim().length < 5)
    errores.push('El título debe tener al menos 5 caracteres');
  else if (titulo_proyecto.trim().length > 200)
    errores.push('El título no puede superar los 200 caracteres');

  if (!descripcion_proyecto?.trim())
    errores.push('La descripción del proyecto es obligatoria');
  else if (descripcion_proyecto.trim().length < 20)
    errores.push('La descripción debe tener al menos 20 caracteres');

  const modalidades = ['remoto', 'presencial', 'hibrido'];
  if (!modalidad_proyecto)
    errores.push('La modalidad del proyecto es obligatoria');
  else if (!modalidades.includes(modalidad_proyecto))
    errores.push(`La modalidad debe ser una de: ${modalidades.join(', ')}`);

  if (maximo_integrantes !== undefined && maximo_integrantes !== null) {
    if (
      !Number.isInteger(Number(maximo_integrantes)) ||
      Number(maximo_integrantes) < 2
    )
      errores.push(
        'El máximo de integrantes debe ser un número entero mayor o igual a 2',
      );
    else if (Number(maximo_integrantes) > MAXIMO_INTEGRANTES)
      errores.push(
        `El máximo de integrantes no puede superar ${MAXIMO_INTEGRANTES}`,
      );
  }

  if (fecha_inicio && isNaN(Date.parse(fecha_inicio)))
    errores.push('La fecha de inicio no es válida');

  if (fecha_inicio && !isNaN(Date.parse(fecha_inicio))) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const inicioLocal = new Date(`${fecha_inicio}T00:00:00`);
    if (inicioLocal <= hoy) {
      errores.push(
        'La fecha de inicio no puede ser hoy: elige una fecha futura para tu proyecto',
      );
    }
  }

  if (fecha_fin && isNaN(Date.parse(fecha_fin)))
    errores.push('La fecha de fin no es válida');

  if (
    fecha_inicio &&
    fecha_fin &&
    new Date(fecha_inicio) >= new Date(fecha_fin)
  )
    errores.push('La fecha de inicio debe ser anterior a la fecha de fin');

  //* un proyecto necesita al menos una etiqueta: es lo que permite recomendarlo
  if (!Array.isArray(etiqueta_ids) || etiqueta_ids.length === 0)
    errores.push('Debes elegir al menos una etiqueta para el proyecto');
  else if (etiqueta_ids.length > 10)
    errores.push('No puedes agregar más de 10 etiquetas');

  return errores;
}

// ╰─────────────────────────────✧────────────────────────────────╮

function esquemaActualizarProyecto(body) {
  const errores = [];
  const {
    titulo_proyecto,
    descripcion_proyecto,
    modalidad_proyecto,
    maximo_integrantes,
    fecha_inicio,
    fecha_fin,
    estado_proyecto,
    etiqueta_ids,
  } = body;

  if (titulo_proyecto !== undefined) {
    if (!titulo_proyecto?.trim())
      errores.push('El título no puede estar vacío');
    else if (titulo_proyecto.trim().length < 5)
      errores.push('El título debe tener al menos 5 caracteres');
    else if (titulo_proyecto.trim().length > 200)
      errores.push('El título no puede superar los 200 caracteres');
  }

  if (
    descripcion_proyecto !== undefined &&
    descripcion_proyecto.trim().length < 20
  )
    errores.push('La descripción debe tener al menos 20 caracteres');

  if (modalidad_proyecto !== undefined) {
    const modalidades = ['remoto', 'presencial', 'hibrido'];
    if (!modalidades.includes(modalidad_proyecto))
      errores.push(`La modalidad debe ser una de: ${modalidades.join(', ')}`);
  }

  if (estado_proyecto !== undefined) {
    const estados = ['abierto', 'en_progreso', 'cerrado'];
    if (!estados.includes(estado_proyecto))
      errores.push(`El estado debe ser uno de: ${estados.join(', ')}`);
  }

  if (maximo_integrantes !== undefined && maximo_integrantes !== null) {
    if (
      !Number.isInteger(Number(maximo_integrantes)) ||
      Number(maximo_integrantes) < 2
    )
      errores.push(
        'El máximo de integrantes debe ser un número entero mayor o igual a 2',
      );
    else if (Number(maximo_integrantes) > MAXIMO_INTEGRANTES)
      errores.push(
        `El máximo de integrantes no puede superar ${MAXIMO_INTEGRANTES}`,
      );
  }

  if (fecha_inicio && isNaN(Date.parse(fecha_inicio)))
    errores.push('La fecha de inicio no es válida');

  if (fecha_fin && isNaN(Date.parse(fecha_fin)))
    errores.push('La fecha de fin no es válida');

  if (
    fecha_inicio &&
    fecha_fin &&
    new Date(fecha_inicio) >= new Date(fecha_fin)
  )
    errores.push('La fecha de inicio debe ser anterior a la fecha de fin');

  if (etiqueta_ids !== undefined) {
    if (!Array.isArray(etiqueta_ids))
      errores.push('Las etiquetas deben ser un arreglo');
    else if (etiqueta_ids.length === 0)
      errores.push('El proyecto debe tener al menos una etiqueta');
    else if (etiqueta_ids.length > 10)
      errores.push('No puedes agregar más de 10 etiquetas');
  }

  return errores;
}

// ╰─────────────────────────────✧────────────────────────────────╮

function esquemaPostular(body) {
  const errores = [];
  const { mensaje_postulacion } = body;

  if (
    mensaje_postulacion !== undefined &&
    mensaje_postulacion.trim().length > 500
  )
    errores.push(
      'El mensaje de postulación no puede superar los 500 caracteres',
    );

  return errores;
}

// ╰─────────────────────────────✧────────────────────────────────╮

function esquemaResponderPostulacion(body) {
  const errores = [];
  const { estado } = body;

  if (!estado) errores.push('El estado es obligatorio');
  else if (!['aceptada', 'rechazada'].includes(estado))
    errores.push('El estado debe ser "aceptada" o "rechazada"');

  return errores;
}
// ╰─────────────────────────────✧────────────────────────────────╮
const hoyEnChile = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });

function esquemaInicioFuturo({ fecha_inicio } = {}) {
  if (
    typeof fecha_inicio !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}/.test(fecha_inicio)
  )
    return [];
  return fecha_inicio.slice(0, 10) <= hoyEnChile()
    ? [
      'La fecha de inicio no puede ser hoy ni una fecha pasada: elige una fecha futura para tu proyecto',
    ]
    : [];
}

//──────────────────────────────────────────────────────────────────────────────
// ENTREGABLES FINALES (solo cuando el proyecto está cerrado)
//──────────────────────────────────────────────────────────────────────────────

const LARGO_MAX_LINK = 2048;
const HOSTS_YOUTUBE = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
];
const HOSTS_GITHUB = ['github.com', 'www.github.com'];
const esHostLinkedin = (host) =>
  host === 'linkedin.com' || host.endsWith('.linkedin.com');

function parsearUrlWeb(texto) {
  try {
    const url = new URL(texto);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

const textoLimpio = (valor) => (typeof valor === 'string' ? valor.trim() : '');

function normalizarEntregables({ video_url, github_url, linkedin_url } = {}) {
  return {
    video_url: textoLimpio(video_url) || null,
    repositorio_url: textoLimpio(github_url) || null,
    linkedin_url: textoLimpio(linkedin_url) || null,
  };
}

function esquemaEntregables(body = {}) {
  const errores = [];
  const { video_url, repositorio_url, linkedin_url } =
    normalizarEntregables(body);

  const tipoValido = (valor) =>
    valor === undefined || valor === null || typeof valor === 'string';
  if (
    !tipoValido(body.video_url) ||
    !tipoValido(body.github_url) ||
    !tipoValido(body.linkedin_url)
  )
    errores.push('Los links deben ser texto');

  const revisar = (link, hostValido, mensaje) => {
    if (!link) return;
    const url = parsearUrlWeb(link);
    if (link.length > LARGO_MAX_LINK) errores.push(`${mensaje} (muy largo)`);
    else if (!url || !hostValido(url.hostname.toLowerCase()))
      errores.push(mensaje);
  };

  revisar(
    video_url,
    (h) => HOSTS_YOUTUBE.includes(h),
    'El video de presentación debe ser un link de YouTube',
  );
  revisar(
    repositorio_url,
    (h) => HOSTS_GITHUB.includes(h),
    'El repositorio debe ser un link de GitHub',
  );
  revisar(
    linkedin_url,
    esHostLinkedin,
    'El link de LinkedIn debe ser de linkedin.com',
  );

  return errores;
}

//──────────────────────────────────────────────────────────────────────────────
// EXPORTS
//──────────────────────────────────────────────────────────────────────────────

export const validarCrearProyecto = validar(esquemaCrearProyecto);
export const validarActualizarProyecto = validar(esquemaActualizarProyecto);
export const validarPostular = validar(esquemaPostular);
export const validarResponderPostulacion = validar(esquemaResponderPostulacion);
export { normalizarEntregables };
export const validarEntregables = validar(esquemaEntregables);
export const validarCamposObligatorios = validar((body = {}) => [
  ...esquemaCamposObligatorios(body),
  ...esquemaInicioFuturo(body),
]);