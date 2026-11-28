'use strict';
// Synchronizacja strony z serwerem: wyznaczanie operacji REST z różnicy dokumentów.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../static/sync.js');

const ref = { osiedlaIdx: { W: 2, T2: 3 }, harmonogram: [['2026-11-29', 'I Niedziela Adwentu', 'Mosio', 'Klimek']] };
const chory = (id, o) => Object.assign({ id, fn: 'Jan', ln: 'Nowak', street: 'ul. A', no: '1', flat: '', floor: '', note: '', os: 'W' }, o || {});
const doc = (o) => Object.assign({ added: [], edits: {}, sickOs: {}, removed: [], plan: {}, overrides: {}, changelog: [] }, o || {});

test('brak różnic → brak operacji', () => {
  const d = doc({ added: [chory('a')], plan: { '2026-11-29': { W: ['a'] } } });
  assert.equal(S.nastepna(d, S.kopia(d), ref), null);
});

test('nowy chory → POST z danymi w nazwach API', () => {
  const base = doc(), cur = doc({ added: [chory('n1', { note: 'domofon' })] });
  const op = S.nastepna(base, cur, ref);
  assert.equal(op.typ, 'dodajChorego');
  const z = S.zapytanie(op, {});
  assert.deepEqual([z.method, z.url], ['POST', '/api/chorzy']);
  assert.equal(z.body.imie, 'Jan'); assert.equal(z.body.uwagi, 'domofon'); assert.equal(z.body.osiedle, 'W');
});

test('edycja (edits + sickOs) → PUT z wersją rekordu', () => {
  const base = doc({ added: [chory('a')] });
  const cur = doc({ added: [chory('a')], edits: { a: { floor: '2' } }, sickOs: { a: 'T2' } });
  const op = S.nastepna(base, cur, ref);
  assert.equal(op.typ, 'zmienChorego');
  const z = S.zapytanie(op, { a: '123' });
  assert.deepEqual([z.method, z.url, z.body.pietro, z.body.osiedle, z.body.wersja], ['PUT', '/api/chorzy/a', '2', 'T2', '123']);
});

test('usunięcie ma pierwszeństwo, a wizyt usuwanego chorego nie wysyłamy', () => {
  const base = doc({ added: [chory('a')], plan: { '2026-11-29': { W: ['a'] } } });
  const cur = doc({ added: [chory('a')], removed: ['a'], plan: { '2026-11-29': { W: ['a'] } } });
  assert.deepEqual(S.nastepna(base, cur, ref), { typ: 'usunChorego', id: 'a' });
  const po = S.zastosuj(base, { typ: 'usunChorego', id: 'a' }, ref);
  assert.equal(S.nastepna(po, cur, ref), null);
});

test('wizyty: dodanie, przeniesienie, usunięcie', () => {
  const base = doc({ added: [chory('a'), chory('b')], plan: { '2026-11-29': { W: ['a'] } } });
  let cur = doc({ added: base.added, plan: { '2026-11-29': { W: ['a', 'b'] } } });
  assert.deepEqual(S.nastepna(base, cur, ref), { typ: 'ustawWizyte', data: '2026-11-29', id: 'b', osiedle: 'W' });
  cur = doc({ added: base.added, plan: { '2026-11-29': { T2: ['a'] } } });
  assert.deepEqual(S.nastepna(base, cur, ref), { typ: 'ustawWizyte', data: '2026-11-29', id: 'a', osiedle: 'T2' });
  cur = doc({ added: base.added, plan: { '2026-11-29': { W: [] } } });
  const op = S.nastepna(base, cur, ref);
  assert.deepEqual(op, { typ: 'usunWizyte', data: '2026-11-29', id: 'a' });
  assert.deepEqual([S.zapytanie(op).method, S.zapytanie(op).url], ['DELETE', '/api/wizyty/2026-11-29/a']);
});

test('zamiana szafarza i powrót do harmonogramu', () => {
  const base = doc();
  let cur = doc({ overrides: { '2026-11-29': { W: 'Pawera' } } });
  let op = S.nastepna(base, cur, ref);
  assert.equal(op.typ, 'zmienPrzydzial');
  assert.deepEqual(S.zapytanie(op).body, { szafarz: 'Pawera', poprzedni: 'Mosio' });
  const po = S.zastosuj(base, op, ref);
  assert.equal(po.overrides['2026-11-29'].W, 'Pawera');
  cur = doc({ overrides: { '2026-11-29': { W: 'Mosio' } } });
  op = S.nastepna(po, cur, ref);
  assert.deepEqual(S.zapytanie(op).body, { szafarz: '', poprzedni: 'Pawera' });
  assert.equal(S.zastosuj(po, op, ref).overrides['2026-11-29'].W, undefined);
});

test('zastosuj + zamienId: po dodaniu chory i jego wizyty dostają identyfikator z bazy', () => {
  const cur = doc({ added: [chory('n1')], plan: { '2026-11-29': { W: ['n1'] } }, edits: { n1: { floor: '1' } } });
  let base = doc();
  const op = S.nastepna(base, cur, ref);
  base = S.zamienId(S.zastosuj(base, op, ref), 'n1', 'uuid-1');
  const cur2 = S.zamienId(cur, 'n1', 'uuid-1');
  assert.equal(cur2.plan['2026-11-29'].W[0], 'uuid-1');
  assert.ok(cur2.edits['uuid-1'] && !cur2.edits.n1);
  assert.deepEqual(S.nastepna(base, cur2, ref), { typ: 'ustawWizyte', data: '2026-11-29', id: 'uuid-1', osiedle: 'W' });
});
