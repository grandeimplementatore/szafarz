'use strict';
// Hasło wspólnoty (COMMUNITY_ENTRY, cała aplikacja, ciasteczko na 400 dni) i hasło Ustawień (SETTING_ENTRY, 8 godzin).
const crypto = require('crypto');
const { spawn } = require('child_process');
const path = require('path');
const { BASE, HASLO, HASLO_UST, check, przegladarka, karta, przewijaWBok, uruchom } = require('../lib');
const H = { 'X-Requested-With': 'szafarz' };
const get = (p, h, base) => fetch((base || BASE) + p, { redirect: 'manual', headers: h || {} });
const post = (url, haslo, extra, base, dalej) => fetch((base || BASE) + url, { method: 'POST', redirect: 'manual',
  headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, extra || {}), body: 'haslo=' + encodeURIComponent(haslo) + '&dalej=' + encodeURIComponent(dalej || '/Chorzy') });
// ciasteczko podpisane tak jak na serwerze (do sprawdzenia odnawiania)
const podpisz = (cookie, haslo, exp) => {
  const klucz = crypto.createHash('sha256').update('szafarz|' + cookie + '|' + haslo).digest();
  return exp + '.' + crypto.createHmac('sha256', klucz).update(String(exp)).digest('base64url');
};

uruchom('HASŁA', async () => {
  // ---------- hasło wspólnoty: bez logowania ----------
  let r = await get('/');
  check('Bez logowania: strona główna → ekran logowania', r.status === 303 && r.headers.get('location') === '/wejscie', r.status + ' ' + r.headers.get('location'));
  r = await get('/Chorzy');
  check('Bez logowania: /Chorzy → logowanie z powrotem na /Chorzy', r.status === 303 && r.headers.get('location') === '/wejscie?dalej=%2FChorzy');
  for (const p of ['/Kalendarz', '/Planner', '/Obrzed', '/ObrzedKroki', '/Wspolnota', '/Ustawienia']) check('Bez logowania: ' + p + ' → logowanie', (await get(p)).status === 303);
  check('Bez logowania: dane chorych (API) → 401', (await get('/api/stan', H)).status === 401);
  check('Bez logowania: zapis chorego (API) → 401', (await fetch(BASE + '/api/chorzy', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: '{"imie":"Haker"}' })).status === 401);
  check('Bez logowania: Słowo na dziś (API) → 401', (await get('/api/slowo?data=2026-11-29', H)).status === 401);
  check('Bez logowania: pliki statyczne dostępne', (await get('/style.css')).status === 200 && (await get('/runtime.js')).status === 200 && (await get('/img/kosciol.webp')).status === 200);
  r = await get('/wejscie'); let t = await r.text();
  check('Ekran logowania: pole hasła wspólnoty i informacja o zapamiętaniu', r.status === 200 && t.includes('Hasło wspólnoty') && t.includes('zapamięta logowanie') && t.includes('name="haslo"'));
  check('Ekran logowania: bez danych aplikacji', !t.includes('id="tpl') && !t.includes('/api/'));
  r = await post('/wejscie', 'zle-haslo'); t = await r.text();
  check('Złe hasło wspólnoty → 401, komunikat, bez ciasteczka', r.status === 401 && t.includes('Nieprawidłowe hasło') && !r.headers.get('set-cookie'));
  r = await post('/wejscie', HASLO);
  const sc = r.headers.get('set-cookie') || '';
  const ck = (/sz_wspolnota=([^;]+)/.exec(sc) || [])[1];
  check('Dobre hasło → powrót na stronę i ciasteczko', r.status === 303 && r.headers.get('location') === '/Chorzy' && !!ck);
  check('Ciasteczko: HttpOnly, SameSite=Lax, ważne 400 dni (urządzenie pamięta logowanie)', /HttpOnly/.test(sc) && /SameSite=Lax/.test(sc) && /Max-Age=34560000/.test(sc), sc);
  const C = { Cookie: 'sz_wspolnota=' + ck };
  check('Zalogowany: strony i API działają', (await get('/Chorzy', C)).status === 200 && (await get('/api/stan', Object.assign({}, H, C))).status === 200);
  check('Zalogowany: /wejscie przekierowuje dalej', (await get('/wejscie?dalej=%2FPlanner', C)).headers.get('location') === '/Planner');
  for (const zly of ['https://zly.example', '//zly.example', '/api/stan', 'javascript:alert(1)']) {
    r = await post('/wejscie', HASLO, {}, null, zly);
    check('Przekierowanie po logowaniu tylko na strony aplikacji (' + zly + ' → /)', r.headers.get('location') === '/', r.headers.get('location'));
  }
  check('Podrobione ciasteczko odrzucone', (await get('/api/stan', Object.assign({}, H, { Cookie: 'sz_wspolnota=9999999999999.abc' }))).status === 401);
  check('Przeterminowane ciasteczko odrzucone', (await get('/api/stan', Object.assign({}, H, { Cookie: 'sz_wspolnota=' + podpisz('sz_wspolnota', HASLO, 1000) }))).status === 401);
  // odnawianie: ciasteczko sprzed miesiąca dostaje nowe, świeże – nie
  r = await get('/api/stan', Object.assign({}, H, { Cookie: 'sz_wspolnota=' + podpisz('sz_wspolnota', HASLO, Date.now() + 370 * 864e5) }));
  check('Ciasteczko sprzed miesiąca jest odnawiane na kolejne 400 dni', r.status === 200 && /sz_wspolnota=.*Max-Age=34560000/.test(r.headers.get('set-cookie') || ''), r.headers.get('set-cookie'));
  r = await get('/api/stan', Object.assign({}, H, C));
  check('Świeże ciasteczko nie jest wysyłane ponownie', !r.headers.get('set-cookie'));
  r = await get('/wyloguj', C);
  check('Wylogowanie: kasuje oba ciasteczka i dane strony w przeglądarce', r.status === 303 && r.headers.get('location') === '/wejscie' && /sz_wspolnota=;.*Max-Age=0/.test(r.headers.get('set-cookie')) && /sz_ustawienia=;.*Max-Age=0/.test(r.headers.get('set-cookie')) && /cache/.test(r.headers.get('clear-site-data') || ''), r.headers.get('set-cookie'));
  check('Logowanie z obcej strony → 403', (await post('/wejscie', HASLO, { Origin: 'https://zly.example' })).status === 403);

  // ---------- Ustawienia: drugie hasło ----------
  r = await get('/Ustawienia', C); t = await r.text();
  check('Ustawienia (zalogowany do wspólnoty): ekran hasła ustawień', r.status === 200 && t.includes('Hasło do ustawień') && !t.includes('id="tpl'));
  check('Ustawienia: API → 401 bez hasła ustawień', (await get('/api/ustawienia', Object.assign({}, H, C))).status === 401);
  r = await post('/ustawienia/wejscie', 'zle', C); t = await r.text();
  check('Ustawienia: złe hasło → 401', r.status === 401 && t.includes('Nieprawidłowe hasło'));
  r = await post('/ustawienia/wejscie', HASLO_UST, C);
  const sc2 = r.headers.get('set-cookie') || '';
  const ck2 = (/sz_ustawienia=([^;]+)/.exec(sc2) || [])[1];
  check('Ustawienia: dobre hasło → ciasteczko na 8 godzin', r.status === 303 && r.headers.get('location') === '/Ustawienia' && /Max-Age=28800/.test(sc2) && /HttpOnly/.test(sc2));
  const C2 = { Cookie: 'sz_wspolnota=' + ck + '; sz_ustawienia=' + ck2 };
  check('Ustawienia: strona i API po obu hasłach', (await (await get('/Ustawienia', C2)).text()).includes('id="tpl-komputer"') && (await get('/api/ustawienia', Object.assign({}, H, C2))).status === 200);
  check('Ustawienia: samo hasło ustawień bez hasła wspólnoty nie wystarcza', (await get('/api/ustawienia', Object.assign({}, H, { Cookie: 'sz_ustawienia=' + ck2 }))).status === 401);
  r = await get('/ustawienia/wyjscie', C2);
  check('Ustawienia: wyjście kasuje tylko ciasteczko ustawień', r.status === 303 && /sz_ustawienia=;.*Max-Age=0/.test(r.headers.get('set-cookie')) && !/sz_wspolnota=;/.test(r.headers.get('set-cookie')));

  // ---------- przeglądarka ----------
  const b = await przegladarka();
  const bledy = [];
  const d = await karta(b, { width: 1280, height: 900 }, { zalogowany: false }, bledy);
  await d.goto(BASE + '/Planner'); await d.waitForLoadState();
  check('Przeglądarka: wejście na /Planner pokazuje logowanie', d.url().includes('/wejscie') && await d.locator('input[name=haslo]').count() === 1);
  await d.fill('input[name=haslo]', 'zle'); await d.click('button[type=submit]'); await d.waitForLoadState();
  check('Przeglądarka: złe hasło – komunikat', await d.locator('[role=alert]:has-text("Nieprawidłowe hasło")').count() === 1);
  await d.fill('input[name=haslo]', HASLO); await d.click('button[type=submit]'); await d.waitForSelector('#root > *');
  check('Przeglądarka: po haśle od razu Planner', d.url().endsWith('/Planner'));
  const cookies = await d.context().cookies();
  const wsp = cookies.find((c) => c.name === 'sz_wspolnota');
  check('Przeglądarka: ciasteczko zapisane na urządzeniu (~400 dni)', wsp && wsp.httpOnly && Math.round((wsp.expires - Date.now() / 1000) / 86400) >= 399, wsp && wsp.expires);
  const d2 = await d.context().newPage();
  await d2.goto(BASE + '/Chorzy'); await d2.waitForSelector('#root > *');
  check('Przeglądarka: kolejne wejście bez ponownego logowania', d2.url().endsWith('/Chorzy'));
  await d.goto(BASE + '/'); await d.waitForSelector('#root > *');
  await d.click('a.tile[href="/Ustawienia"]'); await d.waitForLoadState();
  check('Przeglądarka: kafelek Ustawienia → hasło ustawień', await d.locator('text=Hasło do ustawień').count() === 1);
  await d.fill('input[name=haslo]', HASLO_UST); await d.click('button[type=submit]'); await d.waitForSelector('#h-sz');
  check('Przeglądarka: po haśle widać Ustawienia', d.url().endsWith('/Ustawienia'));
  await d.click('a:has-text("Wyjdź z ustawień")'); await d.waitForSelector('#root > *');
  await d.goto(BASE + '/Ustawienia');
  check('Przeglądarka: po wyjściu z ustawień znów hasło ustawień', await d.locator('text=Hasło do ustawień').count() === 1);
  await d.goto(BASE + '/'); await d.waitForSelector('#root > *');
  await d.click('a[href="/wyloguj"]'); await d.waitForLoadState();
  check('Przeglądarka: „Wyloguj z tego urządzenia” → ekran logowania', d.url().endsWith('/wejscie'));
  await d.goto(BASE + '/Chorzy');
  check('Przeglądarka: po wylogowaniu dane niedostępne', d.url().includes('/wejscie'));
  const m = await karta(b, { width: 360, height: 740 }, { zalogowany: false }, bledy);
  await m.goto(BASE + '/wejscie');
  check('Telefon: ekran logowania bez przewijania w bok', !(await przewijaWBok(m)));
  let last = 0; for (let i = 0; i < 11; i++) last = (await post('/wejscie', 'zle-' + i)).status;
  check('Po 10 błędnych hasłach wspólnoty blokada (429)', last === 429, last);
  check('Brak błędów JS', bledy.length === 0, bledy.join(' | '));
  await b.close();

  // ---------- serwer bez haseł i ze zmienionym hasłem ----------
  const PORT = String(Number(new URL(BASE).port) + 50), B2 = 'http://127.0.0.1:' + PORT;
  const start = async (extra) => {
    const pr = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..', '..'), env: Object.assign({}, process.env, { PORT }, extra) });
    for (let i = 0; i < 50; i++) { try { if ((await fetch(B2 + '/healthz')).ok) break; } catch (e) {} await new Promise((x) => setTimeout(x, 100)); }
    return pr;
  };
  const stop = (pr) => new Promise((x) => { pr.on('exit', x); pr.kill('SIGTERM'); });
  let s2 = await start({ COMMUNITY_ENTRY: '' });
  r = await get('/wejscie', {}, B2); t = await r.text();
  check('Bez COMMUNITY_ENTRY: aplikacja niedostępna (503, komunikat)', r.status === 503 && t.includes('COMMUNITY_ENTRY') && !t.includes('name="haslo"'));
  check('Bez COMMUNITY_ENTRY: dane niedostępne', (await get('/api/stan', H, B2)).status === 401 && (await post('/wejscie', '', {}, B2)).status === 503);
  await stop(s2);
  s2 = await start({ COMMUNITY_ENTRY: 'nowe-haslo-wspolnoty' });
  check('Zmiana hasła wspólnoty wylogowuje wszystkie urządzenia', (await get('/api/stan', Object.assign({}, H, C), B2)).status === 401);
  await stop(s2);
  s2 = await start({ SETTING_ENTRY: '' });
  r = await get('/Ustawienia', C, B2); t = await r.text();
  check('Bez SETTING_ENTRY: Ustawienia niedostępne (503)', r.status === 503 && t.includes('SETTING_ENTRY') && !t.includes('name="haslo"'));
  await stop(s2);
});
