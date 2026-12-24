import { useSearchParams } from 'react-router-dom';
import Pestanas from '@/shared/components/ui/Pestanas';
import AccionDetalleModal from '@/features/admin/components/AccionDetalleModal';
import ChipsFiltro from '@/features/admin/components/ChipsFiltro';
import CierresSinDecision from '@/features/admin/components/CierresSinDecision';
import FilaAccion from '@/features/admin/components/FilaAccion';
import ListaPaginada from '@/features/admin/components/ListaPaginada';
import {
  useHistorial,
  useModeradoras,
} from '@/features/admin/hooks/useHistorial';
import { useFichaUsuario } from '@/features/admin/hooks/useUsuarios';
import { ETIQUETA_TIPO, nombreDeUsuario } from '@/shared/moderation/reportUi';
import {
  CLASES_ELIMINACION,
  GRUPOS_HISTORIAL,
  ORIGENES_ELIMINACION,
} from '@/features/admin/utils/historialUi';

const PESTANAS = [
  { id: 'registro', label: 'Registro', icono: 'ti-history' },
  { id: 'cierres', label: 'Cierres sin decisión', icono: 'ti-archive' },
];

const TIPOS_CONTENIDO = Object.entries(ETIQUETA_TIPO).map(([id, label]) => ({
  id,
  label,
}));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Un valor de la URL solo vale si está entre las opciones (si no, null).
function valorValido(valor, opciones) {
  return opciones.some((o) => o.id === valor) ? valor : null;
}

// «Sobre @x»: solo las acciones sobre esa persona (viene de su ficha)
function ChipAfectado({ id, onQuitar }) {
  const { data: usuario } = useFichaUsuario(id);
  return (
    <span className='inline-flex w-fit items-center gap-1.5 rounded-full border border-pink-500 bg-pink-500/10 py-1 pl-3 pr-1.5 text-[12px] font-medium text-pink-400'>
      Sobre {usuario ? `@${usuario.nombre_usuario}` : 'este usuario'}
      <button
        type='button'
        aria-label='Quitar filtro de usuario'
        onClick={onQuitar}
        className='flex rounded-full p-0.5 hover:bg-pink-500/20'
      >
        <i className='ti ti-x text-[13px]' />
      </button>
    </span>
  );
}

function CampoFecha({ etiqueta, valor, min, max, onCambiar }) {
  return (
    <label className='flex items-center gap-1.5 text-[11.5px] text-neutral-500'>
      {etiqueta}
      <input
        type='date'
        value={valor ?? ''}
        min={min ?? undefined}
        max={max ?? undefined}
        onChange={(e) => onCambiar(e.target.value || null)}
        className='rounded-lg border border-white/[0.07] bg-transparent px-2 py-1 text-[12px] text-neutral-300 [color-scheme:dark]'
      />
    </label>
  );
}

function Registro({ filtros, cambiar, abrir }) {
  const { grupo, contenido, origen, clase, admin, desde, hasta, afectado } =
    filtros;
  const meta = GRUPOS_HISTORIAL.find((g) => g.id === grupo);
  const consulta = useHistorial({
    grupo,
    contenido,
    origen,
    clase,
    admin,
    desde,
    hasta,
    afectado,
  });
  const { data: moderadoras = [] } = useModeradoras();
  const opcionesModeradora = moderadoras.map((m) => ({
    id: m.id,
    label: nombreDeUsuario(m),
  }));

  // Paginación por offset: si entra una acción nueva con la página abierta,
  // «Ver más» repite la última de la página anterior. Se quitan por id.
  const acciones = [
    ...new Map(
      (consulta.data?.pages.flatMap((p) => p.items) ?? []).map((a) => [
        a.id,
        a,
      ]),
    ).values(),
  ];
  const total = consulta.data?.pages[0]?.meta?.total ?? 0;
  const conFiltros = Object.values(filtros).some(Boolean);

  return (
    <>
      <div className='mb-4 flex flex-col gap-2'>
        {afectado && (
          <ChipAfectado
            id={afectado}
            onQuitar={() => cambiar({ afectado: null })}
          />
        )}
        {/* al cambiar de grupo se quitan los filtros que dependen de él */}
        <ChipsFiltro
          opciones={GRUPOS_HISTORIAL}
          valor={grupo}
          onCambiar={(g) =>
            cambiar({ grupo: g, contenido: null, origen: null, clase: null })
          }
          todos='Todas'
        />
        {meta?.contenido && (
          <ChipsFiltro
            etiqueta='Tipo'
            opciones={TIPOS_CONTENIDO}
            valor={contenido}
            onCambiar={(c) => cambiar({ contenido: c })}
          />
        )}
        {grupo === 'eliminaciones' && (
          <div className='flex flex-wrap gap-x-5 gap-y-2'>
            <ChipsFiltro
              etiqueta='Origen'
              opciones={ORIGENES_ELIMINACION}
              valor={origen}
              onCambiar={(o) => cambiar({ origen: o })}
            />
            <ChipsFiltro
              etiqueta='Clase'
              opciones={CLASES_ELIMINACION}
              valor={clase}
              onCambiar={(c) => cambiar({ clase: c })}
            />
          </div>
        )}
        {(origen || clase) && (
          <p className='text-[11px] text-neutral-600'>
            Las eliminaciones anteriores a que se guardara su origen y clase
            solo aparecen sin estos filtros.
          </p>
        )}
        {/* independientes del grupo: no se quitan al cambiarlo */}
        <div className='flex flex-wrap items-center gap-x-5 gap-y-2'>
          {opcionesModeradora.length > 1 && (
            <ChipsFiltro
              etiqueta='Moderadora'
              opciones={opcionesModeradora}
              valor={admin}
              onCambiar={(a) => cambiar({ admin: a })}
              todos='Todas'
            />
          )}
          <div className='flex flex-wrap items-center gap-2'>
            <CampoFecha
              etiqueta='Desde'
              valor={desde}
              max={hasta}
              onCambiar={(f) => cambiar({ desde: f })}
            />
            <CampoFecha
              etiqueta='Hasta'
              valor={hasta}
              min={desde}
              onCambiar={(f) => cambiar({ hasta: f })}
            />
          </div>
        </div>
      </div>

      <ListaPaginada
        consulta={consulta}
        items={acciones}
        total={`${total} ${total === 1 ? 'acción registrada' : 'acciones registradas'}`}
        error='No se pudo cargar el historial.'
        vacio={
          conFiltros
            ? { titulo: 'No hay acciones con estos filtros' }
            : {
              titulo: 'Todavía no hay acciones registradas',
              detalle:
                'Las sanciones, cierres de reportes y eliminaciones por moderación aparecerán acá.',
            }
        }
      >
        {(accion) => (
          <FilaAccion
            accion={accion}
            onAbrir={() => abrir(accion.id)}
          />
        )}
      </ListaPaginada>
    </>
  );
}

export default function HistorialPage() {
  // pestaña, filtros y registro abierto van en la URL: se pueden enlazar, y al
  // volver de «Ver publicación» todo queda como estaba
  const [searchParams, setSearchParams] = useSearchParams();
  const pestana = searchParams.get('pestana') === 'cierres' ? 'cierres' : 'registro';
  const abierto = searchParams.get('accion');
  const grupo = valorValido(searchParams.get('grupo'), GRUPOS_HISTORIAL);
  const meta = GRUPOS_HISTORIAL.find((g) => g.id === grupo);
  const filtros = {
    grupo,
    contenido: meta?.contenido
      ? valorValido(searchParams.get('contenido'), TIPOS_CONTENIDO)
      : null,
    origen:
      grupo === 'eliminaciones'
        ? valorValido(searchParams.get('origen'), ORIGENES_ELIMINACION)
        : null,
    clase:
      grupo === 'eliminaciones'
        ? valorValido(searchParams.get('clase'), CLASES_ELIMINACION)
        : null,
    // los ids se validan en el backend; aquí solo se descarta lo que no tiene
    // forma de id o de fecha, para no mostrar un error por un enlace roto
    admin: UUID.test(searchParams.get('admin') ?? '')
      ? searchParams.get('admin')
      : null,
    afectado: UUID.test(searchParams.get('afectado') ?? '')
      ? searchParams.get('afectado')
      : null,
    desde: FECHA.test(searchParams.get('desde') ?? '')
      ? searchParams.get('desde')
      : null,
    hasta: FECHA.test(searchParams.get('hasta') ?? '')
      ? searchParams.get('hasta')
      : null,
  };
  const cierre =
    searchParams.get('cierre') === 'solicitudes' ? 'solicitudes' : null;

  // cambia varios parámetros a la vez (null los quita)
  function cambiar(valores, { reemplazar = false } = {}) {
    setSearchParams(
      (params) => {
        for (const [clave, valor] of Object.entries(valores)) {
          if (valor) params.set(clave, valor);
          else params.delete(clave);
        }
        return params;
      },
      { replace: reemplazar },
    );
  }

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>Historial</h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Decisiones de moderación: quién las tomó y cuándo. Selecciona una para
        ver su detalle. Solo lo ven los administradores.
      </p>

      <div className='-mx-4 mb-4'>
        <Pestanas
          pestanas={PESTANAS}
          activa={pestana}
          onCambiar={(p) =>
            cambiar({ pestana: p === 'cierres' ? 'cierres' : null })
          }
        />
      </div>

      {pestana === 'registro' ? (
        <Registro
          filtros={filtros}
          cambiar={cambiar}
          abrir={(id) => cambiar({ accion: id })}
        />
      ) : (
        <CierresSinDecision
          cierre={cierre}
          onCambiar={(c) => cambiar({ cierre: c })}
        />
      )}

      {abierto && (
        <AccionDetalleModal
          key={abierto}
          id={abierto}
          onClose={() => cambiar({ accion: null }, { reemplazar: true })}
        />
      )}
    </div>
  );
}