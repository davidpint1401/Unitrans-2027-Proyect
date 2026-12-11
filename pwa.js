/* Fundación Unitrans — Service Worker y descarga/instalación universal de Unitrans App (PWA) */
(function () {
  'use strict';

  var DISMISS_KEY = 'unitrans-pwa-banner-dismissed';
  var deferredPrompt = null;

  /* ---------- 1. Registro del Service Worker ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {
        /* Falla silenciosa en modo privado o sin soporte */
      });
    });
  }

  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);

  /* ---------- 2. Modal de ayuda cuando el navegador no dispara prompt automático ---------- */
  var crearModalGuia = function () {
    var existing = document.getElementById('pwa-help-modal');
    if (existing) return existing;

    var overlay = document.createElement('div');
    overlay.id = 'pwa-help-modal';
    overlay.className = 'pwa-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'pwa-modal-title');
    overlay.hidden = true;

    var card = document.createElement('div');
    card.className = 'pwa-modal__card card';

    var head = document.createElement('div');
    head.className = 'pwa-modal__head';
    var img = document.createElement('img');
    img.src = 'assets/icons/icon-192.png';
    img.alt = '';
    img.width = 48;
    img.height = 48;
    img.className = 'pwa-banner__icon';
    var titleWrap = document.createElement('div');
    var h3 = document.createElement('h3');
    h3.id = 'pwa-modal-title';
    h3.textContent = 'Descargar Unitrans App';
    var sub = document.createElement('p');
    sub.className = 'small muted';
    sub.textContent = 'Sin ocupar espacio en tiendas y 100% privada en tu teléfono.';
    titleWrap.appendChild(h3);
    titleWrap.appendChild(sub);
    head.appendChild(img);
    head.appendChild(titleWrap);
    card.appendChild(head);

    var ol = document.createElement('ol');
    ol.className = 'steps steps--compact';

    var pasos = isIOS
      ? [
          ['Abre esta web en Safari', 'Toca el botón Compartir (cuadrado con flecha hacia arriba) en la barra inferior.'],
          ['Elige "Agregar a pantalla de inicio"', 'Desliza hacia abajo en el menú y pulsa Agregar a pantalla de inicio.'],
          ['Confirma en "Agregar"', 'Listo: tendrás el ícono de Unitrans App en tu teléfono con tus precios, dosis y recordatorios.']
        ]
      : isAndroid
        ? [
            ['Abre el menú del navegador (⋮)', 'En Chrome o Edge, toca los tres puntos arriba a la derecha.'],
            ['Toca "Instalar aplicación" o "Agregar a pantalla principal"', 'Confirma en el aviso que aparece en pantalla.'],
            ['Abre Unitrans App desde tu inicio', 'Podrás ver precios BCV, seguimiento hormonal, citas médicas y guía de David al instante.']
          ]
        : [
            ['Busca el ícono de instalar en la barra de direcciones', 'En Chrome o Edge (computadora), aparece a la derecha de la URL.'],
            ['Haz clic en "Instalar Unitrans App"', 'También puedes abrir esta misma web desde tu teléfono Android o iPhone para instalarla allí.']
          ];

    pasos.forEach(function (item, idx) {
      var li = document.createElement('li');
      var num = document.createElement('span');
      num.className = 'steps__num';
      num.setAttribute('aria-hidden', 'true');
      num.textContent = String(idx + 1);
      var body = document.createElement('div');
      var st = document.createElement('strong');
      st.textContent = item[0];
      var p = document.createElement('p');
      p.className = 'small';
      p.textContent = item[1];
      body.appendChild(st);
      body.appendChild(p);
      li.appendChild(num);
      li.appendChild(body);
      ol.appendChild(li);
    });
    card.appendChild(ol);

    var actions = document.createElement('div');
    actions.className = 'seg-actions-row';
    var btnGo = document.createElement('a');
    btnGo.className = 'btn btn-outline btn--sm';
    btnGo.href = 'app.html';
    btnGo.textContent = 'Abrir Unitrans App';
    var btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'btn btn-primary btn--sm';
    btnClose.textContent = 'Entendido';
    btnClose.addEventListener('click', function () { overlay.hidden = true; });
    actions.appendChild(btnClose);
    actions.appendChild(btnGo);
    card.appendChild(actions);

    overlay.appendChild(card);
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) overlay.hidden = true;
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !overlay.hidden) overlay.hidden = true;
    });
    document.body.appendChild(overlay);
    return overlay;
  };

  /* ---------- 3. Botones universales [data-pwa-install] en toda la web ---------- */
  var actualizarBotones = function () {
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      if (isStandalone) {
        btn.textContent = 'Unitrans App instalada';
        btn.disabled = true;
      }
    });
  };

  var ejecutarInstalacion = function (btn) {
    if (isStandalone) return;
    if (deferredPrompt) {
      if (btn) btn.disabled = true;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function (choice) {
        deferredPrompt = null;
        if (btn) btn.disabled = false;
        if (choice && choice.outcome === 'accepted') {
          isStandalone = true;
          actualizarBotones();
          var b = document.getElementById('pwa-install-banner');
          if (b) b.hidden = true;
        }
      }).catch(function () {
        if (btn) btn.disabled = false;
      });
      return;
    }
    var modal = crearModalGuia();
    modal.hidden = false;
  };

  document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
    btn.addEventListener('click', function () { ejecutarInstalacion(btn); });
  });
  actualizarBotones();

  /* ---------- 4. Banner sutil de instalación en acompanamiento.html ---------- */
  var banner = document.getElementById('pwa-install-banner');
  var btnDismiss = document.getElementById('pwa-dismiss-btn');
  var iosGuide = document.getElementById('pwa-ios-guide');
  var bannerText = document.getElementById('pwa-banner-text');

  var isDismissed = function () {
    try {
      var ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return ts > 0 && (Date.now() - ts) < 14 * 24 * 60 * 60 * 1000;
    } catch (e) {
      return false;
    }
  };

  var LAUNCH_TS = new Date('2027-01-01T00:00:00-04:00').getTime();
  var isLaunched = Date.now() >= LAUNCH_TS;
  var isAppPage = /\/app\.html$/i.test(location.pathname);

  var mostrarBanner = function () {
    if (!banner || isStandalone || isDismissed()) return;
    if (!isLaunched && !isAppPage) return;
    banner.hidden = false;
    if (isIOS && iosGuide) {
      iosGuide.hidden = false;
      if (bannerText) {
        bannerText.textContent = 'Descarga Unitrans App en tu pantalla de inicio para abrir tu seguimiento hormonal, precios BCV y recordatorios al instante.';
      }
    }
  };

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    mostrarBanner();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    isStandalone = true;
    actualizarBotones();
    if (banner) banner.hidden = true;
  });

  if (btnDismiss && banner) {
    btnDismiss.addEventListener('click', function () {
      banner.hidden = true;
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) { /* modo privado */ }
    });
  }

  // Mostrar el banner de descarga suavemente también si no ha sido descartado ni está instalada
  if (!isStandalone && !isDismissed()) {
    mostrarBanner();
  }
})();
