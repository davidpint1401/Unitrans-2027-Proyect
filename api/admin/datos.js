// GET /api/admin/datos?dias=30  →  estadísticas para el panel (solo con sesión iniciada)
const s = require('../_lib/sesion');
const fuentes = require('../_lib/fuentes');

const PERIODOS = [7, 30, 90, 365];
const CACHE_MS = 5 * 60 * 1000;
const cache = new Map();

module.exports = async function (req, res) {
  if (req.method !== 'GET') return s.responderJson(res, 405, { ok: false, error: 'Método no permitido' });
  const problema = s.problemaDeConfiguracion();
  if (problema) return s.responderJson(res, 503, { ok: false, error: problema });
  if (!s.sesionValida(req)) return s.responderJson(res, 401, { ok: false, error: 'Sesión no iniciada' });

  const url = new URL(req.url, 'http://x');
  const pedidos = Number(url.searchParams.get('dias'));
  const dias = PERIODOS.indexOf(pedidos) > -1 ? pedidos : 30;
  const fresco = url.searchParams.get('fresco') === '1';

  const guardado = cache.get(dias);
  if (!fresco && guardado && Date.now() - guardado.cuando < CACHE_MS) {
    return s.responderJson(res, 200, guardado.datos);
  }

  const [registros, visitas, instagram] = await Promise.all([
    fuentes.registros(dias), fuentes.visitas(dias), fuentes.instagram(dias),
  ]);
  const datos = { ok: true, dias: dias, generado: new Date().toISOString(), registros, visitas, instagram };
  cache.set(dias, { cuando: Date.now(), datos: datos });
  return s.responderJson(res, 200, datos);
};
