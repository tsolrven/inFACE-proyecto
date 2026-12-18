import ResumenCopia from '@/features/admin/components/ResumenCopia';
import { nombreDeUsuario } from '@/shared/moderation/reportUi';
import { formatearFechaSancion } from '@/shared/moderation/sancionUi';

// Cómo estaba el contenido al reportarse, resumido. Una entrada por versión
// distinta: si se editó entre dos reportes, se ve lo que vio cada persona.
//   accionActual: botón para ver el contenido como está ahora (o nada)
export default function VersionesReportadas({
  versiones,
  reportes,
  tipo,
  accionActual,
}) {
  const varias = versiones.length > 1;
  const editado = versiones.some((v) => v.editado_despues);

  return (
    <div className='flex flex-col gap-3'>
      {versiones.map((v) => {
        const suyos = reportes.filter((r) => v.reportes.includes(r.id));
        const quienes = suyos
          .map((r) => nombreDeUsuario(r.reportador))
          .join(', ');
        // los reportes vienen del más reciente al más antiguo
        const primero = suyos.at(-1);
        return (
          <div
            key={v.reporte_id}
            className={
              varias
                ? 'border-t border-white/[0.06] pt-3 first:border-0 first:pt-0'
                : ''
            }
          >
            <ResumenCopia
              copia={v.copia}
              tipo={tipo}
              titulo={v.titulo}
              base={
                v.archivos_borrados_en
                  ? null
                  : `/reportes/${v.reporte_id}/evidencia`
              }
              encabezado={
                varias
                  ? `Como lo vio quien reportó: ${quienes}`
                  : 'Como estaba al reportarse'
              }
              // sin cambios, la copia es igual a lo publicado: basta un botón.
              // null: ya no existe, solo queda la copia
              boton={
                v.editado_despues === false
                  ? null
                  : v.editado_despues
                    ? 'Ver versión reportada'
                    : 'Ver copia completa'
              }
              subtitulo={
                primero &&
                `Reportado el ${formatearFechaSancion(primero.creado_en)}`
              }
              nota={
                v.archivos_borrados_en &&
                v.copia.archivos.length > 0 &&
                `Los archivos dejaron de conservarse el ${formatearFechaSancion(v.archivos_borrados_en)}, al cumplirse el plazo.`
              }
              acciones={varias ? null : accionActual}
            />
          </div>
        );
      })}

      {editado && (
        <p className='rounded-lg border border-sky-400/20 bg-sky-400/5 px-3 py-2 text-[12px] text-sky-300'>
          Se editó después de recibir {varias ? 'un' : 'el'} reporte.
        </p>
      )}
      {varias && accionActual && (
        <div className='flex justify-end'>{accionActual}</div>
      )}
    </div>
  );
}