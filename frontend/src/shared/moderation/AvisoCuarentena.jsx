// Franja para la persona autora cuando su publicación está en cuarentena
// (en_cuarentena en el detalle). Mismo estilo que el aviso de borrador.
export default function AvisoCuarentena({ className = 'mb-4' }) {
  return (
    <div
      className={`flex items-start gap-2 rounded-[10px] border border-orange-400/25 bg-orange-400/5 px-3 py-2 text-[12.5px] leading-relaxed text-orange-200 ${className}`}
    >
      <i className='ti ti-eye-off mt-0.5 flex-shrink-0' />
      <span>
        Esta publicación está oculta para los demás mientras moderación la
        revisa.
      </span>
    </div>
  );
}