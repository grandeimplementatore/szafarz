'use strict';
// Szafarz 3.0 – serwer aplikacji (Node.js + PostgreSQL).
// Cała aplikacja jest dostępna po podaniu hasła wspólnoty (COMMUNITY_ENTRY); Ustawienia wymagają dodatkowo hasła SETTING_ENTRY.
// Baza: harmonogram, szafarze, osiedla, chorzy, wizyty, log zmian harmonogramu, atrybuty i log interakcji. Słowo na dziś – z API Archidiecezji.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const db = require('./lib/db');
const slowo = require('./lib/slowo');
const ust = require('./lib/ustawienia');
const chorzy = require('./lib/chorzy');
const { Blad } = require('./lib/blad');
const { wspolnota, ustawienia, stronaHasla } = require('./lib/wejscie');
const { send, json, readBody, readJson, clientIp, sameOrigin, Limiter } = require('./lib/http');

const PORT = Number(process.env.PORT || 3000);
const PROD = process.env.NODE_ENV === 'production' || !!process.env.DYNO;
const VIEWS = path.join(__dirname, 'views');
const STATIC = path.join(__dirname, 'static');

let pool;
try { pool = db.createPool(); } catch (e) { console.error('[szafarz] BŁĄD KONFIGURACJI: ' + e.message); process.exit(1); }
const q = (sql, p) => pool.query(sql, p);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const KOMPRESUJ = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest', '.txt']);

// ---------- strony ----------
const STRONY = { '/': 'Main', '/Kalendarz': 'Kalendarz', '/Planner': 'Planner', '/Chorzy': 'Chorzy', '/Obrzed': 'Obrzed',
  '/ObrzedKroki': 'ObrzedKroki', '/Wspolnota': 'Wspolnota', '/Ustawienia': 'Ustawienia' };
// dawne adresy osobnych wersji na telefon – teraz każda strona sama dopasowuje układ do ekranu
const STARE = { '/Main': '/', '/Telefon': '/', '/KalendarzTelefon': '/Kalendarz', '/PlannerTelefon': '/Planner', '/ChorzyTelefon': '/Chorzy',
  '/ObrzedTelefon': '/Obrzed', '/WspolnotaTelefon': '/Wspolnota', '/UstawieniaTelefon': '/Ustawienia' };
const dalejOk = (v) => (typeof v === 'string' && (v in STRONY) ? v : '/');

// ---------- pliki statyczne: ETag + gzip, w pamięci po pierwszym odczycie ----------
const pliki = new Map();
function plik(full) {
  let st;
  try { st = fs.statSync(full); } catch (e) { return null; }
  if (!st.isFile()) return null;
  const hit = pliki.get(full);
  if (hit && hit.mtime === st.mtimeMs) return hit;
  const body = fs.readFileSync(full), ext = path.extname(full);
  const v = { mtime: st.mtimeMs, body, type: TYPES[ext] || 'application/octet-stream',
    etag: '"' + crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20) + '"',
    gz: KOMPRESUJ.has(ext) && body.length > 1024 ? zlib.gzipSync(body, { level: 9 }) : null };
  pliki.set(full, v);
  return v;
}
function serve(req, res, full, cache, extra) {
  const f = plik(full);
  if (!f) return send(res, 404, 'Nie ma takiej strony.');
  const h = Object.assign({ 'Content-Type': f.type, 'Cache-Control': cache, ETag: f.etag, Vary: 'Accept-Encoding' }, extra || {});
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, h); return res.end(); }
  if (f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; return send(res, 200, req.method === 'HEAD' ? '' : f.gz, h); }
  return send(res, 200, req.method === 'HEAD' ? '' : f.body, h);
}
function staticPath(p) {
  if (/^\/(style\.css|runtime\.js|sync\.js|tresci\.js|liturgia\.js)$/.test(p)) return path.join(STATIC, p);
  if (/^\/(strony|vendor)\/[a-z0-9-]+\.js$/.test(p)) return path.join(STATIC, p);
  if (/^\/fonts\/[A-Za-z0-9-]+\.(woff|txt)$/.test(p)) return path.join(STATIC, p);
  if (/^\/img\/[a-z0-9-]+\.(jpg|png|svg|webp)$/.test(p)) return path.join(STATIC, p);
  return null;
}

// ---------- nagłówki bezpieczeństwa ----------
const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
  "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'"].join('; ');
function security(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
}

const zapisy = new Limiter(10 * 60e3, 300);       // zapisy z jednego adresu: 300 na 10 minut
const zdarzenia = new Limiter(60e3, 60);         // zdarzenia odkrycia/ukrycia nazwisk: 60 na minutę

function htmlHasla(res, status, opts) {
  send(res, status, stronaHasla(opts), { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
}
const OPIS_WSP = { tytul: 'Szafarz 3.0', podtytul: 'Wspólnota Szafarzy Nadzwyczajnych Komunii Świętej', etykieta: 'Hasło wspólnoty', akcja: '/wejscie',
  opis: 'Podaj hasło wspólnoty. To urządzenie zapamięta logowanie – nie trzeba będzie podawać hasła ponownie.' };
const OPIS_UST = { tytul: 'Ustawienia', podtytul: 'Wspólnota Szafarzy Nadzwyczajnych Komunii Świętej', etykieta: 'Hasło do ustawień', akcja: '/ustawienia/wejscie', wroc: '/' };
const brakHasla = (s) => 'Ta część aplikacji jest niedostępna – nie ustawiono hasła (zmienna ' + s.zmienna + ').';

// Logowanie (wspólnota albo ustawienia) z formularza.
async function logowanie(req, res, strefa, opis) {
  if (!sameOrigin(req)) return send(res, 403, 'Niedozwolone');
  const f = new URLSearchParams(await readBody(req));
  const dalej = strefa === ustawienia ? '/Ustawienia' : dalejOk(f.get('dalej'));
  const ip = clientIp(req);
  const html = (msg, st) => htmlHasla(res, st, Object.assign({}, opis, { dalej, komunikat: msg, wlaczone: strefa.wlaczone() }));
  if (!strefa.wlaczone()) return html(brakHasla(strefa), 503);
  if (strefa.zaDuzoProb(ip)) return html('Zbyt wiele błędnych prób. Spróbuj ponownie za 15 minut.', 429);
  if (!strefa.sprawdzHaslo(f.get('haslo'))) { strefa.blednaProba(ip); return html('Nieprawidłowe hasło.', 401); }
  strefa.udanaProba(ip);
  return send(res, 303, '', { Location: dalej, 'Set-Cookie': strefa.ciasteczko(strefa.token(), strefa.sekund, PROD), 'Cache-Control': 'no-store' });
}

function blad(res, e) {
  if (e instanceof Blad) return json(res, e.status, Object.assign({ error: e.message }, e.extra || {}));
  if (e && e.status === 413) return json(res, 413, { error: 'Za duże dane.' });
  throw e;
}

// ---------- API (tylko dla zalogowanych) ----------
async function api(req, res, p) {
  const m = req.method, ip = clientIp(req);
  if (req.headers['x-requested-with'] !== 'szafarz') return json(res, 403, { error: 'csrf' });
  if (m !== 'GET' && !sameOrigin(req)) return json(res, 403, { error: 'origin' });
  if (m !== 'GET' && zapisy.dolicz(ip)) return json(res, 429, { error: 'Zbyt wiele zmian w krótkim czasie. Odczekaj chwilę.' });
  const parts = p.split('/').slice(2).map((x) => { try { return decodeURIComponent(x); } catch (e) { return '\u0000'; } });   // ['chorzy', 'id']
  const body = m === 'POST' || m === 'PUT' ? await readJson(req) : {};
  if (body === null) return json(res, 400, { error: 'Nieprawidłowe dane.' });

  if (parts[0] === 'stan' && m === 'GET') {
    const [s, ref, atr] = await Promise.all([db.loadStan(q), db.loadRef(q), db.loadAtrybuty(q)]);
    return json(res, 200, { ref, db: s.db, wersje: s.wersje, skrot: s.skrot, config: { nazwiskaUkryte: atr.nazwiska_ukryte === 'true' } });
  }
  if (parts[0] === 'slowo' && m === 'GET') {
    const iso = new URL(req.url, 'http://x').searchParams.get('data') || '';
    const dni = (Date.parse(iso) - Date.now()) / 864e5;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !(Math.abs(dni) < 400)) return json(res, 400, { error: 'data' });
    return json(res, 200, await slowo.pobierz(iso));
  }
  if (parts[0] === 'zdarzenie' && m === 'POST') return zdarzenie(req, res, body, ip);

  const route = m + ' ' + parts[0] + '/' + (parts.length - 1);
  const ops = {
    'POST chorzy/0': () => chorzy.dodajChorego(pool, body, ip),
    'PUT chorzy/1': () => chorzy.zmienChorego(pool, parts[1], body, ip),
    'DELETE chorzy/1': () => chorzy.usunChorego(pool, parts[1], ip),
    'PUT wizyty/2': () => chorzy.ustawWizyte(pool, parts[1], parts[2], body, ip),
    'DELETE wizyty/2': () => chorzy.usunWizyte(pool, parts[1], parts[2], ip),
    'PUT przydzialy/2': () => chorzy.zmienPrzydzial(pool, parts[1], parts[2], body, ip)
  };
  if (!ops[route]) return json(res, 404, { error: 'Nie ma takiej operacji.' });
  try { return json(res, 200, await ops[route]()); } catch (e) { return blad(res, e); }
}

// Zdarzenia bez zapisu danych, które też trafiają do logu: odkrycie i ukrycie nazwisk chorych.
async function zdarzenie(req, res, b, ip) {
  const STR = { Chorzy: 'Nasi Chorzy', Planner: 'Planner' };
  if (!['odkryte', 'ukryte'].includes(b.nazwiska) || !STR[b.strona] || !['komputer', 'telefon'].includes(b.uklad || 'komputer')) return json(res, 400, { error: 'format' });
  if (zdarzenia.dolicz(ip)) return json(res, 429, { error: 'limit' });
  const strona = STR[b.strona] + (b.uklad === 'telefon' ? ' (telefon)' : '');
  const kier = b.nazwiska === 'odkryte' ? 'ukryte → widoczne' : 'widoczne → ukryte';
  if (b.chory != null) {
    if (typeof b.chory !== 'string' || !chorzy.ID.test(b.chory)) return json(res, 400, { error: 'format' });
    const c = (await q('SELECT imie, nazwisko, osiedle FROM sz_chorzy WHERE id = $1', [b.chory])).rows[0];
    if (!c) return json(res, 404, { error: 'brak' });
    await db.log({ query: q }, b.nazwiska === 'odkryte' ? 'Odkryto nazwisko chorego' : 'Ukryto nazwisko chorego',
      'strona: ' + strona + ', ' + c.imie + ' ' + c.nazwisko + ' (osiedle ' + c.osiedle + ') [id ' + b.chory + '], nazwisko: ' + kier, ip);
  } else {
    await db.log({ query: q }, b.nazwiska === 'odkryte' ? 'Odkryto nazwiska chorych' : 'Ukryto nazwiska chorych', 'strona: ' + strona + ', nazwiska: ' + kier, ip);
  }
  return json(res, 200, { ok: true });
}

async function apiUstawien(req, res, p) {
  if (req.headers['x-requested-with'] !== 'szafarz') return json(res, 403, { error: 'csrf' });
  if (!ustawienia.zalogowany(req)) return json(res, 401, { error: 'Wejście do ustawień wygasło – podaj hasło ponownie.' });
  if (req.method !== 'GET' && !sameOrigin(req)) return json(res, 403, { error: 'origin' });
  const ip = clientIp(req);
  if (req.method !== 'GET' && zapisy.dolicz(ip)) return json(res, 429, { error: 'Zbyt wiele zmian w krótkim czasie. Odczekaj chwilę.' });
  const parts = p.split('/').slice(3).map((x) => { try { return decodeURIComponent(x); } catch (e) { return '\u0000'; } });
  try {
    if (req.method === 'GET' && !parts.length) return json(res, 200, await ust.lista(q));
    if (req.method === 'GET' && parts[0] === 'logi') {
      const u = new URL(req.url, 'http://x');
      return json(res, 200, await db.loadLogi(q, u.searchParams.get('przed'), u.searchParams.get('limit') || 100));
    }
    const body = req.method === 'POST' || req.method === 'PUT' ? await readJson(req) : {};
    if (body === null) return json(res, 400, { error: 'Nieprawidłowe dane.' });
    const route = req.method + ' ' + parts[0] + (parts.length > 1 ? '/:x' : '');
    const ops = {
      'POST szafarze': () => ust.dodajSzafarza(pool, body, ip), 'DELETE szafarze/:x': () => ust.usunSzafarza(pool, parts[1], ip),
      'POST osiedla': () => ust.dodajOsiedle(pool, body, ip), 'DELETE osiedla/:x': () => ust.usunOsiedle(pool, parts[1], ip),
      'POST terminy': () => ust.dodajTermin(pool, body, ip), 'DELETE terminy/:x': () => ust.usunTermin(pool, parts[1], ip),
      'PUT szafarze/:x': () => ust.zmienSzafarza(pool, parts[1], body, ip), 'PUT osiedla/:x': () => ust.zmienOsiedle(pool, parts[1], body, ip),
      'PUT terminy/:x': () => ust.zmienTermin(pool, parts[1], body, ip),
      'PUT atrybuty/:x': () => ust.zmienAtrybut(pool, parts[1], body, ip)
    };
    if (!ops[route]) return json(res, 404, { error: 'Nie ma takiej operacji.' });
    return json(res, 200, { message: await ops[route]() });
  } catch (e) { return blad(res, e); }
}

// ---------- obsługa żądań ----------
async function handle(req, res) {
  security(res);
  if (PROD && req.headers['x-forwarded-proto'] === 'http') return send(res, 301, '', { Location: 'https://' + req.headers.host + req.url });
  const p = new URL(req.url, 'http://x').pathname;
  const m = req.method;

  // publiczne: kontrola działania, pliki statyczne, service worker, manifest, logowanie
  if (p === '/healthz') return send(res, 200, 'ok');
  const sp = staticPath(p);
  if (sp && (m === 'GET' || m === 'HEAD')) {
    const dlugo = /^\/(fonts|img)\//.test(p);
    return serve(req, res, sp, dlugo ? 'public, max-age=604800' : 'no-cache');
  }
  if (p === '/sw.js') return serve(req, res, path.join(STATIC, 'sw.js'), 'no-cache', { 'Service-Worker-Allowed': '/' });
  if (p === '/manifest.webmanifest') return serve(req, res, path.join(STATIC, 'manifest.webmanifest'), 'public, max-age=86400');
  if (p === '/favicon.ico') return serve(req, res, path.join(STATIC, 'img', 'icon-192.png'), 'public, max-age=604800');
  if (p === '/wejscie') {
    if (m === 'POST') return logowanie(req, res, wspolnota, OPIS_WSP);
    const dalej = dalejOk(new URL(req.url, 'http://x').searchParams.get('dalej'));
    if (wspolnota.zalogowany(req)) return send(res, 303, '', { Location: dalej });
    return htmlHasla(res, wspolnota.wlaczone() ? 200 : 503, Object.assign({}, OPIS_WSP, { dalej, wlaczone: wspolnota.wlaczone(), komunikat: wspolnota.wlaczone() ? '' : brakHasla(wspolnota) }));
  }
  if (p === '/wyloguj') {
    return send(res, 303, '', { Location: '/wejscie', 'Cache-Control': 'no-store',
      'Set-Cookie': [wspolnota.ciasteczko('', 0, PROD), ustawienia.ciasteczko('', 0, PROD)], 'Clear-Site-Data': '"cache", "storage"' });
  }
  if (p in STARE) return send(res, 301, '', { Location: STARE[p] + (new URL(req.url, 'http://x').search) });

  // wszystko dalej – tylko po zalogowaniu hasłem wspólnoty
  if (!wspolnota.zalogowany(req)) {
    if (p.startsWith('/api/')) return json(res, 401, { error: 'login' });
    if (p in STRONY) return send(res, 303, '', { Location: '/wejscie' + (p === '/' ? '' : '?dalej=' + encodeURIComponent(p)), 'Cache-Control': 'no-store' });
    return send(res, 404, 'Nie ma takiej strony.');
  }
  const odn = wspolnota.odnowienie(req, PROD);
  if (odn) res.setHeader('Set-Cookie', odn);

  if (p === '/ustawienia/wejscie' && m === 'POST') return logowanie(req, res, ustawienia, OPIS_UST);
  if (p === '/ustawienia/wyjscie') return send(res, 303, '', { Location: '/', 'Set-Cookie': ustawienia.ciasteczko('', 0, PROD), 'Cache-Control': 'no-store' });
  if (p.startsWith('/api/ustawienia')) return apiUstawien(req, res, p);
  if (p.startsWith('/api/')) return api(req, res, p);

  if (m !== 'GET' && m !== 'HEAD') return send(res, 405, 'Metoda niedozwolona');
  if (p === '/Ustawienia' && !ustawienia.zalogowany(req)) {
    return htmlHasla(res, ustawienia.wlaczone() ? 200 : 503, Object.assign({}, OPIS_UST, { dalej: '/Ustawienia', wlaczone: ustawienia.wlaczone(), komunikat: ustawienia.wlaczone() ? '' : brakHasla(ustawienia) }));
  }
  if (p in STRONY) return serve(req, res, path.join(VIEWS, STRONY[p] + '.html'), 'no-cache');
  return send(res, 404, 'Nie ma takiej strony.');
}

// okres przechowywania logu i historii – sprzątanie przy starcie i raz na dobę
function sprzatanie() {
  db.wyczyscStare(q).then((w) => { if (w.logow || w.zmian) console.log(`[szafarz] usunięto stare wpisy: logu ${w.logow}, zmian ${w.zmian}`); })
    .catch((e) => console.error('[szafarz] sprzątanie: ' + e.message));
}

pool.query('SELECT 1 FROM sz_terminy LIMIT 1').then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (e && e.status === 413) { if (!res.headersSent) json(res, 413, { error: 'Za duże dane.' }, { Connection: 'close' }); return; }
      console.error(e); if (!res.headersSent) send(res, 500, 'Błąd serwera');
    });
  });
  server.listen(PORT, () => console.log(`[szafarz] działa na porcie ${PORT}; dane: PostgreSQL`));
  sprzatanie();
  const t = setInterval(sprzatanie, 24 * 3600e3); t.unref();
  // Heroku przy restarcie wysyła SIGTERM: kończymy rozpoczęte zapisy i zamykamy połączenia z bazą
  const koniec = () => {
    console.log('[szafarz] zatrzymywanie…');
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(0), 9000).unref();
  };
  process.on('SIGTERM', koniec);
  process.on('SIGINT', koniec);
}).catch((e) => { console.error('[szafarz] Baza niegotowa (' + e.message + '). Uruchom: npm run db'); process.exit(1); });
