import { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useBusqueda } from '@/shared/hooks/useBusqueda';
import FilaUsuario from '@/features/admin/components/FilaUsuario';
import ChipsFiltro from '@/features/admin/components/ChipsFiltro';
import ListaPaginada from '@/features/admin/components/ListaPaginada';
import { useListaUsuarios } from '@/features/admin/hooks/useUsuarios';
import { useUsuariosBusquedaStore } from '@/features/admin/store/usuariosBusquedaStore';
import {
  BUSQUEDA_MIN,
  BUSQUEDA_MAX,
  FILTROS_USUARIO,
} from '@/features/admin/utils/usuarioUi';

const OPCIONES_BUSQUEDA = { min: BUSQUEDA_MIN, hashtags: false };

export default function UsuariosPage() {
  const inputRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const texto = useUsuariosBusquedaStore((s) => s.texto);
  const setTexto = useUsuariosBusquedaStore((s) => s.setTexto);
  const filtroParam = searchParams.get('filtro');
  const filtro = FILTROS_USUARIO.some((opcion) => opcion.id === filtroParam)
    ? filtroParam
    : null;
  const consulta = useBusqueda(texto.replace(/^@+/, ''), OPCIONES_BUSQUEDA);
  const listado = useListaUsuarios({ q: consulta, filtro });
  const items = listado.data?.pages.flatMap((pagina) => pagina.items) ?? [];
  const total = listado.data?.pages[0]?.meta?.total;
  const buscado = consulta !== '';

  function limpiar() {
    setTexto('');
    inputRef.current?.focus();
  }

  function cambiarFiltro(valor) {
    setSearchParams((params) => {
      if (valor) params.set('filtro', valor);
      else params.delete('filtro');
      return params;
    });
  }

  const textoTotal =
    total === undefined
      ? 'Usuarios'
      : `${total.toLocaleString('es-CL')} ${total === 1 ? 'usuario' : 'usuarios'}`;

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>Usuarios</h1>
      <p className='mb-5 text-[13.5px] leading-relaxed text-neutral-400'>
        Busca a una persona por su nombre de usuario, su nombre completo o su
        correo.
      </p>

      <div className='mb-3 flex items-center gap-2 rounded-[10px] border border-white/[0.07] bg-white/[0.04] px-3 py-2 transition-colors focus-within:border-white/[0.18]'>
        <i
          className={`ti ${listado.isFetching ? 'ti-loader-2 animate-spin' : 'ti-search'} flex-shrink-0 text-[14px] text-neutral-500`}
        />
        <input
          ref={inputRef}
          type='text'
          value={texto}
          maxLength={BUSQUEDA_MAX}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && texto) {
              e.preventDefault();
              limpiar();
            }
          }}
          placeholder='Nombre de usuario, nombre completo o correo'
          aria-label='Buscar usuario'
          autoComplete='off'
          className='flex-1 bg-transparent text-[13px] text-neutral-100 placeholder-neutral-600 outline-none'
        />
        {texto && (
          <button
            type='button'
            onClick={limpiar}
            aria-label='Borrar búsqueda'
            title='Borrar búsqueda (Esc)'
            className='flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-white/[0.08] hover:text-neutral-200'
          >
            <i className='ti ti-x text-[12px]' />
          </button>
        )}
      </div>

      <div className='mb-4'>
        <ChipsFiltro
          opciones={FILTROS_USUARIO}
          valor={filtro}
          onCambiar={cambiarFiltro}
        />
      </div>

      <ListaPaginada
        consulta={listado}
        items={items}
        total={textoTotal}
        error='No se pudo cargar la lista de usuarios.'
        vacio={
          buscado
            ? {
                titulo: `Sin resultados para «${consulta}»`,
                detalle: 'Prueba con otra parte del nombre o del correo.',
              }
            : filtro
              ? {
                  titulo: 'No hay usuarios con este filtro',
                  detalle: 'Prueba con otro filtro.',
                }
              : {
                  titulo: 'No hay usuarios registrados',
                }
        }
      >
        {(usuario) => <FilaUsuario usuario={usuario} />}
      </ListaPaginada>
    </div>
  );
}
