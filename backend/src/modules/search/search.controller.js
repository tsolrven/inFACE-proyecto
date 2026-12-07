import { buscarGlobal } from './search.service.js';

export async function buscar(req, res, next) {
  try {
    const { q, categoria, pagina } = req.query;
    const resultado = await buscarGlobal({
      q,
      categoria,
      pagina,
      usuario: req.usuario,
    });
    return res.json({ ok: true, data: resultado });
  } catch (err) {
    next(err);
  }
}
