/* Fundación Unitrans — interacciones mínimas: menú móvil y acordeones FAQ */
(function () {
  'use strict';

  /* ---------- Menú hamburguesa ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');

  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      nav.classList.toggle('is-open', open);
    };

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Cerrar con Escape y devolver el foco al botón
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    // Cerrar al elegir un enlace
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    // Restablecer al pasar a escritorio
    window.matchMedia('(min-width: 900px)').addEventListener('change', function (mq) {
      if (mq.matches) setOpen(false);
    });
  }

  /* ---------- Acordeones FAQ ---------- */
  document.querySelectorAll('.faq__button').forEach(function (button) {
    var panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;

    button.addEventListener('click', function () {
      var expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
    });
  });

  /* ---------- Imágenes externas con respaldo ---------- */
  // remove: quita la imagen y deja ver lo que hay debajo (iniciales, nombre)
  // text:   cambia la imagen por su texto alternativo
  var fallback = function (img) {
    if (img.getAttribute('data-fallback') === 'text') {
      var span = document.createElement('span');
      span.className = 'partner__name';
      span.textContent = img.alt;
      img.replaceWith(span);
    } else {
      var strip = img.closest('.logo-strip');
      img.remove();
      if (strip && !strip.querySelector('img')) strip.remove();
    }
  };
  document.querySelectorAll('img[data-fallback]').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) fallback(img);
    else img.addEventListener('error', function () { fallback(img); });
  });

  /* ---------- Precios de hormonas (data/precios.json) ---------- */
  // El archivo lo actualiza cada día GitHub Actions (scripts/actualizar-precios.mjs).
  // Si no carga, se quedan visibles los precios de referencia escritos en el HTML.
  var celdas = document.querySelectorAll('[data-precio]');
  if (celdas.length && window.fetch) {
    var num = function (v) {
      return new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
    };
    var fecha = function (iso) {
      return new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Caracas' }).format(new Date(iso));
    };

    fetch('data/precios.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var tasa = data.tasa;
        var barra = document.querySelector('[data-tasa]');
        if (barra && tasa && Number.isFinite(tasa.usd) && tasa.usd > 0) {
          barra.textContent = 'Tasa oficial BCV: Bs ' + num(tasa.usd) + ' por USD' +
            (Number.isFinite(tasa.eur) && tasa.eur > 0 ? ' · Bs ' + num(tasa.eur) + ' por EUR' : '') +
            (tasa.fecha_valor ? ' · fecha valor ' + fecha(tasa.fecha_valor) : ' · consultada el ' + fecha(tasa.verificado));
          barra.hidden = false;
        }

        celdas.forEach(function (td) {
          var partes = td.getAttribute('data-precio').split('/');
          var p = data.productos && data.productos[partes[0]] && data.productos[partes[0]][partes[1]];
          if (!p || !Number.isFinite(p.usd) || p.usd <= 0) return;

          // Precio principal en la moneda en que lo publica la tienda (€ en Suplementos Venezuela)
          var usd = td.querySelector('.price-usd');
          usd.textContent = p.moneda_origen === 'EUR' && Number.isFinite(p.precio_origen)
            ? '€' + num(p.precio_origen)
            : '$' + num(p.usd);

          var bs = td.querySelector('.price-bs');
          if (!bs) {
            bs = document.createElement('span');
            bs.className = 'price-bs';
            td.insertBefore(bs, td.querySelector('.price-unit'));
          }
          // "≈" cuando el monto es una conversión y no el precio publicado por la tienda
          if (Number.isFinite(p.bs) && p.bs > 0) {
            bs.textContent = (p.moneda_origen === 'VES' ? '' : '≈ ') + 'Bs ' + num(p.bs) +
              (p.moneda_origen === 'EUR' ? ' (tasa €)' : '');
            if (p.moneda_origen === 'VES') usd.textContent = '≈ $' + num(p.usd);
          } else {
            bs.textContent = '';
          }

          if (p.estado === 'ok' && p.verificado) {
            td.title = 'Verificado en la web de la tienda el ' + fecha(p.verificado);
          } else if (p.estado === 'desactualizado' && p.verificado) {
            td.title = 'Último precio verificado el ' + fecha(p.verificado);
            td.classList.add('is-stale');
          } else {
            td.title = 'Precio de referencia de nuestros correos informativos';
          }
        });
      })
      .catch(function () { /* sin conexión o abierto como archivo local */ });
  }

  /* ---------- Contenido con fecha (p. ej. vacaciones) ---------- */
  // data-hasta="AAAA-MM-DD": se ve hasta ese día incluido y luego se quita.
  // data-desde="AAAA-MM-DD": lleva hidden en el HTML y se muestra desde ese día.
  // Las fechas son en hora de Venezuela, así que no hace falta volver a publicar la web.
  var hoy = Date.now();
  var dia = function (iso, hora) { return new Date(iso + 'T' + hora + '-04:00').getTime(); };
  document.querySelectorAll('[data-hasta]').forEach(function (el) {
    if (hoy > dia(el.getAttribute('data-hasta'), '23:59:59')) el.remove();
  });
  document.querySelectorAll('[data-desde]').forEach(function (el) {
    if (hoy >= dia(el.getAttribute('data-desde'), '00:00:00')) el.hidden = false;
  });

  /* ---------- Año actual en el footer ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- Filtro interactivo de especialistas ---------- */
  var botonesEsp = document.querySelectorAll('[data-esp-filtro]');
  var fichasEsp = document.querySelectorAll('#especialistas [data-especialidad]');
  var contadorEsp = document.getElementById('esp-contador');
  if (botonesEsp.length && fichasEsp.length) {
    var aplicarFiltroEsp = function (area) {
      var visibles = 0;
      fichasEsp.forEach(function (ficha) {
        var coincide = area === 'todos' || ficha.getAttribute('data-especialidad') === area;
        ficha.hidden = !coincide;
        if (coincide) visibles++;
      });
      botonesEsp.forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-esp-filtro') === area));
      });
      if (contadorEsp) {
        contadorEsp.textContent = visibles === 1 ? '1 especialista' : visibles + ' especialistas';
      }
    };
    botonesEsp.forEach(function (btn) {
      btn.addEventListener('click', function () {
        aplicarFiltroEsp(btn.getAttribute('data-esp-filtro'));
      });
    });
    aplicarFiltroEsp('todos');
  }

  /* ---------- Pestañas interactivas de terapia hormonal ---------- */
  var tabsHrt = document.querySelectorAll('[data-hrt-tab]');
  var colsHrt = document.querySelectorAll('[data-hrt-grupo]');
  var cajaHrt = document.querySelector('.hrt');
  if (tabsHrt.length && colsHrt.length && cajaHrt) {
    var aplicarTabHrt = function (tab) {
      colsHrt.forEach(function (col) {
        col.hidden = tab !== 'all' && col.getAttribute('data-hrt-grupo') !== tab;
      });
      cajaHrt.classList.toggle('hrt--single', tab !== 'all');
      tabsHrt.forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-hrt-tab') === tab));
      });
    };
    tabsHrt.forEach(function (btn) {
      btn.addEventListener('click', function () {
        aplicarTabHrt(btn.getAttribute('data-hrt-tab'));
      });
    });
  }

  /* ---------- Subnavegación activa al hacer scroll ---------- */
  var enlacesSubnav = document.querySelectorAll('.subnav a[href^="#"]');
  if (enlacesSubnav.length && 'IntersectionObserver' in window) {
    var mapaSecciones = {};
    enlacesSubnav.forEach(function (a) {
      var sec = document.getElementById(a.getAttribute('href').slice(1));
      if (sec) mapaSecciones[sec.id] = a;
    });
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        enlacesSubnav.forEach(function (a) { a.classList.remove('is-active'); });
        if (mapaSecciones[e.target.id]) mapaSecciones[e.target.id].classList.add('is-active');
      });
    }, { rootMargin: '-25% 0px -65% 0px' });
    Object.keys(mapaSecciones).forEach(function (id) {
      obs.observe(document.getElementById(id));
    });
  }

  /* ---------- Botón volver arriba ---------- */
  if (document.body.scrollHeight > 1400) {
    var topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'back-to-top';
    topBtn.hidden = true;
    topBtn.setAttribute('aria-label', 'Volver arriba');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 19V5M5 12l7-7 7 7');
    svg.appendChild(path);
    topBtn.appendChild(svg);
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.appendChild(topBtn);
    var toggleTopBtn = function () { topBtn.hidden = window.scrollY < 480; };
    window.addEventListener('scroll', toggleTopBtn, { passive: true });
    toggleTopBtn();
  }
})();
