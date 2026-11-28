/* Szafarz 3.0 – silnik stron.
 * Szablony stron (wstawki {{...}}, <sc-for>, <sc-if>, <sc-select>) zamienia na drzewo Preact, które porównuje zmiany
 * z tym, co jest na ekranie, i aktualizuje tylko różnice (fokus, kursor i przewinięcie zostają na miejscu).
 * Strona ma dwa układy: „komputer” i „telefon” (szablony #tpl-komputer i #tpl-telefon); układ zmienia się na żywo z szerokością okna.
 * Dane: GET /api/stan; zmiany zapisuje pojedynczymi operacjami REST (sync.js), z wersją rekordu przeciw nadpisaniu cudzych zmian.
 * Stałe treści są w /tresci.js, a „Słowo na dziś” dociąga się w tle z /api/slowo.
 */
(function () {
  'use strict';
  var h = window.preact.h, prender = window.preact.render;
  var Sync = window.SZSync;
  var H = { 'X-Requested-With': 'szafarz' };
  var FOCUS_KEY = 'sz-focus';
  var TELEFON = '(max-width: 899px)';

  // ---------- dane ----------
  var base = null;        // stan potwierdzony przez serwer
  var cur = null;         // stan na stronie (z niezapisanymi jeszcze zmianami)
  var wersje = {};        // wersje rekordów chorych
  var skrot = null;       // skrót stanu serwera (do odświeżania w tle)
  var zmian = 0;          // licznik zmian na stronie
  var trwa = false;       // trwa zapis
  var comp = null, root = null, pending = false;

  function today() {
    var n = new Date();
    return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
  }
  function readFocus() { try { var f = sessionStorage.getItem(FOCUS_KEY); return f ? JSON.parse(f) : null; } catch (e) { return null; } }
  function writeFocus(f) { try { sessionStorage.setItem(FOCUS_KEY, JSON.stringify(f || null)); } catch (e) {} }
  function doLogowania() { location.href = '/wejscie?dalej=' + encodeURIComponent(location.pathname); }

  function api(method, url, body) {
    var opt = { method: method, credentials: 'same-origin', headers: Object.assign({}, H) };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(url, opt).then(function (r) {
      if (r.status === 401) { doLogowania(); throw Object.assign(new Error('login'), { status: 401 }); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw Object.assign(new Error(j.error || ('HTTP ' + r.status)), { status: r.status });
        j._offline = r.headers.get('X-Szafarz-Offline');
        return j;
      });
    });
  }

  // ---------- komunikaty: stan zapisu (role=status) i błędy (role=alert, aż do zamknięcia) ----------
  var elStatus = null, elAlert = null, tStatus = null;
  function ui() {
    if (elStatus) return;
    elStatus = document.createElement('div');
    elStatus.className = 'sz-status'; elStatus.setAttribute('role', 'status'); elStatus.setAttribute('aria-live', 'polite');
    elAlert = document.createElement('div');
    elAlert.className = 'sz-alert'; elAlert.setAttribute('role', 'alert'); elAlert.hidden = true;
    elAlert.innerHTML = '<p></p><div><button type="button" class="przycisk przycisk--maly" data-a="ponow">Spróbuj ponownie</button>'
      + '<button type="button" class="przycisk przycisk--maly przycisk--drugi" data-a="zamknij">Zamknij</button></div>';
    elAlert.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute('data-a');
      if (a === 'zamknij') elAlert.hidden = true;
      if (a === 'ponow') { elAlert.hidden = true; if (elAlert._ponow) elAlert._ponow(); }
    });
    document.body.appendChild(elStatus);
    document.body.appendChild(elAlert);
  }
  function status(tekst, znika) {
    ui(); clearTimeout(tStatus);
    elStatus.textContent = tekst || '';
    elStatus.classList.toggle('sz-status--widoczny', !!tekst);
    if (tekst && znika) tStatus = setTimeout(function () { status(''); }, znika);
  }
  function alert(tekst, ponow) {
    ui();
    elAlert.querySelector('p').textContent = tekst;
    elAlert.querySelector('[data-a="ponow"]').hidden = !ponow;
    elAlert._ponow = ponow || null;
    elAlert.hidden = false;
  }

  // ---------- wczytanie i odświeżanie ----------
  function przyjmij(j) {
    base = j.db; cur = Sync.kopia(j.db); wersje = j.wersje || {}; skrot = j.skrot;
    SZ.nazwiskaUkryte = !!(j.config && j.config.nazwiskaUkryte);
    SZ.ref = Object.assign({}, window.SZ_TRESCI || {}, j.ref || {}, { slowo: (SZ.ref && SZ.ref.slowo) || {} });
    SZ.offline = j._offline || null;
  }
  function boot() { return api('GET', '/api/stan').then(przyjmij); }

  // Odświeża dane z serwera. Bez `wymus` – tylko gdy nikt nic nie zmienia na tej stronie i serwer ma nowsze dane.
  function odswiez(wymus) {
    var start = zmian;
    return api('GET', '/api/stan').then(function (j) {
      if (!wymus && (trwa || zmian !== start || Sync.nastepna(base, cur, SZ.ref))) return;
      if (!wymus && j.skrot === skrot && !j._offline === !SZ.offline) return;
      przyjmij(j);
      if (comp) { comp.state = Object.assign({}, comp.state, { db: undefined }); schedule(); }
    }).catch(function () {});
  }

  // „Słowo na dziś” – w tle, strona nie czeka.
  function slowo() {
    var iso = today();
    api('GET', '/api/slowo?data=' + iso).then(function (s) {
      if (s && s.rows && s.rows.length) { var o = {}; o[iso] = [s.quote || '', s.ref || '', s.rows]; SZ.ref = Object.assign({}, SZ.ref, { slowo: o }); schedule(); }
    }).catch(function () {});
  }

  // ---------- zapis ----------
  function zapisz() {
    if (trwa || !base) return;
    trwa = true;
    var wykonano = 0;
    var tPokaz = setTimeout(function () { status('Zapisywanie…'); }, 300);
    function krok() {
      var op = Sync.nastepna(base, cur, SZ.ref);
      if (!op) return Promise.resolve();
      var z = Sync.zapytanie(op, wersje);
      return api(z.method, z.url, z.body).then(function (w) {
        base = Sync.zastosuj(base, op, SZ.ref);
        if (op.typ === 'dodajChorego' && w.id) {
          base = Sync.zamienId(base, op.id, w.id); cur = Sync.zamienId(cur, op.id, w.id);
          if (comp) comp.state = Object.assign({}, comp.state, { db: undefined });
        }
        if (w.wersja) wersje[w.id || op.id] = w.wersja;
        wykonano++;
        return krok();
      });
    }
    krok().then(function () {
      clearTimeout(tPokaz); trwa = false;
      if (wykonano) { status('Zapisano', 2500); odswiez(); }
      else status('');
      if (Sync.nastepna(base, cur, SZ.ref)) zapisz();
    }).catch(function (e) {
      clearTimeout(tPokaz); trwa = false; status('');
      if (e.status === 401) return;
      if (e.status === 409 || e.status === 404) {
        alert(e.message + ' Wczytano aktualne dane – sprawdź je i w razie potrzeby wprowadź zmianę ponownie.');
        return odswiez(true);
      }
      if (e.status === 400 || e.status === 429) {
        alert(e.message);
        return odswiez(true);
      }
      var offline = !navigator.onLine || !e.status;
      alert(offline ? 'Brak połączenia z internetem. Zmiana zostanie zapisana, gdy wróci zasięg – nie zamykaj tej strony.'
        : 'Nie udało się zapisać zmian (błąd serwera).', zapisz);
    });
  }

  // ---------- szablony → Preact ----------
  var BOOL = { disabled: 1, checked: 1, selected: 1, hidden: 1, required: 1, readonly: 1, multiple: 1, open: 1 };

  function lookup(scope, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var v = scope, parts = path.split('.');
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function interp(str, scope) {
    return str.replace(/\{\{([^}]+)\}\}/g, function (m, p) {
      var v = lookup(scope, p);
      return v == null || typeof v === 'function' ? '' : String(v);
    });
  }
  function eventName(attr, tag, type) {
    var ev = attr.slice(2).toLowerCase();
    if (ev === 'change' && (tag === 'input' || tag === 'textarea') && type !== 'checkbox' && type !== 'radio') return 'input';
    return ev;
  }

  function expand(node, scope, out) {
    if (node.nodeType === 3) { out.push(interp(node.textContent, scope)); return; }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase();
    if (tag === 'sc-for') {
      var list = lookup(scope, node.getAttribute('list').replace(/[{}]/g, '')) || [];
      var as = node.getAttribute('as');
      list.forEach(function (item, i) {
        var s = Object.create(scope); s[as] = item; s.$index = i;
        node.childNodes.forEach(function (c) { expand(c, s, out); });
      });
      return;
    }
    if (tag === 'sc-if') {
      if (lookup(scope, node.getAttribute('value').replace(/[{}]/g, ''))) node.childNodes.forEach(function (c) { expand(c, scope, out); });
      return;
    }
    if (tag === 'helmet') return;
    if (tag === 'sc-select') tag = 'select';
    if (tag === 'sc-option') tag = 'option';
    var isSvg = node.namespaceURI === 'http://www.w3.org/2000/svg';
    var name0 = isSvg ? node.tagName : tag;
    var props = {}, type = (node.getAttribute('type') || '').toLowerCase();
    for (var i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], name = a.name;
      if (name.indexOf('hint-') === 0) continue;
      if (/^on/i.test(name)) {
        var m = /^\{\{(.+)\}\}$/.exec(a.value.trim());
        var fn = m && lookup(scope, m[1]);
        if (typeof fn === 'function') props['on' + eventName(name, tag, type)] = fn;
        continue;                                  // atrybutów on* nigdy nie wykonujemy jako kodu
      }
      if (name === 'classname') name = 'class';
      var val = interp(a.value, scope);
      if (BOOL[name]) { if (val !== 'false' && val !== '') props[name] = true; continue; }
      props[name] = val;
    }
    var kids = [];
    node.childNodes.forEach(function (c) { expand(c, scope, kids); });
    if (tag === 'textarea' && props.value === undefined) { props.value = kids.join(''); kids = []; }
    out.push(h(name0, props, kids));
  }

  // ---------- komponent ----------
  function DCLogic() { this.props = {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    this.state = Object.assign({}, this.state, typeof patch === 'function' ? patch(this.state) : patch);
    schedule();
  };

  function schedule() {
    if (pending || !comp) return;
    pending = true;
    Promise.resolve().then(function () { pending = false; render(); });
  }
  function szablon() {
    return document.getElementById('tpl-' + SZ.uklad) || document.getElementById('tpl') || document.getElementById('tpl-komputer');
  }
  function render() {
    var vals = Object.assign({ ref: SZ.ref, uklad: SZ.uklad, telefon: SZ.uklad === 'telefon', komputer: SZ.uklad !== 'telefon' }, comp.renderVals());
    var out = [];
    szablon().content.childNodes.forEach(function (n) { expand(n, vals, out); });
    document.documentElement.setAttribute('data-uklad', SZ.uklad);
    prender(h(window.preact.Fragment, null, out), root);
    if (SZ.offline) baner();
  }
  function baner() {
    ui();
    if (document.getElementById('sz-offline')) return;
    var b = document.createElement('div');
    b.id = 'sz-offline'; b.className = 'sz-offline'; b.setAttribute('role', 'status');
    b.textContent = 'Brak połączenia – wyświetlam dane zapisane na tym urządzeniu (' + new Date(SZ.offline).toLocaleString('pl-PL') + ').';
    document.body.insertBefore(b, document.body.firstChild);
  }

  function mount(Component) {
    root = document.getElementById('root');
    var mq = window.matchMedia(TELEFON);
    SZ.uklad = mq.matches ? 'telefon' : 'komputer';
    var zmiana = function () { var u = mq.matches ? 'telefon' : 'komputer'; if (u !== SZ.uklad) { SZ.uklad = u; schedule(); } };
    if (mq.addEventListener) mq.addEventListener('change', zmiana); else mq.addListener(zmiana);
    boot().then(function () {
      comp = new Component();
      render();
      slowo();
      // cudze zmiany pojawiają się same: co minutę i po powrocie do karty
      setInterval(function () { if (document.visibilityState === 'visible') odswiez(); }, 60e3);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') odswiez(); });
      window.addEventListener('online', function () { if (Sync.nastepna(base, cur, SZ.ref)) zapisz(); else odswiez(); });
    }).catch(function (e) {
      if (e && e.status === 401) return;
      root.innerHTML = '<p class="sz-blad-wczytania">Nie udało się wczytać danych. Sprawdź połączenie i odśwież stronę.</p>';
    });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  }

  var SZ = window.SZ = {
    nazwiskaUkryte: false,
    uklad: 'komputer',
    offline: null,
    ref: {},
    getItem: function () {
      if (!cur) return null;
      return JSON.stringify(Object.assign({}, cur, { focus: readFocus() }));
    },
    setItem: function (k, v) {
      var d = JSON.parse(v);
      writeFocus(d.focus);          // „focus” (gdzie otworzyć Planner) jest osobny dla każdego urządzenia
      delete d.focus;
      cur = d; zmian++;
      zapisz();
    },
    // zapis do logu zdarzenia bez zmiany danych (odkrycie / ukrycie nazwisk chorych – wszystkich albo jednego)
    zdarzenie: function (nazwiska, chory) {
      api('POST', '/api/zdarzenie', { nazwiska: nazwiska, strona: location.pathname.replace(/^\//, ''), uklad: SZ.uklad, chory: chory || null }).catch(function () {});
    },
    mount: mount
  };
  window.DCLogic = DCLogic;
})();
