'use strict';
// API REST: chorzy, wizyty i zamiany szafarzy – walidacja, konflikty na poziomie rekordu, CSRF, nagłówki, pliki, migracje i okres przechowywania.
const { spawnSync } = require('child_process');
const path = require('path');
const { check, sql, api, uruchom } = require('../lib');

uruchom('REST', async () => {
  const dzien = sql("SELECT to_char(min(data),'YYYY-MM-DD') FROM sz_terminy WHERE data >= current_date");
  // ---------- chorzy ----------
  let r = await api('POST', '/api/chorzy', { imie: 'Jan', nazwisko: 'Testowy' });
  check('POST chorzy: brak wymaganych pól → 400 z komunikatem', r.status === 400 && /Uzupełnij pole/.test(r.json.error), r.text);
  r = await api('POST', '/api/chorzy', { imie: 'Jan', nazwisko: 'Testowy', ulica: 'ul. A', nr_domu: '1', osiedle: 'ZZ' });
  check('POST chorzy: nieznane osiedle → 400', r.status === 400 && /osiedla/.test(r.json.error));
  r = await api('POST', '/api/chorzy', { imie: 'J'.repeat(61), nazwisko: 'Testowy', ulica: 'ul. A', nr_domu: '1', osiedle: 'W' });
  check('POST chorzy: za długie pole → 400', r.status === 400 && /najwyżej 60/.test(r.json.error));
  r = await api('POST', '/api/chorzy', { imie: '  Jan  ', nazwisko: 'Testowy', ulica: 'ul.  A', nr_domu: '1', uwagi: 'linia 1\nlinia 2', osiedle: 'W', id: 'moje-id' });
  const id = r.json && r.json.id, w1 = r.json && r.json.wersja;
  check('POST chorzy: identyfikator nadaje baza (UUID), nie strona', r.status === 200 && /^[0-9a-f-]{36}$/.test(id) && id !== 'moje-id', r.text);
  check('POST chorzy: dane oczyszczone (spacje), uwagi z podziałem wierszy', sql(`SELECT imie||'|'||ulica FROM sz_chorzy WHERE id='${id}'`) === 'Jan|ul. A' && sql(`SELECT uwagi FROM sz_chorzy WHERE id='${id}'`) === 'linia 1\nlinia 2');
  r = await api('PUT', '/api/chorzy/' + id, { imie: 'Jan', nazwisko: 'Testowy', ulica: 'ul. A', nr_domu: '2', osiedle: 'W', wersja: w1 });
  const w2 = r.json && r.json.wersja;
  check('PUT chorzy z aktualną wersją → 200 i nowa wersja', r.status === 200 && w2 && w2 !== w1, r.text);
  r = await api('PUT', '/api/chorzy/' + id, { imie: 'Jan', nazwisko: 'Testowy', ulica: 'ul. A', nr_domu: '3', osiedle: 'W', wersja: w1 });
  check('PUT chorzy z nieaktualną wersją → 409, dane nienadpisane', r.status === 409 && /Ktoś inny/.test(r.json.error) && sql(`SELECT nr_domu FROM sz_chorzy WHERE id='${id}'`) === '2', r.text);
  r = await api('PUT', '/api/chorzy/' + id, { imie: 'Jan', nazwisko: 'Testowy', ulica: 'ul. A', nr_domu: '2', osiedle: 'W', wersja: w2 });
  check('PUT chorzy bez zmian → 200, bez wpisu w logu', r.status === 200 && r.json.wersja === w2 && sql("SELECT count(*) FROM sz_logs WHERE opis='Zmieniono dane chorego'") === '1');
  check('PUT nieistniejący chory → 404', (await api('PUT', '/api/chorzy/nie-ma', { imie: 'a', nazwisko: 'b', ulica: 'c', nr_domu: '1', osiedle: 'W', wersja: '1' })).status === 404);
  check('PUT zły identyfikator → 404', (await api('PUT', '/api/chorzy/' + encodeURIComponent("x' OR 1=1"), {})).status === 404);
  // ---------- wizyty ----------
  check('PUT wizyta: nieistniejący termin → 404', (await api('PUT', '/api/wizyty/2030-01-01/' + id, { osiedle: 'W' })).status === 404);
  check('PUT wizyta: zła data → 404', (await api('PUT', '/api/wizyty/jutro/' + id, { osiedle: 'W' })).status === 404);
  check('PUT wizyta: nieistniejący chory → 404', (await api('PUT', '/api/wizyty/' + dzien + '/nie-ma', { osiedle: 'W' })).status === 404);
  check('PUT wizyta: złe osiedle → 400', (await api('PUT', '/api/wizyty/' + dzien + '/' + id, { osiedle: 'ZZ' })).status === 400);
  r = await api('PUT', '/api/wizyty/' + dzien + '/' + id, { osiedle: 'W' });
  check('PUT wizyta → zaplanowana', r.status === 200 && sql(`SELECT osiedle FROM sz_wizyty WHERE chory_id='${id}'`) === 'W');
  await api('PUT', '/api/wizyty/' + dzien + '/' + id, { osiedle: 'T2' });
  check('PUT wizyta na inne osiedle → przeniesiona (jedna wizyta)', sql(`SELECT count(*)||osiedle FROM sz_wizyty WHERE chory_id='${id}' GROUP BY osiedle`) === '1T2');
  await api('PUT', '/api/wizyty/' + dzien + '/' + id, { osiedle: 'T2' });
  check('PUT wizyta ponownie (to samo) → bez zmian i bez wpisu w logu', sql("SELECT count(*) FROM sz_logs WHERE opis LIKE '%wizyt%'") === '2');
  check('DELETE wizyta → 200', (await api('DELETE', '/api/wizyty/' + dzien + '/' + id)).status === 200 && sql(`SELECT count(*) FROM sz_wizyty WHERE chory_id='${id}'`) === '0');
  check('DELETE wizyta ponownie → 200 (idempotentne)', (await api('DELETE', '/api/wizyty/' + dzien + '/' + id)).status === 200);
  // ---------- zamiany szafarzy ----------
  const plan = sql(`SELECT s.nazwisko FROM sz_przydzialy p JOIN sz_szafarze s ON s.id=p.szafarz_planowy_id WHERE p.data='${dzien}' AND p.osiedle='W'`);
  const inny = plan === 'Mosio' ? 'Klimek' : 'Mosio';
  check('PUT przydział: zły poprzedni szafarz → 409', (await api('PUT', '/api/przydzialy/' + dzien + '/W', { szafarz: inny, poprzedni: 'Ktoś' })).status === 409);
  check('PUT przydział: nieznany szafarz → 400', (await api('PUT', '/api/przydzialy/' + dzien + '/W', { szafarz: 'Nieznany', poprzedni: plan })).status === 400);
  check('PUT przydział: nieznane osiedle → 404', (await api('PUT', '/api/przydzialy/' + dzien + '/ZZ', { szafarz: inny })).status === 404);
  r = await api('PUT', '/api/przydzialy/' + dzien + '/W', { szafarz: inny, poprzedni: plan });
  check('PUT przydział → zamiana i wpis w historii (zapisuje serwer)', r.status === 200 && sql("SELECT z_szafarza||'>'||na_szafarza FROM sz_zmiany_szafarzy") === plan + '>' + inny);
  r = await api('PUT', '/api/przydzialy/' + dzien + '/W', { szafarz: '', poprzedni: inny });
  check('PUT przydział z pustym szafarzem → powrót do harmonogramu', r.status === 200 && sql(`SELECT count(*) FROM sz_przydzialy WHERE szafarz_id IS DISTINCT FROM szafarz_planowy_id`) === '0' && sql('SELECT count(*) FROM sz_zmiany_szafarzy') === '2');
  const st = await api('GET', '/api/stan');
  check('GET stan: wersje rekordów i skrót', st.json.wersje[id] === w2 && /^[0-9a-f]{16}$/.test(st.json.skrot));
  await api('DELETE', '/api/chorzy/' + id);
  check('Skrót stanu zmienia się po zmianie danych', (await api('GET', '/api/stan')).json.skrot !== st.json.skrot);
  r = await api('DELETE', '/api/chorzy/' + id);
  check('DELETE chory ponownie → 200 (już usunięty)', r.status === 200 && r.json.juzUsuniety === true);
  // ---------- ochrona zapisu ----------
  check('Zapis bez nagłówka aplikacji → 403', (await api('POST', '/api/chorzy', {}, {}, { bezNaglowka: true })).status === 403);
  check('Zapis z obcej strony → 403', (await api('POST', '/api/chorzy', {}, { Origin: 'https://zly.example' })).status === 403);
  check('Origin „null” → 403, nie błąd serwera', (await api('POST', '/api/chorzy', {}, { Origin: 'null' })).status === 403);
  check('Origin nieprawidłowy → 403', (await api('POST', '/api/chorzy', {}, { Origin: '%%%' })).status === 403);
  check('Zły JSON → 400', (await api('POST', '/api/chorzy', '{zly')).status === 400);
  check('JSON nie-obiekt → 400', (await api('POST', '/api/chorzy', '[1,2]')).status === 400);
  check('Za duże dane → 413', (await api('POST', '/api/chorzy', JSON.stringify({ uwagi: 'x'.repeat(1100000) }))).status === 413);
  check('Nieznana operacja → 404', (await api('PATCH', '/api/chorzy/1', {})).status === 404);
  let ost = 0; for (let i = 0; i < 61; i++) ost = (await api('POST', '/api/zdarzenie', { nazwiska: 'ukryte', strona: 'Chorzy' })).status;
  check('Limit zdarzeń: 61. w minucie → 429', ost === 429, ost);
  // ---------- nagłówki i pliki ----------
  r = await api('GET', '/Chorzy', undefined, {});
  const csp = r.headers.get('content-security-policy') || '';
  check('CSP: skrypty i czcionki tylko z serwera aplikacji, bez ramek', /script-src 'self'(;|$)/.test(csp) && /font-src 'self'/.test(csp) && /frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp), csp);
  check('Strony bez skryptów w treści (CSP bez unsafe-inline dla skryptów)', !/<script>(?!<\/script>)/.test(r.text) && !/<script>[^<]/.test(r.text));
  check('Strony bez odwołań do Google Fonts', !/googleapis|gstatic/.test(r.text) && !/googleapis/.test((await api('GET', '/style.css', undefined, {})).text));
  check('Nagłówki: nosniff, DENY, Referrer-Policy', r.headers.get('x-content-type-options') === 'nosniff' && r.headers.get('x-frame-options') === 'DENY' && r.headers.get('referrer-policy') === 'same-origin');
  const js = await fetch(process.env.BASE + '/runtime.js', { headers: { 'Accept-Encoding': 'gzip' } });
  const etag = js.headers.get('etag');
  check('Pliki: ETag', /^"[A-Za-z0-9_-]{20}"$/.test(etag || ''), etag);
  check('Pliki: kompresja gzip', js.headers.get('content-encoding') === 'gzip');
  check('Pliki: 304 przy niezmienionym pliku', (await fetch(process.env.BASE + '/runtime.js', { headers: { 'If-None-Match': etag } })).status === 304);
  check('Pliki: czcionki i obrazy z długim cache', /max-age=604800/.test((await fetch(process.env.BASE + '/fonts/Lato-Bold.woff')).headers.get('cache-control')));
  check('Service worker z nagłówkiem zakresu', (await fetch(process.env.BASE + '/sw.js')).headers.get('service-worker-allowed') === '/');
  // ---------- migracje ----------
  check('Migracje: wersja schematu 3, indeksy i domyślny identyfikator', sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='wersja_schematu'") === '3'
    && sql("SELECT count(*) FROM pg_indexes WHERE indexname IN ('sz_wizyty_chory_idx','sz_logs_czas_idx','sz_zmiany_szafarzy_czas_idx')") === '3'
    && /gen_random_uuid/.test(sql("SELECT column_default FROM information_schema.columns WHERE table_name='sz_chorzy' AND column_name='id'")));
  const wdroz = () => spawnSync('node', ['db/deploy.js'], { cwd: path.join(__dirname, '..', '..'), env: process.env, encoding: 'utf8' });
  sql("INSERT INTO sz_chorzy (imie, nazwisko, ulica, nr_domu, osiedle) VALUES ('Stary','Chory','ul. B','2','U')");
  sql("DELETE FROM sz_atrybuty WHERE klucz='wersja_schematu'");
  let dep = wdroz();
  check('Migracje: baza sprzed wersjonowania przechodzi wszystkie migracje bez utraty danych', dep.status === 0 && /migracja 001_schemat\.sql/.test(dep.stdout) && sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='wersja_schematu'") === '3' && sql("SELECT count(*) FROM sz_chorzy WHERE nazwisko='Chory'") === '1', dep.stdout + dep.stderr);
  dep = wdroz();
  check('Migracje: kolejne wdrożenie nic nie wykonuje', dep.status === 0 && !/migracja/.test(dep.stdout));
  // ---------- okres przechowywania ----------
  sql("INSERT INTO sz_logs (opis, czas) VALUES ('stary wpis', now() - interval '13 months'), ('nowszy wpis', now() - interval '7 months')");
  sql(`INSERT INTO sz_zmiany_szafarzy (czas, data, osiedle, z_szafarza, na_szafarza) VALUES (now() - interval '13 months', '${dzien}', 'W', 'a', 'b')`);
  dep = wdroz();
  check('Retencja 12 mies.: wdrożenie usuwa starsze wpisy logu i historii', sql("SELECT count(*) FROM sz_logs WHERE opis='stary wpis'") === '0' && sql("SELECT count(*) FROM sz_logs WHERE opis='nowszy wpis'") === '1' && sql("SELECT count(*) FROM sz_zmiany_szafarzy WHERE z_szafarza='a'") === '0', dep.stdout);
  check('Retencja: zła wartość → 400', (await api('PUT', '/api/ustawienia/atrybuty/retencja_miesiecy', { wartosc: 5 })).status === 400);
  r = await api('PUT', '/api/ustawienia/atrybuty/retencja_miesiecy', { wartosc: 6 });
  check('Retencja 6 mies.: zmiana w Ustawieniach od razu usuwa starsze', r.status === 200 && sql("SELECT count(*) FROM sz_logs WHERE opis='nowszy wpis'") === '0' && sql("SELECT wartosc FROM sz_atrybuty WHERE klucz='retencja_miesiecy'") === '6', r.text);
  check('Retencja: zmiana zapisana w logu', sql("SELECT zmiana FROM sz_logs WHERE opis='Zmieniono ustawienie' ORDER BY id DESC LIMIT 1") === 'retencja_miesiecy: 12 → 6');
  check('Retencja: wartość w liście ustawień', (await api('GET', '/api/ustawienia')).json.atrybuty.retencja_miesiecy === 6);
});
