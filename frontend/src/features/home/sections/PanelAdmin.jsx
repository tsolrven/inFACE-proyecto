import { Link } from 'react-router-dom';
import { useResumenAdmin } from '@/features/admin/hooks/useUsuarios';
import { useUsuariosBusquedaStore } from '@/features/admin/store/usuariosBusquedaStore';

// Cada número lleva a la lista que cuenta. `valor` lo saca del resumen
// (backend: modules/admin/resumen.service.js).
const POR_RESOLVER = [
  {
    titulo: 'Reportes pendientes',
    detalle: 'Contenidos por revisar',
    icon: 'ti-flag',
    to: '/admin/reportes',
    valor: (r) => r.reportes_pendientes,
  },
  {
    titulo: 'En cuarentena',
    detalle: 'Ocultos hasta que decidas',
    icon: 'ti-eye-off',
    to: '/admin/reportes?cuarentena=1',
    valor: (r) => r.en_cuarentena,
  },
  {
    titulo: 'Solicitudes de cargo',
    detalle: 'CEE y tutores',
    icon: 'ti-id-badge-2',
    to: '/admin/solicitudes',
    valor: (r) => r.solicitudes_pendientes,
  },
  {
    titulo: 'Sugerencias nuevas',
    detalle: 'Sin revisar',
    icon: 'ti-bulb',
    to: '/admin/sugerencias',
    valor: (r) => r.sugerencias_nuevas,
  },
];

const USUARIOS = [
  {
    titulo: 'Usuarios registrados',
    icon: 'ti-users',
    to: '/admin/usuarios',
    valor: (r) => r.usuarios_registrados,
  },
  {
    titulo: 'Con sanción vigente',
    icon: 'ti-ban',
    to: '/admin/usuarios?filtro=sancionados',
    valor: (r) => r.usuarios.sancionados,
  },
  {
    titulo: 'Con reportes pendientes',
    icon: 'ti-user-exclamation',
    to: '/admin/usuarios?filtro=reportados',
    valor: (r) => r.usuarios.reportados,
  },
  {
    titulo: 'CEE vigentes',
    icon: 'ti-certificate',
    to: '/admin/usuarios?filtro=cee',
    valor: (r) => r.usuarios.cee,
  },
  {
    titulo: 'Tutores vigentes',
    icon: 'ti-school',
    to: '/admin/usuarios?filtro=tutores',
    valor: (r) => r.usuarios.tutores,
  },
  {
    titulo: 'Con cargo por vencer',
    icon: 'ti-calendar-due',
    to: '/admin/usuarios?filtro=por_vencer',
    valor: (r) => r.usuarios.por_vencer,
  },
];

// `resaltar`: en rosado cuando hay algo pendiente
function Tarjeta({ tarjeta, resumen, resaltar = false, onClick }) {
  const n = resumen ? tarjeta.valor(resumen) : null;
  const pendiente = resaltar && n > 0;

  return (
    <Link
      to={tarjeta.to}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl border p-4 transition hover:-translate-y-0.5 ${pendiente
        ? 'border-pink-500/30 bg-pink-500/[0.06] hover:border-pink-500/50'
        : 'border-white/[0.07] bg-[#17171B] hover:border-white/[0.18]'
        }`}
    >
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${pendiente
          ? 'border-pink-500/25 bg-pink-500/10 text-pink-400'
          : 'border-white/[0.07] bg-white/[0.04] text-neutral-500'
          }`}
      >
        <i className={`ti ${tarjeta.icon} text-[19px]`} />
      </div>
      <div className='min-w-0'>
        <p className='text-[22px] font-bold leading-none text-neutral-100'>
          {n === null ? '…' : n.toLocaleString('es-CL')}
        </p>
        <p className='mt-1.5 text-[12.5px] font-medium text-neutral-300'>
          {tarjeta.titulo}
        </p>
        {tarjeta.detalle && (
          <p className='mt-0.5 text-[11.5px] text-neutral-500'>
            {n === 0 ? 'Al día' : tarjeta.detalle}
          </p>
        )}
      </div>
    </Link>
  );
}

function Grupo({ titulo, children }) {
  return (
    <section>
      <h2 className='mb-3 text-[11.5px] font-bold uppercase tracking-wider text-neutral-500'>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

// Inicio del superadmin: solo administración, sin nada de los módulos.
export default function PanelAdmin({ saludo, nombre }) {
  const { data: resumen, isError, refetch } = useResumenAdmin();
  const setTexto = useUsuariosBusquedaStore((s) => s.setTexto);

  return (
    <div className='mx-auto flex max-w-[1100px] flex-col gap-7 px-4 py-6 sm:px-6 md:px-8 md:py-8'>
      <header>
        <h1 className='text-[24px] font-bold leading-tight text-neutral-50 sm:text-[30px]'>
          {saludo}
          {nombre ? `, ${nombre}` : ''}
        </h1>
        <p className='mt-1.5 text-[13px] text-neutral-400'>
          Esto es lo que hay por resolver en InFACE y el estado de sus usuarios.
        </p>
      </header>

      {isError && !resumen ? (
        <div className='flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>No se pudo cargar el resumen.</span>
          <button
            type='button'
            onClick={() => refetch()}
            className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
          >
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <Grupo titulo='Por resolver'>
            <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'>
              {POR_RESOLVER.map((t) => (
                <Tarjeta
                  key={t.titulo}
                  tarjeta={t}
                  resumen={resumen}
                  resaltar
                />
              ))}
            </div>
          </Grupo>

          <Grupo titulo='Usuarios'>
            <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3'>
              {USUARIOS.map((t) => (
                <Tarjeta
                  key={t.titulo}
                  tarjeta={t}
                  resumen={resumen}
                  // un texto de una búsqueda anterior acotaría la lista y no
                  // coincidiría con el número
                  onClick={() => setTexto('')}
                />
              ))}
            </div>
          </Grupo>
        </>
      )}
    </div>
  );
}