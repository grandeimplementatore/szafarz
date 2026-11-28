'use strict';
// Log interakcji sz_logs: zapisy, odkrywanie nazwisk, podgląd w Ustawieniach ze stronicowaniem.
const L = require('../lib');
const { BASE, sql, check } = L;
const R = L.wyniki;
const H = Object.assign({ 'Content-Type': 'application/json' }, L.H);
// api(metoda, ścieżka, treść, nagłówki): bez nagłówka X-Requested-With, gdy podano nagłówki bez niego; { s: status, j: json }
const api = async (m, p, b, h) => { const bez = !!h && !('X-Requested-With' in h); const r = await L.api(m, p, b, h, { bezNaglowka: bez }); return { s: r.status, j: r.json }; };
// raw: zalogowany hasłem wspólnoty, ale bez wejścia do Ustawień; bez nagłówka aplikacji, jeśli nie podano
const raw = (m, p, b, h) => L.api(m, p, b || undefined, h, { ust: false, bezNaglowka: !('X-Requested-With' in (h || {})) });
const last = () => sql("SELECT opis||' | '||zmiana||' | '||coalesce(adres_ip,'') FROM sz_logs ORDER BY id DESC LIMIT 1");
L.uruchom('LOG', async () => {
  check('tabela sz_logs: kolumny opis, zmiana, czas, adres_ip', sql("SELECT string_agg(column_name, ',' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_name='sz_logs'") === 'id,opis,zmiana,czas,adres_ip');
  check('log pusty na starcie', sql('SELECT count(*) FROM sz_logs') === '0');

  // zapisy z Ustawień
  await api('POST', '/api/ustawienia/szafarze', { nazwisko: 'Logowy', imie: 'Adam' });
  check('log: dodanie szafarza', last() === 'Dodano szafarza | Adam Logowy | 127.0.0.1', last());
  const id = (await api('GET', '/api/ustawienia')).j.szafarze.find((s) => s.nazwisko === 'Logowy').id;
  await api('PUT', '/api/ustawienia/szafarze/' + id, { nazwisko: 'Logowski', imie: 'Adam' });
  check('log: zmiana szafarza (stara → nowa wartość)', last() === 'Zmieniono dane szafarza | nazwisko: „Logowy” → „Logowski” | 127.0.0.1', last());
  await api('PUT', '/api/ustawienia/szafarze/' + id, { nazwisko: 'Logowski', imie: 'Adam' });
  check('log: zapis bez zmian nie tworzy wpisu', sql('SELECT count(*) FROM sz_logs') === '2');
  await api('DELETE', '/api/ustawienia/szafarze/' + id);
  check('log: usunięcie szafarza', last().startsWith('Usunięto szafarza | Logowski'), last());
  await api('PUT', '/api/ustawienia/atrybuty/nazwiska_ukryte', { wartosc: true });
  check('log: zmiana ustawienia', last() === 'Zmieniono ustawienie | nazwiska_ukryte: false → true | 127.0.0.1', last());
  await api('PUT', '/api/ustawienia/atrybuty/nazwiska_ukryte', { wartosc: false });
  check('log: IP z X-Forwarded-For (Heroku)', (await raw('POST', '/api/ustawienia/osiedla', { kod: 'P', nazwa: 'Osiedle P' }, Object.assign({ 'X-Forwarded-For': '83.11.22.33, 10.0.0.1' }, H))).status < 500);

  // zapisy ze stron (REST)
  let r = await api('POST', '/api/chorzy', { imie: 'Zofia', nazwisko: 'Logowa', ulica: 'ul. Próbna', nr_domu: '3', osiedle: 'W' });
  const lg1 = r.j.id;
  check('log: dodanie chorego', last().startsWith('Dodano chorego | Zofia Logowa, ul. Próbna 3, osiedle W [id ' + lg1 + ']'), last());
  r = await api('PUT', '/api/chorzy/' + lg1, { imie: 'Zofia', nazwisko: 'Logowa', ulica: 'ul. Nowa', nr_domu: '7', osiedle: 'W', wersja: r.j.wersja });
  check('log: zmiana danych chorego (pole: stara → nowa)', last().includes('Zmieniono dane chorego | Zofia Logowa [id ' + lg1 + ']: ulica: „ul. Próbna” → „ul. Nowa”; nr domu: „3” → „7”'), last());
  const iso = sql("SELECT to_char(min(data),'YYYY-MM-DD') FROM sz_terminy WHERE data >= current_date");
  await api('PUT', '/api/wizyty/' + iso + '/' + lg1, { osiedle: 'W' });
  check('log: zaplanowanie wizyty', last().startsWith('Zaplanowano wizytę | ' + iso + ', osiedle W: Zofia Logowa'), last());
  await api('PUT', '/api/wizyty/' + iso + '/' + lg1, { osiedle: 'T2' });
  check('log: przeniesienie wizyty', last().startsWith('Przeniesiono wizytę | ' + iso + ': Zofia Logowa [id ' + lg1 + '], osiedle W → T2'), last());
  await api('DELETE', '/api/chorzy/' + lg1);
  check('log: usunięcie chorego (z liczbą wizyt)', last().startsWith('Usunięto chorego | Zofia Logowa, osiedle W [id ' + lg1 + '] (usunięte wizyty: 1)'), last());
  const nPrzed = Number(sql('SELECT count(*) FROM sz_logs'));
  await api('PUT', '/api/przydzialy/' + iso + '/W', { szafarz: 'Mosio' });
  check('log: zamiana szafarza w harmonogramie', /^Zmieniono szafarza w harmonogramie \| .* → Mosio/.test(last()) && Number(sql('SELECT count(*) FROM sz_logs')) === nPrzed + 1, last());

  // zdarzenia nazwisk
  check('zdarzenie: bez nagłówka → 403', (await raw('POST', '/api/zdarzenie', { nazwiska: 'ukryte', strona: 'Chorzy' }, { 'Content-Type': 'application/json' })).status === 403);
  check('zdarzenie: zła wartość → 400', (await api('POST', '/api/zdarzenie', { nazwiska: 'cokolwiek', strona: 'Chorzy' })).s === 400);
  check('zdarzenie: nieznana strona → 400', (await api('POST', '/api/zdarzenie', { nazwiska: 'ukryte', strona: 'Hack' })).s === 400);

  // odczyt: bez hasła, stronicowanie
  check('API logi bez hasła → 401', (await raw('GET', '/api/ustawienia/logi', null, { 'X-Requested-With': 'szafarz' })).status === 401);
  const before = Number(sql('SELECT count(*) FROM sz_logs'));
  sql("INSERT INTO sz_logs (opis, zmiana, adres_ip) SELECT 'Wpis testowy ' || g, 'wartość ' || g, '10.0.0.' || (g % 9) FROM generate_series(1, 230) g");
  const total = before + 230;
  const p1 = (await api('GET', '/api/ustawienia/logi')).j;
  check('API logi: 100 najnowszych + „więcej”', p1.logi.length === 100 && p1.wiecej === true && p1.logi[0].opis === 'Wpis testowy 230', JSON.stringify([p1.logi.length, p1.wiecej, p1.logi[0] && p1.logi[0].opis]));
  const p3 = (await api('GET', '/api/ustawienia/logi?przed=' + (await api('GET', '/api/ustawienia/logi?przed=' + p1.logi[99].id)).j.logi[99].id)).j;
  check('API logi: trzecia strona kończy listę', p3.logi.length === total - 200 && p3.wiecej === false, JSON.stringify([p3.logi.length, total, p3.wiecej]));

  // podgląd w Ustawieniach
  const b = await L.przegladarka();
  const errs = [];
  const mk = (vp) => L.karta(b, vp, { ust: true }, errs);
  const go = (p, u) => L.idz(p, u, 600);
  const d = await mk({ width: 1280, height: 900 }), m = await mk({ width: 390, height: 844 });
  await go(d, '/Ustawienia'); await d.waitForSelector('#h-log');
  const rows = () => d.locator('section[aria-labelledby="h-log"] .log-wiersz').count();
  check('Ustawienia: sekcja „Log zmian”', (await d.locator('#h-log').innerText()).includes('Log zmian'));
  check('Ustawienia: 100 najnowszych wpisów w tabeli', await rows() === 100, await rows());
  check('Ustawienia: najnowszy wpis na górze, kolumny czas/czynność/zmiana/IP', /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2}\s+Wpis testowy 230\s+wartość 230\s+10\.0\.0\.5$/.test(await d.locator('section[aria-labelledby="h-log"] .log-wiersz').first().innerText()), await d.locator('section[aria-labelledby="h-log"] .log-wiersz').first().innerText());
  check('Ustawienia: tylko do odczytu (brak pól i przycisków w wierszach)', await d.locator('section[aria-labelledby="h-log"] [role=table] input, section[aria-labelledby="h-log"] [role=table] button').count() === 0);
  await d.click('button:has-text("Doczytaj kolejne 100")'); await d.waitForTimeout(600);
  check('Ustawienia: „Doczytaj kolejne 100” → 200 wpisów', await rows() === 200, await rows());
  await d.click('button:has-text("Doczytaj kolejne 100")'); await d.waitForTimeout(600);
  check('Ustawienia: koniec logu – wszystkie wpisy, przycisk znika', await rows() === total && await d.locator('button:has-text("Doczytaj kolejne 100")').count() === 0, await rows());
  const n0 = Number(sql('SELECT count(*) FROM sz_logs'));
  await d.click('#ust-ukryte'); await d.waitForTimeout(800);
  check('Ustawienia: po zmianie log odświeża się od góry', (await rows()) === 100 && (await d.locator('section[aria-labelledby="h-log"] .log-wiersz').first().innerText()).includes('nazwiska_ukryte: false → true'), await d.locator('section[aria-labelledby="h-log"] .log-wiersz').first().innerText());
  await d.click('#ust-ukryte'); await d.waitForTimeout(800);
  check('Ustawienia: wejście do ustawień nie zapisuje logu', Number(sql('SELECT count(*) FROM sz_logs')) === n0 + 2);

  // odkrycie / ukrycie nazwisk
  sql("UPDATE sz_atrybuty SET wartosc='true' WHERE klucz='nazwiska_ukryte'");
  sql("INSERT INTO sz_chorzy (id, imie, nazwisko, ulica, nr_domu, osiedle) VALUES ('lg2','Helena','Nowak','ul. Wieniawskiego','14','W')");
  const ev = () => sql("SELECT opis||' | '||zmiana FROM sz_logs WHERE opis LIKE '%nazwiska chorych' ORDER BY id DESC LIMIT 1");
  const evN = () => Number(sql("SELECT count(*) FROM sz_logs WHERE opis LIKE '%nazwiska chorych'"));
  await go(d, '/Chorzy');
  check('Chorzy: samo wejście nie loguje', evN() === 0);
  await d.click('button:has-text("Odkryj nazwiska")'); await d.waitForTimeout(500);
  check('Chorzy: odkrycie nazwisk w logu', ev() === 'Odkryto nazwiska chorych | strona: Nasi Chorzy, nazwiska: ukryte → widoczne' && await d.locator('text=Helena Nowak').count() > 0, ev());
  await d.click('button:has-text("Ukryj nazwiska")'); await d.waitForTimeout(500);
  check('Chorzy: ukrycie nazwisk w logu', ev() === 'Ukryto nazwiska chorych | strona: Nasi Chorzy, nazwiska: widoczne → ukryte', ev());
  const evIp = sql("SELECT adres_ip FROM sz_logs WHERE opis LIKE '%nazwiska chorych' ORDER BY id DESC LIMIT 1");
  check('Chorzy: zdarzenie z IP', evIp === '127.0.0.1', evIp);
  await go(m, '/Planner');
  const pm = m.locator('button[aria-label="Odkryj nazwiska"]').first();
  if (await pm.count()) {
    await pm.click(); await m.waitForTimeout(500);
    check('Planner (telefon): odkrycie w logu', ev().includes('strona: Planner (telefon)') && ev().startsWith('Odkryto'), ev());
  } else check('Planner (telefon): przycisk odkrycia', false, 'brak');
  sql("UPDATE sz_atrybuty SET wartosc='false' WHERE klucz='nazwiska_ukryte'");
  check('zdarzenie jednego chorego: nieznany → 404', (await api('POST', '/api/zdarzenie', { nazwiska: 'odkryte', strona: 'Chorzy', chory: 'nie-ma' })).s === 404);
  await api('POST', '/api/zdarzenie', { nazwiska: 'odkryte', strona: 'Chorzy', uklad: 'telefon', chory: 'lg2' });
  check('zdarzenie jednego chorego w logu', last() === 'Odkryto nazwisko chorego | strona: Nasi Chorzy (telefon), Helena Nowak (osiedle W) [id lg2], nazwisko: ukryte → widoczne | 127.0.0.1', last());
  sql("DELETE FROM sz_logs WHERE opis = 'Odkryto nazwisko chorego'");

  // podgląd na telefonie
  await go(m, '/Ustawienia'); await m.waitForSelector('#h-log');
  const items = () => m.locator('section[aria-labelledby="h-log"] li').count();
  check('Telefon: lista 100 wpisów', await items() === 100, await items());
  check('Telefon: najnowsze zdarzenie na górze', (await m.locator('section[aria-labelledby="h-log"] li').first().innerText()).includes('Odkryto nazwiska chorych'), await m.locator('section[aria-labelledby="h-log"] li').first().innerText());
  await m.click('button:has-text("Doczytaj kolejne 100")'); await m.waitForTimeout(600);
  check('Telefon: doczytanie → 200', await items() === 200, await items());
  check('Telefon: brak poziomego przewijania', await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    check('brak błędów JS w przeglądarce', errs.length === 0, errs.join(' | '));
  await b.close();
});
