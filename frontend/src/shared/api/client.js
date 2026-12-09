const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// ── token de acceso (vive solo en memoria) ──────────────────────────────────
let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}
export function clearAccessToken() {
  accessToken = null;
}

// ── utilidades ──────────────────────────────────────────────────────────────
async function parseBody(res) {
  const texto = await res.text();
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

function buildError(data, status) {
  const err = data?.error ?? {};
  const error = new Error(err.message || data?.mensaje || 'Error desconocido');
  error.code = err.code || data?.codigo || 'UNKNOWN_ERROR';
  error.details = err.details ?? data?.detalles ?? null;
  error.status = status;
  return error;
}

// fetch solo lanza cuando no hubo respuesta (servidor caído, sin red, CORS).
// Su mensaje lo pone el navegador, en inglés («Failed to fetch»): se reemplaza
// por uno en español. status queda undefined, igual que antes, así que el
// refresco de sesión no lo confunde con un 401.
function errorSinConexion(causa) {
  const error = new Error(
    'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  );
  error.code = 'SIN_CONEXION';
  error.details = null;
  error.cause = causa;
  return error;
}

// Una petición a la API. No sabe nada de reintentos ni de sesión.
// `auth: false` omite el header Authorization (login, registro, refresh, logout).
async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    responseType,
    ...rest
  } = options;

  const isFormData = body instanceof FormData;
  const finalHeaders = { ...headers };

  if (!isFormData && body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (auth && accessToken) {
    finalHeaders['Authorization'] = `Bearer ${accessToken}`;
  }

  // `...rest` va primero: así nada de lo que venga en options puede pisar
  // el método, los headers, las cookies ni el cuerpo ya preparados
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      method,
      headers: finalHeaders,
      credentials: 'include',
      body: isFormData
        ? body
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
    });
  } catch (err) {
    // una cancelación (TanStack Query al cambiar de página o de filtro) se
    // deja pasar tal cual: no es un error para mostrar
    if (err?.name === 'AbortError') throw err;
    throw errorSinConexion(err);
  }

  if (res.ok) {
    if (res.status === 204) return null;
    return responseType === 'blob' ? res.blob() : parseBody(res);
  }
  throw buildError(await parseBody(res), res.status);
}

// ── refresco de sesión ──────────────────────────────────────────────────────
// Si varias peticiones fallan con 401 a la vez, comparten un único refresh.
let refreshPromise = null;

export function refrescarSesion() {
  if (!refreshPromise) {
    refreshPromise = request('/auth/refresh', { method: 'POST', auth: false })
      .then((data) => {
        accessToken = data.data.accessToken;
        return accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Una suspensión no es una sesión vencida: se cierra la sesión local y se
// avisa con el error original (motivo y fecha viajan en error.details).
function avisarSuspension(error) {
  clearAccessToken();
  window.dispatchEvent(
    new CustomEvent('auth:account-suspended', { detail: error }),
  );
}

// ── petición con sesión: si el token venció, refresca y reintenta una vez ───
export async function apiFetch(path, options = {}) {
  try {
    return await request(path, options);
  } catch (error) {
    if (
      options.auth !== false &&
      error.status === 403 &&
      error.code === 'CUENTA_SUSPENDIDA'
    ) {
      avisarSuspension(error);
      throw error;
    }

    // restricción aplicada con la sesión abierta: la sesión sigue; se avisa
    // para que useRestriccion vuelva a consultar y bloquee los botones
    if (
      options.auth !== false &&
      error.status === 403 &&
      error.code === 'CUENTA_RESTRINGIDA'
    ) {
      window.dispatchEvent(new CustomEvent('auth:account-restricted'));
      throw error;
    }

    if (error.status !== 401 || options.auth === false) throw error;

    try {
      await refrescarSesion();
    } catch (refreshError) {
      if (refreshError.code === 'CUENTA_SUSPENDIDA') {
        avisarSuspension(refreshError);
      } else {
        clearAccessToken();
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
      }
      throw error;
    }
    return request(path, options);
  }
}