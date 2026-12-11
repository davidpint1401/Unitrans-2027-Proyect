/* Fundación Unitrans — Flujo interactivo de Asesoría Paga + Guía rápida de texto de David */
(function () {
  'use strict';

  var cfg = window.UNITRANS_ASESORIA;
  if (!cfg) return;

  var formatBs = function (n) {
    return new Intl.NumberFormat('es-VE', { maximumFractionDigits: 0 }).format(n) + ' Bs';
  };
  var formatUsdt = function (n) {
    return '$' + n + ' USDT';
  };
  var textoBs = formatBs(cfg.montoBs);
  var textoUsdt = formatUsdt(cfg.montoUsdt);
  var textoTarifa = textoBs + ' o ' + textoUsdt;

  /* ---------- 1. Hidratación dinámica de tarifa y datos en toda la página ---------- */
  document.querySelectorAll('[data-asesoria-bs]').forEach(function (el) { el.textContent = textoBs; });
  document.querySelectorAll('[data-asesoria-usdt]').forEach(function (el) { el.textContent = textoUsdt; });
  document.querySelectorAll('[data-asesoria-tarifa]').forEach(function (el) { el.textContent = textoTarifa; });
  document.querySelectorAll('[data-asesoria-horario]').forEach(function (el) { el.textContent = cfg.horario; });
  document.querySelectorAll('[data-asesoria-modalidad]').forEach(function (el) { el.textContent = cfg.modalidad; });
  document.querySelectorAll('[data-asesoria-copy-bs]').forEach(function (el) { el.setAttribute('data-copy-value', String(cfg.montoBs)); });
  document.querySelectorAll('[data-asesoria-copy-usdt]').forEach(function (el) { el.setAttribute('data-copy-value', String(cfg.montoUsdt)); });

  /* ---------- 2. Botones de copiar al portapapeles ---------- */
  var copiarTexto = function (texto, boton) {
    if (!texto) return;
    var original = boton.getAttribute('data-copy-label') || boton.textContent;
    boton.setAttribute('data-copy-label', original);

    var confirmar = function () {
      boton.textContent = '¡Copiado!';
      boton.classList.add('is-copied');
      setTimeout(function () {
        boton.textContent = original;
        boton.classList.remove('is-copied');
      }, 2000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(confirmar).catch(function () {
        fallbackCopy(texto, confirmar);
      });
    } else {
      fallbackCopy(texto, confirmar);
    }
  };

  var fallbackCopy = function (texto, onDone) {
    var ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.className = 'visually-hidden';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); onDone(); } catch (e) { /* ok */ }
    ta.remove();
  };

  document.querySelectorAll('[data-copy-value]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copiarTexto(btn.getAttribute('data-copy-value'), btn);
    });
  });

  /* ---------- 3. Flujo de reserva en 3 pasos ---------- */
  var bookingRoot = document.getElementById('asesoria-booking');
  if (bookingRoot) {
    var $ = function (id) { return document.getElementById(id); };
    var previewUrl = null;

    var bookingState = {
      step: 1,
      tema: cfg.temas[0].etiqueta,
      nombre: '',
      franja: cfg.franjas[0],
      nota: '',
      metodo: 'bs',
      referencia: '',
      archivoNombre: ''
    };

    var stepPanels = bookingRoot.querySelectorAll('[data-booking-step]');
    var stepIndicators = bookingRoot.querySelectorAll('[data-booking-ind]');
    var statusEl = $('asesoria-booking-status');

    var setBookingStatus = function (msg, isError) {
      if (!statusEl) return;
      statusEl.className = 'form-status' + (isError ? ' is-error' : '');
      statusEl.textContent = msg || '';
    };

    var construirMensajeTelegram = function () {
      var metodoTxt = bookingState.metodo === 'bs'
        ? 'Bolívares (' + textoBs + ' · Bancamiga)'
        : 'USDT (' + textoUsdt + ' · Binance Pay)';
      var lineas = [
        'Hola David, quiero coordinar mi asesoría personalizada con Fundación Unitrans:',
        '• Nombre: ' + (bookingState.nombre || 'Por indicar'),
        '• Tema principal: ' + bookingState.tema,
        '• Disponibilidad preferida: ' + bookingState.franja,
        '• Método de pago: ' + metodoTxt
      ];
      if (bookingState.referencia) {
        lineas.push('• Referencia / últimos dígitos: ' + bookingState.referencia);
      }
      if (bookingState.archivoNombre) {
        lineas.push('• Comprobante listo para adjuntar en este chat.');
      }
      if (bookingState.nota) {
        lineas.push('• Detalle breve: ' + bookingState.nota);
      }
      return lineas.join('\n');
    };

    var renderStep = function () {
      stepPanels.forEach(function (panel) {
        panel.hidden = Number(panel.getAttribute('data-booking-step')) !== bookingState.step;
      });
      stepIndicators.forEach(function (ind) {
        var n = Number(ind.getAttribute('data-booking-ind'));
        ind.classList.toggle('is-active', n === bookingState.step);
        ind.classList.toggle('is-done', n < bookingState.step);
        if (n === bookingState.step) ind.setAttribute('aria-current', 'step');
        else ind.removeAttribute('aria-current');
      });

      if (bookingState.step === 3) {
        var msg = construirMensajeTelegram();
        var previewBox = $('asesoria-msg-preview');
        if (previewBox) previewBox.textContent = msg;

        var tgLink = $('asesoria-tg-link');
        if (tgLink) {
          tgLink.href = cfg.telegramUrl + '?text=' + encodeURIComponent(msg);
        }
        var copyBtn = $('asesoria-copy-msg');
        if (copyBtn) {
          copyBtn.setAttribute('data-copy-msg', msg);
        }
      }
    };

    // Alternar método de pago (Bs / USDT)
    var payTabs = bookingRoot.querySelectorAll('[data-pay-method]');
    var payPanels = bookingRoot.querySelectorAll('[data-pay-panel]');
    var aplicarMetodo = function (metodo) {
      bookingState.metodo = metodo;
      payTabs.forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-pay-method') === metodo));
      });
      payPanels.forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-pay-panel') !== metodo;
      });
    };
    payTabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        aplicarMetodo(btn.getAttribute('data-pay-method'));
      });
    });

    // Vista previa local de comprobante (no se sube a ningún servidor)
    var fileInput = $('asesoria-comprobante');
    var filePreviewWrap = $('asesoria-comprobante-preview');
    var filePreviewImg = $('asesoria-comprobante-img');
    var filePreviewName = $('asesoria-comprobante-nombre');
    if (fileInput) {
      fileInput.addEventListener('change', function () {
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
          previewUrl = null;
        }
        var file = fileInput.files && fileInput.files[0];
        if (!file) {
          bookingState.archivoNombre = '';
          if (filePreviewWrap) filePreviewWrap.hidden = true;
          return;
        }
        bookingState.archivoNombre = file.name;
        if (filePreviewWrap) filePreviewWrap.hidden = false;
        if (filePreviewName) filePreviewName.textContent = file.name;
        if (filePreviewImg) {
          if (file.type && file.type.indexOf('image/') === 0) {
            previewUrl = URL.createObjectURL(file);
            filePreviewImg.src = previewUrl;
            filePreviewImg.hidden = false;
          } else {
            filePreviewImg.hidden = true;
            filePreviewImg.removeAttribute('src');
          }
        }
      });
    }

    // Navegación entre pasos
    var btnToStep2 = $('asesoria-next-1');
    if (btnToStep2) {
      btnToStep2.addEventListener('click', function () {
        var temaSel = bookingRoot.querySelector('input[name="asesoria-tema"]:checked');
        var nombre = ($('asesoria-nombre').value || '').trim();
        var franja = $('asesoria-franja').value;
        var nota = ($('asesoria-nota').value || '').trim();

        if (!temaSel) {
          setBookingStatus('Elige el tema principal de tu asesoría.', true);
          return;
        }
        if (!nombre) {
          setBookingStatus('Escribe el nombre con el que te identificas.', true);
          $('asesoria-nombre').focus();
          return;
        }

        bookingState.tema = temaSel.value;
        bookingState.nombre = nombre.slice(0, 80);
        bookingState.franja = franja || cfg.franjas[0];
        bookingState.nota = nota.slice(0, 300);
        bookingState.step = 2;
        setBookingStatus('', false);
        renderStep();
      });
    }

    var btnBack1 = $('asesoria-back-2');
    if (btnBack1) {
      btnBack1.addEventListener('click', function () {
        bookingState.step = 1;
        setBookingStatus('', false);
        renderStep();
      });
    }

    var btnToStep3 = $('asesoria-next-2');
    if (btnToStep3) {
      btnToStep3.addEventListener('click', function () {
        var ref = ($('asesoria-referencia').value || '').trim();
        var pagoConfirmado = $('asesoria-pago-ok');
        if (pagoConfirmado && !pagoConfirmado.checked && !ref && !bookingState.archivoNombre) {
          setBookingStatus('Indica tu número de referencia, adjunta tu captura o marca la confirmación de que enviarás el comprobante por Telegram.', true);
          return;
        }
        bookingState.referencia = ref.slice(0, 40);
        bookingState.step = 3;
        setBookingStatus('', false);
        renderStep();
      });
    }

    var btnBack2 = $('asesoria-back-3');
    if (btnBack2) {
      btnBack2.addEventListener('click', function () {
        bookingState.step = 2;
        setBookingStatus('', false);
        renderStep();
      });
    }

    var btnCopyMsg = $('asesoria-copy-msg');
    if (btnCopyMsg) {
      btnCopyMsg.addEventListener('click', function () {
        copiarTexto(btnCopyMsg.getAttribute('data-copy-msg') || construirMensajeTelegram(), btnCopyMsg);
      });
    }

    aplicarMetodo('bs');
    renderStep();
  }

  /* ---------- 4. Espacio navegable de la Guía de David (FTM · MTF · Legal · Cirugía) ---------- */
  var guiaData = window.UNITRANS_DAVID_GUIA;
  var guiaGrid = document.getElementById('david-guia-grid');
  var guiaFiltros = document.querySelectorAll('[data-guia-filtro]');

  if (guiaData && guiaGrid && Array.isArray(guiaData.modulos)) {
    var renderGuiaModulos = function (filtro) {
      guiaGrid.textContent = '';
      var visibles = guiaData.modulos.filter(function (m) {
        if (filtro === 'todos') return true;
        if (filtro === 'ftm') return m.ruta === 'ftm' || m.ruta === 'general' || m.ruta === 'cuidados' || m.ruta === 'legal' || m.id === 'mod-cirugia-ftm';
        if (filtro === 'mtf') return m.ruta === 'mtf' || m.ruta === 'general' || m.ruta === 'cuidados' || m.ruta === 'legal' || m.id === 'mod-cirugia-mtf';
        return m.ruta === filtro;
      });

      visibles.forEach(function (mod) {
        var det = document.createElement('details');
        det.className = 'guia-card card';

        var sum = document.createElement('summary');
        sum.className = 'guia-card__summary';

        var meta = document.createElement('div');
        meta.className = 'guia-card__head';
        var tag = document.createElement('span');
        tag.className = 'seg-tag';
        tag.textContent = mod.etiqueta;
        var title = document.createElement('h4');
        title.textContent = mod.titulo;
        var desc = document.createElement('p');
        desc.className = 'small muted';
        desc.textContent = mod.resumen;
        meta.appendChild(tag);
        meta.appendChild(title);
        meta.appendChild(desc);

        var plus = document.createElement('span');
        plus.className = 'guia-card__toggle';
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';

        sum.appendChild(meta);
        sum.appendChild(plus);
        det.appendChild(sum);

        var ul = document.createElement('ul');
        ul.className = 'guia-card__list';
        (mod.puntos || []).forEach(function (punto) {
          var li = document.createElement('li');
          li.textContent = punto;
          ul.appendChild(li);
        });
        det.appendChild(ul);
        guiaGrid.appendChild(det);
      });
    };

    guiaFiltros.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-guia-filtro') || 'todos';
        guiaFiltros.forEach(function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        renderGuiaModulos(f);
      });
    });

    renderGuiaModulos('todos');
  }

  /* ---------- 5. Guía rápida de texto de David (chat interactivo) ---------- */
  var chatLog = document.getElementById('david-chat-log');
  var chatForm = document.getElementById('david-chat-form');
  var chatInput = document.getElementById('david-chat-input');
  var chatChips = document.getElementById('david-chat-chips');
  var chatDirectLink = document.getElementById('david-chat-telegram');

  if (guiaData && chatLog && chatForm && chatInput) {
    var normalizar = function (str) {
      return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    var interpolar = function (txt) {
      return String(txt || '')
        .replace(/\{\{BS\}\}/g, textoBs)
        .replace(/\{\{USDT\}\}/g, textoUsdt);
    };

    var agregarMensaje = function (rol, texto) {
      var art = document.createElement('div');
      art.className = 'chat-msg chat-msg--' + rol;

      var author = document.createElement('span');
      author.className = 'chat-msg__author';
      author.textContent = rol === 'bot' ? 'Guía de David · Unitrans' : 'Tú';

      var body = document.createElement('p');
      body.className = 'chat-msg__text';
      body.textContent = texto;

      art.appendChild(author);
      art.appendChild(body);
      chatLog.appendChild(art);
      chatLog.scrollTop = chatLog.scrollHeight;
    };

    var buscarRespuestaLocal = function (pregunta) {
      var q = normalizar(pregunta);
      if (!q) return guiaData.fallback;

      var palabras = q.split(' ').filter(function (w) { return w.length >= 2; });
      var mejor = null;
      var mejorPuntaje = 0;

      guiaData.faqs.forEach(function (item) {
        var score = 0;
        item.keywords.forEach(function (kw) {
          var k = normalizar(kw);
          if (q.indexOf(k) > -1) {
            score += k.indexOf(' ') > -1 ? 4 : 2;
          } else {
            palabras.forEach(function (w) {
              if (k === w || (w.length >= 4 && k.indexOf(w) > -1)) score += 1;
            });
          }
        });
        if (score > mejorPuntaje) {
          mejorPuntaje = score;
          mejor = item;
        }
      });

      if (mejor && mejorPuntaje >= 2) {
        return interpolar(mejor.respuesta);
      }
      return interpolar(guiaData.fallback);
    };

    var procesarPregunta = function (pregunta) {
      var texto = String(pregunta || '').trim();
      if (!texto) return;

      agregarMensaje('user', texto);

      if (chatDirectLink) {
        chatDirectLink.href = cfg.telegramUrl + '?text=' + encodeURIComponent('Hola David, tengo una duda desde la web de Unitrans: ' + texto);
      }

      // Preparado para webhook futuro si se configura en david-guia-data.js
      if (guiaData.webhookUrl) {
        fetch(guiaData.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: texto, mode: 'text', source: 'unitrans-web' })
        })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (j) {
            agregarMensaje('bot', (j && (j.replyText || j.reply)) || buscarRespuestaLocal(texto));
          })
          .catch(function () {
            agregarMensaje('bot', buscarRespuestaLocal(texto));
          });
        return;
      }

      agregarMensaje('bot', buscarRespuestaLocal(texto));
    };

    // Mensaje inicial + chips de preguntas rápidas
    agregarMensaje('bot', interpolar(guiaData.saludo));

    if (chatChips) {
      guiaData.sugerencias.forEach(function (s) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip chat-chip';
        btn.textContent = s;
        btn.addEventListener('click', function () {
          procesarPregunta(s);
        });
        chatChips.appendChild(btn);
      });
    }

    chatForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var val = chatInput.value.trim();
      if (!val) return;
      chatInput.value = '';
      procesarPregunta(val);
    });
  }
})();
