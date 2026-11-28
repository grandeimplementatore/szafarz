#!/usr/bin/env node
'use strict';
// Operacje na bazie wykonywane przy każdym wdrożeniu (Heroku: faza „release” z Procfile), przed uruchomieniem nowej wersji:
//  1. wykonuje brakujące migracje z db/migracje (numer ostatniej wykonanej jest w sz_atrybuty.wersja_schematu),
//  2. w pustej bazie wczytuje dane startowe: osiedla, szafarzy i harmonogram (db/dane-startowe.sql),
//  3. usuwa tabele, których aplikacja już nie używa,
//  4. usuwa wpisy logu i historii starsze niż okres przechowywania.
// Wszystko w jednej transakcji – przy błędzie baza zostaje bez zmian, a Heroku nie uruchamia nowej wersji.
const fs = require('fs');
const path = require('path');
const { createPool, tx, wyczyscStare, LOCK } = require('../lib/db');

const MIGRACJE = path.join(__dirname, 'migracje');
const NIEPOTRZEBNE = [
  // poprzednia wersja (wszystko w bazie)
  'sz_dziennik', 'sz_migracje', 'sz_obrzedy_kroki', 'sz_obrzedy', 'sz_slowo_na_dzis', 'sz_swieta_stale',
  'sz_ustawienia', 'sz_uwagi_harmonogramu', 'sz_wersja',
  // pierwsza wersja (jeden dokument JSON, konta)
  'szafarz_audit', 'szafarz_config', 'szafarz_users', 'szafarz_store'
];

function listaMigracji() {
  return fs.readdirSync(MIGRACJE).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort()
    .map((f) => ({ nr: parseInt(f, 10), plik: f }));
}

async function migruj(c) {
  // sz_atrybuty przechowuje numer schematu, więc musi istnieć przed pierwszą migracją
  await c.query(`CREATE TABLE IF NOT EXISTS sz_atrybuty (klucz text PRIMARY KEY, wartosc text NOT NULL, zmieniono timestamptz NOT NULL DEFAULT now())`);
  const r = (await c.query(`SELECT wartosc FROM sz_atrybuty WHERE klucz = 'wersja_schematu'`)).rows[0];
  let wersja = r ? parseInt(r.wartosc, 10) || 0 : 0;
  for (const m of listaMigracji()) {
    if (m.nr <= wersja) continue;
    await c.query(fs.readFileSync(path.join(MIGRACJE, m.plik), 'utf8'));
    await c.query(`INSERT INTO sz_atrybuty (klucz, wartosc, zmieniono) VALUES ('wersja_schematu', $1, now())
                   ON CONFLICT (klucz) DO UPDATE SET wartosc = EXCLUDED.wartosc, zmieniono = now()`, [String(m.nr)]);
    wersja = m.nr;
    console.log('[db] migracja ' + m.plik);
  }
  return wersja;
}

async function main() {
  const pool = createPool();
  await tx(pool, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
    const wersja = await migruj(c);
    console.log('[db] wersja schematu: ' + wersja);

    if (!Number((await c.query('SELECT count(*) AS n FROM sz_terminy')).rows[0].n)) {
      await c.query(fs.readFileSync(path.join(__dirname, 'dane-startowe.sql'), 'utf8'));
      console.log('[db] wczytano dane startowe (osiedla, szafarze, harmonogram)');
    }

    for (const t of NIEPOTRZEBNE) {
      const ok = (await c.query(`SELECT to_regclass($1) AS t`, ['public.' + t])).rows[0].t;
      if (ok) { await c.query(`DROP TABLE ${t} CASCADE`); console.log('[db] usunięto tabelę ' + t); }
    }

    const w = await wyczyscStare((s, p) => c.query(s, p));
    if (w.logow || w.zmian) console.log(`[db] okres przechowywania ${w.miesiecy} mies.: usunięto ${w.logow} wpisów logu i ${w.zmian} zmian harmonogramu`);
  });
  const left = (await pool.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'sz%' ORDER BY 1`)).rows.map((r) => r.tablename);
  console.log('[db] gotowe. Tabele aplikacji: ' + left.join(', '));
  await pool.end();
}

if (require.main === module) main().catch((e) => { console.error('[db] BŁĄD: ' + e.message); process.exit(1); });
module.exports = { listaMigracji };
