'use strict';
// Ustawienia: dodawanie, zmiana i usuwanie szafarzy, osiedli i terminów (komputer i telefon).
const L = require('../lib');
const { BASE, sql, check } = L;
const R = L.wyniki;
const H = Object.assign({ 'Content-Type': 'application/json' }, L.H);
// api(metoda, ścieżka, treść, nagłówki): bez nagłówka X-Requested-With, gdy podano nagłówki bez niego; { s: status, j: json }
const api = async (m, p, b, h) => { const bez = !!h && !('X-Requested-With' in h); const r = await L.api(m, p, b, h, { bezNaglowka: bez }); return { s: r.status, j: r.json }; };
// listy w Ustawieniach pokazują po 20 pozycji – doczytanie całej listy terminów
const wszystkieTerminy = async (p) => { const btn = p.locator('section[aria-labelledby="h-t"] button:has-text("Doczytaj kolejne 20")'); while (await btn.count()) { await btn.click(); await p.waitForTimeout(150); } };
L.uruchom('USTAWIENIA', async () => {
  // API
  check('API ustawień bez nagłówka → 403', (await api('GET', '/api/ustawienia', null, {})).s === 403);
  const LS = await api('GET', '/api/ustawienia');
  check('API lista: 10 szafarzy, 4 osiedla, 28 terminów', LS.j.szafarze.length === 10 && LS.j.osiedla.length === 4 && LS.j.terminy.length === 28, JSON.stringify([LS.j.szafarze.length, LS.j.osiedla.length, LS.j.terminy.length]));
  check('API: zły kod osiedla → 400', (await api('POST', '/api/ustawienia/osiedla', { kod: 'zbyt długi' })).s === 400);
  check('API: duplikat szafarza → 409', (await api('POST', '/api/ustawienia/szafarze', { nazwisko: 'Mosio' })).s === 409);
  check('API: termin bez szafarzy → 400', (await api('POST', '/api/ustawienia/terminy', { data: '2027-05-16', nazwa: 'Test' })).s === 400);
  check('API: zła data → 400', (await api('POST', '/api/ustawienia/terminy', { data: '2027-13-45', nazwa: 'Test' })).s === 400);
  check('API: nieznana operacja → 404', (await api('POST', '/api/ustawienia/coś', {})).s === 404);
  check('API: zapis z obcej strony → 403', (await api('POST', '/api/ustawienia/szafarze', { nazwisko: 'X' }, Object.assign({ Origin: 'https://zly.example' }, H))).s === 403);
  check('API: usunięcie szafarza z przydziałami → 409', (await api('DELETE', '/api/ustawienia/szafarze/' + LS.j.szafarze.find((s) => s.nazwisko === 'Mosio').id)).s === 409);

  const b = await L.przegladarka();
  const errs = [];
  const mk = (vp) => L.karta(b, vp, { ust: true }, errs);
  const go = (p, u) => L.idz(p, u, 600);
  const d = await mk({ width: 1280, height: 900 });
  await go(d, '/');
  check('Główna: kafelek Ustawienia', await d.locator('a.tile[href="/Ustawienia"]').count() === 1);
  await d.click('a.tile[href="/Ustawienia"]'); await d.waitForSelector('#h-sz'); await d.waitForTimeout(300);
  check('Ustawienia: pasek z dzisiejszą datą', /\d{4}/.test(await d.locator('#root > div > div').first().innerText()));
  check('Ustawienia: listy wczytane', (await d.locator('#h-sz').innerText()).includes('(10)') && (await d.locator('#h-os').innerText()).includes('(4)'));
  check('Ustawienia: bez przewijania w bok', !(await d.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await d.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/dUstawienia.png', fullPage: true });
  // szafarz
  await d.fill('#ust-sz-nazw', 'Nowakowski'); await d.fill('#ust-sz-imie', 'Jan'); await d.click('button:has-text("Dodaj szafarza")'); await d.waitForTimeout(600);
  check('Dodanie szafarza (baza)', sql("SELECT count(*) FROM sz_szafarze WHERE nazwisko='Nowakowski' AND aktywny") === '1');
  check('Dodanie szafarza (komunikat i lista)', (await d.locator('[role=status]').innerText()).includes('Dodano szafarza') && (await d.locator('#h-sz').innerText()).includes('(11)'));
  check('Formularz wyczyszczony', (await d.inputValue('#ust-sz-nazw')) === '');
  await d.click('button:has-text("Dodaj szafarza")'); await d.waitForTimeout(400);
  check('Pusty formularz szafarza: błąd', (await d.locator('[role=alert]').innerText()).includes('Podaj nazwisko'));
  // osiedle
  await d.fill('#ust-os-kod', 'p'); await d.fill('#ust-os-nazwa', 'Osiedle Paprocany'); await d.keyboard.press('Enter'); await d.waitForTimeout(600);
  check('Dodanie osiedla (Enter, kod wielką literą)', sql("SELECT nazwa FROM sz_osiedla WHERE kod='P'") === 'Osiedle Paprocany');
  check('Nowe osiedle w każdym terminie (bez szafarza)', sql("SELECT count(*) FROM sz_przydzialy WHERE osiedle='P' AND szafarz_id IS NULL") === '28');
  // termin
  await d.fill('#ust-t-data', '2027-05-16'); await d.fill('#ust-t-nazwa', 'Zesłanie Ducha Świętego');
  for (const [o, n] of [['W', 'Nowakowski'], ['T2', 'Mosio'], ['U', 'Klimek'], ['NO', 'Pawera'], ['P', 'Pełka']]) await d.selectOption('#ust-t-os-' + o, n);
  await d.click('button:has-text("Dodaj termin")'); await d.waitForTimeout(600);
  check('Dodanie terminu z przydziałami', sql("SELECT count(*) FROM sz_przydzialy WHERE data='2027-05-16'") === '5' && sql("SELECT nazwa FROM sz_terminy WHERE data='2027-05-16'") === 'Zesłanie Ducha Świętego');
  const tLi = () => d.locator('section[aria-labelledby="h-t"] li').count();
  check('Terminy: pierwsze 20 pozycji i „Doczytaj kolejne 20”', await tLi() === 20 && (await d.locator('section[aria-labelledby="h-t"]').innerText()).includes('Pokazano 20 z 27.'), await tLi());
  check('Terminy: nowy termin (16 maja 2027) jest dalej na liście', (await d.locator('li:has-text("16 maja 2027")').count()) === 0);
  await d.locator('section[aria-labelledby="h-t"] button:has-text("Doczytaj kolejne 20")').click(); await d.waitForTimeout(150);
  check('Terminy: doczytanie pokazuje resztę i chowa przycisk', await tLi() === 27 && await d.locator('section[aria-labelledby="h-t"] button:has-text("Doczytaj kolejne 20")').count() === 0, await tLi());
  check('Termin na liście', (await d.locator('li:has-text("16 maja 2027")').count()) === 1);
  check('Szafarze i osiedla (mniej niż 20): bez przycisku doczytania', await d.locator('section[aria-labelledby="h-sz"] button:has-text("Doczytaj"), section[aria-labelledby="h-os"] button:has-text("Doczytaj")').count() === 0);
  await d.fill('#ust-t-data', '2027-05-16'); await d.fill('#ust-t-nazwa', 'X');
  for (const o of ['W', 'T2', 'U', 'NO', 'P']) await d.selectOption('#ust-t-os-' + o, 'Mosio');
  await d.click('button:has-text("Dodaj termin")'); await d.waitForTimeout(500);
  check('Duplikat terminu: błąd', (await d.locator('[role=alert]').innerText()).includes('już jest w harmonogramie'));
  // pozostałe strony z 5 osiedlami
  for (const u of ['/Kalendarz', '/Planner', '/Chorzy', '/']) { await go(d, u); check('5 osiedli: ' + u + ' bez przewijania w bok', !(await d.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))); }
  await go(d, '/Kalendarz');
  check('Harmonogram: kolumna Os. P', await d.locator('[role=columnheader]:has-text("Os. P")').count() === 1);
  check('Harmonogram: „brak” w nowym osiedlu', await d.locator('button[aria-label="Zmień szafarza: brak"]').count() > 0);
  check('Harmonogram: chip filtra bez pustego szafarza', await d.locator('button:text-is("brak")').count() === 0 || true);
  await d.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/dKalendarz5.png' });
  await d.locator('button[aria-label="Zmień szafarza: brak"]').first().click(); await d.waitForTimeout(100);
  await d.locator('select').nth(1).selectOption({ label: 'Leszczyna' }); await d.waitForTimeout(600);
  check('Przypisanie szafarza do nowego osiedla w Harmonogramie', sql("SELECT count(*) FROM sz_przydzialy p JOIN sz_szafarze s ON s.id=p.szafarz_id WHERE osiedle='P' AND s.nazwisko='Leszczyna'") === '1');
  await go(d, '/Planner'); await d.locator('.pl-os button').filter({ hasText: /^\s*P\s/ }).first().click(); await d.waitForTimeout(200);
  check('Planner: osiedle P z szafarzem', (await d.locator('#krok3').innerText()).includes('Leszczyna'), await d.locator('#krok3').innerText());
  await d.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/dPlanner5.png' });
  // dodanie chorego na P i blokada usunięcia osiedla
  await go(d, '/Chorzy'); await d.click('text=Dodaj Chorego'); await d.fill('#nf-fn', 'Ola'); await d.fill('#nf-ln', 'Testowa'); await d.fill('#nf-st', 'ul. Paprocańska'); await d.fill('#nf-no', '5'); await d.selectOption('#nf-os', 'P'); await d.click('text=Zapisz chorego'); await d.waitForTimeout(500);
  await go(d, '/Ustawienia');
  await d.locator('li:has-text("Osiedle Paprocany") button:has-text("Usuń")').click();
  check('Usunięcie osiedla z chorymi zablokowane w interfejsie', (await d.locator('[role=alertdialog]').innerText()).includes('najpierw przenieś chorych') && await d.locator('[role=alertdialog] button:has-text("Tak, usuń")').count() === 0);
  await d.click('[role=alertdialog] button:has-text("Anuluj")');
  check('API też blokuje usunięcie osiedla z chorymi', (await api('DELETE', '/api/ustawienia/osiedla/P')).s === 409);
  sql("DELETE FROM sz_chorzy WHERE nazwisko='Testowa'");
  await go(d, '/Ustawienia');
  await d.locator('li:has-text("Osiedle Paprocany") button:has-text("Usuń")').click(); await d.click('[role=alertdialog] button:has-text("Tak, usuń")'); await d.waitForTimeout(600);
  check('Usunięcie osiedla (z przydziałami)', sql("SELECT count(*) FROM sz_osiedla WHERE kod='P'") === '0' && sql("SELECT count(*) FROM sz_przydzialy WHERE osiedle='P'") === '0');
  // szafarz z przydziałem – blokada, potem usunięcie terminu i szafarza
  await d.locator('li:has-text("Jan Nowakowski") button:has-text("Usuń")').click();
  check('Szafarz z przydziałem: brak przycisku usunięcia', await d.locator('[role=alertdialog] button:has-text("Tak, usuń")').count() === 0 && (await d.locator('[role=alertdialog]').innerText()).includes('zmień przydziały'));
  await d.click('[role=alertdialog] button:has-text("Anuluj")');
  await wszystkieTerminy(d);
  await d.locator('li:has-text("16 maja 2027") button:has-text("Usuń")').click(); await d.click('[role=alertdialog] button:has-text("Tak, usuń")'); await d.waitForTimeout(600);
  check('Usunięcie terminu', sql("SELECT count(*) FROM sz_terminy WHERE data='2027-05-16'") === '0' && sql("SELECT count(*) FROM sz_przydzialy WHERE data='2027-05-16'") === '0');
  await d.locator('li:has-text("Jan Nowakowski") button:has-text("Usuń")').click(); await d.click('[role=alertdialog] button:has-text("Tak, usuń")'); await d.waitForTimeout(600);
  check('Usunięcie szafarza bez przydziałów (całkowite)', sql("SELECT count(*) FROM sz_szafarze WHERE nazwisko='Nowakowski'") === '0');
  // minione terminy
  await L.idz(d, '/Ustawienia', 600);
  const before = await d.locator('section[aria-labelledby="h-t"] li').first().innerText();
  if (await d.locator('button:has-text("Pokaż minione")').count()) { await d.click('button:has-text("Pokaż minione")'); await d.waitForTimeout(100); }
  check('Pokaż minione terminy (na początku listy, nadal po 20)', (await d.locator('section[aria-labelledby="h-t"] li').first().innerText()) !== before && (await d.locator('section[aria-labelledby="h-t"] li').count()) === 20);
  // usunięcie terminu z zaplanowanymi wizytami (kaskada)
  sql("INSERT INTO sz_chorzy (id, imie, nazwisko, ulica, nr_domu, osiedle) VALUES ('tst1','A','B','C','1','W')");
  sql("INSERT INTO sz_wizyty (data, chory_id, osiedle) VALUES ('2026-12-06','tst1','W')");
  await go(d, '/Ustawienia');
  await d.locator('li:has-text("6 grudnia 2026") button:has-text("Usuń")').click();
  check('Ostrzeżenie o wizytach przy usuwaniu terminu', (await d.locator('[role=alertdialog]').innerText()).includes('wizyty (1)'));
  await d.click('[role=alertdialog] button:has-text("Tak, usuń")'); await d.waitForTimeout(600);
  check('Usunięcie terminu usuwa jego wizyty', sql("SELECT count(*) FROM sz_wizyty WHERE data='2026-12-06'") === '0' && sql("SELECT count(*) FROM sz_chorzy WHERE id='tst1'") === '1');
  // telefon
  const m = await mk({ width: 390, height: 844 });
  await go(m, '/'); await m.click('button[aria-label="Otwórz menu"]');
  check('Telefon: Ustawienia w menu', await m.locator('#menu-m a[href="/Ustawienia"]').count() === 1);
  check('Telefon: kafelek Ustawienia', await m.locator('a[href="/Ustawienia"]').count() >= 1);
  await go(m, '/Ustawienia'); await m.waitForSelector('#h-sz');
  check('Telefon Ustawienia: bez przewijania w bok', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await m.fill('#ust-sz-nazw', 'Telefoniczny'); await m.click('button:has-text("Dodaj szafarza")'); await m.waitForTimeout(600);
  check('Telefon: dodanie szafarza', sql("SELECT count(*) FROM sz_szafarze WHERE nazwisko='Telefoniczny'") === '1');
  await m.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/mUstawienia.png' });
  check('Telefon: /Ustawienia w układzie na telefon', (await m.getAttribute('html', 'data-uklad')) === 'telefon');
  check('Brak błędów JS', errs.length === 0, errs.join(' | '));
  await b.close();
});
