/*
 * Fuentes de datos del panel privado. Cada una devuelve
 *   { ok: true, ... }                       si funcionó
 *   { ok: false, configurar: true, ... }    si falta una variable de entorno
 *   { ok: false, error: '...' }             si el servicio respondió con error
 * para que el panel muestre lo que haya aunque otra fuente falle.
 *
 * Ninguna fuente devuelve datos personales: solo conteos.
 */

const TIEMPO_MAX_MS = 15000;

async function pedir(url, opciones) {
  const control = new AbortController();
  const t = setTimeout(function () { control.abort(); }, TIEMPO_MAX_MS);
  try {
    const r = await fetch(url, Object.assign({ signal: control.signal, redirect: 'follow' }, opciones || {}));
    const texto = await r.text();
    let json = null;
    try { json = JSON.parse(texto); } catch (e) { /* no es JSON */ }
    return { status: r.status, ok: r.ok, json: json, texto: texto.slice(0, 300) };
  } finally {
    clearTimeout(t);
  }
}

function rango(dias) {
  const hasta = new Date();
  const desde = new Date(hasta.getTime() - dias * 24 * 60 * 60 * 1000);
  return { desde: desde, hasta: hasta };
}

/* ---------- 1. Registros (Google Sheets, a través del Apps Script) ---------- */

// El Apps Script del formulario viejo, el que está en la hoja enlazada al Google Form.
// La URL ya es pública (está en registro-config.js); lo secreto es la clave.
const APPS_SCRIPT_POR_DEFECTO =
  'https://script.google.com/macros/s/AKfycbzQNDjkQq3TYbO7KdZ_yFL9IwDFKA8em0ueqPgf7_jm9L2iDPlNAZcOPHqda8AR-XxwSA/exec';

async function registros(dias) {
  const clave = process.env.APPS_SCRIPT_ESTADISTICAS_CLAVE;
  const url = process.env.APPS_SCRIPT_ESTADISTICAS_URL || APPS_SCRIPT_POR_DEFECTO;
  if (!clave) return { ok: false, configurar: true, falta: ['APPS_SCRIPT_ESTADISTICAS_CLAVE'] };
  try {
    const r = await pedir(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion: 'estadisticas', clave: clave, dias: dias }),
    });
    if (!r.json) return { ok: false, error: 'El Apps Script no respondió con datos (HTTP ' + r.status + '). ¿Pegaste el Codigo.gs nuevo y publicaste una nueva versión?' };
    if (!r.json.ok) {
      const e = r.json.error || 'error desconocido';
      if (/clave/.test(e)) return { ok: false, error: 'El Apps Script rechazó la clave (' + e + '). Revisa que APPS_SCRIPT_ESTADISTICAS_CLAVE sea la que generó crearClaveEstadisticas().' };
      if (/faltan datos/.test(e)) return { ok: false, error: 'El Apps Script todavía tiene el código anterior. Pega el Codigo.gs nuevo y publica una nueva versión.' };
      return { ok: false, error: e };
    }
    return Object.assign({ ok: true }, r.json.estadisticas);
  } catch (err) {
    return { ok: false, error: 'No se pudo contactar el Apps Script: ' + (err.name === 'AbortError' ? 'tardó demasiado' : err.message) };
  }
}

/* ---------- 2. Visitas (Vercel Web Analytics) ---------- */

const VERCEL_PROYECTO = process.env.VERCEL_ANALYTICS_PROJECT_ID || 'prj_z2wWLgHTnAjBWogpZTP4CaVKSfqV';
const VERCEL_EQUIPO = process.env.VERCEL_ANALYTICS_TEAM_ID || 'team_TTan5ladSvAIIPmyfPNSmafR';

async function consultaVercel(token, ruta, parametros, by) {
  function armar(formaBy) {
    const q = new URLSearchParams(Object.assign({ projectId: VERCEL_PROYECTO, teamId: VERCEL_EQUIPO }, parametros));
    if (by && by.length) {
      if (formaBy === 'json') q.set('by', JSON.stringify(by));
      else by.forEach(function (b) { q.append('by', b); });
    }
    return 'https://api.vercel.com/v1/query/web-analytics/visits/' + ruta + '?' + q.toString();
  }
  const cabeceras = { headers: { Authorization: 'Bearer ' + token } };
  let r = await pedir(armar('repetido'), cabeceras);
  if (r.status === 400 && by && by.length) r = await pedir(armar('json'), cabeceras);
  if (!r.ok) {
    const msg = r.json && r.json.error && (r.json.error.message || r.json.error.code) || r.texto;
    const e = new Error('Vercel respondió ' + r.status + ': ' + msg);
    e.status = r.status;
    throw e;
  }
  return r.json && r.json.data;
}

async function visitas(dias) {
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  if (!token) return { ok: false, configurar: true, falta: ['VERCEL_ANALYTICS_TOKEN'] };
  const { desde, hasta } = rango(dias);
  const anterior = rango(dias * 2).desde;
  const base = { since: desde.toISOString(), until: hasta.toISOString() };
  try {
    const [porDia, paginas, origenes, paises, dispositivos, previo] = await Promise.all([
      consultaVercel(token, 'aggregate', Object.assign({ limit: '100' }, base), ['day']),
      consultaVercel(token, 'aggregate', Object.assign({ limit: '10' }, base), ['requestPath']),
      consultaVercel(token, 'aggregate', Object.assign({ limit: '10' }, base), ['referrerHostname']),
      consultaVercel(token, 'aggregate', Object.assign({ limit: '10' }, base), ['country']),
      consultaVercel(token, 'aggregate', Object.assign({ limit: '5' }, base), ['deviceType']),
      consultaVercel(token, 'aggregate', { since: anterior.toISOString(), until: desde.toISOString(), limit: '100' }, ['day']),
    ]);
    let total = null;
    try {
      total = await consultaVercel(token, 'count', base);
    } catch (e) { /* si no se puede, se suma por día */ }
    const suma = function (lista, campo) { return (lista || []).reduce(function (a, x) { return a + (x[campo] || 0); }, 0); };
    function lista(datos, campo) {
      return (datos || []).map(function (x) {
        return { nombre: x[campo] || '(directo / desconocido)', visitantes: x.visitors || 0, vistas: x.pageviews || 0 };
      });
    }
    return {
      ok: true,
      dias: dias,
      vistas: total && typeof total.pageviews === 'number' ? total.pageviews : suma(porDia, 'pageviews'),
      visitantes: total && typeof total.visitors === 'number' ? total.visitors : null,
      vistasPeriodoAnterior: suma(previo, 'pageviews'),
      porDia: (porDia || []).map(function (x) { return { fecha: String(x.timestamp).slice(0, 10), visitantes: x.visitors || 0, vistas: x.pageviews || 0 }; }),
      paginas: lista(paginas, 'requestPath'),
      origenes: lista(origenes, 'referrerHostname'),
      paises: lista(paises, 'country'),
      dispositivos: lista(dispositivos, 'deviceType'),
    };
  } catch (err) {
    if (err.status === 401 || err.status === 403) return { ok: false, error: 'Vercel rechazó el token (' + err.message + '). Crea uno nuevo con acceso al equipo del proyecto.' };
    return { ok: false, error: err.name === 'AbortError' ? 'Vercel tardó demasiado en responder' : err.message };
  }
}

/* ---------- 3. Instagram (Graph API) ---------- */

async function instagram(dias) {
  const token = process.env.INSTAGRAM_TOKEN;
  if (!token) return { ok: false, configurar: true, falta: ['INSTAGRAM_TOKEN'] };
  const version = process.env.INSTAGRAM_API_VERSION || 'v23.0';
  // Con "Instagram Login" (token IG...) se usa graph.instagram.com/me.
  // Con "Facebook Login" (token EAA...) hace falta además INSTAGRAM_USER_ID.
  const idUsuario = process.env.INSTAGRAM_USER_ID;
  const raiz = idUsuario
    ? 'https://graph.facebook.com/' + version + '/' + encodeURIComponent(idUsuario)
    : 'https://graph.instagram.com/' + version + '/me';

  async function ig(ruta, parametros) {
    const q = new URLSearchParams(Object.assign({ access_token: token }, parametros));
    const r = await pedir(raiz + ruta + '?' + q.toString());
    if (!r.ok || !r.json || r.json.error) {
      const e = r.json && r.json.error || {};
      const err = new Error(e.message || ('HTTP ' + r.status));
      err.codigo = e.code;
      throw err;
    }
    return r.json;
  }

  const diasIg = Math.min(dias, 30); // Instagram no da más de 30 días por consulta
  const hasta = Math.floor(Date.now() / 1000);
  const desde = hasta - diasIg * 24 * 60 * 60;
  const avisos = [];

  let perfil;
  try {
    perfil = await ig('', { fields: 'username,name,followers_count,follows_count,media_count' });
  } catch (err) {
    if (err.codigo === 190) return { ok: false, error: 'El token de Instagram venció o no es válido. Genera uno nuevo y cámbialo en INSTAGRAM_TOKEN.' };
    return { ok: false, error: 'Instagram: ' + err.message };
  }

  const resultado = {
    ok: true,
    dias: diasIg,
    usuario: perfil.username,
    nombre: perfil.name || '',
    seguidores: perfil.followers_count,
    siguiendo: perfil.follows_count,
    publicaciones: perfil.media_count,
    totales: {},
    alcancePorDia: [],
    seguidoresNuevosPorDia: [],
    recientes: [],
    avisos: avisos,
  };

  const METRICAS = ['reach', 'views', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'shares', 'saves', 'profile_links_taps', 'follows_and_unfollows'];
  const tareas = [
    ig('/insights', { metric: METRICAS.join(','), period: 'day', metric_type: 'total_value', since: desde, until: hasta })
      .then(function (r) {
        (r.data || []).forEach(function (m) {
          resultado.totales[m.name] = m.total_value ? m.total_value.value : null;
          if (m.name === 'follows_and_unfollows' && m.total_value && m.total_value.breakdowns) {
            // A veces viene desglosado en seguir / dejar de seguir
            (m.total_value.breakdowns[0] && m.total_value.breakdowns[0].results || []).forEach(function (x) {
              resultado.totales[String(x.dimension_values && x.dimension_values[0]).toLowerCase()] = x.value;
            });
          }
        });
      })
      .catch(function (err) {
        // Si alguna métrica no existe en esta versión, se piden de a una
        return Promise.all(METRICAS.map(function (m) {
          return ig('/insights', { metric: m, period: 'day', metric_type: 'total_value', since: desde, until: hasta })
            .then(function (r) { const d = (r.data || [])[0]; resultado.totales[m] = d && d.total_value ? d.total_value.value : null; })
            .catch(function () { /* métrica no disponible */ });
        })).then(function () {
          if (!Object.keys(resultado.totales).length) avisos.push('No se pudieron leer las estadísticas de la cuenta: ' + err.message);
        });
      }),
    ig('/insights', { metric: 'reach', period: 'day', since: desde, until: hasta })
      .then(function (r) {
        const d = (r.data || [])[0];
        resultado.alcancePorDia = (d && d.values || []).map(function (v) { return { fecha: String(v.end_time).slice(0, 10), valor: v.value }; });
      })
      .catch(function () { /* algunas cuentas no tienen la serie diaria */ }),
    ig('/insights', { metric: 'follower_count', period: 'day', since: desde, until: hasta })
      .then(function (r) {
        const d = (r.data || [])[0];
        resultado.seguidoresNuevosPorDia = (d && d.values || []).map(function (v) { return { fecha: String(v.end_time).slice(0, 10), valor: v.value }; });
      })
      .catch(function () { /* solo cuentas con 100+ seguidores */ }),
    ig('/media', { fields: 'caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count', limit: '12' })
      .then(function (r) {
        resultado.recientes = (r.data || []).map(function (m) {
          return {
            texto: String(m.caption || '').split('\n')[0].slice(0, 90),
            tipo: m.media_product_type === 'REELS' ? 'Reel' : m.media_type === 'CAROUSEL_ALBUM' ? 'Carrusel' : m.media_type === 'VIDEO' ? 'Video' : 'Foto',
            enlace: m.permalink,
            imagen: m.thumbnail_url || (m.media_type === 'VIDEO' ? '' : m.media_url) || '',
            fecha: m.timestamp,
            meGusta: m.like_count,
            comentarios: m.comments_count,
          };
        });
      })
      .catch(function (err) { avisos.push('No se pudieron leer las publicaciones: ' + err.message); }),
  ];
  await Promise.all(tareas);
  return resultado;
}

module.exports = { registros, visitas, instagram };
