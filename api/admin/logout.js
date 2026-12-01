// POST /api/admin/logout  →  borra la cookie de sesión
const s = require('../_lib/sesion');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return s.responderJson(res, 405, { ok: false, error: 'Método no permitido' });
  if (!s.mismoOrigen(req)) return s.responderJson(res, 403, { ok: false, error: 'Origen no permitido' });
  return s.responderJson(res, 200, { ok: true }, { 'Set-Cookie': s.borrarCookie(req) });
};
