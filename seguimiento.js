/* Fundación Unitrans — Mi Seguimiento Hormonal, Recordatorios Médicos y Diario (Local-First)
 *
 * Privacidad y arquitectura:
 * - Inicio de sesión con el mismo mecanismo verificado de Unitrans (correo + últimos 4 dígitos
 *   del teléfono contra UNITRANS_REGISTRO.appsScriptUrls).
 * - Cero datos personales en almacenamiento: solo se guarda un identificador SHA-256 no reversible
 *   (uid) para aislar el perfil local en IndexedDB (con respaldo en localStorage).
 * - Los datos de hormonas, citas médicas y diario nunca salen del dispositivo, salvo cuando
 *   la persona exporta voluntariamente un respaldo cifrado (AES-GCM 256 + PBKDF2) o imprime
 *   su resumen clínico en PDF.
 */
(function () {
  'use strict';

  var root = document.getElementById('seguimiento-app');
  if (!root) return;

  var REG_KEY = 'unitrans-registro';
  var LS_PREFIX = 'unitrans-seg-profile-';
  var DB_NAME = 'unitrans-app-db';
  var DB_STORE = 'profiles';

  var PRESETS = {
    'mtf-valerato': {
      nombre: 'Valerato de Estradiol 5 mg (Metzi / Mesigyna)',
      frecuenciaDias: 15,
      grupo: 'MTF',
      via: 'Intramuscular',
      sugerenciaBloqueador: 'Espironolactona (25 mg – 100 mg diarios, según indicación)'
    },
    'mtf-cipionato': {
      nombre: 'Cipionato de Estradiol 5 mg',
      frecuenciaDias: 15,
      grupo: 'MTF',
      via: 'Intramuscular',
      sugerenciaBloqueador: 'Espironolactona (25 mg – 100 mg diarios, según indicación)'
    },
    'ftm-enantato': {
      nombre: 'Enantato de Testosterona 250 mg (Enanbolic)',
      frecuenciaDias: 21,
      grupo: 'FTM',
      via: 'Intramuscular',
      sugerenciaBloqueador: ''
    },
    'ftm-undecanoato': {
      nombre: 'Undecanoato de Testosterona 1000 mg / 4 ml (Testobolic)',
      frecuenciaDias: 84,
      grupo: 'FTM',
      via: 'Intramuscular (cada 60–90 días)',
      sugerenciaBloqueador: ''
    },
    'custom': {
      nombre: '',
      frecuenciaDias: 14,
      grupo: 'Personalizado',
      via: 'Según récipe médico',
      sugerenciaBloqueador: ''
    }
  };

  var CATEGORIAS_CITA = {
    'psicologia': 'Psicología (aval WPATH)',
    'ginecologia': 'Ginecología / Salud sexual y reproductiva',
    'endocrinologia': 'Endocrinología / Terapia hormonal',
    'laboratorio': 'Laboratorios y serologías',
    'cirugia': 'Cirugía / Anestesiología',
    'fisioterapia': 'Fisioterapia y rehabilitación',
    'asesoria': 'Asesoría personalizada (David Pinto)',
    'otra': 'Otra atención médica'
  };

  var ANIMOS = {
    'en-paz': 'En paz',
    'con-animo': 'Con ánimo',
    'orgullosx': 'Orgullosx',
    'sensible': 'Sensible',
    'cansadx': 'Con cansancio',
    'con-dudas': 'Con dudas / ansiedad'
  };

  var state = {
    uid: null,
    profile: null,
    activeTab: 'hormonas',
    preciosData: null,
    fuentesData: null,
    preciosFiltro: 'auto'
  };

  var REGIMEN_PRODUCTOS = {
    'mtf-valerato': ['metzi', 'mesigyna', 'espironolactona'],
    'mtf-cipionato': ['metzi', 'mesigyna', 'espironolactona'],
    'ftm-enantato': ['enanbolic'],
    'ftm-undecanoato': ['testobolic']
  };

  var IMAGENES_HORMONAS = {
    metzi: 'https://woooth.stripocdn.email/content/guids/CABINET_3935b96dc28b17f539e4487267e9972f4f26c60d965d8f13517356951e308922/images/innovahealthsuppliesmetziinyectablemensual4.jpg',
    mesigyna: 'https://woooth.stripocdn.email/content/guids/CABINET_3935b96dc28b17f539e4487267e9972f4f26c60d965d8f13517356951e308922/images/42481.jpg',
    espironolactona: 'https://woooth.stripocdn.email/content/guids/CABINET_3935b96dc28b17f539e4487267e9972f4f26c60d965d8f13517356951e308922/images/unnamed.jpg',
    enanbolic: 'https://woooth.stripocdn.email/content/guids/CABINET_3935b96dc28b17f539e4487267e9972f4f26c60d965d8f13517356951e308922/images/enanbolic10amp250mgenantatodetestosterona250mg.jpg',
    testobolic: 'https://woooth.stripocdn.email/content/guids/CABINET_3935b96dc28b17f539e4487267e9972f4f26c60d965d8f13517356951e308922/images/57841.jpg'
  };

  var PRESET_IMAGEN = {
    'mtf-valerato': IMAGENES_HORMONAS.metzi,
    'mtf-cipionato': IMAGENES_HORMONAS.mesigyna,
    'ftm-enantato': IMAGENES_HORMONAS.enanbolic,
    'ftm-undecanoato': IMAGENES_HORMONAS.testobolic
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Utilidades de fecha y formato ---------- */
  var hoyIso = function () {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };

  var parseIsoLocal = function (iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    var p = iso.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 9, 0, 0, 0);
  };

  var addDaysIso = function (iso, days) {
    var d = parseIsoLocal(iso);
    if (!d) return '';
    d.setDate(d.getDate() + Number(days || 0));
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };

  var diffDays = function (fromIso, toIso) {
    var a = parseIsoLocal(fromIso);
    var b = parseIsoLocal(toIso);
    if (!a || !b) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  };

  var formatFecha = function (iso) {
    var d = parseIsoLocal(iso);
    if (!d) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-VE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(d);
  };

  var formatFechaLarga = function (iso) {
    var d = parseIsoLocal(iso);
    if (!d) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-VE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d);
  };

  var uidAleatorio = function () {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  };

  var esCorreoValido = function (v) {
    return typeof v === 'string' && v.length >= 5 && v.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v);
  };

  var sha256Hex = function (texto) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      var data = new TextEncoder().encode(texto);
      return crypto.subtle.digest('SHA-256', data).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('').slice(0, 24);
      });
    }
    // Respaldo determinístico sin PII para navegadores sin SubtleCrypto
    var h = 5381;
    for (var i = 0; i < texto.length; i++) {
      h = ((h << 5) + h) ^ texto.charCodeAt(i);
    }
    return Promise.resolve('u' + (h >>> 0).toString(16));
  };

  /* ---------- Sesión Unitrans ---------- */
  var leerSesion = function () {
    try {
      var raw = localStorage.getItem(REG_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : { v: 1 };
    } catch (e) {
      return null;
    }
  };

  var guardarSesion = function (uid) {
    try {
      localStorage.setItem(REG_KEY, JSON.stringify({
        v: 2,
        fecha: new Date().toISOString(),
        uid: uid
      }));
    } catch (e) { /* modo privado */ }
    document.documentElement.classList.remove('reg-locked');
    window.dispatchEvent(new CustomEvent('unitrans:auth-changed'));
  };

  var cerrarSesion = function () {
    try { localStorage.removeItem(REG_KEY); } catch (e) { /* modo privado */ }
    state.uid = null;
    state.profile = null;
    var cfg = window.UNITRANS_REGISTRO;
    if (cfg && cfg.activo) document.documentElement.classList.add('reg-locked');
    window.dispatchEvent(new CustomEvent('unitrans:auth-changed'));
    renderAppState();
  };

  /* ---------- Perfil vacío por defecto ---------- */
  var crearPerfilVacio = function (uid) {
    return {
      v: 1,
      uid: uid,
      updatedAt: new Date().toISOString(),
      identidadRuta: '', // 'mtf' | 'ftm' | 'nb'
      regimen: {
        preset: '',
        nombre: '',
        frecuenciaDias: 21,
        ultimaDosis: '',
        inicioTrh: '',
        bloqueador: '',
        diasCompraAntes: 5
      },
      dosisHistorial: [],
      citas: [],
      diario: [],
      preferencias: {
        notificacionesActivas: false,
        notifDiario: true,
        horaDiario: '20:00',
        notifCompra: true,
        notifDosis: true,
        ultimoAvisoIso: '',
        ultimoAvisoDiario: '',
        ultimoAvisoCompra: '',
        ultimoAvisoDosis: ''
      }
    };
  };

  /* ---------- Almacenamiento Local-First (IndexedDB + fallback localStorage) ---------- */
  var abrirDb = function () {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('no-idb'));
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains(DB_STORE)) {
            db.createObjectStore(DB_STORE, { keyPath: 'uid' });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('idb-error')); };
      } catch (err) {
        reject(err);
      }
    });
  };

  var cargarPerfil = function (uid) {
    return abrirDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly');
        var store = tx.objectStore(DB_STORE);
        var req = store.get(uid);
        req.onsuccess = function () {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = function () {
          db.close();
          reject(req.error);
        };
      });
    }).catch(function () {
      try {
        var raw = localStorage.getItem(LS_PREFIX + uid);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }).then(function (data) {
      var base = crearPerfilVacio(uid);
      if (!data || typeof data !== 'object') return base;
      return {
        v: 1,
        uid: uid,
        updatedAt: data.updatedAt || base.updatedAt,
        identidadRuta: data.identidadRuta || '',
        regimen: Object.assign(base.regimen, data.regimen || {}),
        dosisHistorial: Array.isArray(data.dosisHistorial) ? data.dosisHistorial : [],
        citas: Array.isArray(data.citas) ? data.citas : [],
        diario: Array.isArray(data.diario) ? data.diario : [],
        preferencias: Object.assign(base.preferencias, data.preferencias || {})
      };
    });
  };

  var guardarPerfil = function (profile) {
    profile.updatedAt = new Date().toISOString();
    try { localStorage.setItem(LS_PREFIX + profile.uid, JSON.stringify(profile)); } catch (e) { /* cuota o privado */ }
    return abrirDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(profile);
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    }).catch(function () { /* ya quedó respaldo en localStorage */ });
  };

  var borrarPerfil = function (uid) {
    try { localStorage.removeItem(LS_PREFIX + uid); } catch (e) { /* ok */ }
    return abrirDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(uid);
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = function () { db.close(); resolve(); };
      });
    }).catch(function () { /* ok */ });
  };

  /* ---------- Cálculos clínicos (WPATH SOC-8) ---------- */
  var calcularEstadoHormonal = function (regimen, citas) {
    if (!regimen || !regimen.ultimaDosis || !regimen.frecuenciaDias) return null;
    var hoy = hoyIso();
    var freq = Math.max(1, Math.min(365, Number(regimen.frecuenciaDias) || 21));
    var proximaDosis = addDaysIso(regimen.ultimaDosis, freq);
    var diasRestantes = diffDays(hoy, proximaDosis);
    var diasTranscurridos = Math.max(0, diffDays(regimen.ultimaDosis, hoy) || 0);
    var progreso = Math.max(0, Math.min(100, Math.round((diasTranscurridos / freq) * 100)));

    // Controles WPATH SOC-8: cada 90 días durante el 1er año; cada 180 días a partir del 2do año
    var baseControl = regimen.inicioTrh || regimen.ultimaDosis;
    var diasEnTrh = Math.max(0, diffDays(baseControl, hoy) || 0);
    var primerAnio = diasEnTrh < 365;
    var intervaloControl = primerAnio ? 90 : 180;

    // Si ya registró un control endocrinológico completado, calculamos desde ese último control
    var ultimoControl = null;
    (citas || []).forEach(function (c) {
      if (c.categoria === 'endocrinologia' && c.completada && c.fecha) {
        if (!ultimoControl || c.fecha > ultimoControl) ultimoControl = c.fecha;
      }
    });

    var fechaAncla = ultimoControl || baseControl;
    var proximoControl = addDaysIso(fechaAncla, intervaloControl);
    // Avanzar al siguiente hito futuro si el ancla es antigua y no hay citas registradas
    var guard = 0;
    while (proximoControl && diffDays(hoy, proximoControl) < -30 && guard < 40) {
      proximoControl = addDaysIso(proximoControl, intervaloControl);
      guard++;
    }
    var diasControl = diffDays(hoy, proximoControl);
    var diasCompraAntes = Math.max(1, Math.min(30, Number(regimen.diasCompraAntes) || 5));
    var fechaCompra = addDaysIso(proximaDosis, -diasCompraAntes);
    var diasParaCompra = diffDays(hoy, fechaCompra);

    return {
      freq: freq,
      proximaDosis: proximaDosis,
      diasRestantes: diasRestantes,
      progreso: progreso,
      primerAnio: primerAnio,
      intervaloControl: intervaloControl,
      proximoControl: proximoControl,
      diasControl: diasControl,
      diasCompraAntes: diasCompraAntes,
      fechaCompra: fechaCompra,
      diasParaCompra: diasParaCompra
    };
  };

  /* ---------- Cálculos de rachas amigables (Hormonas + ¿Cómo te sientes hoy?) ---------- */
  var calcularRachaHormonas = function (regimen, historial) {
    var freq = Math.max(1, Math.min(365, Number(regimen && regimen.frecuenciaDias) || 21));
    var tolerancia = 3; // ventana amigable de ±3 días sin penalizar
    var fechasMap = {};
    (historial || []).forEach(function (d) {
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) fechasMap[d.fecha] = true;
    });
    if (regimen && /^\d{4}-\d{2}-\d{2}$/.test(regimen.ultimaDosis || '')) {
      fechasMap[regimen.ultimaDosis] = true;
    }
    var fechas = Object.keys(fechasMap).sort();
    if (!fechas.length) {
      return { actual: 0, mejor: 0, total: 0, alDia: false };
    }

    var mejor = 1;
    var corrida = 1;
    for (var i = 1; i < fechas.length; i++) {
      var gap = diffDays(fechas[i - 1], fechas[i]);
      if (gap !== null && gap <= freq + tolerancia) {
        corrida += 1;
      } else {
        corrida = 1;
      }
      if (corrida > mejor) mejor = corrida;
    }

    var hoy = hoyIso();
    var ultima = fechas[fechas.length - 1];
    var desdeUltima = diffDays(ultima, hoy);
    var alDia = desdeUltima !== null && desdeUltima <= freq + tolerancia;
    var actual = alDia ? corrida : 0;

    return {
      actual: actual,
      mejor: mejor,
      total: fechas.length,
      alDia: alDia
    };
  };

  var calcularRachaDiario = function (diario) {
    var fechasMap = {};
    (diario || []).forEach(function (e) {
      if (e && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) fechasMap[e.fecha] = true;
    });
    var fechas = Object.keys(fechasMap).sort();
    var hoy = hoyIso();
    var ayer = addDaysIso(hoy, -1);
    var hoyRegistrado = !!fechasMap[hoy];

    var mejor = 0;
    var corrida = 0;
    for (var i = 0; i < fechas.length; i++) {
      if (i === 0) {
        corrida = 1;
      } else {
        var gap = diffDays(fechas[i - 1], fechas[i]);
        corrida = gap === 1 ? corrida + 1 : 1;
      }
      if (corrida > mejor) mejor = corrida;
    }

    var actual = 0;
    var cursor = hoyRegistrado ? hoy : (fechasMap[ayer] ? ayer : '');
    while (cursor && fechasMap[cursor]) {
      actual += 1;
      cursor = addDaysIso(cursor, -1);
    }

    var letrasDia = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    var semana = [];
    for (var offset = -6; offset <= 0; offset++) {
      var iso = addDaysIso(hoy, offset);
      var dt = parseIsoLocal(iso);
      semana.push({
        iso: iso,
        letra: dt ? letrasDia[dt.getDay()] : '·',
        done: !!fechasMap[iso],
        isToday: offset === 0
      });
    }

    return {
      actual: actual,
      mejor: mejor,
      totalDias: fechas.length,
      hoyRegistrado: hoyRegistrado,
      semana: semana
    };
  };

  /* ---------- Generador de archivos de calendario (.ics) ---------- */
  var escaparIcs = function (texto) {
    return String(texto || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  };

  var formatIcsDate = function (iso, hora) {
    var d = String(iso || '').replace(/-/g, '');
    if (hora && /^\d{2}:\d{2}$/.test(hora)) {
      return d + 'T' + hora.replace(':', '') + '00';
    }
    return d + 'T090000';
  };

  var descargarArchivo = function (nombre, contenido, tipo) {
    var blob = new Blob([contenido], { type: tipo || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  };

  var construirVeventIcs = function (opts, stamp) {
    var dtStart = formatIcsDate(opts.fecha, opts.hora || '09:00');
    var dEnd = parseIsoLocal(opts.fecha);
    var hParts = (opts.hora || '09:00').split(':').map(Number);
    var durMin = Number(opts.duracionMin) || 30;
    if (dEnd) {
      dEnd.setHours(hParts[0] || 9, (hParts[1] || 0) + durMin, 0, 0);
    }
    var dtEnd = dEnd
      ? dEnd.getFullYear() +
        String(dEnd.getMonth() + 1).padStart(2, '0') +
        String(dEnd.getDate()).padStart(2, '0') + 'T' +
        String(dEnd.getHours()).padStart(2, '0') +
        String(dEnd.getMinutes()).padStart(2, '0') + '00'
      : dtStart;

    var ev = [
      'BEGIN:VEVENT',
      'UID:' + uidAleatorio() + '@fundacionunitrans.vercel.app',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=America/Caracas:' + dtStart,
      'DTEND;TZID=America/Caracas:' + dtEnd,
      'SUMMARY:' + escaparIcs(opts.titulo),
      'DESCRIPTION:' + escaparIcs(opts.descripcion || 'Recordatorio personal creado en Unitrans App.')
    ];

    if (opts.rrule) ev.push('RRULE:' + opts.rrule);

    var alarmas = Array.isArray(opts.alarmas) && opts.alarmas.length
      ? opts.alarmas
      : [
          { trigger: '-P1D', desc: 'Mañana: ' + opts.titulo },
          { trigger: '-PT2H', desc: opts.titulo }
        ];

    alarmas.forEach(function (al) {
      ev.push(
        'BEGIN:VALARM',
        'TRIGGER:' + al.trigger,
        'ACTION:DISPLAY',
        'DESCRIPTION:' + escaparIcs(al.desc || opts.titulo),
        'END:VALARM'
      );
    });
    ev.push('END:VEVENT');
    return ev;
  };

  var exportarCalendarioIcs = function (eventos, archivo) {
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Fundacion Unitrans//Unitrans App//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];
    (eventos || []).forEach(function (ev) {
      lines = lines.concat(construirVeventIcs(ev, stamp));
    });
    lines.push('END:VCALENDAR');
    descargarArchivo(archivo || 'recordatorio-unitrans.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8');
  };

  var exportarEventoIcs = function (opts) {
    exportarCalendarioIcs([opts], opts.archivo || 'recordatorio-unitrans.ics');
  };

  var exportarAlarmaDiarioIcs = function () {
    var hora = (state.profile && state.profile.preferencias && state.profile.preferencias.horaDiario) || '20:00';
    exportarCalendarioIcs([
      {
        fecha: hoyIso(),
        hora: hora,
        duracionMin: 10,
        titulo: '¿Cómo te sientes hoy? · Unitrans App',
        descripcion: 'Tómate 30 segundos para registrar tu ánimo, energía y mantener tu racha diaria en https://fundacionunitrans.vercel.app/app.html#diario',
        rrule: 'FREQ=DAILY',
        alarmas: [{ trigger: 'PT0M', desc: '¿Cómo te sientes hoy? Abre Unitrans App para tu registro diario.' }]
      }
    ], 'recordatorio-diario-unitrans.ics');
  };

  /* ---------- Notificaciones locales del navegador / PWA ---------- */
  var lanzarNotificacion = function (titulo, cuerpo, opts) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var o = opts || {};
    var targetUrl = o.url || '/app.html';
    var tag = o.tag || 'unitrans-recordatorio';
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg && reg.showNotification) {
          reg.showNotification(titulo, {
            body: cuerpo,
            icon: '/assets/icons/icon-192.png',
            badge: '/assets/icons/icon-192.png',
            tag: tag,
            data: { url: targetUrl }
          });
        } else {
          new Notification(titulo, { body: cuerpo, icon: '/assets/icons/icon-192.png', tag: tag });
        }
      }).catch(function () {
        try { new Notification(titulo, { body: cuerpo }); } catch (e) { /* ok */ }
      });
    } else {
      try { new Notification(titulo, { body: cuerpo }); } catch (e) { /* ok */ }
    }
  };

  var yaPasoHora = function (horaStr) {
    var parts = String(horaStr || '20:00').split(':').map(Number);
    var now = new Date();
    var ahoraMin = now.getHours() * 60 + now.getMinutes();
    var objetivoMin = (parts[0] || 20) * 60 + (parts[1] || 0);
    return ahoraMin >= objetivoMin;
  };

  var verificarAlertasYNotificaciones = function () {
    var box = $('seg-alertas');
    if (!box || !state.profile) return;
    box.textContent = '';

    var alertas = [];
    var hoy = hoyIso();
    var prefs = state.profile.preferencias || {};
    var est = calcularEstadoHormonal(state.profile.regimen, state.profile.citas);
    var rachaDiario = calcularRachaDiario(state.profile.diario);
    var medNombre = state.profile.regimen.nombre || 'tu hormona';

    var avisoDosis = null;
    var avisoCompra = null;
    var avisoDiario = null;

    if (est) {
      if (est.diasRestantes === 0) {
        avisoDosis = '¡Hoy toca tu dosis de ' + medNombre + '! Tómate tu tiempo con calma y regístrala para sumar a tu racha.';
        alertas.push({ tipo: 'hoy', texto: avisoDosis });
      } else if (est.diasRestantes === 1) {
        avisoDosis = 'Mañana toca tu próxima aplicación de ' + medNombre + ' (' + formatFecha(est.proximaDosis) + '). Ten todo listo con tranquilidad.';
        alertas.push({ tipo: 'pronto', texto: avisoDosis });
      } else if (est.diasRestantes < 0) {
        avisoDosis = 'Tu dosis prevista fue el ' + formatFecha(est.proximaDosis) + ' (hace ' + Math.abs(est.diasRestantes) + ' días). Si ya te la aplicaste, regístrala hoy.';
        alertas.push({ tipo: 'pendiente', texto: avisoDosis });
      } else if (est.diasRestantes <= est.diasCompraAntes) {
        avisoCompra = 'Recuerda comprar tu hormona: en ' + est.diasRestantes + ' días (' + formatFecha(est.proximaDosis) + ') toca tu próxima aplicación de ' + medNombre + '.';
        alertas.push({ tipo: 'pronto', texto: avisoCompra });
      }

      if (est.diasControl !== null && est.diasControl <= 14 && est.diasControl >= -30) {
        alertas.push({
          tipo: 'control',
          texto: 'Tu próximo control médico WPATH está cerca (' + formatFecha(est.proximoControl) + '). Recuerda coordinar tus laboratorios.'
        });
      }
    }

    if (!rachaDiario.hoyRegistrado && prefs.notifDiario !== false) {
      avisoDiario = rachaDiario.actual > 0
        ? '¿Cómo te sientes hoy? Registra tu día en 30 segundos y sigue sumando tu racha de ' + rachaDiario.actual + ' días.'
        : '¿Cómo te sientes hoy? Dedícate 30 segundos en "Mi diario" para empezar tu racha de autocuidado.';
      if (yaPasoHora(prefs.horaDiario || '20:00')) {
        alertas.push({ tipo: 'pronto', texto: avisoDiario });
      }
    }

    (state.profile.citas || []).forEach(function (c) {
      if (c.completada || !c.fecha) return;
      var d = diffDays(hoy, c.fecha);
      if (d === 0) {
        alertas.push({ tipo: 'hoy', texto: 'Hoy tienes cita: ' + c.titulo + (c.hora ? ' a las ' + c.hora : '') + '.' });
      } else if (d === 1) {
        alertas.push({ tipo: 'pronto', texto: 'Mañana tienes cita: ' + c.titulo + (c.hora ? ' a las ' + c.hora : '') + '.' });
      }
    });

    if (!alertas.length) {
      box.hidden = true;
    } else {
      box.hidden = false;
      alertas.forEach(function (a) {
        var p = document.createElement('p');
        p.className = 'seg-alerta seg-alerta--' + a.tipo;
        p.textContent = a.texto;
        box.appendChild(p);
      });
    }

    // Disparar notificaciones locales en el teléfono (máx. 1 vez al día por tipo)
    if (
      prefs.notificacionesActivas &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      var cambioPrefs = false;
      if (avisoDosis && prefs.notifDosis !== false && prefs.ultimoAvisoDosis !== hoy) {
        lanzarNotificacion('Unitrans App · Tu hormona', avisoDosis, {
          tag: 'unitrans-dosis',
          url: '/app.html#hormonas'
        });
        prefs.ultimoAvisoDosis = hoy;
        cambioPrefs = true;
      }
      if (avisoCompra && prefs.notifCompra !== false && prefs.ultimoAvisoCompra !== hoy) {
        lanzarNotificacion('Unitrans App · Comprar hormona', avisoCompra, {
          tag: 'unitrans-compra',
          url: '/app.html#hormonas'
        });
        prefs.ultimoAvisoCompra = hoy;
        cambioPrefs = true;
      }
      if (avisoDiario && prefs.notifDiario !== false && yaPasoHora(prefs.horaDiario || '20:00') && prefs.ultimoAvisoDiario !== hoy) {
        lanzarNotificacion('Unitrans App · ¿Cómo te sientes hoy?', avisoDiario, {
          tag: 'unitrans-diario',
          url: '/app.html#diario'
        });
        prefs.ultimoAvisoDiario = hoy;
        cambioPrefs = true;
      }
      if (cambioPrefs) {
        state.profile.preferencias = prefs;
        guardarPerfil(state.profile);
      }
    }
  };

  /* ---------- Cifrado AES-GCM + PBKDF2 para respaldo JSON ---------- */
  var toBase64 = function (bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  };

  var fromBase64 = function (b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  var derivarClave = function (claveTexto, salt) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(claveTexto), 'PBKDF2', false, ['deriveKey'])
      .then(function (keyMat) {
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' },
          keyMat,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      });
  };

  var cifrarPerfil = function (perfil, claveTexto) {
    if (!window.crypto || !crypto.subtle) {
      return Promise.reject(new Error('Tu navegador no admite cifrado Web Crypto en este contexto (requiere HTTPS).'));
    }
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var payload = new TextEncoder().encode(JSON.stringify({
      identidadRuta: perfil.identidadRuta || '',
      regimen: perfil.regimen,
      dosisHistorial: perfil.dosisHistorial,
      citas: perfil.citas,
      diario: perfil.diario,
      preferencias: perfil.preferencias
    }));
    return derivarClave(claveTexto, salt).then(function (key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, payload);
    }).then(function (cipherBuf) {
      return JSON.stringify({
        formato: 'unitrans-backup-cifrado',
        version: 1,
        algoritmo: 'AES-GCM-256-PBKDF2',
        creado: new Date().toISOString(),
        salt: toBase64(salt),
        iv: toBase64(iv),
        datos: toBase64(new Uint8Array(cipherBuf))
      }, null, 2);
    });
  };

  var descifrarPerfil = function (jsonTexto, claveTexto) {
    if (!window.crypto || !crypto.subtle) {
      return Promise.reject(new Error('Tu navegador no admite descifrado Web Crypto en este contexto.'));
    }
    var obj;
    try { obj = JSON.parse(jsonTexto); } catch (e) { return Promise.reject(new Error('El archivo no es un respaldo válido.')); }
    if (!obj || obj.formato !== 'unitrans-backup-cifrado' || !obj.salt || !obj.iv || !obj.datos) {
      return Promise.reject(new Error('Formato de respaldo no reconocido.'));
    }
    var salt = fromBase64(obj.salt);
    var iv = fromBase64(obj.iv);
    var datos = fromBase64(obj.datos);
    return derivarClave(claveTexto, salt).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, datos);
    }).then(function (plainBuf) {
      return JSON.parse(new TextDecoder().decode(plainBuf));
    }).catch(function () {
      throw new Error('Contraseña incorrecta o archivo dañado.');
    });
  };

  var formatNum = function (v) {
    return new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  };

  /* ---------- Precios actualizados de hormonas (data/precios.json + data/fuentes.json) ---------- */
  var cargarPreciosHormonas = function () {
    if (!window.fetch) return Promise.resolve();
    return Promise.all([
      fetch('data/precios.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('data/fuentes.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      state.preciosData = res[0];
      state.fuentesData = res[1];
      renderPreciosHormonas();
    });
  };

  var resolverIdentidadRuta = function () {
    if (!state.profile) return '';
    if (state.profile.identidadRuta) return state.profile.identidadRuta;
    var preset = state.profile.regimen && state.profile.regimen.preset;
    if (preset === 'mtf-valerato' || preset === 'mtf-cipionato') return 'mtf';
    if (preset === 'ftm-enantato' || preset === 'ftm-undecanoato') return 'ftm';
    return '';
  };

  var renderIdentidadUI = function () {
    var ruta = resolverIdentidadRuta();
    root.querySelectorAll('[data-seg-identidad]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-seg-identidad') === ruta));
    });

    // Sincronizar también el selector de ruta en el formulario de Asesoría
    var asRuta = $('as-ruta');
    if (asRuta && ruta) {
      if (ruta === 'ftm') asRuta.value = 'FTM';
      else if (ruta === 'mtf') asRuta.value = 'MTF';
      else if (ruta === 'nb') asRuta.value = 'No binario';
    }
  };

  var renderPreciosHormonas = function () {
    var box = $('seg-precios-lista');
    var tasaEl = $('seg-precios-tasa');
    var notaEl = $('seg-precios-perfil-nota');
    if (!box) return;

    var precios = state.preciosData;
    var fuentes = state.fuentesData;
    if (!precios || !fuentes || !Array.isArray(fuentes.productos)) {
      box.textContent = '';
      var pErr = document.createElement('p');
      pErr.className = 'small muted';
      pErr.textContent = 'Conéctate a internet para consultar los precios actualizados con la tasa oficial del BCV.';
      box.appendChild(pErr);
      return;
    }

    if (tasaEl && precios.tasa && Number.isFinite(precios.tasa.usd)) {
      tasaEl.textContent = 'Tasa BCV: Bs ' + formatNum(precios.tasa.usd) + ' / USD' +
        (Number.isFinite(precios.tasa.eur) ? ' · Bs ' + formatNum(precios.tasa.eur) + ' / EUR' : '') +
        (precios.actualizado ? ' · Actualizado ' + formatFecha(precios.actualizado.slice(0, 10)) : '');
      tasaEl.hidden = false;
    }

    var identidad = resolverIdentidadRuta();
    if (!identidad) {
      if (notaEl) notaEl.textContent = 'Elige tu perfil arriba (Mujer trans MTF, Hombre trans FTM o Persona no binaria) para mostrarte exactamente los precios de tus hormonas.';
      box.textContent = '';
      var pSel = document.createElement('p');
      pSel.className = 'small muted';
      pSel.textContent = 'Selecciona tu perfil (MTF, FTM o No binario) para ver los medicamentos y precios actualizados que corresponden a tu camino.';
      box.appendChild(pSel);
      return;
    }

    var productos = fuentes.productos.filter(function (prod) {
      if (identidad === 'mtf') return prod.grupo === 'fem';
      if (identidad === 'ftm') return prod.grupo === 'masc';
      // Persona no binaria ve ambas opciones (MTF y FTM)
      return true;
    });

    if (notaEl) {
      if (identidad === 'mtf') notaEl.textContent = 'Precios personalizados para tu perfil: solo hormonas MTF (Valerato de Estradiol / Espironolactona).';
      else if (identidad === 'ftm') notaEl.textContent = 'Precios personalizados para tu perfil: solo hormonas FTM (Enantato y Undecanoato de Testosterona).';
      else notaEl.textContent = 'Precios personalizados para tu perfil no binario: ves todas las opciones disponibles (MTF y FTM).';
    }

    box.textContent = '';
    productos.forEach(function (prod) {
      var prodPrecios = (precios.productos && precios.productos[prod.id]) || {};
      var wrap = document.createElement('div');
      wrap.className = 'seg-price-group';

      var head = document.createElement('div');
      head.className = 'seg-price-group__head';
      var prodInfo = document.createElement('div');
      prodInfo.className = 'seg-price-product';
      if (IMAGENES_HORMONAS[prod.id]) {
        var img = document.createElement('img');
        img.className = 'seg-price-img';
        img.src = IMAGENES_HORMONAS[prod.id];
        img.alt = '';
        img.width = 56;
        img.height = 56;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', function () { img.remove(); });
        prodInfo.appendChild(img);
      }
      var textWrap = document.createElement('div');
      var title = document.createElement('strong');
      title.textContent = prod.nombre;
      var pres = document.createElement('span');
      pres.className = 'small muted';
      pres.textContent = prod.presentacion || '';
      textWrap.appendChild(title);
      textWrap.appendChild(pres);
      prodInfo.appendChild(textWrap);
      head.appendChild(prodInfo);
      wrap.appendChild(head);

      var ul = document.createElement('ul');
      ul.className = 'seg-price-rows';

      (prod.tiendas || []).forEach(function (tienda) {
        var info = prodPrecios[tienda.id] || {};
        var li = document.createElement('li');
        li.className = 'seg-price-row';

        var left = document.createElement('div');
        if (tienda.url) {
          var a = document.createElement('a');
          a.href = tienda.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = tienda.nombre;
          left.appendChild(a);
        } else {
          var s = document.createElement('span');
          s.textContent = tienda.nombre;
          left.appendChild(s);
        }

        var right = document.createElement('div');
        right.className = 'seg-price-val';

        var mainVal = document.createElement('strong');
        if (info.moneda_origen === 'EUR' && Number.isFinite(info.precio_origen)) {
          mainVal.textContent = '€' + formatNum(info.precio_origen);
        } else if (Number.isFinite(info.usd)) {
          mainVal.textContent = (info.moneda_origen === 'VES' ? '≈ $' : '$') + formatNum(info.usd);
        } else if (Number.isFinite(tienda.referencia_usd)) {
          mainVal.textContent = '$' + formatNum(tienda.referencia_usd);
        } else if (Number.isFinite(tienda.referencia)) {
          mainVal.textContent = (tienda.moneda === 'EUR' ? '€' : '$') + formatNum(tienda.referencia);
        }
        if (info.estado === 'desactualizado') mainVal.textContent += ' *';
        right.appendChild(mainVal);

        if (Number.isFinite(info.bs) && info.bs > 0) {
          var bsEl = document.createElement('span');
          bsEl.className = 'small muted';
          bsEl.textContent = (info.moneda_origen === 'VES' ? '' : '≈ ') + 'Bs ' + formatNum(info.bs) +
            (tienda.unidad ? ' ' + tienda.unidad : '');
          right.appendChild(bsEl);
        } else if (tienda.unidad) {
          var uEl = document.createElement('span');
          uEl.className = 'small muted';
          uEl.textContent = tienda.unidad;
          right.appendChild(uEl);
        }

        li.appendChild(left);
        li.appendChild(right);
        ul.appendChild(li);
      });

      wrap.appendChild(ul);
      box.appendChild(wrap);
    });
  };

  /* ---------- Renderizado de vistas ---------- */
  var setStatus = function (el, msg, isError) {
    if (!el) return;
    el.className = 'form-status' + (isError ? ' is-error' : '');
    el.textContent = msg || '';
  };

  var renderTabs = function () {
    root.querySelectorAll('[data-seg-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-seg-tab') === state.activeTab;
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('aria-pressed', String(active));
    });
    root.querySelectorAll('[data-seg-panel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-seg-panel') !== state.activeTab;
    });
  };

  var renderRachas = function () {
    var p = state.profile;
    if (!p) return;

    var est = calcularEstadoHormonal(p.regimen, p.citas);
    var rh = calcularRachaHormonas(p.regimen, p.dosisHistorial);
    var rd = calcularRachaDiario(p.diario);

    // 1. Tarjeta Racha de hormonas
    var cardH = document.querySelector('.streak-card--hormona');
    if (cardH) cardH.classList.toggle('is-active', rh.actual > 0);
    if ($('seg-streak-hormona-num')) $('seg-streak-hormona-num').textContent = String(rh.actual);
    if ($('seg-streak-hormona-mejor')) $('seg-streak-hormona-mejor').textContent = 'Mejor: ' + rh.mejor;
    if ($('seg-streak-hormona-unit')) {
      $('seg-streak-hormona-unit').textContent = rh.actual === 1
        ? 'aplicación al día'
        : 'aplicaciones seguidas al día';
    }
    if ($('seg-streak-hormona-msg')) {
      if (rh.actual >= 3) {
        $('seg-streak-hormona-msg').textContent = '¡Qué constancia tan hermosa! Llevas ' + rh.actual + ' dosis seguidas cuidándote al día.';
      } else if (rh.actual > 0) {
        $('seg-streak-hormona-msg').textContent = '¡Vas súper bien! Cada aplicación registrada cuida tu salud y suma a tu racha.';
      } else if (rh.total > 0) {
        $('seg-streak-hormona-msg').textContent = 'Sin culpas: cuando registres tu próxima dosis retomamos tu racha juntos.';
      } else {
        $('seg-streak-hormona-msg').textContent = 'Configura tu esquema y registra tus dosis para ir celebrando tu constancia.';
      }
    }

    var compraBadge = $('seg-compra-fecha-badge');
    if (compraBadge) {
      if (est && est.fechaCompra) {
        compraBadge.hidden = false;
        if (est.diasRestantes <= 0) {
          compraBadge.textContent = 'Próxima aplicación: ' + formatFecha(est.proximaDosis) + ' · Recuerda tener tu dosis lista.';
        } else if (est.diasParaCompra <= 0) {
          compraBadge.textContent = 'Momento de comprar tu hormona: tu próxima dosis es el ' + formatFecha(est.proximaDosis) + '.';
        } else {
          compraBadge.textContent = 'Comprar próxima hormona: ' + formatFecha(est.fechaCompra) + ' (' + est.diasCompraAntes + ' días antes de tu dosis).';
        }
      } else {
        compraBadge.hidden = true;
      }
    }

    // 2. Tarjeta Racha "¿Cómo te sientes hoy?"
    if ($('seg-streak-diario-num')) $('seg-streak-diario-num').textContent = String(rd.actual);
    if ($('seg-streak-diario-mejor')) {
      $('seg-streak-diario-mejor').textContent = 'Mejor: ' + rd.mejor + (rd.mejor === 1 ? ' día' : ' días');
    }
    if ($('seg-streak-diario-unit')) {
      $('seg-streak-diario-unit').textContent = rd.actual === 1
        ? 'día seguido escuchándote'
        : 'días seguidos escuchándote';
    }
    if ($('seg-streak-diario-msg')) {
      if (rd.hoyRegistrado) {
        $('seg-streak-diario-msg').textContent = rd.actual >= 3
          ? '¡Ya registraste hoy! Qué bonito hábito de acompañarte ' + rd.actual + ' días seguidos.'
          : '¡Ya registraste cómo te sientes hoy! Gracias por regalarte este momentico.';
      } else if (rd.actual > 0) {
        $('seg-streak-diario-msg').textContent = 'Llevas ' + rd.actual + (rd.actual === 1 ? ' día' : ' días') + '. ¡Cuéntanos cómo te sientes hoy para mantener viva tu racha!';
      } else {
        $('seg-streak-diario-msg').textContent = 'Dedícate 30 segundos hoy para anotar cómo te sientes y comenzar tu racha.';
      }
    }

    var weekEl = $('seg-streak-week');
    if (weekEl) {
      weekEl.textContent = '';
      rd.semana.forEach(function (dia) {
        var box = document.createElement('div');
        box.className = 'streak-day' + (dia.done ? ' is-done' : '') + (dia.isToday ? ' is-today' : '');
        box.title = formatFecha(dia.iso) + (dia.done ? ' · Registrado' : ' · Sin registro');
        var dot = document.createElement('span');
        dot.className = 'streak-day__dot';
        dot.setAttribute('aria-hidden', 'true');
        var lbl = document.createElement('span');
        lbl.textContent = dia.letra;
        box.appendChild(dot);
        box.appendChild(lbl);
        weekEl.appendChild(box);
      });
    }

    var ctaWrap = $('seg-diario-cta-wrap');
    if (ctaWrap) {
      ctaWrap.hidden = rd.hoyRegistrado;
    }

    // Banner interno dentro de la pestaña Mi diario
    var bTitle = $('seg-diario-banner-title');
    var bSub = $('seg-diario-banner-sub');
    if (bTitle && bSub) {
      if (rd.hoyRegistrado) {
        bTitle.textContent = '¡Check-in de hoy listo! Racha actual: ' + rd.actual + (rd.actual === 1 ? ' día' : ' días');
        bSub.textContent = 'Si quieres añadir otra nota durante el día, puedes hacerlo cuando gustes.';
      } else if (rd.actual > 0) {
        bTitle.textContent = 'Llevas ' + rd.actual + (rd.actual === 1 ? ' día seguido' : ' días seguidos') + ' · ¡Suma el día de hoy!';
        bSub.textContent = 'Te tomará menos de 30 segundos cuidar tu racha diaria.';
      } else {
        bTitle.textContent = 'Empieza hoy tu racha de "¿Cómo te sientes hoy?"';
        bSub.textContent = 'Activa tu alarma diaria para que tu teléfono te recuerde con cariño cada día.';
      }
    }
  };

  var renderHormonas = function () {
    var p = state.profile;
    if (!p) return;
    var r = p.regimen;

    var presetEl = $('seg-preset');
    var nombreEl = $('seg-med-nombre');
    var freqEl = $('seg-frecuencia');
    var ultimaEl = $('seg-ultima-dosis');
    var inicioEl = $('seg-inicio-trh');
    var bloqEl = $('seg-bloqueador');
    var compraEl = $('seg-dias-compra');

    if (presetEl && r.preset) presetEl.value = r.preset;
    if (nombreEl) nombreEl.value = r.nombre || '';
    if (freqEl) freqEl.value = r.frecuenciaDias || 21;
    if (ultimaEl) ultimaEl.value = r.ultimaDosis || '';
    if (inicioEl) inicioEl.value = r.inicioTrh || '';
    if (bloqEl) bloqEl.value = r.bloqueador || '';
    if (compraEl) compraEl.value = String(r.diasCompraAntes || 5);

    var est = calcularEstadoHormonal(r, p.citas);
    var resumenVacio = $('seg-resumen-vacio');
    var resumenActivo = $('seg-resumen-activo');

    if (!est) {
      if (resumenVacio) resumenVacio.hidden = false;
      if (resumenActivo) resumenActivo.hidden = true;
    } else {
      if (resumenVacio) resumenVacio.hidden = true;
      if (resumenActivo) resumenActivo.hidden = false;

      $('seg-stat-medicamento').textContent = r.nombre || 'Tu tratamiento configurado';
      var medImg = $('seg-stat-img');
      if (medImg) {
        var imgUrl = PRESET_IMAGEN[r.preset] || '';
        if (imgUrl) {
          medImg.src = imgUrl;
          medImg.hidden = false;
        } else {
          medImg.hidden = true;
          medImg.removeAttribute('src');
        }
      }
      $('seg-stat-proxima').textContent = formatFechaLarga(est.proximaDosis);
      var badge = $('seg-stat-cuenta');
      if (est.diasRestantes === 0) {
        badge.textContent = '¡Es hoy!';
        badge.className = 'seg-pill seg-pill--hoy';
      } else if (est.diasRestantes > 0) {
        badge.textContent = est.diasRestantes === 1 ? 'Falta 1 día' : 'Faltan ' + est.diasRestantes + ' días';
        badge.className = 'seg-pill seg-pill--ok';
      } else {
        var atraso = Math.abs(est.diasRestantes);
        badge.textContent = atraso === 1 ? 'Hace 1 día' : 'Hace ' + atraso + ' días';
        badge.className = 'seg-pill seg-pill--aviso';
      }

      var prog = $('seg-ciclo-progreso');
      if (prog) prog.value = est.progreso;
      $('seg-ciclo-etiqueta').textContent = 'Ciclo de ' + est.freq + ' días · última aplicación: ' + formatFecha(r.ultimaDosis);

      var statCompra = $('seg-stat-compra');
      if (statCompra) {
        if (est.fechaCompra) {
          statCompra.hidden = false;
          statCompra.textContent = est.diasParaCompra <= 0
            ? 'Recordatorio de compra: ya es buen momento de adquirir tu próxima dosis (aplicación el ' + formatFecha(est.proximaDosis) + ').'
            : 'Recordatorio para comprar hormona: ' + formatFecha(est.fechaCompra) + ' (' + est.diasCompraAntes + ' días antes de tu dosis).';
        } else {
          statCompra.hidden = true;
        }
      }

      $('seg-stat-control').textContent = formatFecha(est.proximoControl);
      $('seg-stat-control-nota').textContent = est.primerAnio
        ? 'Protocolo WPATH Año 1: controles cada 3 meses (trimestral).'
        : 'Protocolo WPATH Año 2+: controles cada 6 meses (semestral).';
    }

    // Historial de dosis
    var listaDosis = $('seg-lista-dosis');
    if (listaDosis) {
      listaDosis.textContent = '';
      if (!p.dosisHistorial.length) {
        var vacio = document.createElement('p');
        vacio.className = 'small muted';
        vacio.textContent = 'Aún no has registrado aplicaciones. Cuando te apliques una dosis, pulsa "Registrar dosis aplicada hoy".';
        listaDosis.appendChild(vacio);
      } else {
        p.dosisHistorial.slice(0, 8).forEach(function (item) {
          var li = document.createElement('li');
          li.className = 'seg-item';

          var info = document.createElement('div');
          var strong = document.createElement('strong');
          strong.textContent = formatFecha(item.fecha) + ' · ' + item.medicamento;
          info.appendChild(strong);
          if (item.nota) {
            var span = document.createElement('span');
            span.className = 'small muted';
            span.textContent = item.nota;
            info.appendChild(span);
          }

          var del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn-link-danger';
          del.textContent = 'Quitar';
          del.setAttribute('aria-label', 'Eliminar registro del ' + formatFecha(item.fecha));
          del.addEventListener('click', function () {
            state.profile.dosisHistorial = state.profile.dosisHistorial.filter(function (x) { return x.id !== item.id; });
            guardarPerfil(state.profile);
            renderHormonas();
            renderRachas();
          });

          li.appendChild(info);
          li.appendChild(del);
          listaDosis.appendChild(li);
        });
      }
    }
  };

  var renderCitas = function () {
    var p = state.profile;
    if (!p) return;

    // Progreso de sesiones de psicología (mínimo 4 sesiones WPATH para aval)
    var psicoCompletadas = p.citas.filter(function (c) {
      return c.categoria === 'psicologia' && c.completada;
    }).length;
    var psicoEl = $('seg-psico-resumen');
    if (psicoEl) {
      psicoEl.textContent = psicoCompletadas >= 4
        ? 'Aval psicológico: ' + psicoCompletadas + ' sesiones completadas (meta mínima de 4 cumplida).'
        : 'Aval psicológico (WPATH): ' + psicoCompletadas + ' de 4 sesiones mínimas registradas como completadas.';
    }

    var lista = $('seg-lista-citas');
    if (!lista) return;
    lista.textContent = '';

    var ordenadas = p.citas.slice().sort(function (a, b) {
      if (a.completada !== b.completada) return a.completada ? 1 : -1;
      return String(a.fecha || '').localeCompare(String(b.fecha || ''));
    });

    if (!ordenadas.length) {
      var vacio = document.createElement('p');
      vacio.className = 'small muted';
      vacio.textContent = 'Todavía no tienes citas o atenciones médicas agendadas. Agrega tus próximas consultas de psicología, endocrinología, ginecología, laboratorios o asesoría.';
      lista.appendChild(vacio);
      return;
    }

    var hoy = hoyIso();
    ordenadas.forEach(function (cita) {
      var li = document.createElement('li');
      li.className = 'seg-card-item' + (cita.completada ? ' is-done' : '');

      var top = document.createElement('div');
      top.className = 'seg-card-item__top';

      var badge = document.createElement('span');
      badge.className = 'seg-tag';
      badge.textContent = CATEGORIAS_CITA[cita.categoria] || 'Atención médica';
      top.appendChild(badge);

      var dias = diffDays(hoy, cita.fecha);
      var estadoSpan = document.createElement('span');
      estadoSpan.className = 'small muted';
      if (cita.completada) {
        estadoSpan.textContent = 'Completada';
      } else if (dias === 0) {
        estadoSpan.textContent = 'Hoy';
      } else if (dias === 1) {
        estadoSpan.textContent = 'Mañana';
      } else if (dias > 1) {
        estadoSpan.textContent = 'En ' + dias + ' días';
      } else {
        estadoSpan.textContent = 'Pendiente de marcar';
      }
      top.appendChild(estadoSpan);

      var titulo = document.createElement('h4');
      titulo.textContent = cita.titulo;

      var meta = document.createElement('p');
      meta.className = 'small muted';
      meta.textContent = formatFecha(cita.fecha) +
        (cita.hora ? ' · ' + cita.hora : '') +
        (cita.especialista ? ' · ' + cita.especialista : '') +
        (cita.modalidad ? ' (' + cita.modalidad + ')' : '');

      li.appendChild(top);
      li.appendChild(titulo);
      li.appendChild(meta);

      if (cita.nota) {
        var nota = document.createElement('p');
        nota.className = 'small';
        nota.textContent = cita.nota;
        li.appendChild(nota);
      }

      var actions = document.createElement('div');
      actions.className = 'seg-card-item__actions';

      var btnDone = document.createElement('button');
      btnDone.type = 'button';
      btnDone.className = 'btn btn-outline btn--sm';
      btnDone.textContent = cita.completada ? 'Reabrir' : 'Marcar completada';
      btnDone.addEventListener('click', function () {
        cita.completada = !cita.completada;
        guardarPerfil(state.profile);
        renderCitas();
        renderHormonas();
        verificarAlertasYNotificaciones();
      });

      var btnIcs = document.createElement('button');
      btnIcs.type = 'button';
      btnIcs.className = 'btn btn-outline btn--sm';
      btnIcs.textContent = 'Guardar en calendario (.ics)';
      btnIcs.addEventListener('click', function () {
        exportarEventoIcs({
          fecha: cita.fecha,
          hora: cita.hora || '09:00',
          titulo: 'Unitrans · ' + cita.titulo,
          descripcion: (CATEGORIAS_CITA[cita.categoria] || '') +
            (cita.especialista ? ' | Especialista/Centro: ' + cita.especialista : '') +
            (cita.nota ? ' | Notas: ' + cita.nota : ''),
          archivo: 'cita-unitrans-' + cita.fecha + '.ics'
        });
      });

      var btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn-link-danger';
      btnDel.textContent = 'Eliminar';
      btnDel.addEventListener('click', function () {
        state.profile.citas = state.profile.citas.filter(function (c) { return c.id !== cita.id; });
        guardarPerfil(state.profile);
        renderCitas();
        verificarAlertasYNotificaciones();
      });

      actions.appendChild(btnDone);
      if (!cita.completada) actions.appendChild(btnIcs);
      actions.appendChild(btnDel);
      li.appendChild(actions);
      lista.appendChild(li);
    });
  };

  var renderDiario = function () {
    var p = state.profile;
    if (!p) return;
    var lista = $('seg-lista-diario');
    if (!lista) return;
    lista.textContent = '';

    if (!p.diario.length) {
      var vacio = document.createElement('p');
      vacio.className = 'small muted';
      vacio.textContent = 'Tu diario está vacío. Puedes anotar cómo te sientes hoy, tu energía o cualquier cambio físico y emocional que quieras recordar para tu próxima consulta.';
      lista.appendChild(vacio);
      return;
    }

    p.diario.slice(0, 12).forEach(function (entry) {
      var li = document.createElement('li');
      li.className = 'seg-card-item';

      var top = document.createElement('div');
      top.className = 'seg-card-item__top';
      var fecha = document.createElement('strong');
      fecha.textContent = formatFecha(entry.fecha);
      var meta = document.createElement('span');
      meta.className = 'seg-tag';
      meta.textContent = (ANIMOS[entry.animo] || entry.animo) + ' · Energía ' + entry.energia + '/5';
      top.appendChild(fecha);
      top.appendChild(meta);
      li.appendChild(top);

      if (entry.cambios && entry.cambios.length) {
        var chips = document.createElement('p');
        chips.className = 'small muted';
        chips.textContent = 'Cambios percibidos: ' + entry.cambios.join(' · ');
        li.appendChild(chips);
      }

      if (entry.nota) {
        var nota = document.createElement('p');
        nota.textContent = entry.nota;
        li.appendChild(nota);
      }

      var actions = document.createElement('div');
      actions.className = 'seg-card-item__actions';
      var btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn-link-danger';
      btnDel.textContent = 'Eliminar nota';
      btnDel.addEventListener('click', function () {
        state.profile.diario = state.profile.diario.filter(function (x) { return x.id !== entry.id; });
        guardarPerfil(state.profile);
        renderDiario();
        renderRachas();
      });
      actions.appendChild(btnDel);
      li.appendChild(actions);
      lista.appendChild(li);
    });
  };

  var renderNotifEstado = function () {
    var btn = $('seg-notif-btn');
    var btnTest = $('seg-notif-test');
    var txt = $('seg-notif-estado');
    if (!state.profile) return;

    var prefs = state.profile.preferencias || {};
    if ($('seg-pref-diario')) $('seg-pref-diario').checked = prefs.notifDiario !== false;
    if ($('seg-pref-hora-diario')) $('seg-pref-hora-diario').value = prefs.horaDiario || '20:00';
    if ($('seg-pref-compra')) $('seg-pref-compra').checked = prefs.notifCompra !== false;
    if ($('seg-pref-dosis')) $('seg-pref-dosis').checked = prefs.notifDosis !== false;

    if (!btn || !txt) return;
    if (!('Notification' in window)) {
      btn.disabled = true;
      if (btnTest) btnTest.hidden = true;
      txt.textContent = 'Este navegador no admite notificaciones locales. Usa los botones de calendario (.ics) para recibir alarmas automáticas en tu teléfono.';
      return;
    }
    if (Notification.permission === 'denied') {
      btn.disabled = true;
      if (btnTest) btnTest.hidden = true;
      txt.textContent = 'Las notificaciones están bloqueadas en el navegador. Habilítalas en los ajustes del sitio o usa los botones de calendario (.ics).';
      return;
    }
    if (Notification.permission === 'granted' && prefs.notificacionesActivas) {
      btn.textContent = 'Notificaciones activas';
      if (btnTest) btnTest.hidden = false;
      txt.textContent = 'Avisos activos para tu check-in diario (' + (prefs.horaDiario || '20:00') + '), compra de hormonas y día de aplicación. Para que suenen incluso con la app cerrada, añade también las alarmas al calendario (.ics).';
    } else {
      btn.textContent = 'Activar notificaciones en mi teléfono';
      if (btnTest) btnTest.hidden = true;
      txt.textContent = 'Activa las notificaciones para recibir avisos cariñosos en tu teléfono (100% privados, sin servidores externos). También puedes guardar alarmas fijas en tu calendario (.ics).';
    }
  };

  var renderAppState = function () {
    var launchGate = $('app-launch-gate');
    var gate = $('seg-login-gate');
    var panel = $('seg-workspace');

    var fechaLanzamiento = new Date('2027-01-01T00:00:00-04:00').getTime();
    var previewOk = false;
    try { previewOk = sessionStorage.getItem('unitrans-preview-unlock') === '1'; } catch (e) { /* ok */ }
    var bloqueadoPorFecha = launchGate && Date.now() < fechaLanzamiento && !previewOk;

    if (launchGate) {
      launchGate.hidden = !bloqueadoPorFecha;
      if (bloqueadoPorFecha) {
        var dias = Math.max(1, Math.ceil((fechaLanzamiento - Date.now()) / 86400000));
        var cnt = $('app-launch-countdown');
        if (cnt) cnt.textContent = dias === 1 ? 'Falta 1 día para el lanzamiento.' : 'Faltan ' + dias + ' días para el lanzamiento oficial.';
        if (gate) gate.hidden = true;
        if (panel) panel.hidden = true;
        return;
      }
    }

    var logged = !!state.uid && !!state.profile;
    if (gate) gate.hidden = logged;
    if (panel) panel.hidden = !logged;

    if (logged) {
      renderTabs();
      renderIdentidadUI();
      renderRachas();
      renderHormonas();
      renderPreciosHormonas();
      renderCitas();
      renderDiario();
      renderNotifEstado();
      verificarAlertasYNotificaciones();
    }
  };

  /* ---------- Preparación del reporte imprimible (PDF) ---------- */
  var generarReportePdf = function (incluirNotasDiario) {
    var contenedor = $('seg-print-report');
    var p = state.profile;
    if (!contenedor || !p) return;
    contenedor.textContent = '';

    var h1 = document.createElement('h1');
    h1.textContent = 'Resumen de Seguimiento · Fundación Unitrans';
    var sub = document.createElement('p');
    sub.className = 'print-meta';
    sub.textContent = 'Documento personal para consulta médica · Generado el ' + formatFechaLarga(hoyIso()) + ' · Protocolos WPATH (SOC-8).';
    contenedor.appendChild(h1);
    contenedor.appendChild(sub);

    // 1. Esquema hormonal
    var s1 = document.createElement('section');
    var s1h = document.createElement('h2');
    s1h.textContent = '1. Esquema hormonal registrado';
    s1.appendChild(s1h);
    var est = calcularEstadoHormonal(p.regimen, p.citas);
    var l1 = document.createElement('ul');
    [
      'Medicamento: ' + (p.regimen.nombre || 'No configurado'),
      'Frecuencia: cada ' + (p.regimen.frecuenciaDias || '—') + ' días',
      'Última dosis registrada: ' + formatFecha(p.regimen.ultimaDosis),
      'Próxima dosis estimada: ' + (est ? formatFecha(est.proximaDosis) : 'Sin calcular'),
      'Fecha de inicio de TRH: ' + formatFecha(p.regimen.inicioTrh),
      p.regimen.bloqueador ? 'Complemento / bloqueador: ' + p.regimen.bloqueador : null,
      est ? 'Próximo control médico sugerido (WPATH): ' + formatFecha(est.proximoControl) : null
    ].filter(Boolean).forEach(function (txt) {
      var li = document.createElement('li');
      li.textContent = txt;
      l1.appendChild(li);
    });
    s1.appendChild(l1);
    contenedor.appendChild(s1);

    // 2. Últimas dosis
    if (p.dosisHistorial.length) {
      var s2 = document.createElement('section');
      var s2h = document.createElement('h2');
      s2h.textContent = '2. Historial reciente de aplicaciones';
      s2.appendChild(s2h);
      var l2 = document.createElement('ul');
      p.dosisHistorial.slice(0, 12).forEach(function (d) {
        var li = document.createElement('li');
        li.textContent = formatFecha(d.fecha) + ' — ' + d.medicamento + (d.nota ? ' (' + d.nota + ')' : '');
        l2.appendChild(li);
      });
      s2.appendChild(l2);
      contenedor.appendChild(s2);
    }

    // 3. Citas y atenciones médicas
    if (p.citas.length) {
      var s3 = document.createElement('section');
      var s3h = document.createElement('h2');
      s3h.textContent = '3. Consultas y atenciones médicas';
      s3.appendChild(s3h);
      var l3 = document.createElement('ul');
      p.citas.slice(0, 15).forEach(function (c) {
        var li = document.createElement('li');
        li.textContent = formatFecha(c.fecha) + ' · ' + (CATEGORIAS_CITA[c.categoria] || c.categoria) +
          ' — ' + c.titulo + (c.especialista ? ' (' + c.especialista + ')' : '') +
          (c.completada ? ' [Completada]' : ' [Pendiente]');
        l3.appendChild(li);
      });
      s3.appendChild(l3);
      contenedor.appendChild(s3);
    }

    // 4. Evolución de bienestar y cambios percibidos
    if (p.diario.length) {
      var s4 = document.createElement('section');
      var s4h = document.createElement('h2');
      s4h.textContent = '4. Evolución de ánimo, energía y cambios percibidos';
      s4.appendChild(s4h);
      var l4 = document.createElement('ul');
      p.diario.slice(0, 15).forEach(function (e) {
        var li = document.createElement('li');
        var base = formatFecha(e.fecha) + ' · Ánimo: ' + (ANIMOS[e.animo] || e.animo) + ' · Energía: ' + e.energia + '/5';
        if (e.cambios && e.cambios.length) base += ' · Cambios: ' + e.cambios.join(', ');
        if (incluirNotasDiario && e.nota) base += ' · Nota: ' + e.nota;
        li.textContent = base;
        l4.appendChild(li);
      });
      s4.appendChild(l4);
      contenedor.appendChild(s4);
    }

    var notaFinal = document.createElement('p');
    notaFinal.className = 'print-meta';
    notaFinal.textContent = 'Nota: Este registro fue llevado de forma privada en el dispositivo de la persona usuaria. Fundación Unitrans no almacena estos datos clínicos en servidores públicos.';
    contenedor.appendChild(notaFinal);

    document.body.classList.add('is-printing-report');
    window.print();
    setTimeout(function () { document.body.classList.remove('is-printing-report'); }, 600);
  };

  /* ---------- Eventos: Login inline en Unitrans App ---------- */
  var formLogin = $('seg-form-login');
  if (formLogin) {
    var loginStatus = $('seg-login-status');
    var loginBtn = formLogin.querySelector('button[type="submit"]');

    formLogin.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var correo = ($('seg-login-correo').value || '').trim().toLowerCase();
      var tel4 = ($('seg-login-tel4').value || '').replace(/\D/g, '');

      if (!esCorreoValido(correo)) {
        setStatus(loginStatus, 'Escribe un correo electrónico válido.', true);
        return;
      }
      if (!/^\d{4}$/.test(tel4)) {
        setStatus(loginStatus, 'Escribe exactamente los últimos 4 dígitos de tu teléfono registrado.', true);
        return;
      }

      var cfg = window.UNITRANS_REGISTRO;
      var urls = cfg ? [].concat(cfg.appsScriptUrls || [], cfg.appsScriptUrl || []).filter(function (u, i, all) {
        return u && all.indexOf(u) === i;
      }) : [];

      if (!urls.length) {
        setStatus(loginStatus, 'No hay un servicio de verificación configurado en este momento.', true);
        return;
      }

      loginBtn.disabled = true;
      setStatus(loginStatus, 'Verificando tu registro en Fundación Unitrans…', false);

      var consulta = { accion: 'verificar', correo: correo, telefono4: tel4 };
      var errores = [];

      Promise.all(urls.map(function (url) {
        return fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(consulta)
        })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.error) || 'sin confirmación');
            return j;
          })
          .catch(function (err) {
            errores.push(err);
            return null;
          });
      }))
        .then(function (res) {
          if (res.some(function (j) { return j && j.registrado; })) {
            return sha256Hex('unitrans-v1:' + correo + ':' + tel4).then(function (uid) {
              // Limpiar datos personales del DOM inmediatamente
              formLogin.reset();
              guardarSesion(uid);
              state.uid = uid;
              return cargarPerfil(uid).then(function (prof) {
                state.profile = prof;
                loginBtn.disabled = false;
                setStatus(loginStatus, '', false);
                renderAppState();
              });
            });
          }
          if (errores.length === res.length) throw errores[0] || new Error('red');
          loginBtn.disabled = false;
          setStatus(loginStatus, 'No encontramos un registro con ese correo y esos 4 dígitos. Si es tu primera vez, completa tu historia clínica en Contacto.', true);
        })
        .catch(function (err) {
          loginBtn.disabled = false;
          setStatus(
            loginStatus,
            /intentos/.test(err && err.message)
              ? 'Hiciste muchos intentos seguidos. Espera una hora e inténtalo de nuevo o escríbenos por Telegram.'
              : 'No pudimos verificar tu registro. Revisa tu conexión e inténtalo nuevamente.',
            true
          );
        });
    });
  }

  /* ---------- Eventos: Pestañas ---------- */
  root.querySelectorAll('[data-seg-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.activeTab = btn.getAttribute('data-seg-tab');
      renderTabs();
    });
  });

  /* ---------- Eventos: Cerrar sesión ---------- */
  var btnLogout = $('seg-logout-btn');
  if (btnLogout) {
    btnLogout.addEventListener('click', cerrarSesion);
  }

  /* ---------- Eventos: Esquema hormonal ---------- */
  var presetSelect = $('seg-preset');
  if (presetSelect) {
    presetSelect.addEventListener('change', function () {
      var p = PRESETS[presetSelect.value];
      if (!p) return;
      if (presetSelect.value !== 'custom') {
        $('seg-med-nombre').value = p.nombre;
        $('seg-frecuencia').value = p.frecuenciaDias;
      }
      var bloq = $('seg-bloqueador');
      if (bloq && !bloq.value && p.sugerenciaBloqueador) {
        bloq.placeholder = p.sugerenciaBloqueador;
      }
    });
  }

  var formRegimen = $('seg-form-regimen');
  if (formRegimen) {
    var statusReg = $('seg-regimen-status');
    formRegimen.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!state.profile) return;
      var nombre = ($('seg-med-nombre').value || '').trim();
      var freq = Number($('seg-frecuencia').value);
      var ultima = $('seg-ultima-dosis').value;
      var inicio = $('seg-inicio-trh').value;
      var bloq = ($('seg-bloqueador').value || '').trim();

      if (!nombre || !Number.isFinite(freq) || freq < 1 || freq > 365 || !ultima) {
        setStatus(statusReg, 'Completa el medicamento, el intervalo en días y la fecha de tu última aplicación.', true);
        return;
      }

      var presetVal = $('seg-preset').value || 'custom';
      var diasCompra = Math.max(1, Math.min(30, Number($('seg-dias-compra') && $('seg-dias-compra').value) || 5));
      if (!state.profile.identidadRuta) {
        if (presetVal === 'mtf-valerato' || presetVal === 'mtf-cipionato') state.profile.identidadRuta = 'mtf';
        else if (presetVal === 'ftm-enantato' || presetVal === 'ftm-undecanoato') state.profile.identidadRuta = 'ftm';
      }
      state.profile.regimen = {
        preset: presetVal,
        nombre: nombre,
        frecuenciaDias: Math.round(freq),
        ultimaDosis: ultima,
        inicioTrh: inicio || ultima,
        bloqueador: bloq,
        diasCompraAntes: diasCompra
      };
      guardarPerfil(state.profile);
      renderIdentidadUI();
      renderRachas();
      renderHormonas();
      renderPreciosHormonas();
      verificarAlertasYNotificaciones();
      setStatus(statusReg, 'Esquema y recordatorio de compra guardados en tu dispositivo.', false);
    });
  }

  var btnAplicadaHoy = $('seg-btn-dosis-hoy');
  if (btnAplicadaHoy) {
    btnAplicadaHoy.addEventListener('click', function () {
      if (!state.profile || !state.profile.regimen.nombre) return;
      var hoy = hoyIso();
      state.profile.regimen.ultimaDosis = hoy;
      state.profile.dosisHistorial.unshift({
        id: uidAleatorio(),
        fecha: hoy,
        medicamento: state.profile.regimen.nombre,
        nota: state.profile.regimen.bloqueador ? 'Complemento: ' + state.profile.regimen.bloqueador : ''
      });
      guardarPerfil(state.profile);
      renderRachas();
      renderHormonas();
      verificarAlertasYNotificaciones();
      var rachaH = calcularRachaHormonas(state.profile.regimen, state.profile.dosisHistorial);
      setStatus(
        $('seg-regimen-status'),
        '¡Dosis registrada hoy! Llevas ' + rachaH.actual + (rachaH.actual === 1 ? ' aplicación al día' : ' aplicaciones seguidas al día') + ' y recalculamos tu próxima fecha.',
        false
      );
    });
  }

  var btnIcsDosis = $('seg-btn-ics-dosis');
  if (btnIcsDosis) {
    btnIcsDosis.addEventListener('click', function () {
      if (!state.profile) return;
      var est = calcularEstadoHormonal(state.profile.regimen, state.profile.citas);
      if (!est) return;
      var med = state.profile.regimen.nombre || 'Terapia hormonal';
      var eventos = [
        {
          fecha: est.proximaDosis,
          hora: '09:00',
          duracionMin: 30,
          titulo: 'Colocarse hormona · ' + med,
          descripcion: '¡Hoy toca tu dosis! Tómate tu tiempo con calma y regístrala en Unitrans App para sumar a tu racha. Frecuencia: cada ' + est.freq + ' días.' +
            (state.profile.regimen.bloqueador ? ' Complemento: ' + state.profile.regimen.bloqueador : ''),
          rrule: 'FREQ=DAILY;INTERVAL=' + est.freq + ';COUNT=6',
          alarmas: [
            { trigger: '-P1D', desc: 'Mañana toca tu dosis de ' + med + '. Ten todo listo con calma.' },
            { trigger: 'PT0M', desc: '¡Hoy toca tu dosis de ' + med + '! Regístrala en Unitrans App.' }
          ]
        }
      ];
      if (est.fechaCompra) {
        eventos.unshift({
          fecha: est.fechaCompra,
          hora: '10:00',
          duracionMin: 30,
          titulo: 'Comprar hormona · ' + med,
          descripcion: 'En ' + est.diasCompraAntes + ' días toca tu próxima aplicación (' + formatFecha(est.proximaDosis) + '). Revisa si ya tienes tu medicamento o coordina tu compra / convenio (PLAFAM / Divacún).',
          rrule: 'FREQ=DAILY;INTERVAL=' + est.freq + ';COUNT=6',
          alarmas: [
            { trigger: 'PT0M', desc: 'Recuerda comprar tu hormona (' + med + ') antes de tu próxima dosis.' }
          ]
        });
      }
      exportarCalendarioIcs(eventos, 'hormonas-compra-y-dosis-' + est.proximaDosis + '.ics');
    });
  }

  var btnIcsControl = $('seg-btn-ics-control');
  if (btnIcsControl) {
    btnIcsControl.addEventListener('click', function () {
      if (!state.profile) return;
      var est = calcularEstadoHormonal(state.profile.regimen, state.profile.citas);
      if (!est || !est.proximoControl) return;
      exportarEventoIcs({
        fecha: est.proximoControl,
        hora: '09:00',
        titulo: 'Control médico TRH (WPATH SOC-8)',
        descripcion: 'Recordatorio de control endocrinológico y exámenes de laboratorio según protocolo WPATH SOC-8.',
        archivo: 'control-wpath-' + est.proximoControl + '.ics'
      });
    });
  }

  var btnNotif = $('seg-notif-btn');
  if (btnNotif) {
    btnNotif.addEventListener('click', function () {
      if (!state.profile || !('Notification' in window)) return;
      Notification.requestPermission().then(function (perm) {
        state.profile.preferencias.notificacionesActivas = (perm === 'granted');
        guardarPerfil(state.profile);
        renderNotifEstado();
        if (perm === 'granted') {
          lanzarNotificacion(
            'Unitrans App · ¡Recordatorios activos!',
            'Te avisaremos con cariño para registrar cómo te sientes, comprar tus hormonas a tiempo y colocarte tu dosis.',
            { tag: 'unitrans-bienvenida', url: '/app.html#hormonas' }
          );
          verificarAlertasYNotificaciones();
        }
      });
    });
  }

  var btnNotifTest = $('seg-notif-test');
  if (btnNotifTest) {
    btnNotifTest.addEventListener('click', function () {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      lanzarNotificacion(
        'Unitrans App · ¿Cómo te sientes hoy?',
        '¡Así se verán tus recordatorios diarios, de compra y de aplicación en tu teléfono! Gracias por cuidarte.',
        { tag: 'unitrans-prueba-' + Date.now(), url: '/app.html#diario' }
      );
    });
  }

  var guardarPrefsNotif = function () {
    if (!state.profile) return;
    state.profile.preferencias.notifDiario = $('seg-pref-diario') ? $('seg-pref-diario').checked : true;
    state.profile.preferencias.horaDiario = ($('seg-pref-hora-diario') && $('seg-pref-hora-diario').value) || '20:00';
    state.profile.preferencias.notifCompra = $('seg-pref-compra') ? $('seg-pref-compra').checked : true;
    state.profile.preferencias.notifDosis = $('seg-pref-dosis') ? $('seg-pref-dosis').checked : true;
    guardarPerfil(state.profile);
    renderNotifEstado();
    verificarAlertasYNotificaciones();
  };

  ['seg-pref-diario', 'seg-pref-hora-diario', 'seg-pref-compra', 'seg-pref-dosis'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('change', guardarPrefsNotif);
  });

  ['seg-btn-ics-diario', 'seg-btn-ics-diario-2'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('click', exportarAlarmaDiarioIcs);
  });

  var btnIrDiario = $('seg-btn-ir-diario');
  if (btnIrDiario) {
    btnIrDiario.addEventListener('click', function () {
      state.activeTab = 'diario';
      renderTabs();
      var diarioPanel = root.querySelector('[data-seg-panel="diario"]');
      if (diarioPanel && diarioPanel.scrollIntoView) {
        diarioPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  /* ---------- Eventos: Citas y atenciones médicas ---------- */
  var formCita = $('seg-form-cita');
  if (formCita) {
    var citaFechaEl = $('seg-cita-fecha');
    if (citaFechaEl) citaFechaEl.value = hoyIso();
    var statusCita = $('seg-cita-status');

    formCita.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!state.profile) return;
      var categoria = $('seg-cita-categoria').value;
      var titulo = ($('seg-cita-titulo').value || '').trim();
      var especialista = ($('seg-cita-especialista').value || '').trim();
      var fecha = $('seg-cita-fecha').value;
      var hora = $('seg-cita-hora').value;
      var modalidad = $('seg-cita-modalidad').value;
      var nota = ($('seg-cita-nota').value || '').trim();

      if (!categoria || !titulo || !fecha) {
        setStatus(statusCita, 'Indica el área, el motivo o nombre de la cita y la fecha.', true);
        return;
      }

      state.profile.citas.push({
        id: uidAleatorio(),
        categoria: categoria,
        titulo: titulo.slice(0, 120),
        especialista: especialista.slice(0, 120),
        fecha: fecha,
        hora: hora,
        modalidad: modalidad,
        nota: nota.slice(0, 280),
        completada: false
      });

      guardarPerfil(state.profile);
      formCita.reset();
      if (citaFechaEl) citaFechaEl.value = hoyIso();
      renderCitas();
      verificarAlertasYNotificaciones();
      setStatus(statusCita, 'Recordatorio médico guardado en tu dispositivo.', false);
    });
  }

  /* ---------- Eventos: Check-in diario ---------- */
  var formDiario = $('seg-form-diario');
  if (formDiario) {
    var statusDiario = $('seg-diario-status');
    formDiario.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!state.profile) return;
      var animoInput = formDiario.querySelector('input[name="seg-animo"]:checked');
      var energiaInput = formDiario.querySelector('input[name="seg-energia"]:checked');
      if (!animoInput || !energiaInput) {
        setStatus(statusDiario, 'Elige cómo te sientes hoy y tu nivel de energía.', true);
        return;
      }

      var cambios = [];
      formDiario.querySelectorAll('input[name="seg-cambios"]:checked').forEach(function (chk) {
        cambios.push(chk.value);
      });
      var nota = ($('seg-diario-nota').value || '').trim();

      state.profile.diario.unshift({
        id: uidAleatorio(),
        fecha: hoyIso(),
        animo: animoInput.value,
        energia: Number(energiaInput.value) || 3,
        cambios: cambios,
        nota: nota.slice(0, 1000)
      });

      guardarPerfil(state.profile);
      formDiario.reset();
      renderDiario();
      renderRachas();
      verificarAlertasYNotificaciones();
      var rdHoy = calcularRachaDiario(state.profile.diario);
      setStatus(
        statusDiario,
        '¡Gracias por cuidarte hoy! Llevas ' + rdHoy.actual + (rdHoy.actual === 1 ? ' día' : ' días seguidos') + ' en tu racha de "¿Cómo te sientes hoy?".',
        false
      );
    });
  }

  /* ---------- Eventos: Privacidad, Respaldo cifrado y PDF ---------- */
  var formExport = $('seg-form-export');
  if (formExport) {
    var expStatus = $('seg-export-status');
    formExport.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!state.profile) return;
      var pass = $('seg-export-pass').value;
      if (!pass || pass.length < 6) {
        setStatus(expStatus, 'Elige una contraseña de al menos 6 caracteres para cifrar tu respaldo.', true);
        return;
      }
      cifrarPerfil(state.profile, pass)
        .then(function (jsonCifrado) {
          descargarArchivo('unitrans-respaldo-' + hoyIso() + '.json', jsonCifrado, 'application/json;charset=utf-8');
          formExport.reset();
          setStatus(expStatus, 'Respaldo cifrado descargado. Guarda tu contraseña en un lugar seguro.', false);
        })
        .catch(function (err) {
          setStatus(expStatus, err.message || 'No se pudo cifrar el respaldo.', true);
        });
    });
  }

  var formImport = $('seg-form-import');
  if (formImport) {
    var impStatus = $('seg-import-status');
    formImport.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!state.profile) return;
      var fileInput = $('seg-import-file');
      var pass = $('seg-import-pass').value;
      if (!fileInput.files || !fileInput.files[0]) {
        setStatus(impStatus, 'Selecciona tu archivo de respaldo cifrado (.json).', true);
        return;
      }
      if (!pass) {
        setStatus(impStatus, 'Escribe la contraseña con la que creaste el respaldo.', true);
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        descifrarPerfil(String(reader.result || ''), pass)
          .then(function (restaurado) {
            state.profile.identidadRuta = restaurado.identidadRuta || state.profile.identidadRuta || '';
            state.profile.regimen = Object.assign(crearPerfilVacio(state.uid).regimen, restaurado.regimen || {});
            state.profile.dosisHistorial = Array.isArray(restaurado.dosisHistorial) ? restaurado.dosisHistorial : [];
            state.profile.citas = Array.isArray(restaurado.citas) ? restaurado.citas : [];
            state.profile.diario = Array.isArray(restaurado.diario) ? restaurado.diario : [];
            if (restaurado.preferencias && typeof restaurado.preferencias === 'object') {
              state.profile.preferencias = Object.assign(crearPerfilVacio(state.uid).preferencias, restaurado.preferencias);
            }
            guardarPerfil(state.profile);
            formImport.reset();
            renderAppState();
            setStatus(impStatus, '¡Respaldo restaurado! Ya ves tus dosis, citas médicas y diario.', false);
          })
          .catch(function (err) {
            setStatus(impStatus, err.message || 'No se pudo descifrar el archivo.', true);
          });
      };
      reader.readAsText(fileInput.files[0]);
    });
  }

  var btnPdf = $('seg-btn-pdf');
  if (btnPdf) {
    btnPdf.addEventListener('click', function () {
      var chk = $('seg-pdf-incluir-notas');
      generarReportePdf(!!(chk && chk.checked));
    });
  }

  var btnWipeAsk = $('seg-btn-wipe-ask');
  var wipeConfirmBox = $('seg-wipe-confirm');
  var btnWipeDo = $('seg-btn-wipe-do');
  var btnWipeCancel = $('seg-btn-wipe-cancel');

  if (btnWipeAsk && wipeConfirmBox) {
    btnWipeAsk.addEventListener('click', function () { wipeConfirmBox.hidden = false; });
    if (btnWipeCancel) {
      btnWipeCancel.addEventListener('click', function () { wipeConfirmBox.hidden = true; });
    }
    if (btnWipeDo) {
      btnWipeDo.addEventListener('click', function () {
        if (!state.uid) return;
        borrarPerfil(state.uid).then(function () {
          state.profile = crearPerfilVacio(state.uid);
          wipeConfirmBox.hidden = true;
          renderAppState();
          setStatus($('seg-wipe-status'), 'Todos tus datos locales fueron borrados de este dispositivo.', false);
        });
      });
    }
  }

  /* ---------- Eventos: Desbloqueo de prueba antes del 1 de enero de 2027 (solo coordinación) ---------- */
  var btnPreviewUnlock = $('app-preview-unlock');
  if (btnPreviewUnlock) {
    btnPreviewUnlock.addEventListener('click', function () {
      try { sessionStorage.setItem('unitrans-preview-unlock', '1'); } catch (e) { /* ok */ }
      renderAppState();
    });
  }

  /* ---------- Eventos: Selector de perfil (MTF / FTM / No binario) ---------- */
  root.querySelectorAll('[data-seg-identidad]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!state.profile) return;
      state.profile.identidadRuta = btn.getAttribute('data-seg-identidad') || '';
      guardarPerfil(state.profile);
      renderIdentidadUI();
      renderPreciosHormonas();
    });
  });

  // Permite a app-asesoria.js agregar automáticamente una cita de asesoría a los recordatorios locales
  window.addEventListener('unitrans:add-asesoria-reminder', function (ev) {
    if (!state.profile || !ev.detail || !ev.detail.fecha) return;
    var exists = state.profile.citas.some(function (c) {
      return c.categoria === 'asesoria' && c.fecha === ev.detail.fecha && c.hora === (ev.detail.hora || '');
    });
    if (exists) return;
    state.profile.citas.push({
      id: uidAleatorio(),
      categoria: 'asesoria',
      titulo: 'Asesoría personalizada con David Pinto (mín. 60 min)',
      especialista: 'David Pinto · Unitrans App',
      fecha: ev.detail.fecha,
      hora: ev.detail.hora || '11:00',
      modalidad: 'Unitrans App',
      nota: 'Sesión paso a paso con texto y notas de voz dentro de Unitrans App.',
      completada: false
    });
    guardarPerfil(state.profile);
    renderCitas();
    verificarAlertasYNotificaciones();
  });

  /* ---------- Navegación por hash (desde notificaciones: #diario, #hormonas, #citas, #asesoria) ---------- */
  var aplicarHashPestana = function () {
    var h = (window.location.hash || '').replace(/^#/, '').toLowerCase();
    if (['hormonas', 'citas', 'diario', 'asesoria', 'privacidad'].indexOf(h) > -1) {
      state.activeTab = h;
      if (state.uid && state.profile) renderTabs();
    }
  };
  aplicarHashPestana();
  window.addEventListener('hashchange', aplicarHashPestana);

  // Comprobar recordatorios al volver a la app o mientras permanece abierta
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && state.profile) {
      renderRachas();
      verificarAlertasYNotificaciones();
    }
  });
  setInterval(function () {
    if (!document.hidden && state.profile) {
      verificarAlertasYNotificaciones();
    }
  }, 5 * 60 * 1000);

  /* ---------- Inicialización automática si ya inició sesión ---------- */
  cargarPreciosHormonas();
  var sesion = leerSesion();
  if (sesion) {
    var uidInicial = sesion.uid || 'local-default';
    state.uid = uidInicial;
    cargarPerfil(uidInicial).then(function (prof) {
      state.profile = prof;
      renderAppState();
    });
  } else {
    renderAppState();
  }
})();
