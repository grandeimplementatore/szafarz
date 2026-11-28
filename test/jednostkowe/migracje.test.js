'use strict';
// Pliki migracji: kolejne numery, nazwy, każda wykonywalna wielokrotnie (IF NOT EXISTS / ON CONFLICT).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { listaMigracji } = require('../../db/deploy');

test('migracje mają kolejne numery od 1', () => {
  const m = listaMigracji();
  assert.ok(m.length >= 3);
  m.forEach((x, i) => assert.equal(x.nr, i + 1, x.plik));
});

test('migracje są idempotentne (bez gołego CREATE/INSERT)', () => {
  for (const { plik } of listaMigracji()) {
    const s = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'migracje', plik), 'utf8').replace(/--.*$/gm, '');
    assert.ok(!/CREATE (TABLE|INDEX) (?!IF NOT EXISTS)/i.test(s), plik + ': CREATE bez IF NOT EXISTS');
    for (const ins of s.match(/INSERT INTO[^;]*;/gi) || []) assert.match(ins, /ON CONFLICT/i, plik);
  }
});
