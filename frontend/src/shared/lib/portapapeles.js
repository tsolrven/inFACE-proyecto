//* Copia texto al portapapeles.
export async function copiarTexto(texto) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(texto);
      return;
    } catch {
      // se intenta con el método antiguo
    }
  }

  const area = document.createElement('textarea');
  area.value = texto;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  //* si hay un modal abierto, el foco se queda atrapado en él: se guarda y se devuelve
  const activo = document.activeElement;
  area.focus();
  area.select();
  area.setSelectionRange(0, texto.length);
  let copiado;
  try {
    copiado = document.execCommand('copy');
  } catch {
    copiado = false;
  }
  document.body.removeChild(area);
  if (activo?.focus) activo.focus();
  if (!copiado) throw new Error('No se pudo copiar');
}
