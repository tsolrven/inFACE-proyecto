import Button from '@/shared/components/ui/Button';

// Los 4xx (403, 404…) no se arreglan volviendo a pedir, salvo el 429 (demasiadas
// solicitudes). Sin conexión, `status` es undefined. Mismo criterio que `retry`
// en shared/api/queryClient.js.
function sirveReintentar(error) {
  const status = error?.status;
  return !(status >= 400 && status < 500) || status === 429;
}

// Estado de error del detalle de una publicación (hilo, material, anuncio),
// dentro de su modal. Lleva «Cerrar» porque el encabezado del modal solo se
// muestra cuando el contenido carga.
export default function ErrorDetalle({
  error,
  reintentando = false,
  onReintentar,
  onCerrar,
}) {
  return (
    <div className='flex flex-col items-center gap-4 p-8 text-center'>
      <p className='text-sm text-red-400'>
        {error?.message || 'No se pudo cargar la publicación.'}
      </p>
      <div className='flex flex-wrap justify-center gap-2'>
        <Button
          variant='ghost'
          onClick={onCerrar}
        >
          Cerrar
        </Button>
        {sirveReintentar(error) && (
          <Button
            icon='ti-refresh'
            loading={reintentando}
            onClick={onReintentar}
          >
            Reintentar
          </Button>
        )}
      </div>
    </div>
  );
}