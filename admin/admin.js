/* Panel privado de la Fundación Unitrans.
 * Esta página no trae datos: los pide a /api/admin/datos, que solo responde con sesión iniciada. */
(function () {
  'use strict';

  var dias = 30;
  try { dias = Number(localStorage.getItem('unitrans-admin-dias')) || 30; } catch (e) {}
  var $ = function (sel) { return document.querySelector(sel); };
  var fmt = new Intl.NumberFormat('es-VE');
  var paises = null;
  try { paises = new Intl.DisplayNames(['es'], { type: 'region' }); } catch (e) {}
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function esc(t) {
    return String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return n === null || n === undefined || isNaN(n) ? '—' : fmt.format(n); }
  function fechaCorta(iso) { var p = String(iso).split('-'); return Number(p[2]) + ' ' + MESES[Number(p[1]) - 1]; }
  function mesCorto(ym) { var p = String(ym).split('-'); return MESES[Number(p[1]) - 1] + ' ' + p[0].slice(2); }

  /* ---------- Sesión ---------- */

  function mostrarEntrada(mensaje) {
    $('#panel').hidden = true;
    $('#entrada').hidden = false;
    var err = $('#error-entrada');
    err.hidden = !mensaje;
    err.textContent = mensaje || '';
    $('#clave').focus();
  }

  $('#form-entrada').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var boton = ev.target.querySelector('button');
    boton.disabled = true;
    fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ clave: $('#clave').value }),
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        boton.disabled = false;
        if (x.r.ok) { $('#clave').value = ''; cargar(); }
        else mostrarEntrada(x.j.error || 'No se pudo entrar');
      })
      .catch(function () { boton.disabled = false; mostrarEntrada('Sin conexión. Inténtalo de nuevo.'); });
  });

  $('#salir').addEventListener('click', function () {
    fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).finally(function () {
      ['#registros', '#visitas', '#instagram'].forEach(function (s) { $(s).innerHTML = ''; });
      mostrarEntrada('');
    });
  });

  document.querySelectorAll('.periodos button').forEach(function (b) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.dias) === dias));
    b.addEventListener('click', function () {
      dias = Number(b.dataset.dias);
      try { localStorage.setItem('unitrans-admin-dias', String(dias)); } catch (e) {}
      document.querySelectorAll('.periodos button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      cargar();
    });
  });
  $('#actualizar').addEventListener('click', function () { cargar(true); });

  function cargar(fresco) {
    $('#estado-carga').textContent = 'Cargando datos…';
    fetch('/api/admin/datos?dias=' + dias + (fresco ? '&fresco=1' : ''), { credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.r.status === 401) return mostrarEntrada('');
        if (!x.r.ok) return mostrarEntrada(x.j.error || 'El panel no está disponible.');
        $('#entrada').hidden = true;
        $('#panel').hidden = false;
        pintar(x.j);
      })
      .catch(function () { $('#estado-carga').textContent = 'No se pudieron cargar los datos. Revisa tu conexión.'; });
  }

  /* ---------- Piezas ---------- */

  function cambio(actual, anterior) {
    if (!anterior) return '';
    var p = Math.round((actual - anterior) / anterior * 100);
    return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p) + '% frente a los ' + dias + ' días anteriores';
  }

  function cifras(lista) {
    return '<div class="cifras">' + lista.map(function (c) {
      return '<div class="tarjeta"><div class="cifra__valor">' + esc(c.valor) + '</div><div class="cifra__nombre">' + esc(c.nombre) +
        '</div>' + (c.cambio ? '<div class="cifra__cambio">' + esc(c.cambio) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function tablaOculta(filas, columnas) {
    return '<details class="tabla"><summary>Ver como tabla</summary><table><thead><tr>' +
      columnas.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      filas.map(function (f) { return '<tr>' + f.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></details>';
  }

  function listaBarras(titulo, datos, campo, nombreDe) {
    campo = campo || 'valor';
    if (!datos || !datos.length) return '<div class="tarjeta"><h3>' + esc(titulo) + '</h3><p class="tenue">Sin datos todavía.</p></div>';
    var max = Math.max.apply(null, datos.map(function (d) { return d[campo] || 0; })) || 1;
    var total = datos.reduce(function (a, d) { return a + (d[campo] || 0); }, 0) || 1;
    return '<div class="tarjeta"><h3>' + esc(titulo) + '</h3><ul class="lista-barras">' + datos.map(function (d) {
      var nombre = nombreDe ? nombreDe(d.nombre) : d.nombre;
      return '<li><span class="nombre" title="' + esc(nombre) + '">' + esc(nombre) + '</span><span class="valor">' + num(d[campo]) +
        ' · ' + Math.round(d[campo] / total * 100) + '%</span><span class="pista"><span class="relleno" style="width:' +
        Math.max(1, d[campo] / max * 100).toFixed(1) + '%"></span></span></li>';
    }).join('') + '</ul></div>';
  }

  function escalaY(max) {
    if (max <= 4) return { tope: Math.max(max, 1), paso: 1 };
    var bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto)));
    var paso = [1, 2, 5, 10].map(function (m) { return m * mag; }).find(function (p) { return p >= bruto; });
    return { tope: Math.ceil(max / paso) * paso, paso: paso };
  }

  var ANCHO = 640, ALTO = 220, IZQ = 34, ABAJO = 22, ARRIBA = 8;

  function rejillaY(esc_) {
    var s = '';
    for (var v = 0; v <= esc_.tope; v += esc_.paso) {
      var y = ALTO - ABAJO - (v / esc_.tope) * (ALTO - ABAJO - ARRIBA);
      s += '<line class="linea-rejilla" x1="' + IZQ + '" x2="' + ANCHO + '" y1="' + y + '" y2="' + y + '"/>' +
        '<text class="eje" x="' + (IZQ - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt.format(v) + '</text>';
    }
    return s;
  }

  // Barras verticales; cada barra con su tooltip
  function graficoBarras(titulo, datos, etiqueta, textoTooltip) {
    if (!datos.length) return '';
    var max = Math.max.apply(null, datos.map(function (d) { return d.valor; }));
    var e = escalaY(max), n = datos.length;
    var paso = (ANCHO - IZQ) / n, ancho = Math.max(2, Math.min(36, paso - 2));
    var cadaCuanto = Math.ceil(n / Math.max(3, Math.floor((ANCHO - IZQ) / 62)));
    var s = rejillaY(e);
    datos.forEach(function (d, i) {
      var h = (d.valor / e.tope) * (ALTO - ABAJO - ARRIBA), x = IZQ + i * paso + (paso - ancho) / 2, y = ALTO - ABAJO - h;
      var r = Math.min(4, ancho / 2, h);
      var forma = h > 0
        ? 'M' + x + ',' + (ALTO - ABAJO) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + ancho - r) +
          'Q' + (x + ancho) + ',' + y + ' ' + (x + ancho) + ',' + (y + r) + 'V' + (ALTO - ABAJO) + 'Z'
        : '';
      s += '<g data-tip="' + esc(textoTooltip(d)) + '"><rect class="zona" x="' + (IZQ + i * paso) + '" y="' + ARRIBA + '" width="' + paso +
        '" height="' + (ALTO - ABAJO - ARRIBA) + '"/>' + (forma ? '<path class="barra-dato" d="' + forma + '"/>' : '') + '</g>';
      if (i % cadaCuanto === 0) s += '<text class="eje" x="' + (IZQ + i * paso + paso / 2) + '" y="' + (ALTO - 6) + '" text-anchor="middle">' + esc(etiqueta(d)) + '</text>';
    });
    return '<div class="tarjeta grafico ancho"><h3>' + esc(titulo) + '</h3><svg viewBox="0 0 ' + ANCHO + ' ' + ALTO + '" role="img" aria-label="' + esc(titulo) + '">' + s + '</svg>' +
      tablaOculta(datos.map(function (d) { return [etiqueta(d), num(d.valor)]; }), ['Fecha', 'Cantidad']) + '</div>';
  }

  // Líneas por día (hasta 2 series en la misma escala) con guía y tooltip
  function graficoLineas(titulo, fechas, series) {
    if (!fechas.length) return '';
    var max = Math.max.apply(null, series.map(function (s) { return Math.max.apply(null, s.valores); }));
    var e = escalaY(max), n = fechas.length;
    var xDe = function (i) { return IZQ + (n === 1 ? (ANCHO - IZQ) / 2 : i * (ANCHO - IZQ) / (n - 1)); };
    var yDe = function (v) { return ALTO - ABAJO - (v / e.tope) * (ALTO - ABAJO - ARRIBA); };
    var s = rejillaY(e);
    var cadaCuanto = Math.ceil(n / Math.max(3, Math.floor((ANCHO - IZQ) / 62)));
    fechas.forEach(function (f, i) {
      if (i % cadaCuanto === 0) s += '<text class="eje" x="' + xDe(i) + '" y="' + (ALTO - 6) + '" text-anchor="middle">' + esc(fechaCorta(f)) + '</text>';
    });
    series.forEach(function (serie, k) {
      s += '<polyline fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="serie-' + (k + 1) + '" points="' +
        serie.valores.map(function (v, i) { return xDe(i).toFixed(1) + ',' + yDe(v).toFixed(1); }).join(' ') + '"/>';
    });
    s += '<line class="guia" y1="' + ARRIBA + '" y2="' + (ALTO - ABAJO) + '" x1="-10" x2="-10" visibility="hidden"/>';
    var franja = (ANCHO - IZQ) / Math.max(n - 1, 1);
    fechas.forEach(function (f, i) {
      var tip = fechaCorta(f) + ' · ' + series.map(function (se) { return se.nombre + ': ' + num(se.valores[i]); }).join(' · ');
      s += '<rect class="zona" data-x="' + xDe(i) + '" data-tip="' + esc(tip) + '" x="' + (xDe(i) - franja / 2) + '" y="' + ARRIBA + '" width="' + franja + '" height="' + (ALTO - ABAJO - ARRIBA) + '"/>';
    });
    var leyenda = series.length > 1 ? '<div class="leyenda">' + series.map(function (se, k) {
      return '<span style="--c: var(--' + (k === 0 ? 'marca' : 'serie-2') + ')">' + esc(se.nombre) + '</span>';
    }).join('') + '</div>' : '';
    return '<div class="tarjeta grafico ancho"><h3>' + esc(titulo) + '</h3>' + leyenda + '<svg viewBox="0 0 ' + ANCHO + ' ' + ALTO + '" role="img" aria-label="' + esc(titulo) + '">' + s + '</svg>' +
      tablaOculta(fechas.map(function (f, i) { return [fechaCorta(f)].concat(series.map(function (se) { return num(se.valores[i]); })); }), ['Fecha'].concat(series.map(function (se) { return se.nombre; }))) + '</div>';
  }

  function avisoConfigurar(pasos) {
    return '<div class="tarjeta aviso"><h3>Falta conectar esta fuente</h3><ol>' + pasos.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ol></div>';
  }
  function avisoError(texto) {
    return '<div class="tarjeta aviso aviso--error"><h3>No se pudieron leer estos datos</h3><p>' + esc(texto) + '</p></div>';
  }

  /* ---------- Secciones ---------- */

  function pintarRegistros(r) {
    if (r.configurar) return avisoConfigurar([
      'Pega el <code>Codigo.gs</code> nuevo en el Apps Script de la hoja <strong>"Formularios de Atención UNITRANS2020 (respuestas)"</strong> y publícalo con <em>Gestionar implementaciones → ✏️ → Nueva versión</em>.',
      'En ese editor elige la función <code>crearClaveEstadisticas</code> y pulsa ▶ <strong>Ejecutar</strong>. Copia la clave que sale en el registro.',
      'Guárdala en Vercel como <code>APPS_SCRIPT_ESTADISTICAS_CLAVE</code> y vuelve a desplegar.',
    ]);
    if (!r.ok) return avisoError(r.error);
    return cifras([
      { valor: num(r.total), nombre: 'Personas registradas en total' },
      { valor: num(r.enRango), nombre: 'Nuevas en los últimos ' + r.dias + ' días', cambio: cambio(r.enRango, r.rangoAnterior) },
      { valor: num(r.mesActual), nombre: 'Este mes' },
      { valor: num(r.menores), nombre: 'Menores de 18 (total)' },
    ]) + '<div class="rejilla rejilla--2">' +
      graficoBarras('Registros por día (últimos ' + r.dias + ' días)', r.porDia.length > 92 ? agruparPorSemana(r.porDia) : r.porDia,
        function (d) { return fechaCorta(d.fecha); }, function (d) { return (d.semana ? 'Semana del ' : '') + fechaCorta(d.fecha) + ': ' + num(d.valor) + ' registro(s)'; }) +
      graficoBarras('Registros por mes (último año)', r.porMes.map(function (m) { return { fecha: m.mes, valor: m.valor }; }),
        function (d) { return mesCorto(d.fecha); }, function (d) { return mesCorto(d.fecha) + ': ' + num(d.valor) + ' registro(s)'; }) +
      listaBarras('Estado donde viven', r.estado) +
      listaBarras('Identidad de género', r.identidad) +
      listaBarras('Edad', r.edades) +
      listaBarras('Sexo asignado al nacer', r.sexo) +
      '<div class="ancho">' + listaBarras('Intervenciones de interés', r.intervenciones) + '</div>' +
      '</div><p class="tenue">Fuente: pestaña "' + esc(r.hoja) + '" de la hoja del formulario. Solo se muestran conteos, nunca datos personales.</p>';
  }

  function agruparPorSemana(lista) {
    var salida = [];
    for (var i = 0; i < lista.length; i += 7) {
      var trozo = lista.slice(i, i + 7);
      salida.push({ fecha: trozo[0].fecha, semana: true, valor: trozo.reduce(function (a, x) { return a + x.valor; }, 0) });
    }
    return salida;
  }

  function nombrePais(c) {
    if (!c || c.length !== 2) return c;
    try { return paises ? paises.of(c.toUpperCase()) : c; } catch (e) { return c; }
  }
  function nombreDispositivo(d) { return { desktop: 'Computadora', mobile: 'Teléfono', tablet: 'Tableta' }[String(d).toLowerCase()] || d; }
  function nombrePagina(p) { return { '/': 'Inicio', '/index.html': 'Inicio (index.html)', '/acompanamiento.html': 'Acompañamiento', '/contacto.html': 'Contacto' }[p] || p; }

  function pintarVisitas(v) {
    if (v.configurar) return avisoConfigurar([
      'En Vercel entra a <a href="https://vercel.com/account/settings/tokens" target="_blank" rel="noopener">Account Settings → Tokens</a> y crea un token con acceso al equipo donde está la web.',
      'Guárdalo en el proyecto como <code>VERCEL_ANALYTICS_TOKEN</code> y vuelve a desplegar.',
    ]);
    if (!v.ok) return avisoError(v.error);
    return cifras([
      { valor: num(v.vistas), nombre: 'Páginas vistas (' + v.dias + ' días)', cambio: cambio(v.vistas, v.vistasPeriodoAnterior) },
      { valor: num(v.visitantes), nombre: 'Visitantes únicos' },
      { valor: v.vistas && v.visitantes ? (v.vistas / v.visitantes).toFixed(1) : '—', nombre: 'Páginas por visitante' },
    ]) + '<div class="rejilla rejilla--2">' +
      graficoLineas('Visitas por día', v.porDia.map(function (d) { return d.fecha; }), [
        { nombre: 'Páginas vistas', valores: v.porDia.map(function (d) { return d.vistas; }) },
        { nombre: 'Visitantes', valores: v.porDia.map(function (d) { return d.visitantes; }) },
      ]) +
      listaBarras('Páginas más vistas', v.paginas, 'vistas', nombrePagina) +
      listaBarras('De dónde llegan', v.origenes, 'visitantes') +
      listaBarras('Países', v.paises, 'visitantes', nombrePais) +
      listaBarras('Dispositivos', v.dispositivos, 'visitantes', nombreDispositivo) +
      '</div><p class="tenue">Fuente: Vercel Web Analytics (sin cookies). Los días se cuentan en hora UTC.</p>';
  }

  function pintarInstagram(g) {
    if (g.configurar) return avisoConfigurar([
      'La cuenta de Instagram de la Fundación tiene que ser <strong>profesional</strong> (Empresa o Creador).',
      'Genera un token de larga duración de la <em>Instagram API</em> (te guío paso a paso en el chat).',
      'Guárdalo en Vercel como <code>INSTAGRAM_TOKEN</code> y vuelve a desplegar. El token dura 60 días.',
    ]);
    if (!g.ok) return avisoError(g.error);
    var t = g.totales || {};
    var html = cifras([
      { valor: num(g.seguidores), nombre: 'Seguidores de @' + g.usuario },
      { valor: num(t.reach), nombre: 'Cuentas alcanzadas (' + g.dias + ' días)' },
      { valor: num(t.views), nombre: 'Visualizaciones (' + g.dias + ' días)' },
      { valor: num(t.total_interactions), nombre: 'Interacciones (' + g.dias + ' días)' },
      { valor: num(t.profile_links_taps), nombre: 'Toques en enlaces del perfil' },
      { valor: num(g.publicaciones), nombre: 'Publicaciones' },
    ]);
    if (g.dias < dias) html += '<p class="tenue">Instagram solo da hasta 30 días por consulta; estas cifras son de los últimos 30 días.</p>';
    html += '<div class="rejilla rejilla--2">';
    if (g.alcancePorDia.length) {
      html += graficoLineas('Cuentas alcanzadas por día', g.alcancePorDia.map(function (d) { return d.fecha; }), [{ nombre: 'Alcance', valores: g.alcancePorDia.map(function (d) { return d.valor; }) }]);
    }
    if (g.seguidoresNuevosPorDia.length) {
      html += graficoBarras('Seguidores nuevos por día', g.seguidoresNuevosPorDia, function (d) { return fechaCorta(d.fecha); }, function (d) { return fechaCorta(d.fecha) + ': ' + num(d.valor) + ' seguidor(es) nuevo(s)'; });
    }
    html += listaBarras('Interacciones por tipo', [
      { nombre: 'Me gusta', valor: t.likes }, { nombre: 'Comentarios', valor: t.comments },
      { nombre: 'Compartidos', valor: t.shares }, { nombre: 'Guardados', valor: t.saves },
    ].filter(function (x) { return typeof x.valor === 'number'; }));
    html += '</div>';
    if (g.recientes.length) {
      html += '<div class="tarjeta" style="margin-top:12px"><h3>Publicaciones recientes</h3><div class="publicaciones">' + g.recientes.map(function (p) {
        var fecha = p.fecha ? new Date(p.fecha).toLocaleDateString('es-VE', { day: 'numeric', month: 'short' }) : '';
        return '<a class="publicacion" href="' + esc(p.enlace) + '" target="_blank" rel="noopener">' +
          (p.imagen ? '<img src="' + esc(p.imagen) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="sin-imagen"></span>') +
          '<div><div>' + esc(p.texto || p.tipo) + '</div><div class="meta">' + esc(p.tipo) + ' · ' + esc(fecha) + ' · ♥ ' + num(p.meGusta) + ' · 💬 ' + num(p.comentarios) + '</div></div></a>';
      }).join('') + '</div></div>';
    }
    (g.avisos || []).forEach(function (a) { html += '<p class="tenue">' + esc(a) + '</p>'; });
    return html;
  }

  var ultimo = null, anchoPintado = 0;
  function pintar(d) {
    ultimo = d;
    // Los gráficos se dibujan al ancho real de la pantalla, así el texto de los ejes no se encoge
    anchoPintado = document.querySelector('.contenido').clientWidth;
    ANCHO = Math.max(280, anchoPintado - 32 - 38);
    $('#registros').innerHTML = pintarRegistros(d.registros || {});
    $('#visitas').innerHTML = pintarVisitas(d.visitas || {});
    $('#instagram').innerHTML = pintarInstagram(d.instagram || {});
    $('#estado-carga').textContent = 'Datos de las ' + new Date(d.generado).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }).replace(/\.$/, '') + '.';
  }

  /* ---------- Tooltip ---------- */

  var tip = $('#tooltip');
  function ocultar() { tip.hidden = true; document.querySelectorAll('.guia').forEach(function (g) { g.setAttribute('visibility', 'hidden'); }); document.querySelectorAll('.barra-dato.activa').forEach(function (b) { b.classList.remove('activa'); }); }
  document.addEventListener('pointermove', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-tip]');
    if (!el) return ocultar();
    ocultar();
    tip.textContent = el.getAttribute('data-tip');
    tip.hidden = false;
    var x = Math.min(ev.clientX + 12, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = (ev.clientY - tip.offsetHeight - 10) + 'px';
    var barra = el.querySelector && el.querySelector('.barra-dato');
    if (barra) barra.classList.add('activa');
    if (el.hasAttribute('data-x')) {
      var guia = el.ownerSVGElement.querySelector('.guia');
      guia.setAttribute('x1', el.getAttribute('data-x')); guia.setAttribute('x2', el.getAttribute('data-x'));
      guia.setAttribute('visibility', 'visible');
    }
  });
  document.addEventListener('scroll', ocultar, { passive: true });

  var espera;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(function () {
      if (ultimo && !$('#panel').hidden && Math.abs(document.querySelector('.contenido').clientWidth - anchoPintado) > 40) pintar(ultimo);
    }, 200);
  });

  cargar();
})();
