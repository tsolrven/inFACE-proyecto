import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import PageBanner from '@/shared/components/layout/PageBanner';
import RightPanel from '@/shared/components/layout/RightPanel';
import { ANCHO_FEED } from '@/shared/components/layout/anchosFeed';
import RpCard from '@/shared/components/layout/RpCard';
import Pestanas from '@/shared/components/ui/Pestanas';
import BotonVerGuardados from '@/shared/post/bookmarks/BotonVerGuardados';
import { MaterialFeed, UploadModal } from '@/features/materials';
import { ForumFeed } from '@/features/forum';
import { AnnouncementsFeed } from '@/features/announcements';
import MaterialGuardados from '@/features/materials/components/MaterialGuardados';
import ForumGuardados from '@/features/forum/components/ForumGuardados';
import AnnouncementsGuardados from '@/features/announcements/components/AnnouncementsGuardados';
import FiltrosAnunciosCard from '@/features/announcements/components/FiltrosAnunciosCard';
import FiltrosForoCard from '@/features/forum/components/FiltrosForoCard';
import FiltrosMaterialesCard from '@/features/materials/components/FiltrosMaterialesCard';
import TopColaboradoresCard from '@/shared/statistics/TopColaboradoresCard';
import TagsPopularesCard from '@/shared/statistics/TagsPopularesCard';
import { listarCarreras } from '@/shared/api/catalog.api';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEscribir, esDocenteBase } from '@/shared/auth/roles';
import { mensajeDeError } from '@/shared/lib/errores';
import { useBusqueda } from '@/shared/hooks/useBusqueda';
import { BUSQUEDA_MAX } from '@/shared/lib/busqueda';

const PESTANAS = [
  { id: 'foro', label: 'Foro', icono: 'ti-message-circle-2' },
  { id: 'materiales', label: 'Materiales', icono: 'ti-books' },
  { id: 'anuncios', label: 'Anuncios', icono: 'ti-speakerphone' },
];
const PESTANA_INICIAL = 'foro';

// botón de Guardados del banner: activo, con el color del módulo
const COLOR_MODULO = {
  foro: 'emerald',
  materiales: 'blue',
  anuncios: 'amber',
};

// banner con los mismos colores que las páginas de Foro, Repositorio y
// Anuncios (ícono, fondo del ícono y degradado), según la pestaña activa
const BANNER_MODULO = {
  foro: {
    iconColor: 'text-emerald-400',
    iconBg: 'bg-emerald-400/10 border-emerald-400/30',
    gradient:
      'linear-gradient(135deg, rgba(52,211,153,0.07) 0%, rgba(96,165,250,0.05) 100%)',
  },
  materiales: {
    iconColor: 'text-blue-400',
    iconBg: 'bg-blue-400/10 border-blue-400/30',
    gradient:
      'linear-gradient(135deg, rgba(96,165,250,0.07) 0%, rgba(129,140,248,0.05) 100%)',
  },
  anuncios: {
    iconColor: 'text-amber-400',
    iconBg: 'bg-amber-400/10 border-amber-400/30',
    gradient:
      'linear-gradient(135deg, rgba(251,191,36,0.07) 0%, rgba(251,146,60,0.05) 100%)',
  },
};

const ACENTO_MODULO = {
  foro: 'border-emerald-400',
  materiales: 'border-blue-400',
  anuncios: 'border-amber-400',
};

// panel derecho: las estadísticas siguen a la pestaña activa
// (anuncios no tiene top colaboradores: publican solo CEE y tutores)
const ESTADISTICAS_PESTANA = {
  foro: { tipo: 'hilo', etiqueta: 'Foro', conTop: true },
  materiales: { tipo: 'apunte', etiqueta: 'Materiales', conTop: true },
  anuncios: { tipo: 'anuncio', etiqueta: 'Anuncios', conTop: false },
};

function Estado({ children }) {
  return (
    <div className='flex h-full flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-[13px] text-neutral-500'>
      {children}
    </div>
  );
}

// Comunidad de una carrera: reutiliza los feeds de foro, materiales y anuncios
// filtrados por carrera. Recibe el código de la carrera (el mismo del seed).
export default function ComunidadCarrera({ codigo }) {
  const usuario = useAuthStore((s) => s.usuario);
  const [params, setParams] = useSearchParams();
  const [uploadAbierto, setUploadAbierto] = useState(false);

  // se conserva al cambiar de pestaña (Foro / Materiales / Anuncios); al ir a
  // otra comunidad se reinicia solo, porque cada comunidad es otra página.
  // Debe ir antes de los return tempranos (reglas de los hooks).
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const busqueda = useBusqueda(textoBusqueda);

  // se conserva al cambiar de pestaña: si revisas lo guardado en Foro,
  // al pasar a Materiales sigues en sus guardados
  const [vista, setVista] = useState('publicaciones');

  const {
    data: carreras,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['carreras'],
    queryFn: () => listarCarreras(),
    staleTime: 10 * 60 * 1000,
  });

  // una pestaña desconocida (?pestana=xyz) cae en Foro
  const pedida = params.get('pestana');
  const pestana = PESTANAS.some((p) => p.id === pedida)
    ? pedida
    : PESTANA_INICIAL;

  function cambiarPestana(id) {
    setParams(id === PESTANA_INICIAL ? {} : { pestana: id }, {
      replace: true,
    });
  }

  if (isPending) {
    return (
      <Estado>
        <i className='ti ti-loader-2 animate-spin text-2xl text-neutral-600' />
      </Estado>
    );
  }

  if (isError) {
    return (
      <Estado>
        <p>{mensajeDeError(error, 'No se pudo cargar la comunidad.')}</p>
        <button
          type='button'
          onClick={() => refetch()}
          className='font-semibold text-neutral-300 underline-offset-2 hover:underline'
        >
          Reintentar
        </button>
      </Estado>
    );
  }

  const carrera = carreras.find((c) => c.codigo === codigo);
  if (!carrera) {
    return <Estado>No encontramos esta carrera.</Estado>;
  }

  // publicar en foro y materiales: en la propia carrera, o en todas si es
  // docente (reglas del backend). Leer, comentar y votar en otras sí.
  // Los anuncios tienen su propia regla (cargo CEE o tutor).
  const esPropia = usuario?.carrera_id === carrera.id;
  const esDocente = esDocenteBase(usuario); // también el superadmin docente
  const puedePublicar = (esPropia || esDocente) && puedeEscribir(usuario);
  // aviso complementario de "Acerca de la comunidad" (null: no hay aviso)
  const avisoComunidad = esDocente
    ? 'Como docente puedes publicar en el foro y el repositorio de todas las carreras. Los anuncios oficiales los publican el CEE y los tutores.'
    : !esPropia
      ? 'Esta no es tu carrera: puedes leer, comentar y votar, pero publicar solo está disponible en tu propia carrera.'
      : null;

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      <PageBanner
        icon='ti-building'
        {...BANNER_MODULO[pestana]}
        title={`Comunidad de ${carrera.nombre}`}
        subtitle='Conversaciones por ramo, materiales compartidos y comunicados oficiales de la carrera.'
        searchPlaceholder={
          vista === 'publicaciones'
            ? 'Buscar en la comunidad...'
            : 'Buscar en tus guardados...'
        }
        searchValue={textoBusqueda}
        onSearchChange={setTextoBusqueda}
        searchMaxLength={BUSQUEDA_MAX}
        breadcrumb={[
          { label: 'Inicio', to: '/' },
          { label: 'Comunidades' },
          { label: carrera.nombre },
        ]}
        extra={
          <BotonVerGuardados
            activo={vista === 'guardados'}
            onCambiar={(ver) => setVista(ver ? 'guardados' : 'publicaciones')}
            color={COLOR_MODULO[pestana]}
          />
        }
      />

      <Pestanas
        pestanas={PESTANAS}
        activa={pestana}
        onCambiar={cambiarPestana}
        acento={ACENTO_MODULO[pestana]}
      />

      {/* zona con scroll bajo el banner: la barra queda en el borde derecho
          de la pantalla. Es contenedor de tamaño para que el panel sticky
          mida su alto visible (100cqh) */}
      <div className='min-h-0 flex-1 overflow-y-auto [container-type:size]'>
        {/* feed + panel flotante, centrados juntos */}
        <div className='flex justify-center gap-1 px-2'>
          <div
            className={`flex min-w-0 flex-1 flex-col ${ANCHO_FEED[pestana]}`}
          >
            {vista === 'publicaciones' && pestana === 'foro' && (
              <ForumFeed
                carreraId={carrera.id}
                busqueda={busqueda}
                permitirCrear={puedePublicar}
              />
            )}
            {vista === 'publicaciones' && pestana === 'materiales' && (
              <MaterialFeed
                carreraId={carrera.id}
                busqueda={busqueda}
                onAbrirSubida={
                  puedePublicar ? () => setUploadAbierto(true) : undefined
                }
              />
            )}
            {vista === 'publicaciones' && pestana === 'anuncios' && (
              <AnnouncementsFeed
                carreraId={carrera.id}
                busqueda={busqueda}
              />
            )}

            {vista === 'guardados' && pestana === 'foro' && (
              <ForumGuardados
                busqueda={busqueda}
                carreraId={carrera.id}
              />
            )}
            {vista === 'guardados' && pestana === 'materiales' && (
              <MaterialGuardados
                busqueda={busqueda}
                carreraId={carrera.id}
              />
            )}
            {vista === 'guardados' && pestana === 'anuncios' && (
              <AnnouncementsGuardados
                busqueda={busqueda}
                carreraId={carrera.id}
              />
            )}
          </div>

          {/* en Guardados no hay panel: la columna queda sola y centrada */}
          {vista === 'publicaciones' && (
            <RightPanel flotante>
              {/* aviso de permisos (otra carrera o docente); sin título, discreto */}
              {avisoComunidad && (
                <div className='flex gap-2 rounded-[14px] border border-white/[0.06] bg-[#1E1E24] p-3'>
                  <i
                    className='ti ti-info-circle mt-[2px] flex-shrink-0 text-[13px] text-neutral-600'
                    aria-hidden='true'
                  />
                  <p className='text-[11px] leading-relaxed text-neutral-500'>
                    {avisoComunidad}
                  </p>
                </div>
              )}

              {pestana === 'foro' && <FiltrosForoCard carreraId={carrera.id} />}
              {pestana === 'materiales' && (
                <FiltrosMaterialesCard carreraId={carrera.id} />
              )}
              {pestana === 'anuncios' && (
                <FiltrosAnunciosCard carreraId={carrera.id} />
              )}

              {ESTADISTICAS_PESTANA[pestana].conTop && (
                <TopColaboradoresCard
                  tipo={ESTADISTICAS_PESTANA[pestana].tipo}
                  carreraId={carrera.id}
                  etiquetaModulo={ESTADISTICAS_PESTANA[pestana].etiqueta}
                  color={COLOR_MODULO[pestana]}
                />
              )}

              <TagsPopularesCard
                tipo={ESTADISTICAS_PESTANA[pestana].tipo}
                carreraId={carrera.id}
                carreraCodigo={carrera.codigo.toLowerCase()}
                etiquetaModulo={ESTADISTICAS_PESTANA[pestana].etiqueta}
                color={COLOR_MODULO[pestana]}
              />
            </RightPanel>
          )}
        </div>
      </div>

      {puedePublicar && (
        <UploadModal
          open={uploadAbierto}
          onClose={() => setUploadAbierto(false)}
          carreraId={carrera.id}
        />
      )}
    </div>
  );
}