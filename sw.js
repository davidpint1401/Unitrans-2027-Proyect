/* Fundación Unitrans — Service Worker (PWA)
 * - Caché del shell estático (incluyendo /app.html) para uso rápido y offline.
 * - Network-first con respaldo en caché para data/precios.json y data/fuentes.json.
 * - Exclusión estricta de caché para /contacto, /admin, /api/* y /_vercel/*.
 */
'use strict';

var CACHE_VERSION = 'unitrans-pwa-v5';
var SHELL_CACHE = CACHE_VERSION + '-shell';
var DATA_CACHE = CACHE_VERSION + '-data';

var SHELL_ASSETS = [
  '/',
  '/index.html',
  '/acompanamiento.html',
  '/app.html',
  '/styles.css',
  '/modulos.css',
  '/main.js',
  '/pwa.js',
  '/registro-config.js',
  '/registro.js',
  '/asesoria-config.js',
  '/david-guia-data.js',
  '/asesoria.js',
  '/seguimiento.js',
  '/app-asesoria.js',
  '/analytics-init.js',
  '/manifest.json',
  '/assets/logo-unitrans.png',
  '/assets/logo-unitrans-blanco.png',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function (cache) { return cache.addAll(SHELL_ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (k) { return k !== SHELL_CACHE && k !== DATA_CACHE; })
            .map(function (k) { return caches.delete(k); })
        );
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Privacidad: nunca cachear contacto, panel admin, API ni analíticas
  if (
    /^\/(contacto|admin)(\.html)?$/i.test(url.pathname) ||
    url.pathname.indexOf('/api/') === 0 ||
    url.pathname.indexOf('/_vercel/') === 0
  ) {
    return;
  }

  // Datos dinámicos (precios BCV): network-first con respaldo offline
  if (url.pathname.indexOf('/data/') === 0) {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(DATA_CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        })
        .catch(function () { return caches.match(req); })
    );
    return;
  }

  // Shell estático: stale-while-revalidate con fallback a app.html / index.html
  event.respondWith(
    caches.match(req).then(function (cached) {
      var networkFetch = fetch(req)
        .then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            var copy = res.clone();
            caches.open(SHELL_CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        })
        .catch(function () {
          if (req.mode === 'navigate') {
            return caches.match('/app.html') || caches.match('/index.html');
          }
          return cached;
        });

      return cached || networkFetch;
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetUrl = (event.notification.data && event.notification.data.url) || '/app.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clients) {
      for (var i = 0; i < clients.length; i++) {
        if (clients[i].url.indexOf('app.html') > -1 && 'focus' in clients[i]) {
          if ('navigate' in clients[i]) {
            return clients[i].navigate(targetUrl).then(function (c) { return c ? c.focus() : null; });
          }
          return clients[i].focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
