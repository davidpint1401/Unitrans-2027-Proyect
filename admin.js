/* Fundación Unitrans — Panel de Supervisión de David Pinto
 * - Aprobación de pagos con vista previa de comprobante + recordatorio .ics para David
 * - Supervisión en vivo de chats (activos y finalizados/guardados)
 * - Botón "Cerrar con despedida" que envía el cierre motivador y mantiene el chat guardado para siempre
 */
(function () {
  'use strict';

  var LOCAL_DB = 'unitrans-asesoria-local-v1';
  var STORE_SESSIONS = 'sessions';
  var TOKEN_KEY = 'unitrans-admin-token';
  var $ = function (id) { return document.getElementById(id); };

  var construirBienvenidaLocal = function (s) {
    var nombre = (s && s.user_name) ? s.user_name : 'bienvenidx';
    return '¡Hola ' + nombre + '! Antes de empezar quiero recordarte algo muy importante: esta sesión tiene un tiempo mínimo de 60 minutos, pero puede ser un poquito más o un poquito menos dependiendo de todas las dudas que tengas. Aquí no hay apuro, mi interés es que salgas con todo clarísimo.\n\n' +
      '¡Bienvenidx a tu espacio de asesoría en Fundación Unitrans! Soy David Pinto, hombre trans, director de la Fundación y llevo 8 años en este camino. Vamos a recorrer tu ruta paso a paso y al final de cada paso me cuentas todas tus preguntas.\n\n' +
      'Empecemos con el PASO 1 · Acompañamiento Psicológico y Aval:\n' +
      '• Mínimo 4 sesiones de acompañamiento psicológico (con nuestros 4 psicólogos activos a $20/sesión online, o con un psicólogo externo).\n' +
      '• El aval psicológico es un informe médico-legal válido que funciona como tu "cédula médica" en Venezuela. Si es externo debe incluir: nombre legal, identidad autopercibida, el término clínico "disforia de género" y sello húmedo.\n' +
      '• Consejo mío de oro: guárdalo siempre en digital en tu teléfono como respaldo.\n\n' +
      'Cuéntame (por texto o grabando una nota de voz): ¿ya tienes aval psicológico, estás yendo a terapia o empiezas desde cero? ¿Tienes alguna duda sobre este Paso 1?';
  };

  var construirCierreLocal = function (s) {
    var nombre = (s && s.user_name) ? s.user_name : 'corazón';
    return '¡Muchísimas felicidades, ' + nombre + '! Quiero aplaudirte de corazón por haber dado este paso tan valiente y hermoso por ti y por tu bienestar.\n\n' +
      'Recuerda que NO estás solx: tienes una comunidad entera y a Fundación Unitrans acompañándote, queriéndote y apoyándote en cada etapa, a tu propio ritmo. Todo este chat y sus audios quedan guardados aquí en tu Unitrans App para siempre para que vuelvas a revisarlos cuando los necesites.\n\n' +
      'Te deseo el mayor de los éxitos, muchísima salud, paz y felicidad en tu camino. ¡Un abrazo enorme y cuenta siempre conmigo! — David Pinto · Fundación Unitrans.';
  };

  var state = {
    mode: 'checking',
    token: '',
    sessions: [],
    selectedId: null,
    activeTab: 'pending',
    pollTimer: null,
    audioChunks: [],
    recordTimer: null
  };

  var setStatus = function (el, msg, isError) {
    if (!el) return;
    el.className = 'form-status' + (isError ? ' is-error' : '');
    el.textContent = msg || '';
  };

  var formatFechaHora = function (iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('es-VE', {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(iso));
    } catch (e) { return ''; }
  };

  var descargarIcsAdmin = function (s) {
    if (!s || !s.preferred_datetime) return;
    var parts = String(s.preferred_datetime).split(' ');
    var fecha = parts[0] || '';
    var hora = parts[1] || '14:00';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return;
    var dClean = fecha.replace(/-/g, '');
    var hParts = hora.split(':').map(Number);
    var dtStart = dClean + 'T' + String(hParts[0] || 14).padStart(2, '0') + String(hParts[1] || 0).padStart(2, '0') + '00';
    var dtEnd = dClean + 'T' + String((hParts[0] || 14) + 1).padStart(2, '0') + String(hParts[1] || 0).padStart(2, '0') + '00';
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

    var ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Fundacion Unitrans//Admin David//ES',
      'BEGIN:VEVENT',
      'UID:admin-asesoria-' + s.id + '@fundacionunitrans.vercel.app',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=America/Caracas:' + dtStart,
      'DTEND;TZID=America/Caracas:' + dtEnd,
      'SUMMARY:Asesoría Unitrans · ' + (s.user_name || 'Paciente') + ' (' + (s.ruta || '') + ')',
      'DESCRIPTION:Ubicación: ' + (s.location || 'Caracas') + ' | Tema: ' + (s.tema || '') + ' | Ref: ' + (s.payment_reference || ''),
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      'DESCRIPTION:En 30 min tienes asesoría en Unitrans App con ' + (s.user_name || 'paciente'),
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'cita-david-' + fecha + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  };

  /* ---------- IndexedDB local compartido ---------- */
  var openLocalDb = function () {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(LOCAL_DB, 1);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  };

  var localGetAll = function () {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_SESSIONS, 'readonly');
        var req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = function () { db.close(); resolve(req.result || []); };
        req.onerror = function () { db.close(); resolve([]); };
      });
    }).catch(function () { return []; });
  };

  var localPut = function (session) {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).put(session);
        tx.oncomplete = function () { db.close(); resolve(session); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  };

  var apiCall = function (payload) {
    return fetch('/api/asesoria-admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': state.token
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (r.status === 404 || r.status === 501 || r.status === 503) {
        var err = new Error('local-mode');
        err.code = 'LOCAL';
        throw err;
      }
      if (r.status === 401 || r.status === 403) {
        var authErr = new Error('Clave de administración incorrecta.');
        authErr.code = 'AUTH';
        throw authErr;
      }
      if (!r.ok) throw new Error('Error del servidor (' + r.status + ')');
      return r.json();
    });
  };

  var cargarSesiones = function () {
    return apiCall({ action: 'list' })
      .then(function (data) {
        if (data && data.backendReady === false) {
          var err = new Error('local-mode');
          err.code = 'LOCAL';
          throw err;
        }
        state.mode = 'api';
        state.sessions = Array.isArray(data.sessions) ? data.sessions : [];
        $('adm-mode-note').hidden = true;
        renderWorkspace();
      })
      .catch(function (err) {
        if (err && err.code === 'AUTH') throw err;
        state.mode = 'local';
        var note = $('adm-mode-note');
        note.hidden = false;
        note.textContent = 'Modo vista previa local: conectado a las sesiones de prueba de /app.html en este navegador. En Vercel (con Supabase + Gemini + ADMIN_PASSWORD) aprobarás y supervisarás en vivo desde tu teléfono.';
        return localGetAll().then(function (all) {
          state.sessions = all.sort(function (a, b) {
            return String(b.created_at).localeCompare(String(a.created_at));
          });
          renderWorkspace();
        });
      });
  };

  var accionSesion = function (sessionId, action, extra) {
    if (state.mode === 'api') {
      return apiCall(Object.assign({ action: action, session_id: sessionId }, extra || {}))
        .then(function () { return cargarSesiones(); });
    }

    var target = state.sessions.find(function (s) { return s.id === sessionId; });
    if (!target) return Promise.resolve();

    if (action === 'approve') {
      target.status = 'approved';
      target.admin_note = '';
      target.messages = target.messages || [];
      if (!target.messages.length) {
        target.messages.push({
          id: 'm-' + Date.now().toString(36),
          sender_role: 'ai',
          content_text: construirBienvenidaLocal(target),
          audio_url: '',
          created_at: new Date().toISOString()
        });
      }
    } else if (action === 'reject') {
      target.status = 'rejected';
      target.admin_note = (extra && extra.reason) || 'Comprobante no verificado.';
    } else if (action === 'close') {
      target.status = 'closed';
      target.messages = target.messages || [];
      target.messages.push({
        id: 'm-' + Date.now().toString(36),
        sender_role: 'david',
        content_text: construirCierreLocal(target),
        audio_url: '',
        created_at: new Date().toISOString()
      });
    } else if (action === 'toggle_ai') {
      target.ai_enabled = !(target.ai_enabled !== false);
    } else if (action === 'set_step') {
      target.current_step = Number(extra.step) || 1;
    } else if (action === 'david_reply') {
      target.messages = target.messages || [];
      target.messages.push({
        id: 'm-' + Date.now().toString(36),
        sender_role: 'david',
        content_text: (extra && extra.text) || '',
        audio_url: (extra && extra.audio_data_url) || '',
        created_at: new Date().toISOString()
      });
    }

    return localPut(target).then(cargarSesiones);
  };

  /* ---------- Renderizado ---------- */
  var renderTabs = function () {
    document.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-adm-tab') === state.activeTab;
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('aria-pressed', String(active));
    });
    $('adm-panel-pending').hidden = state.activeTab !== 'pending';
    $('adm-panel-active').hidden = state.activeTab !== 'active';
  };

  var renderWorkspace = function () {
    var pending = state.sessions.filter(function (s) { return s.status === 'pending'; });
    var active = state.sessions.filter(function (s) { return s.status === 'approved' || s.status === 'closed'; });

    $('adm-count-pending').textContent = String(pending.length);
    $('adm-count-active').textContent = String(active.length);

    renderTabs();
    renderPending(pending);
    renderActive(active);
  };

  var renderPending = function (pending) {
    var box = $('adm-panel-pending');
    box.textContent = '';

    if (!pending.length) {
      var empty = document.createElement('article');
      empty.className = 'card';
      empty.textContent = 'No hay comprobantes pendientes por aprobar en este momento.';
      box.appendChild(empty);
      return;
    }

    pending.forEach(function (s) {
      var card = document.createElement('article');
      card.className = 'card adm-req-card';

      var info = document.createElement('div');
      info.className = 'mod-form';

      var head = document.createElement('div');
      head.className = 'seg-card-item__top';
      var h3 = document.createElement('h3');
      h3.textContent = s.user_name + ' · ' + s.ruta;
      var tag = document.createElement('span');
      tag.className = 'seg-tag';
      tag.textContent = s.payment_amount || (s.payment_method === 'bs' ? '15.000 Bs' : '$10 USDT');
      head.appendChild(h3);
      head.appendChild(tag);
      info.appendChild(head);

      var dl = document.createElement('dl');
      dl.className = 'service-meta';
      [
        ['Ubicación', s.location || 'Caracas'],
        ['Tema', s.tema],
        s.preferred_datetime ? ['Fecha/hora pedida', s.preferred_datetime] : null,
        ['Método', s.payment_method === 'bs' ? 'Bancamiga (Bolívares)' : 'Binance Pay (USDT)'],
        ['Referencia', s.payment_reference],
        ['Enviado', formatFechaHora(s.created_at)]
      ].filter(Boolean).forEach(function (pair) {
        var d = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = pair[0];
        var dd = document.createElement('dd');
        dd.textContent = pair[1];
        d.appendChild(dt);
        d.appendChild(dd);
        dl.appendChild(d);
      });
      info.appendChild(dl);

      var actions = document.createElement('div');
      actions.className = 'seg-actions-row';

      var btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = 'btn btn-primary btn--sm';
      btnOk.textContent = 'Aprobar pago y abrir chat';
      btnOk.addEventListener('click', function () {
        btnOk.disabled = true;
        accionSesion(s.id, 'approve').then(function () {
          state.selectedId = s.id;
          state.activeTab = 'active';
          renderWorkspace();
        });
      });

      if (s.preferred_datetime) {
        var btnIcs = document.createElement('button');
        btnIcs.type = 'button';
        btnIcs.className = 'btn btn-outline btn--sm';
        btnIcs.textContent = 'Agendar (.ics)';
        btnIcs.addEventListener('click', function () { descargarIcsAdmin(s); });
        actions.appendChild(btnIcs);
      }

      var btnNo = document.createElement('button');
      btnNo.type = 'button';
      btnNo.className = 'btn btn-outline btn--sm';
      btnNo.textContent = 'Rechazar';
      btnNo.addEventListener('click', function () {
        var motivo = window.prompt('Motivo breve para el paciente:', 'No pudimos verificar el pago. Revisa la referencia y sube nuevamente la captura.');
        if (motivo === null) return;
        accionSesion(s.id, 'reject', { reason: motivo });
      });

      actions.insertBefore(btnOk, actions.firstChild);
      actions.appendChild(btnNo);
      info.appendChild(actions);
      card.appendChild(info);

      if (s.receipt_url) {
        var imgWrap = document.createElement('div');
        imgWrap.className = 'adm-receipt';
        var img = document.createElement('img');
        img.src = s.receipt_url;
        img.alt = 'Comprobante de pago de ' + s.user_name;
        imgWrap.appendChild(img);
        card.appendChild(imgWrap);
      }

      box.appendChild(card);
    });
  };

  var renderActive = function (active) {
    var list = $('adm-sessions-list');
    list.textContent = '';

    if (!active.length) {
      var p = document.createElement('p');
      p.className = 'small muted';
      p.textContent = 'Todavía no hay chats aprobados.';
      list.appendChild(p);
      $('adm-chat-empty').hidden = false;
      $('adm-chat-active').hidden = true;
      return;
    }

    if (!state.selectedId || !active.some(function (x) { return x.id === state.selectedId; })) {
      state.selectedId = active[0].id;
    }

    active.forEach(function (s) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'adm-session-btn' + (s.id === state.selectedId ? ' is-selected' : '');
      var st = document.createElement('strong');
      st.textContent = s.user_name + ' (' + s.ruta + ')';
      var sub = document.createElement('span');
      sub.className = 'small muted';
      sub.textContent = (s.status === 'closed' ? 'Finalizada (guardada)' : 'Paso ' + (s.current_step || 1)) +
        ' · ' + (s.location || 'Caracas');
      btn.appendChild(st);
      btn.appendChild(sub);
      btn.addEventListener('click', function () {
        state.selectedId = s.id;
        renderActive(active);
      });
      list.appendChild(btn);
    });

    var current = active.find(function (x) { return x.id === state.selectedId; });
    if (!current) return;

    $('adm-chat-empty').hidden = true;
    $('adm-chat-active').hidden = false;
    $('adm-chat-user').textContent = current.user_name + ' · ' + current.ruta + ' · ' + (current.location || 'Caracas');
    $('adm-chat-meta').textContent = current.tema +
      (current.preferred_datetime ? ' · Cita: ' + current.preferred_datetime : '') +
      ' · Ref: ' + current.payment_reference;
    $('adm-step-select').value = String(current.current_step || 1);

    var btnIcs = $('adm-btn-ics');
    if (btnIcs) btnIcs.hidden = !current.preferred_datetime;

    var btnClose = $('adm-close-session');
    if (btnClose) {
      btnClose.hidden = current.status === 'closed';
    }

    var btnAi = $('adm-toggle-ai');
    var aiOn = current.ai_enabled !== false;
    btnAi.textContent = aiOn ? 'IA activa (clic para pausar)' : 'IA pausada (clic para activar)';

    var log = $('adm-chat-log');
    log.textContent = '';
    (current.messages || []).forEach(function (msg) {
      var wrap = document.createElement('div');
      var roleClass = msg.sender_role === 'user' ? 'user' : (msg.sender_role === 'david' ? 'david' : 'bot');
      wrap.className = 'chat-msg chat-msg--' + roleClass;

      var author = document.createElement('span');
      author.className = 'chat-msg__author';
      var label = msg.sender_role === 'user'
        ? current.user_name
        : (msg.sender_role === 'david' ? 'David Pinto (manual)' : 'David IA (asistente)');
      author.textContent = label + (msg.created_at ? ' · ' + formatFechaHora(msg.created_at) : '');
      wrap.appendChild(author);

      if (msg.content_text) {
        var txt = document.createElement('p');
        txt.className = 'chat-msg__text';
        txt.textContent = msg.content_text;
        wrap.appendChild(txt);
      }
      if (msg.audio_url) {
        var audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'metadata';
        audio.src = msg.audio_url;
        audio.className = 'chat-audio';
        wrap.appendChild(audio);
      }
      log.appendChild(wrap);
    });
    log.scrollTop = log.scrollHeight;
  };

  /* ---------- Eventos ---------- */
  var entrar = function (token) {
    state.token = token;
    return cargarSesiones().then(function () {
      try { sessionStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ok */ }
      $('adm-login-card').hidden = true;
      $('adm-workspace').hidden = false;
      $('adm-logout').hidden = false;
      $('adm-refresh').hidden = false;
      $('adm-test-tg').hidden = state.mode !== 'api';
      if (!state.pollTimer) {
        state.pollTimer = setInterval(function () {
          if (!document.hidden && state.token) cargarSesiones();
        }, 9000);
      }
    });
  };

  $('adm-login-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var pass = ($('adm-pass').value || '').trim();
    if (!pass) return;
    setStatus($('adm-login-status'), 'Verificando acceso…', false);
    entrar(pass)
      .then(function () {
        $('adm-login-form').reset();
        setStatus($('adm-login-status'), '', false);
      })
      .catch(function (err) {
        setStatus($('adm-login-status'), (err && err.message) || 'No se pudo iniciar sesión.', true);
      });
  });

  $('adm-logout').addEventListener('click', function () {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ok */ }
    state.token = '';
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
    $('adm-workspace').hidden = true;
    $('adm-logout').hidden = true;
    $('adm-refresh').hidden = true;
    $('adm-test-tg').hidden = true;
    $('adm-login-card').hidden = false;
  });

  $('adm-refresh').addEventListener('click', function () { cargarSesiones(); });

  $('adm-test-tg').addEventListener('click', function () {
    var btn = $('adm-test-tg');
    var note = $('adm-mode-note');
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    apiCall({ action: 'test_telegram' })
      .then(function (res) {
        note.hidden = false;
        if (res && res.ok) {
          note.textContent = '✅ Aviso de prueba enviado a tu Telegram. Revisa tu teléfono.';
        } else {
          note.textContent = 'No se pudo enviar a Telegram. Verifica que enviaste /start a tu bot y que TELEGRAM_BOT_TOKEN y TELEGRAM_ADMIN_CHAT_ID estén bien en Vercel.';
        }
      })
      .catch(function (err) {
        note.hidden = false;
        note.textContent = (err && err.message) || 'No se pudo probar Telegram.';
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = 'Probar Telegram';
      });
  });

  document.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.activeTab = btn.getAttribute('data-adm-tab');
      renderTabs();
    });
  });

  $('adm-toggle-ai').addEventListener('click', function () {
    if (state.selectedId) accionSesion(state.selectedId, 'toggle_ai');
  });

  $('adm-btn-ics').addEventListener('click', function () {
    var current = state.sessions.find(function (x) { return x.id === state.selectedId; });
    if (current) descargarIcsAdmin(current);
  });

  $('adm-close-session').addEventListener('click', function () {
    if (!state.selectedId) return;
    if (!window.confirm('¿Finalizar esta asesoría enviando el mensaje de despedida motivador? El usuario conservará siempre todo el chat y los audios para releerlos.')) return;
    accionSesion(state.selectedId, 'close');
  });

  $('adm-step-select').addEventListener('change', function () {
    if (state.selectedId) accionSesion(state.selectedId, 'set_step', { step: $('adm-step-select').value });
  });

  $('adm-reply-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!state.selectedId) return;
    var input = $('adm-reply-input');
    var txt = input.value.trim();
    if (!txt) return;
    input.value = '';
    accionSesion(state.selectedId, 'david_reply', { text: txt });
  });

  /* ---------- Grabación de audio de respuesta por David ---------- */
  var btnMic = $('adm-btn-mic');
  var voiceBar = $('adm-voice-bar');
  var voiceTimer = $('adm-voice-timer');
  var btnVoiceSend = $('adm-voice-send');
  var btnVoiceCancel = $('adm-voice-cancel');

  btnMic.addEventListener('click', function () {
    if (!state.selectedId) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setStatus($('adm-chat-status'), 'Este navegador no soporta grabación de audio.', true);
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      var rec = new MediaRecorder(stream, { mimeType: mime });
      state.audioChunks = [];
      var started = Date.now();
      var shouldSend = false;
      btnMic.disabled = true;
      voiceBar.hidden = false;

      rec.ondataavailable = function (e) { if (e.data && e.data.size) state.audioChunks.push(e.data); };
      rec.onstop = function () {
        if (state.recordTimer) { clearInterval(state.recordTimer); state.recordTimer = null; }
        stream.getTracks().forEach(function (t) { t.stop(); });
        voiceBar.hidden = true;
        btnMic.disabled = false;
        if (!shouldSend || !state.audioChunks.length) return;
        var blob = new Blob(state.audioChunks, { type: mime });
        var reader = new FileReader();
        reader.onload = function () {
          accionSesion(state.selectedId, 'david_reply', { text: '', audio_data_url: String(reader.result || ''), audio_mime: mime });
        };
        reader.readAsDataURL(blob);
      };

      state.recordTimer = setInterval(function () {
        var sec = Math.floor((Date.now() - started) / 1000);
        voiceTimer.textContent = 'Grabando respuesta de David… ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      }, 500);

      btnVoiceSend.onclick = function () { shouldSend = true; if (rec.state === 'recording') rec.stop(); };
      btnVoiceCancel.onclick = function () { shouldSend = false; if (rec.state === 'recording') rec.stop(); };
      rec.start();
    }).catch(function () {
      setStatus($('adm-chat-status'), 'Permite el micrófono en tu navegador para grabar un audio.', true);
    });
  });

  try {
    var saved = sessionStorage.getItem(TOKEN_KEY);
    if (saved) entrar(saved).catch(function () { /* pedir login */ });
  } catch (e) { /* ok */ }
})();
