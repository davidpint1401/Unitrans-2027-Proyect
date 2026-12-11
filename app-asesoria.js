/* Fundación Unitrans — Módulo de Asesoría Paga Exclusiva en Unitrans App
 *
 * Flujo:
 * 1. Bloqueado por defecto hasta que David Pinto apruebe el pago (15.000 Bs / $10 USDT).
 * 2. La persona sube su comprobante y referencia -> estado "pending".
 * 3. Al ser aprobado por David en /admin.html -> se abre el chat paso a paso con texto y
 *    grabación de notas de voz (MediaRecorder) + análisis con IA (Gemini en /api/asesoria-ai)
 *    + supervisión e intervención en vivo de David.
 * 4. Funciona automáticamente contra /api/asesoria (Vercel + Supabase + Gemini) en producción,
 *    y ofrece modo prueba local (IndexedDB compartido con /admin.html) en localhost mientras
 *    se configuran las variables de entorno.
 */
(function () {
  'use strict';

  var root = document.getElementById('app-asesoria-root');
  if (!root) return;

  var REG_KEY = 'unitrans-registro';
  var LOCAL_DB = 'unitrans-asesoria-local-v1';
  var STORE_SESSIONS = 'sessions';
  var $ = function (id) { return document.getElementById(id); };

  var PASOS_TEXTO = {
    1: {
      titulo: 'Paso 1 · Acompañamiento psicológico y aval',
      intro: '¡Tu pago fue aprobado! Bienvenidx a tu asesoría paso a paso. Vamos con calma y sin apuros.\n\nEmpecemos por el Paso 1 (Psicología y Aval):\n• Se requieren mínimo 4 sesiones de acompañamiento psicológico (con nuestros 4 psicólogos activos a $20/sesión, o con un psicólogo externo).\n• El aval psicológico es un informe médico-legal válido que funciona como tu "cédula médica" en Venezuela. Si lo tramitas por fuera, debe incluir: nombre legal, identidad autopercibida, el término "disforia de género" y sello húmedo.\n• Consejo de David: llévalo siempre en digital en tu teléfono.\n\n¿Ya tienes aval psicológico, estás yendo a terapia o empiezas desde cero? Puedes responder por texto o grabando una nota de voz.'
    },
    2: {
      titulo: 'Paso 2 · Salud sexual y reproductiva',
      introFTM: 'Excelente, avancemos al Paso 2 (Salud sexual y reproductiva · Ruta FTM):\n• Con la Dra. Fabiola Galviz (PLAFAM los jueves o consultorio privado) te haces el chequeo anual: historia ginecológica, citología, ecografía (transvaginal si has tenido penetración o pélvica si no), eco mamario y densitometría ósea.\n• Recuerda: la testosterona NO es un método anticonceptivo. Si te relacionas con personas con capacidad fecundante y no deseas embarazo, conversa sobre un método anticonceptivo sin hormonas.\n\n¿Tienes alguna duda sobre estos exámenes o sobre cómo pedir cita en PLAFAM?',
      introMTF: 'Excelente, avancemos al Paso 2 (Salud sexual y reproductiva · Ruta MTF):\n• Las mujeres trans realizan un control urológico anual: consulta de urología, evaluación prostática/uretral según indicación y especialmente eco testicular una vez al año.\n• Como Unitrans no tiene urólogo propio, te canalizamos por convenio con el equipo de urología de PLAFAM (sede Los Símbolos o la más cercana).\n• Recuerda: la TRH feminizante tampoco es método anticonceptivo.\n\n¿Tienes alguna duda sobre el chequeo urológico o cómo gestionarlo en PLAFAM?',
      introGeneral: 'Excelente, avancemos al Paso 2 (Salud sexual y reproductiva):\n• En ruta FTM corresponde chequeo anual de ginecología con la Dra. Fabiola Galviz (PLAFAM o privado: citología, eco pélvico/transvaginal, eco mamario y densitometría ósea).\n• En ruta MTF corresponde chequeo anual de urología vía convenio PLAFAM (incluyendo eco testicular).\n• En todas las rutas la TRH no funciona como anticonceptivo.\n\n¿Tienes dudas sobre este paso?'
    },
    3: {
      titulo: 'Paso 3 · Endocrinología (2 consultas), laboratorios y convenios',
      intro: 'Pasemos al Paso 3 (Evaluación hormonal y convenios):\n• Son 2 consultas de endocrinología. En la 1era te hacen historia clínica completa (antecedentes de tiroides, hígado, hormonas) y te ordenan laboratorios (puedes usar nuestros convenios VIHvos + CEBLAB/ELVILAB, Corona o PLAFAM). En la 2da revisan resultados, aval y salud sexual/reproductiva.\n• Si algún valor sale alterado, primero se trata médicamente y luego inicias TRH de forma segura.\n• Importante MTF: para el convenio económico de Metzi en PLAFAM solo aplican Dra. Teresa Rossamando o Dra. Dora Millar.\n• Al tener tus 3 documentos (aval + informe + récipe), me los envías para hacerte el enlace con el convenio (PLAFAM en MTF o Droguería Divacún para envíos nacionales en FTM).\n\n¿Qué dudas tienes sobre las consultas, laboratorios o costos de tus hormonas?'
    },
    4: {
      titulo: 'Paso 4 · Cirugía (opcional), Legal/SAIME y Cuidados seguros TRH',
      intro: 'Llegamos al Paso 4 (Opciones quirúrgicas, derechos SAIME y cuidados TRH):\n• Cirugía (opcional): con el Dr. Juan Carlos Blanco (cirujano plástico y maxilofacial) en Hospital Vargas (pública colaborando con insumos) o privada. Requisitos: mínimo 6 meses de TRH, aval < 1 año y controles al día. (En FTM: mastectomía bilateral + consejo de 6 meses de gimnasio de pecho; en MTF: mamoplastia, feminización facial). Reasignación genital: enlace con el Dr. Javier Belinky en Argentina.\n• SAIME: aún no se puede cambiar el nombre legal en la cédula, pero es ILEGAL que te exijan cambiar tu apariencia en la foto de cédula o pasaporte.\n• Cuidados TRH: nunca te automediques; rota sitios de inyección IM; si usas Undecanoato 4 ml (Testobolic) debe aplicarlo personal de salud muy lento (~2 min) con 30 min de observación.\n\n¿Qué preguntas finales te quedan sobre tu camino? David está supervisando este chat contigo.'
    }
  };

  var state = {
    mode: 'checking', // 'api' | 'local'
    uid: null,
    session: null,
    pollTimer: null,
    recorder: null,
    audioChunks: [],
    recordStart: 0,
    recordTimer: null,
    comprobanteDataUrl: ''
  };

  var leerUid = function () {
    try {
      var raw = localStorage.getItem(REG_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return (obj && obj.uid) || 'local-default';
    } catch (e) {
      return null;
    }
  };

  var setStatus = function (el, msg, isError) {
    if (!el) return;
    el.className = 'form-status' + (isError ? ' is-error' : '');
    el.textContent = msg || '';
  };

  var formatHora = function (iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('es-VE', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
    } catch (e) { return ''; }
  };

  /* ---------- Almacenamiento local para pruebas sin backend (compartido con /admin.html) ---------- */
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

  var localGetAllSessions = function () {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_SESSIONS, 'readonly');
        var req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = function () { db.close(); resolve(req.result || []); };
        req.onerror = function () { db.close(); resolve([]); };
      });
    }).catch(function () { return []; });
  };

  var localSaveSession = function (session) {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).put(session);
        tx.oncomplete = function () { db.close(); resolve(session); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  };

  /* ---------- Detección de modo (API Producción vs Prueba Local) ---------- */
  var detectarYRecargar = function () {
    state.uid = leerUid();
    if (!state.uid) return Promise.resolve();

    return fetch('/api/asesoria?uid=' + encodeURIComponent(state.uid), { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404 || r.status === 501 || r.status === 503) throw new Error('local-mode');
        if (!r.ok) throw new Error('api-error');
        return r.json();
      })
      .then(function (data) {
        if (!data || data.backendReady === false) throw new Error('local-mode');
        state.mode = 'api';
        state.session = data.session || null;
        mostrarNotaModo(false);
        renderView();
      })
      .catch(function () {
        state.mode = 'local';
        mostrarNotaModo(true);
        return localGetAllSessions().then(function (all) {
          var mine = all
            .filter(function (s) { return s.user_uid === state.uid; })
            .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
          state.session = mine[0] || null;
          renderView();
        });
      });
  };

  var mostrarNotaModo = function (esLocal) {
    var note = $('app-asesoria-mode-note');
    if (!note) return;
    if (esLocal) {
      note.hidden = false;
      note.textContent = 'Modo vista previa local: puedes probar aquí el envío del comprobante, aprobarlo abriendo /admin.html en otra pestaña y probar el chat con texto y audios. Al configurar Supabase + Gemini en Vercel, funciona en tiempo real entre teléfonos distintos.';
    } else {
      note.hidden = true;
    }
  };

  /* ---------- Motor paso a paso local (respaldo cuando Gemini API no está conectada aún) ---------- */
  var responderLocalPasoAPaso = function (session, texto, esAudio) {
    var guia = window.UNITRANS_DAVID_GUIA;
    var cfg = window.UNITRANS_ASESORIA;
    var paso = Number(session.current_step || 1);
    var norm = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    var quiereAvanzar = /(siguiente paso|todo claro|avancemos|continuar|listo|entendido|pasemos al|paso 2|paso 3|paso 4)/.test(norm);

    if (quiereAvanzar && paso < 4) {
      session.current_step = paso + 1;
      var pObj = PASOS_TEXTO[session.current_step];
      if (session.current_step === 2) {
        if (session.ruta === 'FTM') return pObj.introFTM;
        if (session.ruta === 'MTF') return pObj.introMTF;
        return pObj.introGeneral;
      }
      return pObj.intro;
    }

    if (esAudio && !texto) {
      return 'Recibí tu nota de voz. En producción con Gemini API escucho y analizo automáticamente cada palabra de tu audio; ahora mismo en modo vista previa local, David ya puede escuchar tu audio desde su panel de supervisión (/admin.html) y responderte aquí, o puedes escribir una frase clave si deseas avanzar al siguiente paso.';
    }

    // Buscar coincidencia en la base real de los 35 audios de David
    if (guia && Array.isArray(guia.faqs)) {
      var palabras = norm.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
      var mejor = null;
      var maxScore = 0;
      guia.faqs.forEach(function (item) {
        var score = 0;
        item.keywords.forEach(function (kw) {
          var k = kw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (norm.indexOf(k) > -1) score += k.indexOf(' ') > -1 ? 4 : 2;
          else palabras.forEach(function (w) { if (k === w || (w.length >= 4 && k.indexOf(w) > -1)) score += 1; });
        });
        if (score > maxScore) { maxScore = score; mejor = item; }
      });
      if (mejor && maxScore >= 2) {
        var bs = cfg ? new Intl.NumberFormat('es-VE').format(cfg.montoBs) + ' Bs' : '15.000 Bs';
        var usdt = cfg ? '$' + cfg.montoUsdt + ' USDT' : '$10 USDT';
        var r = mejor.respuesta.replace(/\{\{BS\}\}/g, bs).replace(/\{\{USDT\}\}/g, usdt);
        return r + (paso < 4 ? '\n\nCuando te quede claro este punto, dime "Todo claro, siguiente paso" para continuar al Paso ' + (paso + 1) + '.' : '');
      }
    }

    return 'Gracias por compartirlo. Tomé nota de tu respuesta en el Paso ' + paso + '. David también está viendo este chat para acompañarte personalmente si hace falta. ¿Tienes alguna duda específica sobre este paso o quieres que avancemos al siguiente?';
  };

  /* ---------- Renderizado de estados ---------- */
  var renderView = function () {
    var vReq = $('as-view-request');
    var vPen = $('as-view-pending');
    var vChat = $('as-view-chat');
    if (!vReq || !vPen || !vChat) return;

    var s = state.session;
    if (!s) {
      vReq.hidden = false;
      vPen.hidden = true;
      vChat.hidden = true;
      detenerPolling();
      return;
    }

    if (s.status === 'pending' || s.status === 'rejected') {
      vReq.hidden = true;
      vPen.hidden = false;
      vChat.hidden = true;

      var rejected = s.status === 'rejected';
      $('as-pending-title').textContent = rejected
        ? 'No pudimos validar tu comprobante'
        : 'Tu pago está pendiente de aprobación por David';
      $('as-pending-desc').textContent = rejected
        ? 'Motivo indicado: ' + (s.admin_note || 'Por favor revisa los datos y envía un nuevo comprobante.')
        : 'Recibimos tu comprobante y referencia. En cuanto David apruebe tu pago, se abrirá automáticamente tu chat privado paso a paso aquí mismo.';
      $('as-btn-new-request').hidden = !rejected;

      var meta = $('as-pending-meta');
      meta.textContent = '';
      [
        ['Nombre', s.user_name],
        ['Enfoque / Tema', s.ruta + ' · ' + s.tema],
        ['Método y referencia', (s.payment_method === 'bs' ? 'Bolívares (Bancamiga)' : 'USDT (Binance Pay)') + ' · Ref: ' + s.payment_reference],
        ['Estado', rejected ? 'Requiere nuevo comprobante' : 'Pendiente de aprobación']
      ].forEach(function (pair) {
        var div = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = pair[0];
        var dd = document.createElement('dd');
        dd.textContent = pair[1];
        div.appendChild(dt);
        div.appendChild(dd);
        meta.appendChild(div);
      });
      iniciarPolling();
      return;
    }

    // Estado APROBADO: Chat interactivo desbloqueado
    vReq.hidden = true;
    vPen.hidden = true;
    vChat.hidden = false;
    $('as-chat-title').textContent = 'Asesoría de ' + (s.user_name || 'tu camino') + ' (' + (s.ruta || 'WPATH') + ')';

    var paso = Number(s.current_step || 1);
    root.querySelectorAll('[data-chat-step]').forEach(function (li) {
      var n = Number(li.getAttribute('data-chat-step'));
      li.classList.toggle('is-active', n === paso);
      li.classList.toggle('is-done', n < paso);
    });

    var log = $('as-chat-log');
    log.textContent = '';
    (s.messages || []).forEach(function (msg) {
      var wrap = document.createElement('div');
      var roleClass = msg.sender_role === 'user' ? 'user' : (msg.sender_role === 'david' ? 'david' : 'bot');
      wrap.className = 'chat-msg chat-msg--' + roleClass;

      var author = document.createElement('span');
      author.className = 'chat-msg__author';
      var label = msg.sender_role === 'user'
        ? (s.user_name || 'Tú')
        : (msg.sender_role === 'david' ? 'David Pinto · Director Unitrans' : 'Guía IA Unitrans (supervisada por David)');
      author.textContent = label + (msg.created_at ? ' · ' + formatHora(msg.created_at) : '');
      wrap.appendChild(author);

      if (msg.content_text) {
        var p = document.createElement('p');
        p.className = 'chat-msg__text';
        p.textContent = msg.content_text;
        wrap.appendChild(p);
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
    iniciarPolling();
  };

  var iniciarPolling = function () {
    if (state.pollTimer) return;
    state.pollTimer = setInterval(function () {
      if (!document.hidden && state.uid) detectarYRecargar();
    }, 9000);
  };

  var detenerPolling = function () {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  };

  /* ---------- Envío de comprobante de pago ---------- */
  var fileInput = $('as-comprobante');
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) {
        state.comprobanteDataUrl = '';
        $('as-preview-wrap').hidden = true;
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        state.comprobanteDataUrl = String(reader.result || '');
        $('as-preview-img').src = state.comprobanteDataUrl;
        $('as-preview-name').textContent = file.name;
        $('as-preview-wrap').hidden = false;
      };
      reader.readAsDataURL(file);
    });
  }

  var formReq = $('as-form-request');
  if (formReq) {
    formReq.addEventListener('submit', function (ev) {
      ev.preventDefault();
      state.uid = leerUid();
      if (!state.uid) return;

      var nombre = ($('as-nombre').value || '').trim();
      var ruta = $('as-ruta').value;
      var tema = $('as-tema').value;
      var metodo = $('as-metodo').value;
      var ref = ($('as-referencia').value || '').trim();
      var statusEl = $('as-request-status');

      if (!nombre || !ref || !state.comprobanteDataUrl) {
        setStatus(statusEl, 'Completa tu nombre, número de referencia y adjunta la captura del comprobante.', true);
        return;
      }

      var btn = $('as-btn-submit');
      btn.disabled = true;
      setStatus(statusEl, 'Enviando tu comprobante para validación de David…', false);

      var cfg = window.UNITRANS_ASESORIA;
      var montoLabel = metodo === 'bs'
        ? (cfg ? new Intl.NumberFormat('es-VE').format(cfg.montoBs) + ' Bs' : '15.000 Bs')
        : (cfg ? '$' + cfg.montoUsdt + ' USDT' : '$10 USDT');

      var payload = {
        action: 'create_request',
        user_uid: state.uid,
        user_name: nombre.slice(0, 80),
        ruta: ruta,
        tema: tema,
        payment_method: metodo,
        payment_amount: montoLabel,
        payment_reference: ref.slice(0, 50),
        receipt_data_url: state.comprobanteDataUrl
      };

      if (state.mode === 'api') {
        fetch('/api/asesoria', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (data) {
            state.session = data.session;
            btn.disabled = false;
            formReq.reset();
            state.comprobanteDataUrl = '';
            $('as-preview-wrap').hidden = true;
            setStatus(statusEl, '', false);
            renderView();
          })
          .catch(function () {
            btn.disabled = false;
            setStatus(statusEl, 'No pudimos enviar el comprobante. Revisa tu conexión e inténtalo de nuevo.', true);
          });
      } else {
        var nuevaSesion = {
          id: 'ses-' + Date.now().toString(36),
          user_uid: state.uid,
          user_name: payload.user_name,
          ruta: payload.ruta,
          tema: payload.tema,
          payment_method: payload.payment_method,
          payment_amount: payload.payment_amount,
          payment_reference: payload.payment_reference,
          receipt_url: payload.receipt_data_url,
          status: 'pending',
          current_step: 1,
          ai_enabled: true,
          admin_note: '',
          created_at: new Date().toISOString(),
          messages: []
        };
        localSaveSession(nuevaSesion).then(function (saved) {
          state.session = saved;
          btn.disabled = false;
          formReq.reset();
          state.comprobanteDataUrl = '';
          $('as-preview-wrap').hidden = true;
          setStatus(statusEl, '', false);
          renderView();
        });
      }
    });
  }

  /* ---------- Botones de estado pendiente ---------- */
  var btnRefresh = $('as-btn-refresh');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', function () {
      setStatus($('as-pending-status'), 'Consultando estado…', false);
      detectarYRecargar().then(function () {
        if (state.session && state.session.status === 'pending') {
          setStatus($('as-pending-status'), 'Todavía está en revisión por David. Vuelve a comprobar en unos minutos.', false);
        } else {
          setStatus($('as-pending-status'), '', false);
        }
      });
    });
  }

  var btnNewReq = $('as-btn-new-request');
  if (btnNewReq) {
    btnNewReq.addEventListener('click', function () {
      state.session = null;
      renderView();
    });
  }

  var btnSync = $('as-btn-sync');
  if (btnSync) {
    btnSync.addEventListener('click', function () {
      detectarYRecargar();
    });
  }

  /* ---------- Envío de mensaje (texto o nota de voz) en el chat aprobado ---------- */
  var enviarMensajeChat = function (texto, audioDataUrl, audioMime) {
    if (!state.session || state.session.status !== 'approved') return;
    var statusEl = $('as-chat-status');
    setStatus(statusEl, audioDataUrl ? 'Enviando y analizando tu audio…' : 'Analizando tu respuesta…', false);

    if (state.mode === 'api') {
      fetch('/api/asesoria-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: state.session.id,
          user_uid: state.uid,
          text: texto || '',
          audio_data_url: audioDataUrl || '',
          audio_mime: audioMime || ''
        })
      })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) {
          if (data && data.session) state.session = data.session;
          setStatus(statusEl, '', false);
          renderView();
        })
        .catch(function () {
          setStatus(statusEl, 'No se pudo enviar el mensaje. Inténtalo de nuevo.', true);
        });
      return;
    }

    // Modo prueba local
    state.session.messages = state.session.messages || [];
    state.session.messages.push({
      id: 'm-' + Date.now().toString(36),
      sender_role: 'user',
      content_text: texto || '',
      audio_url: audioDataUrl || '',
      created_at: new Date().toISOString()
    });

    if (state.session.ai_enabled !== false) {
      var reply = responderLocalPasoAPaso(state.session, texto, !!audioDataUrl);
      state.session.messages.push({
        id: 'm-' + (Date.now() + 1).toString(36),
        sender_role: 'ai',
        content_text: reply,
        audio_url: '',
        created_at: new Date().toISOString()
      });
    }

    localSaveSession(state.session).then(function () {
      setStatus(statusEl, '', false);
      renderView();
    });
  };

  var chatForm = $('as-chat-form');
  var chatInput = $('as-chat-input');
  if (chatForm && chatInput) {
    chatForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var val = chatInput.value.trim();
      if (!val) return;
      chatInput.value = '';
      enviarMensajeChat(val, '', '');
    });
  }

  root.querySelectorAll('[data-quick-reply]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      enviarMensajeChat(btn.getAttribute('data-quick-reply'), '', '');
    });
  });

  /* ---------- Grabación nativa de notas de voz (MediaRecorder) ---------- */
  var btnMic = $('as-btn-mic');
  var voiceBar = $('as-voice-bar');
  var voiceTimerEl = $('as-voice-timer');
  var btnVoiceSend = $('as-voice-send');
  var btnVoiceCancel = $('as-voice-cancel');

  var limpiarGrabacion = function (stream) {
    if (state.recordTimer) { clearInterval(state.recordTimer); state.recordTimer = null; }
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    state.recorder = null;
    state.audioChunks = [];
    if (voiceBar) voiceBar.hidden = true;
    if (btnMic) btnMic.disabled = false;
  };

  if (btnMic) {
    btnMic.addEventListener('click', function () {
      var statusEl = $('as-chat-status');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        setStatus(statusEl, 'Tu navegador no permite grabar notas de voz aquí. Puedes escribir tu mensaje directamente.', true);
        return;
      }
      setStatus(statusEl, '', false);
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(function (stream) {
          var mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm');
          var recorder = new MediaRecorder(stream, { mimeType: mime });
          state.recorder = recorder;
          state.audioChunks = [];
          state.recordStart = Date.now();
          btnMic.disabled = true;
          voiceBar.hidden = false;

          var shouldSend = false;

          recorder.ondataavailable = function (e) {
            if (e.data && e.data.size > 0) state.audioChunks.push(e.data);
          };

          recorder.onstop = function () {
            var chunks = state.audioChunks.slice();
            limpiarGrabacion(stream);
            if (!shouldSend || !chunks.length) return;
            var blob = new Blob(chunks, { type: mime });
            if (blob.size > 3.5 * 1024 * 1024) {
              setStatus(statusEl, 'El audio es muy largo (máximo ~2 minutos por nota). Envíalo en audios más cortos.', true);
              return;
            }
            var reader = new FileReader();
            reader.onload = function () {
              enviarMensajeChat('', String(reader.result || ''), mime);
            };
            reader.readAsDataURL(blob);
          };

          state.recordTimer = setInterval(function () {
            var sec = Math.floor((Date.now() - state.recordStart) / 1000);
            var mm = String(Math.floor(sec / 60)).padStart(2, '0');
            var ss = String(sec % 60).padStart(2, '0');
            voiceTimerEl.textContent = 'Grabando audio… ' + mm + ':' + ss;
            if (sec >= 120 && recorder.state === 'recording') {
              shouldSend = true;
              recorder.stop();
            }
          }, 500);

          btnVoiceSend.onclick = function () {
            if (recorder.state === 'recording') {
              shouldSend = true;
              recorder.stop();
            }
          };
          btnVoiceCancel.onclick = function () {
            if (recorder.state === 'recording') {
              shouldSend = false;
              recorder.stop();
            }
          };

          recorder.start();
        })
        .catch(function () {
          setStatus(statusEl, 'Necesitas dar permiso de micrófono en tu navegador para grabar una nota de voz.', true);
        });
    });
  }

  /* ---------- Inicialización y escucha de cambio de pestaña / login ---------- */
  window.addEventListener('unitrans:auth-changed', function () {
    detectarYRecargar();
  });

  // Si entran directamente a app.html#asesoria, activar pestaña de asesoría
  if (location.hash === '#asesoria') {
    var tabBtn = document.querySelector('[data-seg-tab="asesoria"]');
    if (tabBtn) tabBtn.click();
  }

  detectarYRecargar();
})();
