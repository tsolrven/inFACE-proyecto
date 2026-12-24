// Una fila de chips para elegir un valor de filtro. El primero, «Todos»,
// quita el filtro (valor null).
//   etiqueta: texto antes de los chips («Tipo»). Opcional
//   opciones: [{ id, label }]
export default function ChipsFiltro({
  etiqueta,
  opciones,
  valor,
  onCambiar,
  todos = 'Todos',
}) {
  return (
    <div className='flex flex-wrap items-center gap-1.5'>
      {etiqueta && (
        <span className='mr-1 text-[11.5px] text-neutral-500'>{etiqueta}</span>
      )}
      {[{ id: null, label: todos }, ...opciones].map((o) => (
        <button
          key={o.id ?? 'todos'}
          type='button'
          aria-pressed={valor === o.id}
          onClick={() => onCambiar(o.id)}
          className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${valor === o.id
              ? 'border-pink-500 bg-pink-500/10 text-pink-400'
              : 'border-white/[0.07] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
            }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}