import { Link } from 'react-router-dom';
import Hero from '@/features/home/components/Hero';
import {
  SeccionError,
  SeccionVacia,
} from '@/features/home/components/SeccionInicio';
import { useHistorial } from '@/features/admin/hooks/useHistorial';
import { useResumenAdmin } from '@/features/admin/hooks/useUsuarios';
import { useUsuariosBusquedaStore } from '@/features/admin/store/usuariosBusquedaStore';
import {
  TIPOS_HISTORIAL,
  describirAccion,
} from '@/features/admin/utils/historialUi';
import { nombreDeUsuario } from '@/shared/moderation/reportUi';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';

// Todo en rosado, salvo la cuarentena (naranjo, como su chip) y las sanciones
// (rojo). Clases completas: Tailwind solo genera las que encuentra escritas así.
const ROSADO = {
  texto: 'text-pink-400',
  fondo: 'border-pink-500/25 bg-pink-500/10',
};
const NARANJO = {
  texto: 'text-orange-400',
  fondo: 'border-orange-400/25 bg-orange-400/10',
};
const ROJO = {
  texto: 'text-red-400',
  fondo: 'border-red-400/25 bg-red-400/10',
};

// Cada número lleva a la lista que cuenta. `valor` lo saca del resumen
// (backend: modules/admin/resumen.service.js).
const REQUIEREN_ATENCION = [
  {
    titulo: 'Reportes pendientes',
    detalle: 'Contenidos por revisar',
    accion: 'Revisar reportes',
    icon: 'ti-flag',
    to: '/admin/reportes',
    valor: (r) => r.reportes_pendientes,
  },
  {
    titulo: 'En cuarentena',
    detalle: 'Ocultos hasta que decidas',
    accion: 'Revisar cuarentena',
    icon: 'ti-eye-off',
    color: NARANJO,
    to: '/admin/reportes?cuarentena=1',
    valor: (r) => r.en_cuarentena,
  },
  {
    titulo: 'Solicitudes de cargo',
    detalle: 'CEE y tutores',
    accion: 'Ver solicitudes',
    icon: 'ti-id-badge-2',
    to: '/admin/solicitudes',
    valor: (r) => r.solicitudes_pendientes,
  },
  {
    titulo: 'Sugerencias nuevas',
    detalle: 'Sin revisar',
    accion: 'Ver sugerencias',
    icon: 'ti-bulb',
    to: '/admin/sugerencias',
    valor: (r) => r.sugerencias_nuevas,
  },
];

const USUARIOS = [
  {
    titulo: 'Registrados',
    icon: 'ti-users',
    to: '/admin/usuarios',
    valor: (r) => r.usuarios_registrados,
  },
  {
    titulo: 'Con sanción',
    icon: 'ti-ban',
    color: ROJO,
    to: '/admin/usuarios?filtro=sancionados',
    valor: (r) => r.usuarios.sancionados,
  },
  {
    titulo: 'Con reportes',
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
    titulo: 'Cargos por vencer',
    icon: 'ti-calendar-due',
    to: '/admin/usuarios?filtro=por_vencer',
    valor: (r) => r.usuarios.por_vencer,
  },
];

const ACCIONES_VISIBLES = 5;

// Lo que está en cuarentena también es un reporte pendiente: no se suma aparte.
function contarPendientes(r) {
  return (
    r.reportes_pendientes + r.solicitudes_pendientes + r.sugerencias_nuevas
  );
}

function textoHero(pendientes) {
  if (pendientes === null) return 'Resumen administrativo de InFACE.';
  return pendientes > 0
    ? 'Resumen administrativo de InFACE. Hay cosas que requieren tu atención.'
    : 'Resumen administrativo de InFACE. No hay nada pendiente por ahora.';
}

function Panel({ titulo, icono, extra, children }) {
  return (
    <section className='rounded-3xl border border-white/[0.07] bg-[#17171B] p-4 sm:p-5'>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <h2 className='flex items-center gap-2 text-[15px] font-bold text-neutral-100'>
          <i className={`ti ${icono} text-[18px] text-pink-400`} />
          {titulo}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

function VerTodo({ to, texto, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className='flex flex-shrink-0 items-center gap-1 rounded-full border border-white/[0.08] px-3 py-1.5 text-[12px] font-semibold text-neutral-300 transition hover:border-pink-500/40 hover:text-pink-300'
    >
      {texto} <i className='ti ti-arrow-right text-[13px]' />
    </Link>
  );
}

function Icono({ icon, color = ROSADO }) {
  return (
    <div
      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${color.fondo}`}
    >
      <i className={`ti ${icon} text-[19px] ${color.texto}`} />
    </div>
  );
}

const TARJETA =
  'rounded-2xl border border-white/[0.07] bg-[#1E1E24] transition hover:-translate-y-0.5 hover:border-white/[0.18]';

function numero(resumen, tarjeta) {
  return resumen ? tarjeta.valor(resumen) : null;
}

const mostrar = (n) => (n === null ? '…' : n.toLocaleString('es-CL'));

// Sin nada pendiente no muestra su acción
function TarjetaPendiente({ tarjeta, resumen }) {
  const n = numero(resumen, tarjeta);
  const color = tarjeta.color ?? ROSADO;

  return (
    <Link
      to={tarjeta.to}
      className={`flex flex-col p-4 ${TARJETA}`}
    >
      <div className='flex items-start gap-3'>
        <Icono
          icon={tarjeta.icon}
          color={color}
        />
        <div className='min-w-0'>
          <p className='text-[24px] font-bold leading-none text-neutral-100'>
            {mostrar(n)}
          </p>
          <p className='mt-1.5 text-[13px] font-semibold text-neutral-200'>
            {tarjeta.titulo}
          </p>
          <p className='mt-0.5 text-[11.5px] text-neutral-500'>
            {n === 0 ? 'Todo al día' : tarjeta.detalle}
          </p>
        </div>
      </div>
      {n > 0 && (
        <span
          className={`mt-3 flex items-center gap-1 self-end text-[12px] font-semibold ${color.texto}`}
        >
          {tarjeta.accion} <i className='ti ti-arrow-right text-[13px]' />
        </span>
      )}
    </Link>
  );
}

function TarjetaUsuarios({ tarjeta, resumen, onClick }) {
  const n = numero(resumen, tarjeta);
  return (
    <Link
      to={tarjeta.to}
      onClick={onClick}
      className={`flex items-center gap-2.5 p-3 ${TARJETA}`}
    >
      <Icono
        icon={tarjeta.icon}
        color={tarjeta.color}
      />
      <div className='min-w-0'>
        <p className='text-[18px] font-bold leading-none text-neutral-100'>
          {mostrar(n)}
        </p>
        <p className='mt-1 text-[11.5px] leading-tight text-neutral-400'>
          {tarjeta.titulo}
        </p>
      </div>
    </Link>
  );
}

// Últimas decisiones del Historial. Al pulsar una se abre su detalle ahí.
function ActividadReciente() {
  const { data, isPending, isError } = useHistorial({
    limite: ACCIONES_VISIBLES,
  });
  const acciones = data?.pages[0]?.items ?? [];

  if (isPending) {
    return (
      <div className='flex justify-center py-10 text-neutral-600'>
        <i className='ti ti-loader-2 animate-spin text-2xl' />
      </div>
    );
  }
  if (isError) return <SeccionError />;
  if (acciones.length === 0) {
    return (
      <SeccionVacia
        icon='ti-history'
        mensaje='Todavía no hay acciones registradas.'
      />
    );
  }

  return (
    <ul className='divide-y divide-white/[0.06]'>
      {acciones.map((accion) => {
        const meta = TIPOS_HISTORIAL[accion.tipo];
        return (
          <li key={accion.id}>
            <Link
              to={`/admin/historial?accion=${accion.id}`}
              className='flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-white/[0.03]'
            >
              <Icono
                icon={meta?.icono ?? 'ti-history'}
                color={accion.tipo === 'sancion_aplicada' ? ROJO : ROSADO}
              />
              <div className='min-w-0 flex-1 md:flex md:items-center md:gap-4'>
                <p className='text-[13px] font-semibold text-neutral-100 md:w-[190px] md:flex-shrink-0'>
                  {meta?.titulo ?? accion.tipo}
                </p>
                <p className='truncate text-[12.5px] text-neutral-400'>
                  {describirAccion(accion)}
                </p>
              </div>
              <div className='flex-shrink-0 text-right text-[11.5px] text-neutral-500'>
                <p>{formatearTiempoRelativo(accion.creado_en)}</p>
                <p className='mt-0.5'>{nombreDeUsuario(accion.admin)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Inicio del superadmin: solo administración, sin nada de los módulos.
export default function PanelAdmin({ saludo, nombre }) {
  const { data: resumen, isError } = useResumenAdmin();
  const setTexto = useUsuariosBusquedaStore((s) => s.setTexto);
  // un texto de una búsqueda anterior acotaría la lista y no coincidiría con
  // el número
  const limpiarBusqueda = () => setTexto('');

  const sinResumen = isError && !resumen;
  const pendientes = resumen ? contarPendientes(resumen) : null;

  return (
    <div className='mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-8'>
      <Hero
        saludo={saludo}
        nombre={nombre}
        texto={textoHero(pendientes)}
        icono='ti-shield-check'
      />

      <Panel
        titulo='Requieren atención'
        icono='ti-alert-circle'
        extra={
          pendientes > 0 && (
            <span className='rounded-full bg-pink-500/15 px-3 py-1 text-[12px] font-bold text-pink-400'>
              {pendientes} {pendientes === 1 ? 'pendiente' : 'pendientes'}
            </span>
          )
        }
      >
        {sinResumen ? (
          <SeccionError />
        ) : (
          <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'>
            {REQUIEREN_ATENCION.map((t) => (
              <TarjetaPendiente
                key={t.titulo}
                tarjeta={t}
                resumen={resumen}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel
        titulo='Estado de usuarios'
        icono='ti-users'
        extra={
          <VerTodo
            to='/admin/usuarios'
            texto='Ver todos'
            onClick={limpiarBusqueda}
          />
        }
      >
        {sinResumen ? (
          <SeccionError />
        ) : (
          <div className='grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6'>
            {USUARIOS.map((t) => (
              <TarjetaUsuarios
                key={t.titulo}
                tarjeta={t}
                resumen={resumen}
                onClick={limpiarBusqueda}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel
        titulo='Actividad administrativa reciente'
        icono='ti-history'
        extra={
          <VerTodo
            to='/admin/historial'
            texto='Ver historial completo'
          />
        }
      >
        <ActividadReciente />
      </Panel>
    </div>
  );
}