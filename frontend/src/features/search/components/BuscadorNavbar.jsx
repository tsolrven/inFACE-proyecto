import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const MIN = 2;

//* Caja de búsqueda de la barra superior: al pulsar Enter lleva a la página de resultados.
//* `inicial` es lo que ya se estaba buscando (si se está en /buscar); al cambiar, la caja se vuelve a montar.
export default function BuscadorNavbar({ inicial = '' }) {
  const navigate = useNavigate();
  const [valor, setValor] = useState(inicial);

  function buscar(e) {
    e.preventDefault();
    const texto = valor.trim();
    if (texto.length < MIN) return;
    navigate(`/buscar?q=${encodeURIComponent(texto)}`);
  }

  return (
    <form
      role='search'
      onSubmit={buscar}
      className='flex h-[34px] min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3 transition-colors focus-within:border-pink-500/50 hover:border-white/[0.14] sm:max-w-[420px]'
    >
      <button
        type='submit'
        aria-label='Buscar'
        className='flex-shrink-0 text-sm text-neutral-500 transition hover:text-neutral-200'
      >
        <i className='ti ti-search' />
      </button>
      <input
        type='search'
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        maxLength={100}
        placeholder='Buscar en InFACE...'
        aria-label='Buscar en InFACE'
        autoComplete='off'
        className='min-w-0 flex-1 bg-transparent text-[12.5px] text-neutral-100 outline-none placeholder:text-neutral-600 [&::-webkit-search-cancel-button]:hidden'
      />
    </form>
  );
}
