'use strict';
// Błąd z komunikatem dla użytkownika i kodem HTTP (400 – złe dane, 404 – brak, 409 – konflikt).
class Blad extends Error {
  constructor(msg, status, extra) { super(msg); this.status = status || 400; this.extra = extra || null; }
}
module.exports = { Blad };
