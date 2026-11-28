'use strict';
// Ustawienie „Domyślnie ukrywaj nazwiska chorych” (sz_atrybuty) i jego wpływ na listy.
const L = require('../lib');
const { BASE, sql, check } = L;
const R = L.wyniki;
const H = Object.assign({ 'Content-Type': 'application/json' }, L.H);
// api(metoda, ścieżka, treść, nagłówki): bez nagłówka X-Requested-With, gdy podano nagłówki bez niego; { s: status, j: json }
const api = async (m, p, b, h) => { const bez = !!h && !('X-Requested-With' in h); const r = await L.api(m, p, b, h, { bezNaglowka: bez }); return { s: r.status, j: r.json }; };
L.uruchom('FLAGA', async () => {
  check('tabela sz_atrybuty z flagą, domyślnie false', sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='nazwiska_ukryte'") === 'false');
  check('API: zła wartość → 400', (await api('PUT', '/api/ustawienia/atrybuty/nazwiska_ukryte', { wartosc: 'tak' })).s === 400);
  check('API: nieznany atrybut → 404', (await api('PUT', '/api/ustawienia/atrybuty/cos', { wartosc: true })).s === 404);
  check('API state: flaga w config', (await api('GET', '/api/stan')).j.config.nazwiskaUkryte === false);
  sql("INSERT INTO sz_chorzy (id, imie, nazwisko, ulica, nr_domu, osiedle) VALUES ('c1','Helena','Nowak','ul. Wieniawskiego','14','W')");
  const b = await L.przegladarka();
  const errs = [];
  const mk = (vp) => L.karta(b, vp, { ust: true }, errs);
  const go = (p, u) => L.idz(p, u, 600);
  const d = await mk({ width: 1280, height: 900 }), m = await mk({ width: 390, height: 844 });
  // domyślnie odkryte
  await go(d, '/Chorzy');
  check('Chorzy (domyślnie): nazwisko widoczne', await d.locator('text=Helena Nowak').count() > 0);
  check('Chorzy (domyślnie): brak informacji o ukryciu', await d.locator('text=Imiona i nazwiska chorych są ukryte').count() === 0);
  check('Chorzy (domyślnie): przycisk „Ukryj nazwiska”', await d.locator('button:has-text("Ukryj nazwiska")').count() === 1);
  await d.click('button:has-text("Ukryj nazwiska")'); await d.waitForTimeout(100);
  check('Chorzy: można ręcznie ukryć', await d.locator('text=Helena Nowak').count() === 0);
  await go(m, '/Chorzy');
  check('Telefon Chorzy (domyślnie): nazwisko i „dane widoczne”', await m.locator('text=Helena Nowak').count() > 0 && (await m.locator('header').innerText()).includes('dane widoczne'));
  await go(d, '/Planner');
  check('Planner (domyślnie): nazwisko widoczne', await d.locator('text=Helena Nowak').count() > 0);
  // przełączenie w Ustawieniach
  await go(d, '/Ustawienia'); await d.waitForSelector('#ust-ukryte');
  check('Ustawienia: pole odznaczone', !(await d.isChecked('#ust-ukryte')));
  await d.click('#ust-ukryte'); await d.waitForTimeout(700);
  check('Ustawienia: zapis w sz_atrybuty', sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='nazwiska_ukryte'") === 'true');
  check('Ustawienia: komunikat i stan', (await d.locator('[role=status]').innerText()).includes('domyślnie ukryte') && (await d.isChecked('#ust-ukryte')));
  await d.reload(); await d.waitForSelector('#ust-ukryte'); await d.waitForTimeout(300);
  check('Ustawienia: stan po odświeżeniu', await d.isChecked('#ust-ukryte'));
  // teraz ukryte
  await go(d, '/Chorzy');
  check('Chorzy (ukryte): nazwisko rozmyte', await d.locator('text=Helena Nowak').count() === 0);
  check('Chorzy (ukryte): informacja o ukryciu', await d.locator('text=Imiona i nazwiska chorych są ukryte').count() === 1);
  await d.click('button:has-text("Odkryj nazwiska")'); await d.waitForTimeout(150);
  check('Chorzy (ukryte): odkrycie przyciskiem', await d.locator('text=Helena Nowak').count() > 0);
  await go(m, '/Chorzy');
  check('Telefon Chorzy (ukryte): „dane ukryte”', await m.locator('text=Helena Nowak').count() === 0 && (await m.locator('header').innerText()).includes('dane ukryte'));
  await go(m, '/Planner');
  check('Telefon Planner (ukryte): nazwisko ukryte', await m.locator('text=Helena Nowak').count() === 0);
  // z powrotem na telefonie
  await go(m, '/Ustawienia'); await m.waitForSelector('#ust-ukryte');
  await m.click('#ust-ukryte'); await m.waitForTimeout(700);
  check('Telefon Ustawienia: wyłączenie flagi', sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='nazwiska_ukryte'") === 'false');
  await go(m, '/Planner');
  check('Telefon Planner: znów widoczne', await m.locator('text=Helena Nowak').count() > 0);
  await go(d, '/Ustawienia'); await d.screenshot({ path: (process.env.ZRZUTY || '/tmp') + '/dUstFlag.png' });
  check('Brak błędów JS', errs.length === 0, errs.join(' | '));
  await b.close();
});
