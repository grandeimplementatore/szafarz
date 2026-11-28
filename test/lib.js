'use strict';
// Wspólne narzędzia testów przeglądarkowych i API. Każdy zestaw dostaje od test/uruchom.js świeżą bazę i działający serwer.
const { execFileSync } = require('child_process');
const BASE = process.env.BASE;
const DB = process.env.DATABASE_URL;
const HASLO = process.env.COMMUNITY_ENTRY;
const HASLO_UST = process.env.SETTING_ENTRY;
const H = { 'X-Requested-With': 'szafarz' };

const wyniki = [];
const check = (nazwa, ok, szczegol) => {
  wyniki.push({ nazwa, ok: !!ok, szczegol: ok ? '' : String(szczegol === undefined ? '' : szczegol) });
  if (process.env.NA_ZYWO) console.log((ok ? '  ✓ ' : '  ✗ ') + nazwa + (ok ? '' : ' — ' + szczegol));   // podgląd na bieżąco
};
const sql = (q) => execFileSync('psql', [DB, '-Atc', q], { encoding: 'utf8' }).trim();

// ciasteczka zalogowania (hasło wspólnoty i opcjonalnie ustawień), pobierane raz
const ciastka = {};
async function zaloguj(strefa) {
  if (ciastka[strefa]) return ciastka[strefa];
  const url = strefa === 'ust' ? '/ustawienia/wejscie' : '/wejscie';
  const extra = strefa === 'ust' ? { Cookie: 'sz_wspolnota=' + (await zaloguj('wsp')) } : {};
  const r = await fetch(BASE + url, { method: 'POST', redirect: 'manual', headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, extra),
    body: 'haslo=' + encodeURIComponent(strefa === 'ust' ? HASLO_UST : HASLO) + '&dalej=%2F' });
  const m = /sz_(wspolnota|ustawienia)=([^;]+)/.exec(r.headers.get('set-cookie') || '');
  if (!m) throw new Error('logowanie (' + strefa + ') nie powiodło się: ' + r.status);
  return (ciastka[strefa] = m[2]);
}
async function cookie(opcje) {
  const c = ['sz_wspolnota=' + (await zaloguj('wsp'))];
  if (opcje && opcje.ust) c.push('sz_ustawienia=' + (await zaloguj('ust')));
  return c.join('; ');
}

// zapytanie do API; domyślnie jako zalogowany (hasło wspólnoty + ustawienia)
async function api(method, path, body, headers, opcje) {
  opcje = Object.assign({ zalogowany: true, ust: true }, opcje || {});
  const h = Object.assign({ 'Content-Type': 'application/json' }, H, headers || {});
  if (opcje.zalogowany) h.Cookie = await cookie({ ust: opcje.ust });
  if (opcje.bezNaglowka) delete h['X-Requested-With'];
  const r = await fetch(BASE + path, { method, headers: h, redirect: 'manual', body: body == null ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: r.status, json, text, headers: r.headers };
}

function playwright() { return require(process.env.PLAYWRIGHT || 'playwright'); }
async function przegladarka() {
  const opt = { args: ['--no-sandbox'] };
  if (process.env.CHROME) opt.executablePath = process.env.CHROME;
  return playwright().chromium.launch(opt);
}
// nowa karta: zalogowana (domyślnie), z wychwytywaniem błędów JS i bez zapytań poza aplikację
async function karta(browser, vp, opcje, bledy) {
  opcje = Object.assign({ zalogowany: true, ust: false }, opcje || {});
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: opcje.sw ? 'allow' : 'block' });
  if (opcje.zalogowany) {
    const cs = [{ name: 'sz_wspolnota', value: await zaloguj('wsp'), url: BASE }];
    if (opcje.ust) cs.push({ name: 'sz_ustawienia', value: await zaloguj('ust'), url: BASE });
    await ctx.addCookies(cs);
  }
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);          // brak elementu = szybki błąd, a nie 30 s czekania
  if (bledy) {
    p.on('pageerror', (e) => bledy.push(p.url() + ' :: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED|status of 40[0149]|status of 503|Conflict/.test(m.text())) bledy.push(p.url() + ' :: ' + m.text()); });
  }
  await p.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  return p;
}
const idz = async (p, path, czekaj) => { await p.goto(BASE + path); await p.waitForSelector('#root > *'); await p.waitForTimeout(czekaj === undefined ? 200 : czekaj); };
// zapis na stronie kończy się komunikatem „Zapisano”; czekamy, aż kolejka zapisów będzie pusta
const zapisane = (p) => p.waitForFunction(() => { const s = document.querySelector('.sz-status'); return !s || !/Zapisywanie/.test(s.textContent); }, null, { timeout: 8000 }).then(() => p.waitForTimeout(250));
const przewijaWBok = (p) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

function podsumuj(nazwa) {
  const zle = wyniki.filter((r) => !r.ok);
  console.log(nazwa + ': ' + wyniki.length + ' testów, niezaliczone: ' + zle.length);
  zle.forEach((r) => console.log('  ✗ ' + r.nazwa + ' — ' + r.szczegol));
  process.exitCode = zle.length ? 1 : 0;
}
function uruchom(nazwa, fn) {
  fn().then(() => podsumuj(nazwa)).catch((e) => { console.error('PRZERWANO: ' + (e.stack || e.message)); podsumuj(nazwa); process.exitCode = 1; });
}

module.exports = { BASE, H, HASLO, HASLO_UST, check, sql, api, zaloguj, cookie, przegladarka, karta, idz, zapisane, przewijaWBok, uruchom, wyniki };
