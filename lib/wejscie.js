'use strict';
// Dwie strefy chronione hasłem ze zmiennych środowiskowych (Heroku → Settings → Config Vars):
//  • wspólnota (COMMUNITY_ENTRY) – cała aplikacja; po zalogowaniu urządzenie dostaje ciasteczko ważne 400 dni,
//    odnawiane przy korzystaniu, więc logowanie jest jednorazowe;
//  • ustawienia (SETTING_ENTRY) – dodatkowo strona Ustawienia; wejście ważne 8 godzin.
// Podpis ciasteczka wynika z hasła, więc zmiana hasła od razu wylogowuje wszystkie urządzenia.
const crypto = require('crypto');
const { Limiter } = require('./http');

const rowne = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function strefa({ cookie, zmienna, sekund, odnawiajPo }) {
  const haslo = () => process.env[zmienna] || '';
  const klucz = () => crypto.createHash('sha256').update('szafarz|' + cookie + '|' + haslo()).digest();
  const podpis = (s) => crypto.createHmac('sha256', klucz()).update(s).digest('base64url');
  const proby = new Limiter(15 * 60e3, 10);           // 10 błędnych haseł na 15 minut z jednego adresu
  const wlaczone = () => haslo().length > 0;
  const token = () => { const exp = String(Date.now() + sekund * 1e3); return exp + '.' + podpis(exp); };
  const odczyt = (req) => {
    if (!wlaczone()) return null;
    const m = new RegExp('(?:^|;\\s*)' + cookie + '=([^;]+)').exec(req.headers.cookie || '');
    if (!m) return null;
    const [exp, sig] = decodeURIComponent(m[1]).split('.');
    return exp && sig && Number(exp) > Date.now() && rowne(sig, podpis(exp)) ? Number(exp) : null;
  };
  const ciasteczko = (wartosc, sek, bezpieczne) =>
    `${cookie}=${wartosc}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sek}${bezpieczne ? '; Secure' : ''}`;
  return {
    zmienna, sekund, wlaczone, token, ciasteczko,
    zalogowany: (req) => odczyt(req) !== null,
    // nowe ciasteczko, gdy obecne ma już swoje lata (logowanie „na zawsze” przy korzystaniu z aplikacji)
    odnowienie(req, bezpieczne) {
      if (!odnawiajPo) return null;
      const exp = odczyt(req);
      return exp && exp - Date.now() < (sekund - odnawiajPo) * 1e3 ? ciasteczko(token(), sekund, bezpieczne) : null;
    },
    sprawdzHaslo(podane) {
      if (!wlaczone()) return false;
      const a = crypto.createHash('sha256').update(String(podane || '')).digest();
      const b = crypto.createHash('sha256').update(haslo()).digest();
      return crypto.timingSafeEqual(a, b);
    },
    zaDuzoProb: (ip) => proby.przekroczony(ip),
    blednaProba: (ip) => proby.dolicz(ip),
    udanaProba: (ip) => proby.wyczysc(ip)
  };
}

const wspolnota = strefa({ cookie: 'sz_wspolnota', zmienna: 'COMMUNITY_ENTRY', sekund: 400 * 86400, odnawiajPo: 7 * 86400 });
const ustawienia = strefa({ cookie: 'sz_ustawienia', zmienna: 'SETTING_ENTRY', sekund: 8 * 3600 });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Strona z polem hasła (ta sama dla obu stref).
function stronaHasla({ tytul, podtytul, etykieta, akcja, dalej, komunikat, wlaczone, wroc, opis }) {
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#A9442F"><title>${esc(tytul)} – Szafarz 3.0</title>
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/style.css">
</head><body class="strona-hasla"><main>
<header><h1>${esc(tytul)}</h1><p>${esc(podtytul)}</p></header>
<form method="post" action="${esc(akcja)}">
${opis ? `<p class="opis">${esc(opis)}</p>` : ''}
${komunikat ? `<p class="komunikat-blad" role="alert">${esc(komunikat)}</p>` : ''}
<input type="hidden" name="dalej" value="${esc(dalej)}">
${wlaczone ? `<label>${esc(etykieta)}<input type="password" name="haslo" autocomplete="current-password" required autofocus></label>
<button type="submit" class="przycisk">Wejdź</button>` : ''}
${wroc ? `<a href="${esc(wroc)}">‹ Wróć do strony głównej</a>` : ''}
</form></main></body></html>`;
}

module.exports = { wspolnota, ustawienia, stronaHasla };
