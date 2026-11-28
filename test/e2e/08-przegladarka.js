'use strict';
// Zachowanie w przeglądarce: start bez czekania na Słowo, stan zapisu, błąd z „Spróbuj ponownie”, odświeżanie w tle,
// wygaśnięcie logowania, praca bez zasięgu (service worker), czcionki lokalne, kontrast i minimalny rozmiar tekstu.
const { BASE, check, sql, api, przegladarka, karta, idz, zapisane, zaloguj, uruchom } = require('../lib');
const STRONY = ['/', '/Kalendarz', '/Planner', '/Chorzy', '/Obrzed', '/ObrzedKroki', '/Wspolnota', '/Ustawienia'];

uruchom('PRZEGLĄDARKA', async () => {
  const b = await przegladarka();
  const bledy = [];
  // ---------- start nie czeka na Słowo na dziś ----------
  const d = await karta(b, { width: 1280, height: 900 }, {}, bledy);
  await d.route('**/api/slowo**', async (r) => { await new Promise((x) => setTimeout(x, 6000)); r.fulfill({ status: 200, contentType: 'application/json', body: '{"rows":[["Ewangelia","J 1, 1-5"]],"quote":"Na początku było Słowo","ref":"J 1, 1"}' }); });
  const t0 = Date.now();
  await d.goto(BASE + '/'); await d.waitForSelector('#root > *');
  check('Strona pokazuje się od razu, nie czekając na Słowo na dziś (wolna odpowiedź 6 s)', Date.now() - t0 < 3000, Date.now() - t0);
  await d.waitForTimeout(6500);
  check('Słowo na dziś pojawia się, gdy przyjdzie', (await d.locator('#root').innerText()).includes('Na początku było Słowo'));
  await d.unroute('**/api/slowo**');

  // ---------- stan zapisu ----------
  await idz(d, '/Chorzy');
  await d.click('text=Dodaj Chorego');
  await d.fill('#nf-fn', 'Ewa'); await d.fill('#nf-ln', 'Zapisowa'); await d.fill('#nf-st', 'ul. C'); await d.fill('#nf-no', '5');
  await d.route('**/api/chorzy', async (r) => { await new Promise((x) => setTimeout(x, 900)); r.continue(); });
  await d.click('text=Zapisz chorego'); await d.waitForTimeout(500);
  check('Wskaźnik „Zapisywanie…” podczas zapisu (role=status)', /Zapisywanie/.test(await d.locator('.sz-status').innerText()) && (await d.getAttribute('.sz-status', 'role')) === 'status');
  await zapisane(d);
  check('Wskaźnik „Zapisano” po zapisie', /Zapisano/.test(await d.locator('.sz-status').innerText()));
  await d.unroute('**/api/chorzy');

  // ---------- brak połączenia przy zapisie: trwały komunikat i ponowienie ----------
  await d.route('**/api/chorzy/**', (r) => r.abort('internetdisconnected'));
  const art = d.locator('article:has-text("ul. C 5")');
  await art.locator('button:has-text("Modyfikuj")').click(); await art.locator('input[id$="-pi"]').fill('4'); await art.locator('button:text-is("Zapisz")').click();
  await d.waitForTimeout(800);
  const alert = d.locator('.sz-alert');
  check('Błąd zapisu: komunikat role=alert, który nie znika sam', await alert.isVisible() && (await alert.getAttribute('role')) === 'alert' && /zapis/i.test(await alert.innerText()));
  await d.waitForTimeout(5500);
  check('Błąd zapisu: komunikat nadal widoczny po 5 s', await alert.isVisible());
  check('Błąd zapisu: zmiana nie trafiła do bazy', sql("SELECT coalesce(pietro,'') FROM sz_chorzy WHERE nazwisko='Zapisowa'") === '');
  await d.unroute('**/api/chorzy/**');
  await alert.locator('button:has-text("Spróbuj ponownie")').click(); await zapisane(d);
  check('„Spróbuj ponownie” zapisuje zmianę', sql("SELECT pietro FROM sz_chorzy WHERE nazwisko='Zapisowa'") === '4');
  check('Po udanym ponowieniu komunikat błędu znika', !(await alert.isVisible()));

  // ---------- cudze zmiany pojawiają się bez przeładowania ----------
  await api('POST', '/api/chorzy', { imie: 'Inna', nazwisko: 'Osoba', ulica: 'ul. Zewnętrzna', nr_domu: '8', osiedle: 'U' });
  await d.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await d.waitForTimeout(800);
  check('Odświeżanie w tle: chory dodany na innym urządzeniu widoczny po powrocie do karty', await d.locator('article:has-text("ul. Zewnętrzna 8")').count() === 1);

  // ---------- wygasłe logowanie ----------
  const e = await karta(b, { width: 1280, height: 900 }, {}, bledy);
  await idz(e, '/Planner');
  await e.context().clearCookies();
  await e.click('text=Dodaj wszystkich').catch(() => {});
  await e.waitForTimeout(1200);
  check('Wygasłe logowanie: przy zapisie przejście do ekranu logowania z powrotem na stronę', e.url().includes('/wejscie?dalej=%2FPlanner'), e.url());

  // ---------- czcionki, kontrast, fokus, rozmiar tekstu ----------
  const zew = [];
  const f = await karta(b, { width: 1280, height: 900 }, { ust: true }, bledy);
  f.on('request', (q) => { if (!q.url().startsWith(BASE)) zew.push(q.url()); });
  await idz(f, '/Chorzy', 800);
  check('Czcionki z serwera aplikacji (Lato i Fondamento załadowane)', await f.evaluate(() => document.fonts.check('700 16px Lato') && document.fonts.check('16px Fondamento')));
  check('Brak zapytań do Google Fonts i innych serwerów', !zew.some((u) => /google|gstatic/.test(u)), zew.join(' '));
  await f.click('text=Dodaj Chorego');
  const ramka = await f.$eval('#nf-fn', (el) => getComputedStyle(el).borderTopColor);
  check('Obramowanie pól: #8A8A8A (kontrast ≥ 3:1)', ramka === 'rgb(138, 138, 138)', ramka);
  await f.focus('#nf-fn');
  const obw = await f.$eval('#nf-fn', (el) => { const s = getComputedStyle(el); return s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor; });
  check('Fokus pola: wyraźna obwódka 3 px w kolorze #003C60', obw === 'solid 3px rgb(0, 60, 96)', obw);
  const link = await f.evaluate(() => { const a = [...document.querySelectorAll('a')].find((x) => getComputedStyle(x).color === 'rgb(169, 68, 47)'); return !!a; });
  check('Linki w kolorze #A9442F (kontrast 5,2:1 na tle strony)', link);
  for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await f.setViewportSize(vp);
    for (const p of STRONY) {
      await idz(f, p, 300);
      const male = await f.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('#root *')) {
          if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
          const s = getComputedStyle(el), r = el.getBoundingClientRect();
          if (r.width && r.height && s.visibility !== 'hidden' && parseFloat(s.fontSize) < 13) out.push(el.textContent.trim().slice(0, 20) + ' ' + s.fontSize);
        }
        return out;
      });
      check(`Rozmiar tekstu ≥ 13 px (${vp.width} px ${p})`, male.length === 0, male.slice(0, 5).join(' | '));
    }
  }

  // ---------- bez zasięgu: service worker ----------
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  await ctx.addCookies([{ name: 'sz_wspolnota', value: await zaloguj('wsp'), url: BASE }]);
  const o = await ctx.newPage();
  o.on('pageerror', (x) => bledy.push('offline :: ' + x.message));
  await o.goto(BASE + '/Chorzy'); await o.waitForSelector('#root > *');
  await o.evaluate(() => navigator.serviceWorker.ready);
  await o.reload(); await o.waitForSelector('#root > *'); await o.waitForTimeout(800);
  check('Service worker aktywny i kontroluje stronę', await o.evaluate(() => !!navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  await o.reload(); await o.waitForSelector('#root > *'); await o.waitForTimeout(800);
  check('Bez zasięgu: strona Nasi Chorzy działa z kopii na urządzeniu', await o.locator('article:has-text("ul. C 5")').count() === 1);
  check('Bez zasięgu: widoczny komunikat o trybie offline z datą', /Brak połączenia – wyświetlam dane zapisane/.test(await o.locator('#sz-offline').innerText().catch(() => '')));
  await o.goto(BASE + '/Obrzed').catch(() => {}); await o.waitForSelector('#root > *');
  check('Bez zasięgu: Obrzęd dostępny', (await o.locator('#root').innerText()).includes('Obrzęd'));
  await ctx.setOffline(false);
  await o.goto(BASE + '/wyloguj'); await o.waitForLoadState();
  const zostalo = await o.evaluate(async () => {
    const ks = await caches.keys(), out = [];
    for (const k of ks) { const c = await caches.open(k); for (const r of await c.keys()) out.push(new URL(r.url).pathname); }
    return out;
  });
  check('Wylogowanie usuwa z urządzenia kopię danych i stron (zostają tylko style i obrazki ekranu logowania)',
    !zostalo.some((u) => u.startsWith('/api/') || ['/', '/Chorzy', '/Planner', '/Kalendarz'].includes(u)), zostalo.join(', '));
  await ctx.setOffline(true);
  await o.goto(BASE + '/Chorzy').catch(() => {});
  await o.waitForTimeout(800);
  check('Po wylogowaniu bez zasięgu: brak danych chorych', !(await o.content()).includes('ul. C 5'));
  await ctx.close();

  check('Brak błędów JavaScript', bledy.length === 0, bledy.slice(0, 5).join(' | '));
  await b.close();
});
