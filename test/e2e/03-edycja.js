'use strict';
// Ustawienia: zmiana szafarzy, osiedli i terminów oraz ich skutki w całej aplikacji.
const L = require('../lib');
const { BASE, sql, check } = L;
const R = L.wyniki;
const H = Object.assign({ 'Content-Type': 'application/json' }, L.H);
// api(metoda, ścieżka, treść, nagłówki): bez nagłówka X-Requested-With, gdy podano nagłówki bez niego; { s: status, j: json }
const api = async (m, p, b, h) => { const bez = !!h && !('X-Requested-With' in h); const r = await L.api(m, p, b, h, { bezNaglowka: bez }); return { s: r.status, j: r.json }; };
L.uruchom('EDYCJA', async () => {
  // dane: chory na W z wizytą 29.11
  sql("INSERT INTO sz_chorzy (id, imie, nazwisko, ulica, nr_domu, osiedle) VALUES ('c1','Anna','Test','ul. A','1','W')");
  sql("INSERT INTO sz_wizyty (data, chory_id, osiedle) VALUES ('2026-11-29','c1','W')");
  const mosio = sql("SELECT id FROM sz_szafarze WHERE nazwisko='Mosio'");
  check('API: zmiana nazwiska na istniejące → 409', (await api('PUT', '/api/ustawienia/szafarze/' + mosio, { nazwisko: 'Klimek' })).s === 409);
  check('API: zły kod przy zmianie osiedla → 400', (await api('PUT', '/api/ustawienia/osiedla/W', { kod: 'zbyt długi' })).s === 400);
  check('API: zmiana terminu na istniejącą datę → 409', (await api('PUT', '/api/ustawienia/terminy/2026-11-29', { data: '2026-12-06', nazwa: 'X', przydzialy: { W: 'Mosio', T2: 'Mosio', U: 'Mosio', NO: 'Mosio' } })).s === 409);

  const b = await L.przegladarka();
  const errs = [];
  const mk = (vp) => L.karta(b, vp, { ust: true }, errs);
  const d = await mk({ width: 1280, height: 900 });
  await d.goto(BASE + '/Ustawienia'); await d.waitForSelector('#h-sz'); await d.waitForTimeout(300);
  // szafarz
  const li = d.locator('li:has-text("Mosio")').first();
  await li.locator('button:has-text("Zmień")').click(); await d.waitForTimeout(100);
  check('Edycja szafarza: pola wypełnione', (await d.inputValue(`#ust-e-sz-${mosio}-n`)) === 'Mosio');
  await d.fill(`#ust-e-sz-${mosio}-n`, 'Mosiołek'); await d.fill(`#ust-e-sz-${mosio}-i`, 'Piotr');
  await d.locator(`li:has(#ust-e-sz-${mosio}-n) button:has-text("Zapisz")`).click(); await d.waitForTimeout(600);
  check('Edycja szafarza w bazie', sql(`SELECT imie||' '||nazwisko FROM sz_szafarze WHERE id=${mosio}`) === 'Piotr Mosiołek');
  check('Edycja szafarza: formularz zamknięty, lista odświeżona', (await d.locator(`#ust-e-sz-${mosio}-n`).count()) === 0 && (await d.locator('li:has-text("Piotr Mosiołek")').count()) === 1);
  // anulowanie
  await d.locator('li:has-text("Klimek")').first().locator('button:has-text("Zmień")').click();
  await d.locator('li:has-text("Klimek")').first().locator('button:has-text("Anuluj")').click(); await d.waitForTimeout(100);
  check('Anulowanie edycji', (await d.locator('[aria-label="Zmień dane szafarza"]').count()) === 0);
  // harmonogram pokazuje nowe nazwisko
  const h = await d.context().newPage(); await h.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  await h.goto(BASE + '/Kalendarz'); await h.waitForSelector('#root > *'); await h.waitForTimeout(300);
  check('Nowe nazwisko w Harmonogramie', (await h.locator('#root').innerText()).includes('Mosiołek') && !(await h.locator('button:text-is("Mosio")').count()));
  // osiedle: zmiana kodu W → WS
  await d.locator('li:has-text("Osiedle W")').first().locator('button:has-text("Zmień")').click();
  await d.fill('#ust-e-os-W-k', 'ws'); await d.fill('#ust-e-os-W-n', 'Osiedle Wschód');
  await d.locator('li:has(#ust-e-os-W-k) button:has-text("Zapisz")').click(); await d.waitForTimeout(600);
  check('Zmiana kodu osiedla: chorzy, wizyty i przydziały przeniesione', sql("SELECT osiedle FROM sz_chorzy WHERE id='c1'") === 'WS' && sql("SELECT osiedle FROM sz_wizyty WHERE chory_id='c1'") === 'WS' && sql("SELECT count(*) FROM sz_przydzialy WHERE osiedle='WS'") === '28' && sql("SELECT count(*) FROM sz_osiedla WHERE kod='W'") === '0', sql("SELECT string_agg(kod||':'||kolejnosc, ',' ORDER BY kolejnosc) FROM sz_osiedla"));
  check('Zmiana kodu osiedla: kolejność zachowana', sql("SELECT kod FROM sz_osiedla ORDER BY kolejnosc LIMIT 1") === 'WS');
  // termin: zmiana nazwy, daty i szafarza
  await d.locator('li:has-text("13 grudnia 2026")').locator('button:has-text("Zmień")').click(); await d.waitForTimeout(100);
  check('Edycja terminu: przydziały wypełnione', (await d.inputValue('#ust-e-t-2026-12-13-T2')) === 'Pełka', await d.inputValue('#ust-e-t-2026-12-13-T2'));
  await d.fill('#ust-e-t-2026-12-13-d', '2026-12-14'); await d.fill('#ust-e-t-2026-12-13-n', 'III Niedziela Adwentu (przeniesiona)');
  await d.selectOption('#ust-e-t-2026-12-13-T2', 'Leszczyna');
  await d.locator('li:has(#ust-e-t-2026-12-13-d) button:has-text("Zapisz")').click(); await d.waitForTimeout(600);
  check('Edycja terminu: nowa data i nazwa', sql("SELECT nazwa FROM sz_terminy WHERE data='2026-12-14'") === 'III Niedziela Adwentu (przeniesiona)' && sql("SELECT count(*) FROM sz_terminy WHERE data='2026-12-13'") === '0');
  check('Edycja terminu: przydziały przeniesione i zmienione', sql("SELECT s.nazwisko FROM sz_przydzialy p JOIN sz_szafarze s ON s.id=p.szafarz_id WHERE data='2026-12-14' AND osiedle='T2'") === 'Leszczyna' && sql("SELECT count(*) FROM sz_przydzialy WHERE data='2026-12-14'") === '4');
  check('Edycja terminu: zmiana szafarza w logu zmian', sql("SELECT z_szafarza||'>'||na_szafarza FROM sz_zmiany_szafarzy WHERE data='2026-12-14' AND osiedle='T2'") === 'Pełka>Leszczyna');
  // przeniesienie terminu z wizytą
  await d.locator('li:has-text("29 listopada 2026")').locator('button:has-text("Zmień")').click(); await d.waitForTimeout(100);
  await d.fill('#ust-e-t-2026-11-29-d', '2026-11-30');
  await d.locator('li:has(#ust-e-t-2026-11-29-d) button:has-text("Zapisz")').click(); await d.waitForTimeout(600);
  check('Przeniesienie terminu przenosi wizyty', sql("SELECT to_char(data,'YYYY-MM-DD') FROM sz_wizyty WHERE chory_id='c1'") === '2026-11-30');
  // błąd walidacji w formularzu
  await d.locator('li:has-text("20 grudnia 2026")').locator('button:has-text("Zmień")').click(); await d.waitForTimeout(100);
  await d.fill('#ust-e-t-2026-12-20-n', ''); await d.locator('li:has(#ust-e-t-2026-12-20-n) button:has-text("Zapisz")').click(); await d.waitForTimeout(400);
  check('Edycja terminu: brak nazwy → komunikat, formularz zostaje', (await d.locator('[role=alert]').innerText()).includes('Podaj nazwę dnia') && (await d.locator('#ust-e-t-2026-12-20-n').count()) === 1);
  check('Bez przewijania w bok podczas edycji', !(await d.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await d.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/dUstEdit.png', fullPage: true });
  // telefon
  const m = await mk({ width: 390, height: 844 });
  await m.goto(BASE + '/Ustawienia'); await m.waitForSelector('#h-sz'); await m.waitForTimeout(300);
  await m.locator('li:has-text("Osiedle U")').first().locator('button:has-text("Zmień")').click();
  await m.fill('#ust-e-os-U-n', 'Osiedle Uczniowska'); await m.locator('li:has(#ust-e-os-U-n) button:has-text("Zapisz")').click(); await m.waitForTimeout(600);
  check('Telefon: zmiana nazwy osiedla', sql("SELECT nazwa FROM sz_osiedla WHERE kod='U'") === 'Osiedle Uczniowska');
  check('Telefon: bez przewijania w bok', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await m.locator('li:has-text("6 grudnia 2026")').locator('button:has-text("Zmień")').click(); await m.waitForTimeout(200);
  await m.locator('[aria-label="Zmień termin"]').scrollIntoViewIfNeeded(); await m.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/mUstEdit.png' });
  check('Brak błędów JS', errs.length === 0, errs.join(' | '));
  await b.close();
});
