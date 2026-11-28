'use strict';
// Dostęp do bazy PostgreSQL. W bazie są tylko: osiedla, szafarze, harmonogram (terminy, przydziały i ich zmiany),
// log zmian harmonogramu, chorzy, wizyty, atrybuty aplikacji i log interakcji.
// Pozostałe treści są w kodzie (static/tresci.js) albo z API (Słowo na dziś).
const crypto = require('crypto');

const D = (col) => `to_char(${col}, 'YYYY-MM-DD')`;
const TS = (col) => `to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
const LOCK = 4224242;

function createPool() {
  if (!process.env.DATABASE_URL) throw new Error('Brak DATABASE_URL – podłącz bazę Heroku Postgres do aplikacji.');
  const { Pool } = require('pg');
  const ssl = process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false };
  return new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 5 });
}

async function tx(pool, fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

// ---------- słowniki i harmonogram ----------
async function loadRef(q) {
  const osiedla = (await q(`SELECT kod FROM sz_osiedla ORDER BY kolejnosc`)).rows.map((r) => r.kod);
  const idx = {}; osiedla.forEach((o, i) => { idx[o] = i + 2; });
  const terminy = (await q(`SELECT ${D('data')} AS data, nazwa FROM sz_terminy ORDER BY data`)).rows;
  const byDate = {};
  (await q(`SELECT ${D('p.data')} AS data, p.osiedle, s.nazwisko FROM sz_przydzialy p LEFT JOIN sz_szafarze s ON s.id = p.szafarz_planowy_id`)).rows
    .forEach((r) => { (byDate[r.data] = byDate[r.data] || {})[r.osiedle] = r.nazwisko || ''; });
  const harmonogram = terminy.map((t) => [t.data, t.nazwa].concat(osiedla.map((o) => (byDate[t.data] || {})[o] || '')));
  const szafarze = (await q(`SELECT nazwisko FROM sz_szafarze WHERE aktywny`)).rows.map((r) => r.nazwisko).sort((a, b) => a.localeCompare(b, 'pl'));
  const GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const dlugo = (iso) => { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + GEN[m - 1] + ' ' + y; };
  const krotko = (iso) => { const [y, m, d] = iso.split('-').map(Number); return d + '.' + String(m).padStart(2, '0') + '.' + y; };
  const od = terminy.length ? terminy[0].data : null, doo = terminy.length ? terminy[terminy.length - 1].data : null;
  return {
    osiedla, osiedlaIdx: idx, osiedlaN: Math.max(osiedla.length, 1), harmonogram, szafarze,
    zakres: od ? { od: dlugo(od), do: dlugo(doo), krotko: krotko(od) + ' – ' + krotko(doo) } : { od: '', do: '', krotko: '' }
  };
}

// ---------- chorzy, wizyty, zamiany szafarzy (dane dla zalogowanych) ----------
// Wersja rekordu chorego = czas ostatniej zmiany w mikrosekundach; chroni przed nadpisaniem cudzej zmiany tego samego chorego.
const WERSJA = (col) => `(extract(epoch from ${col}) * 1000000)::bigint::text`;

async function loadStan(q) {
  const chorzy = (await q(`SELECT id, imie, nazwisko, ulica, nr_domu, nr_mieszkania, pietro, uwagi, osiedle, ${WERSJA('zmieniono')} AS wersja
                           FROM sz_chorzy ORDER BY nazwisko, imie, id`)).rows;
  const plan = {};
  (await q(`SELECT ${D('data')} AS data, osiedle, chory_id FROM sz_wizyty ORDER BY data, zaplanowano, chory_id`)).rows.forEach((r) => {
    plan[r.data] = plan[r.data] || {};
    (plan[r.data][r.osiedle] = plan[r.data][r.osiedle] || []).push(r.chory_id);
  });
  const overrides = {};
  (await q(`SELECT ${D('p.data')} AS data, p.osiedle, s.nazwisko FROM sz_przydzialy p JOIN sz_szafarze s ON s.id = p.szafarz_id
            WHERE p.szafarz_id IS DISTINCT FROM p.szafarz_planowy_id ORDER BY p.data, p.osiedle`)).rows.forEach((r) => {
    (overrides[r.data] = overrides[r.data] || {})[r.osiedle] = r.nazwisko;
  });
  const changelog = (await q(`SELECT ${TS('czas')} AS ts, ${D('data')} AS iso, osiedle AS os, z_szafarza AS "from", na_szafarza AS "to"
                              FROM sz_zmiany_szafarzy ORDER BY czas DESC, id DESC LIMIT 500`)).rows;
  const wersje = {};
  const db = {
    sickOs: {}, edits: {}, removed: [],
    added: chorzy.map((c) => { wersje[c.id] = c.wersja; return { id: c.id, fn: c.imie, ln: c.nazwisko, street: c.ulica, no: c.nr_domu, flat: c.nr_mieszkania || '',
      floor: c.pietro || '', note: c.uwagi || '', os: c.osiedle }; }),
    plan, overrides, changelog
  };
  // Skrót stanu – strona porównuje go przy odświeżaniu w tle, żeby przerysować widok tylko po cudzej zmianie.
  const skrot = crypto.createHash('sha256').update(JSON.stringify([db, wersje])).digest('hex').slice(0, 16);
  return { db, wersje, skrot };
}

const str = (v) => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();

// Wpis do logu interakcji (sz_logs): opis czynności, co zmieniono na jaką wartość, czas, IP.
async function log(c, opis, zmiana, ip) {
  await c.query('INSERT INTO sz_logs (opis, zmiana, adres_ip) VALUES ($1, $2, $3)', [opis, zmiana || '', ip || null]);
}

// Usuwa wpisy logu i historii zmian harmonogramu starsze niż okres przechowywania (sz_atrybuty.retencja_miesiecy).
async function wyczyscStare(q) {
  const r = (await q(`SELECT wartosc FROM sz_atrybuty WHERE klucz = 'retencja_miesiecy'`)).rows[0];
  const mies = Math.min(Math.max(parseInt(r ? r.wartosc : '12', 10) || 12, 1), 120);
  const a = await q(`DELETE FROM sz_logs WHERE czas < now() - make_interval(months => $1)`, [mies]);
  const b = await q(`DELETE FROM sz_zmiany_szafarzy WHERE czas < now() - make_interval(months => $1)`, [mies]);
  return { miesiecy: mies, logow: a.rowCount, zmian: b.rowCount };
}

// Atrybuty aplikacji (tabela sz_atrybuty) jako obiekt { klucz: wartość }.
async function loadAtrybuty(q) {
  const out = {};
  (await q('SELECT klucz, wartosc FROM sz_atrybuty')).rows.forEach((r) => { out[r.klucz] = r.wartosc; });
  return out;
}

// Odczyt logu interakcji (od najnowszych), stronami po `limit` wpisów; `przed` = id ostatniego wczytanego wpisu.
async function loadLogi(q, przed, limit) {
  const lim = Math.min(Math.max(Number(limit) || 100, 1), 500);
  const r = await q(`SELECT id, opis, zmiana, ${TS('czas')} AS czas, adres_ip FROM sz_logs
                     WHERE ($1::bigint IS NULL OR id < $1::bigint) ORDER BY id DESC LIMIT $2`, [przed ? Number(przed) : null, lim + 1]);
  return { logi: r.rows.slice(0, lim).map((x) => Object.assign(x, { id: Number(x.id) })), wiecej: r.rows.length > lim };
}

module.exports = { createPool, tx, loadRef, loadStan, loadAtrybuty, loadLogi, log, wyczyscStare, str, D, TS, WERSJA, LOCK };
