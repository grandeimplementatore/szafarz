/* Szafarz 3.0 – service worker: aplikacja działa także bez zasięgu (np. na klatce schodowej).
 *  • strony, skrypty, style i czcionki – kopia na urządzeniu, odświeżana w tle,
 *  • dane (/api/stan) – zawsze najpierw z serwera; bez połączenia ostatnia zapisana kopia (z datą),
 *  • kopia powstaje tylko po zalogowaniu hasłem wspólnoty; wylogowanie usuwa ją z urządzenia,
 *  • Ustawienia i logowanie nigdy nie są zapisywane.
 */
'use strict';
var WERSJA = 'szafarz-v1';
var PLIKI = 'sz-pliki-' + WERSJA;
var DANE = 'sz-dane-' + WERSJA;
var STRONY = ['/', '/Kalendarz', '/Planner', '/Chorzy', '/Obrzed', '/ObrzedKroki', '/Wspolnota'];
var ZASOBY = ['/style.css', '/runtime.js', '/sync.js', '/tresci.js', '/liturgia.js', '/vendor/preact.js',
  '/strony/start.js', '/strony/kalendarz.js', '/strony/planner.js', '/strony/chorzy.js', '/strony/obrzed.js', '/strony/obrzed-kroki.js', '/strony/wspolnota.js',
  '/fonts/Lato-Regular.woff', '/fonts/Lato-Bold.woff', '/fonts/Lato-Black.woff', '/fonts/Lato-Italic.woff', '/fonts/Fondamento-Regular.woff',
  '/img/kosciol.webp', '/img/favicon.svg', '/img/icon-192.png', '/manifest.webmanifest'];

function zapisz(cache, url) {
  return fetch(url, { credentials: 'same-origin' }).then(function (r) {
    if (r.ok && !r.redirected) return cache.put(url, r);
  }).catch(function () {});
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(PLIKI).then(function (c) {
    return Promise.all(STRONY.concat(ZASOBY).map(function (u) { return zapisz(c, u); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== PLIKI && k !== DANE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// czas ostatniego wylogowania: odpowiedzi na zapytania wysłane wcześniej nie trafiają już do kopii
var wylogowano = 0;
function wyczysc() { wylogowano = Date.now(); return caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }); }

// dane: najpierw sieć; kopia z datą zapisu; bez sieci – kopia z nagłówkiem X-Szafarz-Offline
function dane(req) {
  var start = Date.now();
  return fetch(req).then(function (r) {
    if (r.status === 401) { wyczysc(); return r; }
    if (r.ok && start > wylogowano) {
      var kopia = r.clone();
      kopia.blob().then(function (b) {
        var h = new Headers(kopia.headers); h.set('X-Szafarz-Zapisano', new Date().toISOString());
        if (start > wylogowano) caches.open(DANE).then(function (c) { if (start > wylogowano) return c.put(req, new Response(b, { status: 200, headers: h })); });
      });
    }
    return r;
  }).catch(function () {
    return caches.open(DANE).then(function (c) { return c.match(req); }).then(function (hit) {
      if (!hit) return new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      var h = new Headers(hit.headers); h.set('X-Szafarz-Offline', hit.headers.get('X-Szafarz-Zapisano') || new Date().toISOString());
      return hit.blob().then(function (b) { return new Response(b, { status: 200, headers: h }); });
    });
  });
}

// strony: najpierw sieć (świeży szablon), bez sieci – kopia
function strona(req) {
  var start = Date.now();
  return fetch(req).then(function (r) {
    if (r.ok && !r.redirected && start > wylogowano) { var k = r.clone(); caches.open(PLIKI).then(function (c) { c.put(new URL(req.url).pathname, k); }); }
    return r;
  }).catch(function () {
    return caches.match(new URL(req.url).pathname).then(function (hit) {
      return hit || new Response('<!doctype html><meta charset="utf-8"><p style="font:16px sans-serif;padding:24px">Brak połączenia, a tej strony nie ma jeszcze na urządzeniu.</p>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    });
  });
}

// czcionki i obrazy: z kopii (zmieniają się rzadko); skrypty i style: najpierw sieć, żeby po wdrożeniu
// strona i jej skrypty zawsze były z tej samej wersji (ETag – zwykle krótka odpowiedź 304)
function plik(req) {
  var url = new URL(req.url);
  return caches.open(PLIKI).then(function (c) {
    if (/^\/(img|fonts)\//.test(url.pathname)) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; });
      });
    }
    return fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; })
      .catch(function () { return c.match(req).then(function (hit) { return hit || Response.error(); }); });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname === '/wyloguj') { e.respondWith(wyczysc().then(function () { return fetch(req); })); return; }
  if (req.method !== 'GET') return;
  if (/^\/(wejscie|ustawienia|Ustawienia|api\/ustawienia|healthz|sw\.js)/.test(url.pathname)) return;
  if (url.pathname === '/api/stan' || url.pathname === '/api/slowo') { e.respondWith(dane(req)); return; }
  if (url.pathname.indexOf('/api/') === 0) return;
  if (req.mode === 'navigate' || STRONY.indexOf(url.pathname) >= 0) { e.respondWith(strona(req)); return; }
  if (ZASOBY.indexOf(url.pathname) >= 0 || /^\/(img|fonts|strony|vendor)\//.test(url.pathname)) { e.respondWith(plik(req)); }
});
