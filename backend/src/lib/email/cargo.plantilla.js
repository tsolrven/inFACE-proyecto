function escapar(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Marco común de los correos de cargos (CEE, tutor). Todos los valores se
// escapan: la carrera viene de la BD, pero nunca va como HTML.
function plantillaCargo({ asunto, insignia, colorInsignia, titulo, intro, cierre }) {
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>${escapar(asunto)}</title>
</head>
<body style="margin:0;padding:0;background:#0B0B0E;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0B0B0E;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;">
      <tr><td style="padding:0 4px 20px 4px;font-family:Arial,Helvetica,sans-serif;font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#F4F4F5;">
        In<span style="color:#EC4899;">FACE</span>
      </td></tr>
      <tr><td style="background:#1E1E24;border:1px solid #2C2C34;border-radius:18px;padding:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr><td style="height:4px;background:#EC4899;border-radius:18px 18px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td style="padding:32px 28px 28px 28px;font-family:Arial,Helvetica,sans-serif;">
            <div style="margin:0 0 14px 0;">
              <span style="display:inline-block;border:1px solid ${colorInsignia};color:${colorInsignia};border-radius:999px;padding:4px 12px;font-size:12.5px;font-weight:700;">${escapar(insignia)}</span>
            </div>
            <h1 style="margin:0 0 14px 0;font-size:26px;line-height:1.2;font-weight:800;color:#F4F4F5;">${escapar(titulo)}</h1>
            <p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.6;color:#E4E4E7;">${escapar(intro)}</p>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">${escapar(cierre)}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const texto = `${titulo}\n\n${intro}\n\n${cierre}`;
  return { asunto, html, texto };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Aviso de que un cargo está por vencer (7 días o menos)
function plantillaCargoPorVencer({ etiqueta, carrera, fecha, plazo }) {
  return plantillaCargo({
    asunto: `Tu cargo de ${etiqueta} en InFACE vence ${plazo}`,
    insignia: 'Cargo por vencer',
    colorInsignia: '#FBBF24',
    titulo: `Tu cargo de ${etiqueta} vence ${plazo}`,
    intro: `Tu cargo de ${etiqueta} en ${carrera} vence el ${fecha}.`,
    cierre:
      'Al vencer, dejarás de poder publicar anuncios y administrar flairs en tu carrera. Para continuar, deberás enviar una nueva solicitud dentro de la plataforma.',
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
function plantillaCargoRevocado({ etiqueta, carrera, conRenovacion = false }) {
  return plantillaCargo({
    asunto: `Tu cargo de ${etiqueta} en InFACE fue revocado`,
    insignia: 'Cargo revocado',
    colorInsignia: '#F87171',
    titulo: `Tu cargo de ${etiqueta} fue revocado`,
    intro: `Tu cargo de ${etiqueta} en ${carrera} fue revocado por la administración.${conRenovacion ? ' También se canceló su renovación, que ya estaba aprobada.' : ''}`,
    cierre:
      'Desde ahora no puedes publicar anuncios ni administrar flairs en esa carrera. Si quieres volver a tenerlo, puedes enviar una nueva solicitud dentro de la plataforma.',
  });
}

// ────────────────────────────────────────────────────────────────────────────────────────
// Se canceló una renovación ya aprobada que aún no empezaba. El cargo actual
// no cambia.
function plantillaRenovacionCancelada({ etiqueta, carrera, desde }) {
  return plantillaCargo({
    asunto: `La renovación de tu cargo de ${etiqueta} en InFACE fue cancelada`,
    insignia: 'Renovación cancelada',
    colorInsignia: '#F87171',
    titulo: `La renovación de tu cargo de ${etiqueta} fue cancelada`,
    intro: `La renovación de tu cargo de ${etiqueta} en ${carrera}, que empezaba el ${desde}, fue cancelada por la administración.`,
    cierre:
      'Tu cargo actual no cambia: sigue vigente hasta su fecha de término. Si quieres renovarlo, puedes enviar una nueva solicitud dentro de la plataforma.',
  });
}

// ────────────────────────────────────────────────────────────────────────────────────────
// Aviso de que una solicitud de cargo fue aprobada. Sirve también para una
// renovación (la vigencia puede empezar en el futuro): por eso no dice
// «desde ahora».
function plantillaCargoAprobado({ etiqueta, carrera, desde, hasta }) {
  return plantillaCargo({
    asunto: `Tu cargo de ${etiqueta} en InFACE fue aprobado`,
    insignia: 'Cargo aprobado',
    colorInsignia: '#34D399',
    titulo: `Tu cargo de ${etiqueta} fue aprobado`,
    intro: `Tu solicitud del cargo de ${etiqueta} en ${carrera} fue aprobada. Vigencia: del ${desde} al ${hasta}.`,
    cierre:
      'Durante esa vigencia podrás publicar anuncios y administrar flairs en tu carrera. Antes de que venza recibirás un aviso para renovarlo.',
  });
}

export {
  plantillaCargoAprobado,
  plantillaCargoPorVencer,
  plantillaCargoRevocado,
  plantillaRenovacionCancelada,
};