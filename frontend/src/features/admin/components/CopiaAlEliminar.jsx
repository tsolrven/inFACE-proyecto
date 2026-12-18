import ResumenCopia from '@/features/admin/components/ResumenCopia';

// textos, datos y archivos de una copia, sin depender del orden de sus claves
const resumen = ({ partes, datos = [], archivos = [] }) =>
  JSON.stringify([
    partes.map((p) => [p.etiqueta, p.texto]),
    datos.map((d) => [d.etiqueta, d.valor]),
    archivos.map((a) => a.id),
  ]);

// Copia que se guardó en el Historial al eliminar un contenido. null: el
// registro es anterior a que se guardara. Si es igual a una versión reportada,
// que ya se muestra, no se repite.
export default function CopiaAlEliminar({ copia, tipo, versiones = [] }) {
  if (!copia) {
    if (versiones.length > 0) return null;
    return (
      <p className='mt-2 text-[12px] italic text-neutral-500'>
        Este registro es anterior a que se guardara el texto de lo eliminado.
      </p>
    );
  }
  if (versiones.some((v) => resumen(v.copia) === resumen(copia))) return null;

  return (
    <div
      className={
        versiones.length > 0 ? 'mt-4 border-t border-white/[0.06] pt-3' : 'mt-2'
      }
    >
      <ResumenCopia
        copia={copia}
        tipo={tipo}
        encabezado='Como estaba al eliminarse'
        boton='Ver copia completa'
        nota={
          copia.archivos?.length > 0 &&
          'De estos archivos solo se conserva el nombre.'
        }
      />
    </div>
  );
}