import { StreamLanguage } from '@codemirror/language';

// Catálogo de lenguajes del editor de snippets. Ningún lenguaje se importa al
// inicio: cada uno se descarga recién cuando se usa (`cargar`), así un
// snippet de Python solo trae Python. Ver useExtensionLenguaje.

// lenguajes "legacy" (sin paquete propio): se envuelven en StreamLanguage.
// @codemirror/language se importa estático: ya es parte del núcleo de
// CodeMirror, que llega con CodeEditor/CodeViewer (los únicos que usan esto).
const modoLegacy = (cargarModo) =>
  cargarModo().then((modo) => StreamLanguage.define(modo));

export const LENGUAJES_SNIPPET = [
  { value: 'texto', label: 'Texto plano', cargar: null },
  {
    value: 'javascript',
    label: 'JavaScript',
    cargar: () =>
      import('@codemirror/lang-javascript').then((m) =>
        m.javascript({ jsx: true }),
      ),
  },
  {
    value: 'typescript',
    label: 'TypeScript',
    cargar: () =>
      import('@codemirror/lang-javascript').then((m) =>
        m.javascript({ jsx: true, typescript: true }),
      ),
  },
  {
    value: 'python',
    label: 'Python',
    cargar: () => import('@codemirror/lang-python').then((m) => m.python()),
  },
  {
    value: 'java',
    label: 'Java',
    cargar: () => import('@codemirror/lang-java').then((m) => m.java()),
  },
  {
    value: 'c',
    label: 'C',
    cargar: () => import('@codemirror/lang-cpp').then((m) => m.cpp()),
  },
  {
    value: 'cpp',
    label: 'C++',
    cargar: () => import('@codemirror/lang-cpp').then((m) => m.cpp()),
  },
  {
    value: 'csharp',
    label: 'C#',
    cargar: () =>
      modoLegacy(() =>
        import('@codemirror/legacy-modes/mode/clike').then((m) => m.csharp),
      ),
  },
  {
    value: 'html',
    label: 'HTML',
    cargar: () => import('@codemirror/lang-html').then((m) => m.html()),
  },
  {
    value: 'css',
    label: 'CSS',
    cargar: () => import('@codemirror/lang-css').then((m) => m.css()),
  },
  {
    value: 'json',
    label: 'JSON',
    cargar: () => import('@codemirror/lang-json').then((m) => m.json()),
  },
  {
    value: 'sql',
    label: 'SQL',
    cargar: () => import('@codemirror/lang-sql').then((m) => m.sql()),
  },
  {
    value: 'php',
    label: 'PHP',
    cargar: () => import('@codemirror/lang-php').then((m) => m.php()),
  },
  {
    value: 'rust',
    label: 'Rust',
    cargar: () => import('@codemirror/lang-rust').then((m) => m.rust()),
  },
  {
    value: 'go',
    label: 'Go',
    cargar: () =>
      modoLegacy(() =>
        import('@codemirror/legacy-modes/mode/go').then((m) => m.go),
      ),
  },
  {
    value: 'bash',
    label: 'Bash',
    cargar: () =>
      modoLegacy(() =>
        import('@codemirror/legacy-modes/mode/shell').then((m) => m.shell),
      ),
  },
  {
    value: 'markdown',
    label: 'Markdown',
    cargar: () =>
      import('@codemirror/lang-markdown').then((m) => m.markdown()),
  },
];

export function obtenerLenguaje(value) {
  return (
    LENGUAJES_SNIPPET.find((l) => l.value === value) ?? LENGUAJES_SNIPPET[0]
  );
}

// Promesa con las extensiones de resaltado del lenguaje ([] = texto plano)
export async function cargarExtensionLenguaje(value) {
  const { cargar } = obtenerLenguaje(value);
  return cargar ? [await cargar()] : [];
}