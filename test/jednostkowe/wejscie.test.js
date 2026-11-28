'use strict';
// Ciasteczka logowania: podpis, wygaśnięcie, odnawianie, zmiana hasła.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.COMMUNITY_ENTRY = 'haslo-a';
process.env.SETTING_ENTRY = 'haslo-b';
const { wspolnota, ustawienia, stronaHasla } = require('../../lib/wejscie');
const req = (c) => ({ headers: { cookie: c } });

test('poprawne hasło i ciasteczko; podrobione odrzucone', () => {
  assert.equal(wspolnota.sprawdzHaslo('haslo-a'), true);
  assert.equal(wspolnota.sprawdzHaslo('haslo-b'), false);
  const t = wspolnota.token();
  assert.equal(wspolnota.zalogowany(req('sz_wspolnota=' + t)), true);
  assert.equal(wspolnota.zalogowany(req('sz_wspolnota=' + t.replace(/.$/, 'x'))), false);
  assert.equal(ustawienia.zalogowany(req('sz_ustawienia=' + t)), false, 'ciasteczko jednej strefy nie działa w drugiej');
});

test('ważność: wspólnota 400 dni z odnawianiem, ustawienia 8 godzin bez', () => {
  assert.equal(wspolnota.sekund, 400 * 86400);
  assert.equal(ustawienia.sekund, 8 * 3600);
  const t = wspolnota.token();
  assert.equal(wspolnota.odnowienie(req('sz_wspolnota=' + t), true), null, 'świeże – bez odnawiania');
  assert.equal(ustawienia.odnowienie(req('sz_ustawienia=' + ustawienia.token()), true), null);
  assert.match(wspolnota.ciasteczko('x', 10, true), /HttpOnly; SameSite=Lax; Max-Age=10; Secure$/);
});

test('zmiana hasła unieważnia ciasteczka', () => {
  const t = wspolnota.token();
  process.env.COMMUNITY_ENTRY = 'nowe';
  assert.equal(wspolnota.zalogowany(req('sz_wspolnota=' + t)), false);
  process.env.COMMUNITY_ENTRY = '';
  assert.equal(wspolnota.wlaczone(), false);
  assert.equal(wspolnota.sprawdzHaslo(''), false);
  process.env.COMMUNITY_ENTRY = 'haslo-a';
});

test('strona hasła: treść z komunikatem jest bezpiecznie wstawiona', () => {
  const h = stronaHasla({ tytul: 'T', podtytul: 'P', etykieta: 'E', akcja: '/wejscie', dalej: '/"><script>', komunikat: '<b>', wlaczone: true });
  assert.ok(!h.includes('<script>') && h.includes('&lt;b&gt;') && h.includes('&quot;&gt;&lt;script&gt;'));
});
