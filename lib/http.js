'use strict';
// Pomocnicze funkcje HTTP: odpowiedzi, odczyt treści, adres IP, sprawdzanie pochodzenia i limity zapytań.
const MAX_BODY = 1024 * 1024;
// Za routerem Heroku ostatni wpis X-Forwarded-For dopisuje sam router – tylko jemu ufamy. Lokalnie: adres połączenia.
const ZA_PROXY = process.env.TRUST_PROXY ? process.env.TRUST_PROXY === 'true' : !!process.env.DYNO;

function send(res, status, body, headers) { res.writeHead(status, headers || { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(body); }
function json(res, status, obj, headers) {
  send(res, status, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, za = false; const chunks = [];
    // za dużo danych: odrzucamy, ale dalej odbieramy (bez zapisywania), żeby klient dostał odpowiedź 413
    req.on('data', (c) => { if (za) return; size += c.length; if (size > MAX_BODY) { za = true; chunks.length = 0; reject(Object.assign(new Error('too big'), { status: 413 })); } else chunks.push(c); });
    req.on('end', () => { if (!za) resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', reject);
  });
}
async function readJson(req) {
  const t = await readBody(req);
  try { const v = JSON.parse(t || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; }
}
// adres IPv4 zapisany po IPv6 (::ffff:1.2.3.4) pokazujemy zwyczajnie: 1.2.3.4
const czytelny = (ip) => String(ip || '').replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1');
function clientIp(req) {
  if (ZA_PROXY) {
    const xs = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (xs.length) return czytelny(xs[xs.length - 1]);
  }
  return czytelny(req.socket.remoteAddress);
}
// Zapis tylko z tej samej strony: brak nagłówka Origin (zwykła nawigacja) albo ten sam host. „null” i śmieci → odmowa.
function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
}

// Limit zdarzeń w oknie czasowym na klucz (zwykle IP). Stare klucze są usuwane, więc mapa nie rośnie bez końca.
class Limiter {
  constructor(oknoMs, max) {
    this.okno = oknoMs; this.max = max; this.m = new Map();
    const t = setInterval(() => this.sprzataj(), Math.min(oknoMs, 5 * 60e3)); if (t.unref) t.unref();
  }
  sprzataj() { const t = Date.now(); for (const [k, v] of this.m) if (t - v.start > this.okno) this.m.delete(k); }
  stan(k) { const t = Date.now(); let v = this.m.get(k); if (!v || t - v.start > this.okno) { v = { start: t, n: 0 }; this.m.set(k, v); } return v; }
  przekroczony(k) { return this.stan(k).n >= this.max; }
  dolicz(k) { const v = this.stan(k); v.n++; return v.n > this.max; }
  wyczysc(k) { this.m.delete(k); }
}

module.exports = { send, json, readBody, readJson, clientIp, sameOrigin, Limiter, MAX_BODY };
