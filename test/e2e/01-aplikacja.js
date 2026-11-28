'use strict';
// Pełny test aplikacji: trasy, pliki, oba układy stron, Chorzy, Planner, Harmonogram, Obrzęd, Wspólnota, równoczesna praca, baza.
const { BASE, check, sql, api, przegladarka, karta, idz, zapisane, przewijaWBok, uruchom } = require('../lib');
const STRONY = ['/', '/Kalendarz', '/Planner', '/Chorzy', '/Obrzed', '/ObrzedKroki', '/Wspolnota', '/Ustawienia'];
const STARE = { '/Telefon': '/', '/KalendarzTelefon': '/Kalendarz', '/PlannerTelefon': '/Planner', '/ChorzyTelefon': '/Chorzy', '/ObrzedTelefon': '/Obrzed', '/WspolnotaTelefon': '/Wspolnota', '/UstawieniaTelefon': '/Ustawienia', '/Main': '/' };

uruchom('APLIKACJA', async () => {
  // ---------- 1. Trasy, pliki, API ----------
  for (const p of STRONY) { const r = await api('GET', p, undefined, {}); check('trasa ' + p + ' 200 (zalogowany)', r.status === 200, r.status); }
  for (const [s, n] of Object.entries(STARE)) { const r = await api('GET', s, undefined, {}); check('dawny adres ' + s + ' → ' + n, r.status === 301 && r.headers.get('location') === n, r.status + ' ' + r.headers.get('location')); }
  for (const p of ['/runtime.js', '/sync.js', '/tresci.js', '/liturgia.js', '/style.css', '/sw.js', '/vendor/preact.js', '/strony/chorzy.js', '/manifest.webmanifest', '/favicon.ico',
    '/img/favicon.svg', '/img/icon-192.png', '/img/icon-512.png', '/img/apple-touch-icon.png', '/img/icon-maskable-512.png', '/img/kosciol.webp', '/fonts/Lato-Regular.woff', '/fonts/Fondamento-Regular.woff', '/healthz']) {
    const r = await api('GET', p, undefined, {}, { zalogowany: false }); check('plik ' + p + ' (bez logowania)', r.status === 200, r.status);
  }
  check('404 dla nieistniejącej strony', (await api('GET', '/NieMaTakiej')).status === 404);
  check('brak trawersowania ścieżki', (await api('GET', '/img/../server.js')).status === 404 && (await api('GET', '/strony/../../server.js')).status === 404);
  const st = await api('GET', '/api/stan');
  check('GET /api/stan 200', st.status === 200, st.status);
  const ref = st.json.ref;
  check('ref: 4 osiedla z bazy', JSON.stringify(ref.osiedla) === '["W","T2","U","NO"]', JSON.stringify(ref.osiedla));
  check('ref: 28 terminów z bazy', ref.harmonogram.length === 28, ref.harmonogram.length);
  check('ref: 10 szafarzy z bazy', ref.szafarze.length === 10, ref.szafarze.length);
  check('ref: treści stałe są w kodzie, nie w API', !('obrzedy' in ref) && !('ust' in ref), Object.keys(ref));
  check('stan początkowy pusty', st.json.db.added.length === 0 && Object.keys(st.json.db.plan).length === 0);
  check('API nie wysyła kodu odkrywania nazwisk', !('revealCode' in st.json.config) && !/revealCode|1234/.test(st.text), JSON.stringify(st.json.config));
  check('API bez nagłówka aplikacji → 403', (await api('GET', '/api/stan', undefined, {}, { bezNaglowka: true })).status === 403);
  check('dawne /api/state nie istnieje', (await api('PUT', '/api/state', { version: 'x', db: {} })).status === 404);
  check('GET /api/slowo zła data → 400', (await api('GET', '/api/slowo?data=jutro')).status === 400);
  check('GET /api/slowo odległa data → 400', (await api('GET', '/api/slowo?data=1999-01-01')).status === 400);
  const dzis = new Date().toISOString().slice(0, 10);
  const sl = await api('GET', '/api/slowo?data=' + dzis);
  check('GET /api/slowo odpowiada (bez internetu: pusta lista + link)', sl.status === 200 && /data=\d\d-\d\d-\d{4}$/.test(sl.json.url), sl.text);
  // dotychczasowe scenariusze zakładają nazwiska ukryte – włączamy ustawienie
  check('ustawienie: nazwiska ukryte (PUT)', (await api('PUT', '/api/ustawienia/atrybuty/nazwiska_ukryte', { wartosc: true })).status === 200);

  // ---------- 2. Przeglądarka: oba układy, bez przewijania w bok ----------
  const browser = await przegladarka();
  const bledy = [];
  const d = await karta(browser, { width: 1280, height: 900 }, { ust: true }, bledy);
  const m = await karta(browser, { width: 390, height: 844 }, { ust: true }, bledy);
  for (const path of STRONY) {
    await idz(d, path);
    check('komputer ' + path + ': układ „komputer”, bez przewijania w bok', (await d.getAttribute('html', 'data-uklad')) === 'komputer' && !(await przewijaWBok(d)));
    await idz(m, path);
    check('telefon ' + path + ': układ „telefon”, bez przewijania w bok', (await m.getAttribute('html', 'data-uklad')) === 'telefon' && !(await przewijaWBok(m)));
  }
  for (const vp of [{ width: 1024, height: 800 }, { width: 920, height: 800 }, { width: 360, height: 740 }]) {
    const p = await karta(browser, vp, { ust: true }, bledy);
    for (const path of STRONY) { await idz(p, path, 120); check(vp.width + ' px ' + path + ': bez przewijania w bok', !(await przewijaWBok(p))); }
  }
  // układ zmienia się na żywo
  await idz(d, '/Chorzy');
  await d.setViewportSize({ width: 600, height: 900 }); await d.waitForTimeout(300);
  check('zmiana szerokości okna przełącza układ na „telefon” bez przeładowania', (await d.getAttribute('html', 'data-uklad')) === 'telefon' && d.url().endsWith('/Chorzy'));
  await d.setViewportSize({ width: 1280, height: 900 }); await d.waitForTimeout(300);
  check('…i z powrotem na „komputer”', (await d.getAttribute('html', 'data-uklad')) === 'komputer');

  // linki na stronach
  const links = new Set();
  for (const path of STRONY) {
    for (const p of [d, m]) { await idz(p, path, 120); (await p.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')))).forEach((h) => links.add(h)); }
  }
  for (const h of links) { if (h === '/wyloguj') continue; const r = await api('GET', h, undefined, {}); check('link ' + h + ' działa', r.status === 200 || (r.status === 303 && h.startsWith('/ustawienia/wyjscie')), r.status); }
  check('link „Wyloguj” jest na stronie głównej', links.has('/wyloguj'));

  // strona główna: data, Słowo, menu
  await idz(d, '/');
  const todayLbl = await d.evaluate(() => { const n = new Date(); return ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'][n.getDay()] + ', ' + n.getDate(); });
  check('pasek: dzisiejsza data', (await d.locator('#root').innerText()).includes(todayLbl), todayLbl);
  // bez internetu – komunikat zastępczy; z internetem (np. w CI) – prawdziwe czytania ze strony Archidiecezji
  const slowoOk = sl.json.rows.length ? (await d.locator('text=/Ewangelia/').count()) > 0 : (await d.locator('text=Czytania i Ewangelia na ten dzień').count()) > 0;
  check('Słowo na dziś: czytania albo komunikat zastępczy, gdy źródło nie odpowiada', slowoOk, sl.json.rows.length + ' czytań');
  check('Słowo na dziś: link z datą', (await d.locator('a:has-text("Czytaj czytania")').getAttribute('href')).includes('?data='));
  const nd = sql("SELECT to_char(min(data),'YYYY-MM-DD') FROM sz_terminy WHERE data >= current_date AND extract(dow from data) = 0");
  check('stopka: dane kancelarii z kodu', (await d.locator('footer').innerText()).includes('Tischnera 50'));
  await idz(m, '/'); await m.click('button[aria-label="Otwórz menu"]');
  check('telefon: menu ma 6 pozycji', (await m.locator('#menu-m a').count()) === 6, await m.locator('#menu-m a').count());

  // ---------- 3. Nasi Chorzy (komputer) ----------
  await idz(d, '/Chorzy');
  check('Chorzy: pusta lista', (await d.locator('article').count()) === 0);
  await d.click('text=Dodaj Chorego');
  await d.fill('#nf-fn', 'Helena'); await d.click('text=Zapisz chorego'); await d.waitForTimeout(200);
  check('Chorzy: walidacja wymaganych pól', await d.locator('text=Uzupełnij pola oznaczone gwiazdką').count() > 0);
  const addP = async (fn, ln, st2, no, os, fl, pi, uw) => {
    if (!(await d.locator('#nf-fn').count())) await d.click('text=Dodaj Chorego');
    await d.fill('#nf-fn', fn); await d.fill('#nf-ln', ln); await d.fill('#nf-st', st2); await d.fill('#nf-no', no);
    if (fl) await d.fill('#nf-fl', fl); if (pi) await d.fill('#nf-pi', pi); if (uw) await d.fill('#nf-uw', uw);
    await d.selectOption('#nf-os', os); await d.click('text=Zapisz chorego'); await zapisane(d);
  };
  await addP('Helena', 'Nowak', 'ul. Wieniawskiego', '14', 'W', '3', '2', 'Domofon 3');
  check('Chorzy: po zapisie komunikat „Zapisano”', /Zapisano/.test(await d.locator('.sz-status').innerText()));
  await addP('Józef', 'Kamiński', 'ul. Tołstoja', '18', 'T2', '2', '1', '');
  await addP('Zofia', 'Lewandowska', 'ul. Uczniowska', '9', 'U', '4', '3', '');
  await addP('Tadeusz', 'Woźniak', 'al. Piłsudskiego', '30', 'W', '10', '5', 'Telefon do syna');
  check('Chorzy: 4 dodanych w bazie', sql('SELECT count(*) FROM sz_chorzy') === '4', sql('SELECT count(*) FROM sz_chorzy'));
  check('Chorzy: identyfikatory nadaje baza (UUID)', sql("SELECT count(*) FROM sz_chorzy WHERE id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-'") === '4', sql('SELECT string_agg(id, \',\') FROM sz_chorzy'));
  check('Chorzy: atrybuty zapisane', sql("SELECT nr_mieszkania||'/'||pietro||'/'||uwagi FROM sz_chorzy WHERE nazwisko='Nowak'") === '3/2/Domofon 3');
  await d.reload(); await d.waitForSelector('#root > *'); await d.waitForTimeout(300);
  check('Chorzy: lista po odświeżeniu (4)', (await d.locator('article').count()) === 4, await d.locator('article').count());
  check('Chorzy: nazwiska ukryte', (await d.locator('text=Helena Nowak').count()) === 0);
  await d.click('button:has-text("Os. W (2)")');
  check('Chorzy: filtr osiedla W', (await d.locator('article').count()) === 2, await d.locator('article').count());
  await d.click('button:has-text("Os. W (2)")');
  check('Chorzy: drugie kliknięcie zdejmuje filtr', (await d.locator('article').count()) === 4);
  await d.click('button:has-text("Odkryj nazwiska")'); await d.waitForTimeout(150);
  check('Chorzy: „Odkryj nazwiska” odkrywa od razu (bez kodu – aplikacja jest za hasłem wspólnoty)', (await d.locator('text=Helena Nowak').count()) > 0 && (await d.locator('text=Tadeusz Woźniak').count()) > 0);
  check('Chorzy: brak pola kodu dostępu', (await d.locator('input[type=password]').count()) === 0 && !(await d.locator('#root').innerText()).includes('kod dostępu'));
  await d.click('button:has-text("Ukryj nazwiska")');
  check('Chorzy: ukrycie nazwisk', (await d.locator('text=Helena Nowak').count()) === 0);
  const art = d.locator('article:has-text("Uczniowska 9")');
  await art.locator('button:has-text("Modyfikuj")').click();
  await art.locator('input[id$="-pi"]').fill('parter'); await art.locator('select').selectOption('NO'); await art.locator('button:text-is("Zapisz")').click(); await zapisane(d);
  check('Chorzy: edycja (piętro, osiedle) w bazie', sql("SELECT pietro||'/'||osiedle FROM sz_chorzy WHERE nazwisko='Lewandowska'") === 'parter/NO', sql("SELECT pietro||'/'||osiedle FROM sz_chorzy WHERE nazwisko='Lewandowska'"));
  check('Chorzy: nawigacja do Google Maps', (await d.locator('article:has-text("Wieniawskiego 14") a:has-text("Nawiguj")').getAttribute('href')).includes('google.com/maps'));
  // pole w trakcie pisania nie traci fokusu przy przerysowaniu (Preact aktualizuje tylko różnice)
  await d.click('text=Dodaj Chorego'); await d.focus('#nf-fn'); await d.keyboard.type('Ma'); await d.keyboard.type('ria');
  check('Chorzy: pisanie w polu bez utraty fokusu', (await d.inputValue('#nf-fn')) === 'Maria' && (await d.evaluate(() => document.activeElement.id)) === 'nf-fn');
  await d.click('text=Anuluj').catch(() => {});

  // ---------- 4. Planner (komputer) ----------
  await idz(d, '/Planner');
  await d.click('text=Dodaj wszystkich'); await zapisane(d);
  check('Planner: dodaj wszystkich z osiedla W', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='W'") === '2', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='W'"));
  await d.locator('button[aria-label="Usuń z planu"]').first().click(); await zapisane(d);
  check('Planner: usuń z planu', sql('SELECT count(*) FROM sz_wizyty') === '1', sql('SELECT count(*) FROM sz_wizyty'));
  if (await d.locator('button:has-text("Pokaż niezaplanowanych z innych osiedli")').count()) await d.click('button:has-text("Pokaż niezaplanowanych z innych osiedli")');
  await d.waitForTimeout(150);
  const others = await d.locator('button[aria-label="Dodaj do planu"]').count();
  check('Planner: lista z innych osiedli', others >= 2, others);
  await d.locator('button[aria-label="Dodaj do planu"]').last().click(); await zapisane(d);
  check('Planner: chory spoza osiedla zaplanowany na W', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='W'") === '2', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='W'"));
  await d.click('button:has-text("T2")'); await d.waitForTimeout(150);
  await d.click('text=Dodaj wszystkich'); await zapisane(d);
  check('Planner: osiedle T2', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='T2'") === '1', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='T2'"));
  check('Planner: tylko najbliższa niedziela', sql("SELECT string_agg(DISTINCT to_char(data,'YYYY-MM-DD'), ',') FROM sz_wizyty") === nd, nd);

  // ---------- 5. Strona główna ↔ Planner ----------
  await idz(d, '/');
  const mainTxt = await d.locator('#root').innerText();
  check('Główna: liczba chorych W', /Osiedle W · 2 chorych/.test(mainTxt), mainTxt.match(/Osiedle W[^\n]*/));
  await d.click('a[aria-label^="Zaplanuj osiedle NO"]'); await d.waitForSelector('#root > *'); await d.waitForTimeout(300);
  check('Główna → Planner otwiera osiedle NO', d.url().endsWith('/Planner') && (await d.locator('#root').innerText()).includes('Chorzy na osiedle NO'));

  // ---------- 6. Harmonogram ----------
  await idz(d, '/Kalendarz');
  const firstName = (await d.locator('button[aria-label^="Zmień szafarza"]').nth(1).innerText()).trim();
  await d.locator('button[aria-label^="Zmień szafarza"]').nth(1).click(); await d.waitForTimeout(100);
  await d.locator('select').nth(1).selectOption({ label: 'Pawera' }); await zapisane(d);
  const t2data = sql("SELECT to_char(data,'YYYY-MM-DD') FROM sz_przydzialy WHERE szafarz_id IS DISTINCT FROM szafarz_planowy_id LIMIT 1");
  check('Harmonogram: zamiana szafarza w bazie', sql(`SELECT s.nazwisko FROM sz_przydzialy p JOIN sz_szafarze s ON s.id=p.szafarz_id WHERE p.szafarz_id IS DISTINCT FROM p.szafarz_planowy_id`) === 'Pawera');
  check('Harmonogram: wpis w historii zmian (zapisuje serwer)', sql("SELECT z_szafarza||'>'||na_szafarza FROM sz_zmiany_szafarzy") === firstName + '>Pawera', sql('SELECT z_szafarza||chr(62)||na_szafarza FROM sz_zmiany_szafarzy'));
  check('Harmonogram: wpis w panelu zmian', (await d.locator('#root').innerText()).includes('Pawera'));
  check('Harmonogram: znacznik zmiany', await d.locator('[aria-label="Zmieniono szafarza"], [title*="Zmieniono"]').count() > 0);
  for (const nm of ['Mosio', 'Klimek', firstName]) {
    await d.locator('button[aria-label^="Zmień szafarza"]').nth(1).click(); await d.waitForTimeout(100);
    await d.locator('select').nth(1).selectOption({ label: nm }); await zapisane(d);
  }
  check('Harmonogram: powrót do szafarza z harmonogramu usuwa zamianę', sql('SELECT count(*) FROM sz_przydzialy WHERE szafarz_id <> szafarz_planowy_id') === '0', sql('SELECT count(*) FROM sz_przydzialy WHERE szafarz_id <> szafarz_planowy_id'));
  check('Harmonogram: 4 wpisy w historii', sql('SELECT count(*) FROM sz_zmiany_szafarzy') === '4', sql('SELECT count(*) FROM sz_zmiany_szafarzy') + ' ' + t2data);
  await d.waitForTimeout(500);
  check('Harmonogram: przycisk „Pokaż wszystkie (4)”', await d.locator('button:has-text("Pokaż wszystkie (4)")').count() === 1);
  await d.click('button:has-text("Pokaż wszystkie (4)")'); check('Harmonogram: rozwinięcie historii', await d.locator('button:has-text("Pokaż mniej")').count() === 1);
  await d.click('button:has-text("Kępiński")'); await d.waitForTimeout(100);
  const t1 = await d.locator('text=/Pokazano \\d+/').innerText();
  check('Harmonogram: filtr szafarza', /szafarz: Kępiński/.test(t1), t1);
  await d.click('text=Wyczyść filtry');
  await d.locator('select').first().selectOption('2026-12-25'); await d.waitForTimeout(100);
  check('Harmonogram: filtr dnia', (await d.locator('text=/Pokazano 1 termin/').count()) === 1);
  check('Harmonogram: zakres dat z bazy w nagłówku', (await d.locator('#root').innerText()).includes('od 15 listopada 2026 do 9 maja 2027'));
  check('Harmonogram: uwagi z kodu', (await d.locator('#root').innerText()).includes('tylko posługa na Mszy'));

  // ---------- 7. Telefon: Chorzy, Planner, Harmonogram ----------
  await idz(m, '/Chorzy');
  await m.click('button[aria-label^="Osiedle W"]'); await m.waitForTimeout(100);
  check('Telefon Chorzy: kafelek osiedla filtruje', (await m.locator('article').count()) === 2, await m.locator('article').count());
  await m.click('button[aria-label^="Osiedle W"]');
  await m.click('button[aria-label="Odkryj nazwiska"]'); await m.waitForTimeout(150);
  check('Telefon Chorzy: oko odkrywa nazwiska od razu', (await m.locator('text=Helena Nowak').count()) > 0);
  await m.click('button:has-text("Dodaj")'); await m.fill('#nf-fn', 'Irena'); await m.fill('#nf-ln', 'Szymańska'); await m.fill('#nf-st', 'ul. Ustronna'); await m.fill('#nf-no', '3');
  await m.selectOption('#nf-os', 'U'); await m.click('text=Zapisz chorego'); await zapisane(m);
  check('Telefon Chorzy: dodanie', sql("SELECT count(*) FROM sz_chorzy WHERE nazwisko='Szymańska'") === '1');
  await idz(m, '/Planner');
  await m.click('button[aria-label^="Osiedle U"]'); await m.waitForTimeout(100);
  await m.click('text=Dodaj wszystkich'); await zapisane(m);
  check('Telefon Planner: zaplanowano na U', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='U'") === '1', sql("SELECT count(*) FROM sz_wizyty WHERE osiedle='U'"));
  await idz(m, '/Kalendarz');
  await m.locator('button[aria-label^="Zmień szafarza"]').first().click(); await m.waitForTimeout(100);
  await m.locator('select').nth(1).selectOption({ label: 'Leszczyna' }); await zapisane(m);
  check('Telefon Harmonogram: zamiana szafarza', sql("SELECT count(*) FROM sz_zmiany_szafarzy WHERE na_szafarza='Leszczyna'") === '1');

  // ---------- 8. Obrzęd ----------
  await idz(d, '/Obrzed');
  await d.click('button:has-text("Skrócony obrzęd")'); await d.waitForTimeout(100);
  check('Obrzęd: zakładka skrócony', (await d.locator('#root').innerText()).includes('Skrócony obrzęd Komunii Chorych'));
  await d.click('button:has-text("Wiatyk")'); await d.waitForTimeout(100);
  check('Obrzęd: zakładka wiatyk', (await d.locator('#root').innerText()).includes('Wiatyk udzielany'));
  await idz(m, '/Obrzed');
  await m.click('button[aria-label="Większy tekst modlitw"]');
  check('Obrzęd telefon: większy tekst', (await m.locator('button[aria-label="Większy tekst modlitw"]').getAttribute('aria-pressed')) === 'true');
  await idz(m, '/ObrzedKroki');
  await m.locator('button:has-text("Rozpocznij")').first().click(); await m.waitForTimeout(100);
  let steps = 0;
  while (steps < 15 && !(await m.locator('text=Obrzęd zakończony').count())) {
    await m.locator('button:has-text("Dalej"), button:has-text("Zakończ")').first().click(); await m.waitForTimeout(80); steps++;
  }
  check('Krok po kroku: przejście do końca (8 kroków)', (await m.locator('text=Obrzęd zakończony').count()) > 0 && steps === 8, steps);
  check('Krok po kroku: linki na końcu', (await m.locator('a:has-text("Zaplanuj wizytę")').count()) === 1 && (await m.locator('a:has-text("Przejdź do Strony głównej")').count()) === 1);

  // ---------- 9. Wspólnota ----------
  await idz(d, '/Wspolnota');
  const w = await d.locator('#root').innerText();
  check('Wspólnota: treści z kodu', w.includes('ks. Grzegorz Kolbiarz') && w.includes('Środa, 19:00') && w.includes('Jesteśmy świeckimi'));
  check('Wspólnota: bez listy szafarzy', !w.includes('Nasi szafarze'));

  // ---------- 10. Równoczesna praca ----------
  const a = await karta(browser, { width: 1280, height: 900 }, {}, bledy); const b = await karta(browser, { width: 1280, height: 900 }, {}, bledy);
  await idz(a, '/Chorzy'); await idz(b, '/Chorzy');
  const przed = Number(sql('SELECT count(*) FROM sz_chorzy'));
  await a.click('text=Dodaj Chorego'); await a.fill('#nf-fn', 'Anna'); await a.fill('#nf-ln', 'Pierwsza'); await a.fill('#nf-st', 'ul. A'); await a.fill('#nf-no', '1'); await a.click('text=Zapisz chorego'); await zapisane(a);
  await b.click('text=Dodaj Chorego'); await b.fill('#nf-fn', 'Beata'); await b.fill('#nf-ln', 'Druga'); await b.fill('#nf-st', 'ul. B'); await b.fill('#nf-no', '2'); await b.click('text=Zapisz chorego'); await zapisane(b);
  check('Równoczesna praca: dwa dodania z dwóch urządzeń – oba zapisane (konflikt tylko na tym samym rekordzie)', Number(sql('SELECT count(*) FROM sz_chorzy')) === przed + 2);
  await b.waitForTimeout(800);
  check('Równoczesna praca: druga strona po zapisie widzi zmiany pierwszej bez przeładowania', (await b.locator('article').count()) === przed + 2, await b.locator('article').count());
  check('Równoczesna praca: bez komunikatu błędu', !(await b.locator('.sz-alert').isVisible()));
  // ta sama osoba zmieniana na dwóch urządzeniach
  const ed = async (p, piętro) => { const x = p.locator('article:has-text("ul. A 1")'); await x.locator('button:has-text("Modyfikuj")').click(); await x.locator('input[id$="-pi"]').fill(piętro); await x.locator('button:text-is("Zapisz")').click(); };
  await idz(a, '/Chorzy'); await idz(b, '/Chorzy');
  await ed(a, '7'); await zapisane(a);
  await ed(b, '9'); await b.waitForTimeout(1200);
  check('Konflikt na tym samym chorym: druga osoba dostaje wyraźny komunikat', (await b.locator('.sz-alert').innerText().catch(() => '')).includes('Ktoś inny zmienił w międzyczasie dane tego chorego'), await b.locator('.sz-alert').innerText().catch(() => ''));
  check('Konflikt: pierwsza zmiana zachowana, druga nie nadpisała', sql("SELECT pietro FROM sz_chorzy WHERE nazwisko='Pierwsza'") === '7', sql("SELECT pietro FROM sz_chorzy WHERE nazwisko='Pierwsza'"));
  check('Konflikt: strona wczytała aktualne dane bez przeładowania', (await b.locator('article:has-text("ul. A 1")').innerText()).includes('piętro 7'));

  // ---------- 11. Usunięcie chorego usuwa jego wizyty ----------
  await idz(d, '/Chorzy');
  const row = sql("SELECT c.id||'|'||c.ulica||' '||c.nr_domu FROM sz_wizyty w JOIN sz_chorzy c ON c.id=w.chory_id ORDER BY c.id LIMIT 1").split('|');
  const planned = row[0], adr = row[1];
  await d.locator(`article:has-text("${adr}") button:has-text("Usuń")`).first().click();
  await d.locator(`article:has-text("${adr}") [role=alertdialog] button:has-text("Usuń")`).click(); await zapisane(d);
  check('Usunięcie chorego usuwa go i jego wizyty', planned && sql(`SELECT count(*) FROM sz_chorzy WHERE id='${planned}'`) === '0' && sql(`SELECT count(*) FROM sz_wizyty WHERE chory_id='${planned}'`) === '0', planned + ' ' + adr);

  // ---------- 12. Baza ----------
  check('Baza: dokładnie 9 tabel aplikacji', sql("SELECT string_agg(tablename, ',' ORDER BY tablename) FROM pg_tables WHERE schemaname='public'") === 'sz_atrybuty,sz_chorzy,sz_logs,sz_osiedla,sz_przydzialy,sz_szafarze,sz_terminy,sz_wizyty,sz_zmiany_szafarzy');
  check('Baza: wersja schematu 3', sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='wersja_schematu'") === '3');

  check('Brak błędów JavaScript na stronach', bledy.length === 0, bledy.slice(0, 5).join(' | '));
  await browser.close();
});
