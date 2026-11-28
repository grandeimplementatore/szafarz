'use strict';
// „Słowo na dziś”: odczyt czytań ze strony Archidiecezji (przykładowy HTML).
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, adres } = require('../../lib/slowo');

test('adres strony z datą w formacie DD-MM-RRRR', () => {
  assert.equal(adres('2026-11-29'), 'https://www.archidiecezjakatowicka.pl/slowo-na-dzisiaj?data=29-11-2026');
});

test('pusta albo obca strona → brak czytań, ale z linkiem', () => {
  const r = parse('<html><body><p>Coś innego</p></body></html>', 'https://x');
  assert.deepEqual(r.rows, []);
  assert.equal(r.url, 'https://x');
});
