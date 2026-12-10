//* Marca en el texto las palabras buscadas, sin distinguir mayúsculas ni tildes.
//* Se compara letra por letra con su versión sin tilde para que las posiciones coincidan.
const base = (c) => c.normalize('NFD')[0].toLowerCase();

export default function Resaltado({ texto = '', busqueda = '' }) {
  const palabras = busqueda
    .split(/\s+/)
    .map((p) => p.replace(/^[#@]+/, ''))
    .filter((p) => p.length >= 2)
    .map((p) => p.split('').map(base).join(''));
  if (!texto || palabras.length === 0) return texto;

  const normal = texto.split('').map(base).join('');
  const marcado = new Array(texto.length).fill(false);
  for (const palabra of palabras) {
    let desde = 0;
    for (;;) {
      const i = normal.indexOf(palabra, desde);
      if (i === -1) break;
      for (let k = i; k < i + palabra.length; k += 1) marcado[k] = true;
      desde = i + palabra.length;
    }
  }

  const partes = [];
  let inicio = 0;
  for (let i = 1; i <= texto.length; i += 1) {
    if (i === texto.length || marcado[i] !== marcado[inicio]) {
      const trozo = texto.slice(inicio, i);
      partes.push(
        marcado[inicio] ? (
          <mark
            key={inicio}
            className='rounded-[3px] bg-pink-500/25 px-0.5 text-pink-200'
          >
            {trozo}
          </mark>
        ) : (
          trozo
        ),
      );
      inicio = i;
    }
  }
  return partes;
}
