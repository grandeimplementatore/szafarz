#!/usr/bin/env node
'use strict';
// Uruchamia zestawy testów z test/e2e: dla każdego świeża baza (migracje + dane startowe), serwer na wolnym porcie, zestaw, sprzątanie.
// Wymaga: PostgreSQL (TEST_DATABASE_URL – adres serwera z prawem tworzenia baz, domyślnie postgres://postgres@127.0.0.1:5432/postgres),
// klienta psql i pakietu playwright (przeglądarka Chromium; inna ścieżka: CHROME=…).
// Użycie: npm test   albo   node test/uruchom.js 06-log   (tylko wybrane zestawy)
const { spawn, spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ADMIN = process.env.TEST_DATABASE_URL || 'postgres://postgres@127.0.0.1:5432/postgres';
const wybor = process.argv.slice(2);
const zestawy = fs.readdirSync(path.join(__dirname, 'e2e')).filter((f) => f.endsWith('.js')).sort()
  .filter((f) => !wybor.length || wybor.some((w) => f.startsWith(w)));
const adresBazy = (nazwa) => { const u = new URL(ADMIN); u.pathname = '/' + nazwa; return u.toString(); };
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));

async function jeden(plik, nr) {
  const baza = 'sz_test_' + nr;
  execFileSync('psql', [ADMIN, '-qAtc', `DROP DATABASE IF EXISTS ${baza} WITH (FORCE)`]);
  execFileSync('psql', [ADMIN, '-qAtc', `CREATE DATABASE ${baza}`]);
  const port = String(4100 + nr);
  const env = Object.assign({}, process.env, { DATABASE_URL: adresBazy(baza), DATABASE_SSL: 'false', PORT: port, BASE: 'http://127.0.0.1:' + port,
    COMMUNITY_ENTRY: process.env.COMMUNITY_ENTRY || 'haslo-wspolnoty-test', SETTING_ENTRY: process.env.SETTING_ENTRY || 'haslo-ustawien-test' });
  const dep = spawnSync('node', ['db/deploy.js'], { cwd: ROOT, env, encoding: 'utf8' });
  if (dep.status !== 0) return { plik, ok: false, out: 'wdrożenie bazy: ' + dep.stderr + dep.stdout };
  const srv = spawn('node', ['server.js'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(env.BASE + '/healthz')).ok) break; } catch (e) {} await czekaj(100); }
  const t = spawnSync('node', [path.join(__dirname, 'e2e', plik)], { cwd: ROOT, env, encoding: 'utf8', timeout: 15 * 60e3 });
  srv.kill('SIGTERM');
  await czekaj(200);
  execFileSync('psql', [ADMIN, '-qAtc', `DROP DATABASE IF EXISTS ${baza} WITH (FORCE)`]);
  return { plik, ok: t.status === 0, out: (t.stdout || '') + (t.stderr || '') + (t.status !== 0 && /Error/.test(log) ? '\n[serwer]\n' + log.slice(-3000) : '') };
}

(async () => {
  let zle = 0;
  for (let i = 0; i < zestawy.length; i++) {
    const r = await jeden(zestawy[i], i);
    console.log((r.ok ? '✓ ' : '✗ ') + r.plik + '\n' + r.out.trim().split('\n').map((l) => '   ' + l).join('\n'));
    if (!r.ok) zle++;
  }
  console.log(zle ? `\nNIEZALICZONE ZESTAWY: ${zle} z ${zestawy.length}` : `\nWszystkie zestawy zaliczone (${zestawy.length}).`);
  process.exit(zle ? 1 : 0);
})();
