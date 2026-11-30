import { useState } from 'react';
import { useBusqueda } from '@/shared/hooks/useBusqueda';
import { BUSQUEDA_MAX } from '@/shared/lib/busqueda';
import { useAuthStore } from '@/shared/auth/authStore';
import RightPanel from '@/shared/components/layout/RightPanel';
import { ANCHO_FEED } from '@/shared/components/layout/anchosFeed';
import RpCard from '@/shared/components/layout/RpCard';
import RpRules from '@/shared/components/layout/RpRules';
import PageBanner from '@/shared/components/layout/PageBanner';
import BotonVerGuardados from '@/shared/post/bookmarks/BotonVerGuardados';
import AnnouncementsFeed from '@/features/announcements/components/AnnouncementsFeed';
import AnnouncementsGuardados from '@/features/announcements/components/AnnouncementsGuardados';
import FiltrosAnunciosCard from '@/features/announcements/components/FiltrosAnunciosCard';
import TagsPopularesCard from '@/shared/statistics/TagsPopularesCard';

const rules = [
  'Los anuncios oficiales los publican el CEE y los tutores de cada carrera.',
  'Aquí ves los anuncios de tu carrera; los de otras carreras están en su comunidad.',
  'Puedes comentar y votar en los anuncios de cualquier carrera.',
  'Revisa los PDF e imágenes adjuntos: a veces traen la información completa.',
  'Si ves un anuncio que incumple las normas, repórtalo.',
];

export default function AnunciosOficiales() {
  const usuario = useAuthStore((s) => s.usuario);
  const carreraId = usuario?.carrera_id ?? null;
  const carreraNombre = usuario?.carreras?.[0]?.nombre ?? 'tu carrera';
  const [vista, setVista] = useState('publicaciones');

  // un solo texto para ambas pestañas: se conserva al cambiar entre
  // Publicaciones y Guardados (ver useBusqueda: debounce y borrado inmediato)
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const busqueda = useBusqueda(textoBusqueda);

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      <PageBanner
        icon='ti-speakerphone'
        iconColor='text-amber-400'
        iconBg='bg-amber-400/10 border-amber-400/30'
        gradient='linear-gradient(135deg, rgba(251,191,36,0.07) 0%, rgba(251,146,60,0.05) 100%)'
        title='Anuncios oficiales'
        subtitle={`${carreraNombre} · Comunicados del CEE y los tutores`}
        searchPlaceholder={
          vista === 'publicaciones'
            ? 'Buscar en los anuncios...'
            : 'Buscar en tus guardados...'
        }
        searchValue={textoBusqueda}
        onSearchChange={setTextoBusqueda}
        searchMaxLength={BUSQUEDA_MAX}
        breadcrumb={[
          { label: 'Inicio', to: '/' },
          { label: 'Académico' },
          { label: 'Anuncios oficiales' },
        ]}
        extra={
          <BotonVerGuardados
            activo={vista === 'guardados'}
            onCambiar={(ver) => setVista(ver ? 'guardados' : 'publicaciones')}
            color='amber'
          />
        }
      />

      {/* zona con scroll bajo el banner: la barra queda en el borde derecho
          de la pantalla. Es contenedor de tamaño para que el panel sticky
          mida su alto visible (100cqh) */}
      <div className='min-h-0 flex-1 overflow-y-auto [container-type:size]'>
        {/* feed + panel flotante, centrados juntos */}
        <div className='flex justify-center gap-1 px-2'>
          <div
            className={`flex min-w-0 flex-1 flex-col ${ANCHO_FEED.anuncios}`}
          >
          {vista === 'publicaciones' ? (
            <AnnouncementsFeed
              carreraId={carreraId}
              busqueda={busqueda}
            />
          ) : (
            <AnnouncementsGuardados
              busqueda={busqueda}
              carreraId={carreraId}
            />
          )}
        </div>

          <RightPanel flotante>
          <RpCard
            title='Acerca de los anuncios'
            icon='ti-info-circle'
          >
            <p className='mb-2.5 text-[12px] leading-relaxed text-neutral-400'>
              Comunicados oficiales de cada carrera: fechas, avisos y documentos
              publicados por el CEE y los tutores.
            </p>
          </RpCard>

          {vista === 'publicaciones' && (
            <FiltrosAnunciosCard carreraId={carreraId} />
          )}

          <TagsPopularesCard
            tipo='anuncio'
            carreraId={carreraId}
          />

          <RpCard
            title='Normas de los anuncios'
            icon='ti-clipboard-list'
            iconColor='text-amber-400'
          >
            <RpRules items={rules} />
          </RpCard>
          </RightPanel>
        </div>
      </div>
    </div>
  );
}