import { lazy, Suspense } from 'react';

// CodeMirror pesa ~1 MB: el editor y el visor se descargan recién al
// mostrarse (como MarkdownEditor). Mismas props que CodeEditor y CodeViewer.
const CodeEditorReal = lazy(
  () => import('@/features/materials/components/CodeEditor'),
);
const CodeViewerReal = lazy(
  () => import('@/features/materials/components/CodeViewer'),
);

function Cargando({ alto }) {
  return (
    <div
      className='flex items-center justify-center rounded-[10px] border border-white/[0.07] bg-[#111114] text-neutral-600'
      style={{ height: alto }}
    >
      <i className='ti ti-loader-2 animate-spin text-xl' />
    </div>
  );
}

export function CodeEditor(props) {
  return (
    <Suspense fallback={<Cargando alto='255px' />}>
      <CodeEditorReal {...props} />
    </Suspense>
  );
}

export function CodeViewer(props) {
  return (
    <Suspense fallback={<Cargando alto='120px' />}>
      <CodeViewerReal {...props} />
    </Suspense>
  );
}