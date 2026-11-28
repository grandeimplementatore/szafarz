/* Szafarz 3.0 – synchronizacja danych strony z serwerem (czyste funkcje, bez DOM – testowane w Node).
 * Strona zmienia lokalny dokument (chorzy, wizyty, zamiany szafarzy). Ten moduł porównuje go z ostatnim stanem
 * potwierdzonym przez serwer i wyznacza kolejne pojedyncze operacje REST: jedna operacja = jeden rekord.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SZSync = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var POLA = ['fn', 'ln', 'street', 'no', 'flat', 'floor', 'note', 'os'];
  var API = { fn: 'imie', ln: 'nazwisko', street: 'ulica', no: 'nr_domu', flat: 'nr_mieszkania', floor: 'pietro', note: 'uwagi', os: 'osiedle' };

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function s(v) { return v == null ? '' : String(v); }

  // chorzy po uwzględnieniu edycji, zmian osiedla i usunięć: { id: { fn, ln, … , os } }
  function chorzy(doc) {
    var out = {}, removed = {}, edits = doc.edits || {}, sickOs = doc.sickOs || {};
    (doc.removed || []).forEach(function (id) { removed[id] = true; });
    (doc.added || []).forEach(function (c) {
      if (!c || removed[c.id] || own(out, c.id)) return;
      var e = Object.assign({}, c, edits[c.id] || {}), v = {};
      POLA.forEach(function (k) { v[k] = s(e[k]); });
      if (sickOs[c.id]) v.os = s(sickOs[c.id]);
      out[c.id] = v;
    });
    return out;
  }

  // wizyty: { 'data|id': osiedle } (pierwsze wystąpienie chorego w danym dniu)
  function wizyty(doc) {
    var out = {}, plan = doc.plan || {};
    Object.keys(plan).forEach(function (iso) {
      Object.keys(plan[iso] || {}).forEach(function (o) {
        (plan[iso][o] || []).forEach(function (id) { var k = iso + '|' + id; if (!own(out, k)) out[k] = o; });
      });
    });
    return out;
  }

  // szafarz planowy z harmonogramu (ref.harmonogram: [data, nazwa, szafarz osiedla 1, …], ref.osiedlaIdx)
  function planowy(ref, iso, o) {
    var h = (ref && ref.harmonogram) || [], idx = (ref && ref.osiedlaIdx) || {};
    for (var i = 0; i < h.length; i++) if (h[i][0] === iso) return s(h[i][idx[o]]);
    return '';
  }
  function szafarz(doc, ref, iso, o) {
    var ov = (doc.overrides || {})[iso];
    return ov && ov[o] ? s(ov[o]) : planowy(ref, iso, o);
  }

  // Następna operacja do wykonania albo null, gdy strona i serwer są zgodne.
  // Kolejność: usunięcia chorych, nowi chorzy, zmiany chorych, wizyty, zamiany szafarzy.
  function nastepna(base, cur, ref) {
    var cb = chorzy(base), cc = chorzy(cur), id, k;
    for (id in cb) if (!own(cc, id)) return { typ: 'usunChorego', id: id };
    for (id in cc) if (!own(cb, id)) return { typ: 'dodajChorego', id: id, dane: cc[id] };
    for (id in cc) {
      for (var i = 0; i < POLA.length; i++) if (cc[id][POLA[i]] !== cb[id][POLA[i]]) return { typ: 'zmienChorego', id: id, dane: cc[id] };
    }
    var wb = wizyty(base), wc = wizyty(cur);
    for (k in wb) {
      var p = k.split('|');
      if (!own(wc, k) && own(cc, p[1])) return { typ: 'usunWizyte', data: p[0], id: p[1] };
    }
    for (k in wc) {
      var q = k.split('|');
      if (!own(cc, q[1])) continue;                       // wizyta chorego, który nie istnieje
      if (wc[k] !== wb[k]) return { typ: 'ustawWizyte', data: q[0], id: q[1], osiedle: wc[k] };
    }
    var dni = {};
    [base.overrides || {}, cur.overrides || {}].forEach(function (ov) {
      Object.keys(ov).forEach(function (iso) { Object.keys(ov[iso] || {}).forEach(function (o) { dni[iso + '|' + o] = true; }); });
    });
    for (k in dni) {
      var r = k.split('|'), a = szafarz(base, ref, r[0], r[1]), b = szafarz(cur, ref, r[0], r[1]);
      if (a !== b) return { typ: 'zmienPrzydzial', data: r[0], osiedle: r[1], szafarz: b === planowy(ref, r[0], r[1]) ? '' : b, poprzedni: a, nowy: b };
    }
    return null;
  }

  // Zapytanie HTTP dla operacji.
  function zapytanie(op, wersje) {
    var e = encodeURIComponent;
    function dane(v) { var o = {}; POLA.forEach(function (k) { o[API[k]] = v[k]; }); return o; }
    switch (op.typ) {
      case 'dodajChorego': return { method: 'POST', url: '/api/chorzy', body: dane(op.dane) };
      case 'zmienChorego': return { method: 'PUT', url: '/api/chorzy/' + e(op.id), body: Object.assign(dane(op.dane), { wersja: (wersje || {})[op.id] || '' }) };
      case 'usunChorego': return { method: 'DELETE', url: '/api/chorzy/' + e(op.id) };
      case 'ustawWizyte': return { method: 'PUT', url: '/api/wizyty/' + e(op.data) + '/' + e(op.id), body: { osiedle: op.osiedle } };
      case 'usunWizyte': return { method: 'DELETE', url: '/api/wizyty/' + e(op.data) + '/' + e(op.id) };
      case 'zmienPrzydzial': return { method: 'PUT', url: '/api/przydzialy/' + e(op.data) + '/' + e(op.osiedle), body: { szafarz: op.szafarz, poprzedni: op.poprzedni } };
    }
    throw new Error('nieznana operacja ' + op.typ);
  }

  function kopia(d) { return JSON.parse(JSON.stringify(d)); }

  // Stan potwierdzony przez serwer po wykonaniu operacji (dokument w postaci znormalizowanej: bez edits/sickOs/removed).
  function zastosuj(base, op, ref) {
    var b = kopia(base);
    b.edits = {}; b.sickOs = {}; b.removed = [];
    var cz = chorzy(base);
    function lista() { return Object.keys(cz).map(function (id) { return Object.assign({ id: id }, cz[id]); }); }
    function bezWizyty(iso, id) { var p = b.plan[iso] || {}; Object.keys(p).forEach(function (o) { p[o] = (p[o] || []).filter(function (x) { return x !== id; }); }); }
    b.plan = b.plan || {}; b.overrides = b.overrides || {};
    switch (op.typ) {
      case 'dodajChorego': case 'zmienChorego': cz[op.id] = Object.assign({}, op.dane); break;
      case 'usunChorego': delete cz[op.id]; Object.keys(b.plan).forEach(function (iso) { bezWizyty(iso, op.id); }); break;
      case 'usunWizyte': bezWizyty(op.data, op.id); break;
      case 'ustawWizyte':
        bezWizyty(op.data, op.id);
        b.plan[op.data] = b.plan[op.data] || {};
        (b.plan[op.data][op.osiedle] = b.plan[op.data][op.osiedle] || []).push(op.id);
        break;
      case 'zmienPrzydzial':
        b.overrides[op.data] = b.overrides[op.data] || {};
        if (op.nowy === planowy(ref, op.data, op.osiedle)) delete b.overrides[op.data][op.osiedle];
        else b.overrides[op.data][op.osiedle] = op.nowy;
        break;
    }
    b.added = lista();
    return b;
  }

  // Zamiana tymczasowego identyfikatora chorego (nadanego na stronie) na identyfikator z bazy – w całym dokumencie.
  function zamienId(doc, stare, nowe) {
    var d = kopia(doc);
    (d.added || []).forEach(function (c) { if (c.id === stare) c.id = nowe; });
    ['edits', 'sickOs'].forEach(function (k) { if (d[k] && own(d[k], stare)) { d[k][nowe] = d[k][stare]; delete d[k][stare]; } });
    d.removed = (d.removed || []).map(function (x) { return x === stare ? nowe : x; });
    Object.keys(d.plan || {}).forEach(function (iso) {
      Object.keys(d.plan[iso] || {}).forEach(function (o) { d.plan[iso][o] = (d.plan[iso][o] || []).map(function (x) { return x === stare ? nowe : x; }); });
    });
    return d;
  }

  return { nastepna: nastepna, zapytanie: zapytanie, zastosuj: zastosuj, zamienId: zamienId, chorzy: chorzy, wizyty: wizyty, kopia: kopia };
});
