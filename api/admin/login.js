// POST /api/admin/login  { clave }  →  cookie de sesión
const s = require('../_lib/sesion');

// Freno a quien prueba contraseñas: máximo de intentos fallidos por IP cada 15 minutos.
// Vive en la memoria de la función (es un freno extra; la defensa principal es una contraseña larga).
const fallos = new Map();
const VENTANA_MS = 15 * 60 * 1000;
const MAX_FALLOS = 5;

function ipDe(req) {
  return String(req.headers['x-forwarded-for'] || req.socket && req.socket.remoteAddress || '').split(',')[0].trim();
}

function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

module.exports = async function (req, res) {
  if (req.method !== 'POST') return s.responderJson(res, 405, { ok: false, error: 'Método no permitido' });
  if (!s.mismoOrigen(req)) return s.responderJson(res, 403, { ok: false, error: 'Origen no permitido' });

  const problema = s.problemaDeConfiguracion();
  if (problema) return s.responderJson(res, 503, { ok: false, error: problema });

  const ip = ipDe(req);
  const ahora = Date.now();
  const registro = fallos.get(ip);
  if (registro && ahora - registro.desde < VENTANA_MS && registro.n >= MAX_FALLOS) {
    return s.responderJson(res, 429, { ok: false, error: 'Demasiados intentos. Espera 15 minutos.' });
  }

  const cuerpo = await s.leerCuerpo(req);
  if (!s.claveCorrecta(cuerpo.clave)) {
    const r = registro && ahora - registro.desde < VENTANA_MS ? registro : { desde: ahora, n: 0 };
    r.n += 1;
    fallos.set(ip, r);
    await esperar(800);
    return s.responderJson(res, 401, { ok: false, error: 'Contraseña incorrecta' });
  }

  fallos.delete(ip);
  return s.responderJson(res, 200, { ok: true }, { 'Set-Cookie': s.crearCookie(req) });
};
