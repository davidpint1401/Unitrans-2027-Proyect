/*
 * Sesión del panel privado (/admin).
 *
 * - La contraseña vive solo en la variable de entorno ADMIN_PASSWORD de Vercel (nunca en el repo).
 * - Al entrar se guarda una cookie firmada (HMAC-SHA256), HttpOnly, Secure y SameSite=Strict,
 *   válida 8 horas. La firma usa ADMIN_SESSION_SECRET si existe; si no, una clave derivada de la
 *   contraseña, así que cambiar la contraseña cierra todas las sesiones abiertas.
 */
const crypto = require('crypto');

const DURACION_MS = 8 * 60 * 60 * 1000;
const MIN_LARGO_CLAVE = 12;

function esLocal(req) {
  return process.env.ADMIN_LOCAL_HTTP === '1' && !process.env.VERCEL;
}

function nombreCookie(req) {
  // El prefijo __Host- obliga a que la cookie sea Secure, de este dominio y de Path=/
  return esLocal(req) ? 'unitrans_admin' : '__Host-unitrans_admin';
}

function claveFirma() {
  const secreto = process.env.ADMIN_SESSION_SECRET || '';
  const clave = process.env.ADMIN_PASSWORD || '';
  if (!secreto && !clave) return null;
  return crypto.createHash('sha256').update('unitrans-admin|' + secreto + '|' + clave).digest();
}

function firmar(texto) {
  return crypto.createHmac('sha256', claveFirma()).update(texto).digest('base64url');
}

function igualSeguro(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// null = bien; texto = por qué no se puede entrar
function problemaDeConfiguracion() {
  const clave = process.env.ADMIN_PASSWORD || '';
  if (!clave) return 'Falta configurar ADMIN_PASSWORD en Vercel.';
  if (clave.length < MIN_LARGO_CLAVE) return 'ADMIN_PASSWORD es demasiado corta (mínimo ' + MIN_LARGO_CLAVE + ' caracteres).';
  return null;
}

function claveCorrecta(intento) {
  if (problemaDeConfiguracion()) return false;
  return igualSeguro(intento || '', process.env.ADMIN_PASSWORD);
}

function crearCookie(req) {
  const vence = Date.now() + DURACION_MS;
  const valor = 'v1.' + vence + '.' + crypto.randomBytes(9).toString('base64url');
  const token = valor + '.' + firmar(valor);
  return nombreCookie(req) + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    Math.floor(DURACION_MS / 1000) + (esLocal(req) ? '' : '; Secure');
}

function borrarCookie(req) {
  return nombreCookie(req) + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + (esLocal(req) ? '' : '; Secure');
}

function leerCookies(req) {
  const salida = {};
  String(req.headers.cookie || '').split(';').forEach(function (parte) {
    const i = parte.indexOf('=');
    if (i > 0) salida[parte.slice(0, i).trim()] = parte.slice(i + 1).trim();
  });
  return salida;
}

function sesionValida(req) {
  if (problemaDeConfiguracion()) return false;
  const token = leerCookies(req)[nombreCookie(req)];
  if (!token) return false;
  const partes = token.split('.');
  if (partes.length !== 4 || partes[0] !== 'v1') return false;
  const valor = partes.slice(0, 3).join('.');
  if (!igualSeguro(firmar(valor), partes[3])) return false;
  return Number(partes[1]) > Date.now();
}

// Las peticiones que cambian algo (entrar/salir) solo se aceptan desde esta misma web
function mismoOrigen(req) {
  const origen = req.headers.origin;
  if (!origen) return true;
  try {
    return new URL(origen).host === req.headers.host;
  } catch (e) {
    return false;
  }
}

function responderJson(res, codigo, obj, extraHeaders) {
  res.statusCode = codigo;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  Object.keys(extraHeaders || {}).forEach(function (k) { res.setHeader(k, extraHeaders[k]); });
  res.end(JSON.stringify(obj));
}

async function leerCuerpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return new Promise(function (resolve) {
    let datos = '';
    req.on('data', function (c) { datos += c; if (datos.length > 10000) req.destroy(); });
    req.on('end', function () {
      try { resolve(JSON.parse(datos || '{}')); } catch (e) { resolve({}); }
    });
    req.on('error', function () { resolve({}); });
  });
}

module.exports = {
  claveCorrecta, crearCookie, borrarCookie, sesionValida, mismoOrigen,
  problemaDeConfiguracion, responderJson, leerCuerpo,
};
