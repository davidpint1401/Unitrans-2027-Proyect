/* Fundación Unitrans — Panel de Supervisión de David Pinto (Aprobación de pagos + Chat supervisado) */
(function () {
  'use strict';

  var LOCAL_DB = 'unitrans-asesoria-local-v1';
  var STORE_SESSIONS = 'sessions';
  var TOKEN_KEY = 'unitrans-admin-token';
  var $ = function (id) { return document.getElementById(id); };

  var WELCOME_STEP_1 = '¡Tu pago fue aprobado! Bienvenidx a tu asesoría paso a paso con Fundación Unitrans.\n\nVamos a ir en orden y sin apuros. Empecemos por el Paso 1 (Psicología y Aval):\n• Se requieren mínimo 4 sesiones de acompañamiento psicológico (con nuestros 4 psicólogos activos a $20/sesión, o con un profesional externo).\n• El aval psicológico es un informe médico-legal válido que funciona como tu "cédula médica" en Venezuela. Si lo tramitas por fuera debe incluir: nombre legal, identidad autopercibida, el término "disforia de género" y sello húmedo.\n• Consejo de David: llévalo siempre en digital en tu teléfono.\n\n¿Ya tienes aval psicológico, estás yendo a terapia o empiezas desde cero? Puedes escribirme o grabar una nota de voz.';

  var state = {
    mode: 'checking', // 'api' | 'local'
    token: '',
    sessions: [],
    selectedId: null,
    activeTab: 'pending',
    pollTimer: null,
    recorder: null,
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

  /* ---------- IndexedDB local compartido con /app.html para pruebas sin backend ---------- */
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

  /* ---------- Llamadas API (Producción) con fallback automático a vista previa local ---------- */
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
        note.textContent = 'Modo vista previa local: conectado a las sesiones de prueba enviadas desde /app.html en este navegador. Al configurar Supabase + Gemini + ADMIN_PASSWORD en Vercel, aprobarás pagos y supervisarás chats desde tu teléfono en tiempo real.';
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
          content_text: WELCOME_STEP_1,
          audio_url: '',
          created_at: new Date().toISOString()
        });
      }
    } else if (action === 'reject') {
      target.status = 'rejected';
      target.admin_note = (extra && extra.reason) || 'Comprobante no verificado.';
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
    var active = state.sessions.filter(function (s) { return s.status === 'approved'; });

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
        ['Tema', s.tema],
        ['Método', s.payment_method === 'bs' ? 'Bancamiga (Bolívares)' : 'Binance Pay (USDT)'],
        ['Referencia', s.payment_reference],
        ['Enviado', formatFechaHora(s.created_at)]
      ].forEach(function (pair) {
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

      var btnNo = document.createElement('button');
      btnNo.type = 'button';
      btnNo.className = 'btn btn-outline btn--sm';
      btnNo.textContent = 'Rechazar';
      btnNo.addEventListener('click', function () {
        var motivo = window.prompt('Motivo breve para el paciente (ej. referencia no coincide):', 'No pudimos verificar el pago. Revisa la referencia y sube nuevamente la captura.');
        if (motivo === null) return;
        accionSesion(s.id, 'reject', { reason: motivo });
      });

      actions.appendChild(btnOk);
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
      sub.textContent = 'Paso ' + (s.current_step || 1) + ' · ' + (s.ai_enabled !== false ? 'IA activa' : 'Solo David');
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
    $('adm-chat-user').textContent = current.user_name + ' · ' + current.ruta;
    $('adm-chat-meta').textContent = current.tema + ' · Ref pago: ' + current.payment_reference;
    $('adm-step-select').value = String(current.current_step || 1);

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
        : (msg.sender_role === 'david' ? 'David Pinto (tú)' : 'Guía IA Unitrans');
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
    $('adm-login-card').hidden = false;
  });

  $('adm-refresh').addEventListener('click', function () { cargarSesiones(); });

  document.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.activeTab = btn.getAttribute('data-adm-tab');
      renderTabs();
    });
  });

  $('adm-toggle-ai').addEventListener('click', function () {
    if (state.selectedId) accionSesion(state.selectedId, 'toggle_ai');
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

  // Restaurar sesión activa en la misma pestaña
  try {
    var saved = sessionStorage.getItem(TOKEN_KEY);
    if (saved) entrar(saved).catch(function () { /* pedir login */ });
  } catch (e) { /* ok */ }
})();
