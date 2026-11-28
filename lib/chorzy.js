'use strict';
// Operacje na danych wspólnoty wykonywane przez strony (REST): chorzy, wizyty i zamiany szafarzy w harmonogramie.
// Każda operacja dotyczy jednego rekordu, działa w transakcji i zapisuje wpis w logu interakcji (sz_logs).
// Konflikt sprawdzany jest na poziomie rekordu: zmiana chorego wymaga jego aktualnej wersji, zamiana szafarza – poprzedniego szafarza.
const { tx, log, LOCK, WERSJA } = require('./db');
const { Blad } = require('./blad');

const POLA = { imie: 'imię', nazwisko: 'nazwisko', ulica: 'ulica', nr_domu: 'nr domu', nr_mieszkania: 'nr mieszkania', pietro: 'piętro', uwagi: 'uwagi', osiedle: 'osiedle' };
const DLUGOSC = { imie: 60, nazwisko: 80, ulica: 120, nr_domu: 20, nr_mieszkania: 20, pietro: 20, uwagi: 1000, osiedle: 10 };
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const wart = (v) => (v === '' || v == null ? '(puste)' : '„' + v + '”');
const kto = (c) => (c ? c.imie + ' ' + c.nazwisko : '?');
const linia = (v) => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();
const tekst = (v) => (v == null ? '' : String(v)).replace(/\r\n?/g, '\n').trim();

async function seryjnie(c) { await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK]); }

// Dane chorego z treści żądania (nazwy pól jak w bazie), z walidacją.
async function daneChorego(c, b) {
  const v = {};
  for (const k of Object.keys(POLA)) v[k] = k === 'uwagi' ? tekst(b[k]) : linia(b[k]);
  for (const k of ['imie', 'nazwisko', 'ulica', 'nr_domu']) if (!v[k]) throw new Blad('Uzupełnij pole: ' + POLA[k] + '.');
  for (const k of Object.keys(DLUGOSC)) if (v[k].length > DLUGOSC[k]) throw new Blad('Pole „' + POLA[k] + '” może mieć najwyżej ' + DLUGOSC[k] + ' znaków.');
  if (!(await c.query('SELECT 1 FROM sz_osiedla WHERE kod = $1', [v.osiedle])).rowCount) throw new Blad('Nie ma osiedla „' + v.osiedle + '”.');
  return v;
}
const adres = (v) => v.ulica + ' ' + v.nr_domu + (v.nr_mieszkania ? '/' + v.nr_mieszkania : '');

async function dodajChorego(pool, b, ip) {
  return tx(pool, async (c) => {
    await seryjnie(c);
    const v = await daneChorego(c, b);
    const r = (await c.query(`INSERT INTO sz_chorzy (imie, nazwisko, ulica, nr_domu, nr_mieszkania, pietro, uwagi, osiedle)
                              VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, ${WERSJA('zmieniono')} AS wersja`,
    [v.imie, v.nazwisko, v.ulica, v.nr_domu, v.nr_mieszkania, v.pietro, v.uwagi, v.osiedle])).rows[0];
    await log(c, 'Dodano chorego', kto(v) + ', ' + adres(v) + ', osiedle ' + v.osiedle + (v.pietro ? ', piętro ' + v.pietro : '')
      + (v.uwagi ? ', uwagi: ' + wart(v.uwagi) : '') + ' [id ' + r.id + ']', ip);
    return { id: r.id, wersja: r.wersja };
  });
}

async function zmienChorego(pool, id, b, ip) {
  if (!ID.test(id)) throw new Blad('Nie ma takiego chorego.', 404);
  return tx(pool, async (c) => {
    await seryjnie(c);
    const old = (await c.query(`SELECT *, ${WERSJA('zmieniono')} AS wersja FROM sz_chorzy WHERE id = $1`, [id])).rows[0];
    if (!old) throw new Blad('Tego chorego nie ma już na liście – ktoś go usunął.', 404);
    if (String(b.wersja || '') !== old.wersja) throw new Blad('Ktoś inny zmienił w międzyczasie dane tego chorego.', 409);
    const v = await daneChorego(c, b);
    const zm = Object.keys(POLA).filter((k) => (old[k] || '') !== v[k]);
    if (!zm.length) return { wersja: old.wersja };
    const r = (await c.query(`UPDATE sz_chorzy SET imie=$2, nazwisko=$3, ulica=$4, nr_domu=$5, nr_mieszkania=$6, pietro=$7, uwagi=$8, osiedle=$9, zmieniono=clock_timestamp()
                              WHERE id=$1 RETURNING ${WERSJA('zmieniono')} AS wersja`,
    [id, v.imie, v.nazwisko, v.ulica, v.nr_domu, v.nr_mieszkania, v.pietro, v.uwagi, v.osiedle])).rows[0];
    await log(c, 'Zmieniono dane chorego', kto(old) + ' [id ' + id + ']: ' + zm.map((k) => POLA[k] + ': ' + wart(old[k] || '') + ' → ' + wart(v[k])).join('; '), ip);
    return { wersja: r.wersja };
  });
}

async function usunChorego(pool, id, ip) {
  if (!ID.test(id)) throw new Blad('Nie ma takiego chorego.', 404);
  return tx(pool, async (c) => {
    await seryjnie(c);
    const old = (await c.query('SELECT imie, nazwisko, osiedle FROM sz_chorzy WHERE id = $1', [id])).rows[0];
    if (!old) return { juzUsuniety: true };
    const w = Number((await c.query('SELECT count(*) AS n FROM sz_wizyty WHERE chory_id = $1', [id])).rows[0].n);
    await c.query('DELETE FROM sz_chorzy WHERE id = $1', [id]);
    await log(c, 'Usunięto chorego', kto(old) + ', osiedle ' + old.osiedle + ' [id ' + id + ']' + (w ? ' (usunięte wizyty: ' + w + ')' : ''), ip);
    return { ok: true };
  });
}

// Wizyta chorego w danym terminie na danym osiedlu (dodanie albo przeniesienie na inne osiedle).
async function ustawWizyte(pool, data, id, b, ip) {
  if (!DATA.test(data) || !ID.test(id)) throw new Blad('Nieprawidłowy adres wizyty.', 404);
  const os = linia(b.osiedle);
  return tx(pool, async (c) => {
    await seryjnie(c);
    const ch = (await c.query('SELECT imie, nazwisko FROM sz_chorzy WHERE id = $1', [id])).rows[0];
    if (!ch) throw new Blad('Tego chorego nie ma już na liście – ktoś go usunął.', 404);
    if (!(await c.query('SELECT 1 FROM sz_terminy WHERE data = $1', [data])).rowCount) throw new Blad('Nie ma terminu ' + data + ' w harmonogramie.', 404);
    if (!(await c.query('SELECT 1 FROM sz_osiedla WHERE kod = $1', [os])).rowCount) throw new Blad('Nie ma osiedla „' + os + '”.');
    const was = (await c.query('SELECT osiedle FROM sz_wizyty WHERE data = $1 AND chory_id = $2', [data, id])).rows[0];
    if (!was) {
      await c.query('INSERT INTO sz_wizyty (data, chory_id, osiedle) VALUES ($1, $2, $3)', [data, id, os]);
      await log(c, 'Zaplanowano wizytę', data + ', osiedle ' + os + ': ' + kto(ch) + ' [id ' + id + ']', ip);
    } else if (was.osiedle !== os) {
      await c.query('UPDATE sz_wizyty SET osiedle = $3 WHERE data = $1 AND chory_id = $2', [data, id, os]);
      await log(c, 'Przeniesiono wizytę', data + ': ' + kto(ch) + ' [id ' + id + '], osiedle ' + was.osiedle + ' → ' + os, ip);
    }
    return { ok: true };
  });
}

async function usunWizyte(pool, data, id, ip) {
  if (!DATA.test(data) || !ID.test(id)) throw new Blad('Nieprawidłowy adres wizyty.', 404);
  return tx(pool, async (c) => {
    await seryjnie(c);
    const r = (await c.query(`DELETE FROM sz_wizyty w USING sz_chorzy c WHERE w.data = $1 AND w.chory_id = $2 AND c.id = w.chory_id
                              RETURNING w.osiedle, c.imie, c.nazwisko`, [data, id])).rows[0];
    if (r) await log(c, 'Usunięto wizytę z planu', data + ', osiedle ' + r.osiedle + ': ' + kto(r) + ' [id ' + id + ']', ip);
    return { ok: true };
  });
}

// Zamiana szafarza w terminie na osiedlu. `poprzedni` = szafarz, którego widziała strona (konflikt, gdy ktoś zmienił go wcześniej).
// Pusty `szafarz` przywraca szafarza z harmonogramu.
async function zmienPrzydzial(pool, data, os, b, ip) {
  if (!DATA.test(data)) throw new Blad('Nie ma takiego terminu.', 404);
  return tx(pool, async (c) => {
    await seryjnie(c);
    const p = (await c.query(`SELECT p.szafarz_planowy_id AS plan, p.szafarz_id AS akt, sp.nazwisko AS plan_n, sa.nazwisko AS akt_n
                              FROM sz_przydzialy p LEFT JOIN sz_szafarze sp ON sp.id = p.szafarz_planowy_id LEFT JOIN sz_szafarze sa ON sa.id = p.szafarz_id
                              WHERE p.data = $1 AND p.osiedle = $2`, [data, os])).rows[0];
    if (!p) throw new Blad('Nie ma takiego terminu lub osiedla w harmonogramie.', 404);
    const teraz = p.akt_n || p.plan_n || '';
    if (b.poprzedni !== undefined && linia(b.poprzedni) !== teraz) {
      throw new Blad('Ktoś inny zmienił w międzyczasie szafarza w tym terminie (teraz: ' + (teraz || 'brak') + ').', 409);
    }
    const nazwa = linia(b.szafarz);
    let cel = p.plan;
    if (nazwa) {
      const s = (await c.query('SELECT id FROM sz_szafarze WHERE nazwisko = $1 AND aktywny', [nazwa])).rows[0];
      if (!s) throw new Blad('Nie ma szafarza „' + nazwa + '” na liście.');
      cel = s.id;
    }
    if (cel === (p.akt == null ? p.plan : p.akt)) return { ok: true };
    const celN = cel ? (await c.query('SELECT nazwisko FROM sz_szafarze WHERE id = $1', [cel])).rows[0].nazwisko : '';
    await c.query('UPDATE sz_przydzialy SET szafarz_id = $3 WHERE data = $1 AND osiedle = $2', [data, os, cel]);
    await c.query('INSERT INTO sz_zmiany_szafarzy (czas, data, osiedle, z_szafarza, na_szafarza) VALUES (clock_timestamp(), $1, $2, $3, $4)', [data, os, teraz, celN]);
    await log(c, 'Zmieniono szafarza w harmonogramie', data + ', osiedle ' + os + ': ' + (teraz || '(brak)') + ' → ' + (celN || '(brak)'), ip);
    return { ok: true };
  });
}

module.exports = { dodajChorego, zmienChorego, usunChorego, ustawWizyte, usunWizyte, zmienPrzydzial, ID };
