'use strict';
// Adres IP za routerem, sprawdzanie pochodzenia, limity.
const test = require('node:test');
const assert = require('node:assert/strict');

function zaladuj(trust) {
  delete require.cache[require.resolve('../../lib/http')];
  process.env.TRUST_PROXY = trust;
  return require('../../lib/http');
}
const req = (h, ip) => ({ headers: h, socket: { remoteAddress: ip || '10.0.0.9' } });

test('za routerem Heroku: ostatni wpis X-Forwarded-For (tego nie da się podrobić)', () => {
  const { clientIp } = zaladuj('true');
  assert.equal(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 83.1.2.3' })), '83.1.2.3');
  assert.equal(clientIp(req({ 'x-forwarded-for': '83.1.2.3' })), '83.1.2.3');
  assert.equal(clientIp(req({})), '10.0.0.9');
});

test('bez routera: nagłówek X-Forwarded-For ignorowany', () => {
  const { clientIp } = zaladuj('false');
  assert.equal(clientIp(req({ 'x-forwarded-for': '6.6.6.6' })), '10.0.0.9');
  assert.equal(clientIp(req({}, '::ffff:127.0.0.1')), '127.0.0.1', 'IPv4 w zapisie IPv6 → zwykły');
  assert.equal(clientIp(req({}, '2001:db8::1')), '2001:db8::1');
});

test('sameOrigin: brak nagłówka, ten sam host, obcy, null, śmieci', () => {
  const { sameOrigin } = zaladuj('false');
  assert.equal(sameOrigin(req({ host: 'a.pl' })), true);
  assert.equal(sameOrigin(req({ host: 'a.pl', origin: 'https://a.pl' })), true);
  assert.equal(sameOrigin(req({ host: 'a.pl', origin: 'https://b.pl' })), false);
  assert.equal(sameOrigin(req({ host: 'a.pl', origin: 'null' })), false);
  assert.equal(sameOrigin(req({ host: 'a.pl', origin: '%%' })), false);
});

test('Limiter: limit w oknie, czyszczenie i sprzątanie starych kluczy', async () => {
  const { Limiter } = zaladuj('false');
  const l = new Limiter(50, 2);
  assert.equal(l.dolicz('x'), false); assert.equal(l.dolicz('x'), false); assert.equal(l.dolicz('x'), true);
  assert.equal(l.przekroczony('x'), true);
  l.wyczysc('x'); assert.equal(l.przekroczony('x'), false);
  l.dolicz('y'); await new Promise((r) => setTimeout(r, 60)); l.sprzataj();
  assert.equal(l.m.has('y'), false);
});
