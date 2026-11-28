/* Szafarz 3.0 – strona „Harmonogram”: logika wspólna dla układu na komputer i na telefon (szablony w views/Kalendarz.html). */
'use strict';
class Component extends DCLogic {
renderVals() { return Object.assign({}, this._rv0(), { lit: SZ_LITURGIA() }); }
_rv0() {
const accent = this.props.accent ?? 'var(--kolor-marki)';
const S = (() => {
const TODAY = (() => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); })();
const KEY = 'szafarz-proto-v1';
const OS = SZ.ref.osiedla;
const OSI = SZ.ref.osiedlaIdx;
const T = SZ.ref.harmonogram;
const SICK0 = [];
const WD = ['niedz.','pon.','wt.','śr.','czw.','pt.','sob.'];
const WDF = ['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
const GEN = ['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];
const parse = (iso) => { const p = iso.split('-').map(Number); return { y: p[0], m: p[1], d: p[2], wd: new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() }; };
const fmt = (iso) => { const d = parse(iso); return WD[d.wd] + ' ' + d.d + ' ' + GEN[d.m - 1] + (d.y !== new Date().getFullYear() ? ' ' + d.y : ''); };
const fmtLong = (iso) => { const d = parse(iso); return WDF[d.wd] + ', ' + d.d + ' ' + GEN[d.m - 1]; };
const chorych = (n) => n + ' ' + (n === 1 ? 'chory' : 'chorych');
const SUNDAYS = (() => { const sun = T.filter((r) => parse(r[0]).wd === 0).map((r) => r[0]); const up = sun.filter((iso) => iso >= TODAY); return up.length ? up.slice(0, 1) : sun.slice(-1); })();
const seed = () => { const plan = {}; SUNDAYS.forEach((iso, k) => { plan[iso] = {}; OS.forEach((o) => { plan[iso][o] = k === 0 ? SICK0.filter((s) => s.os === o).map((s) => s.id) : []; }); }); return { sickOs: {}, edits: {}, removed: [], plan, focus: null }; };
const load = () => { try { const raw = SZ.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } };
const save = (d) => { try { SZ.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
const st = this.state || {};
const db = st.db || load() || seed();
SUNDAYS.forEach((iso) => { if (!db.plan[iso]) { db.plan[iso] = {}; } OS.forEach((o) => { if (!db.plan[iso][o]) db.plan[iso][o] = []; }); });
const SICK = SICK0.concat(db.added || []).filter((s) => (db.removed || []).indexOf(s.id) < 0).map((s) => Object.assign({}, s, (db.edits || {})[s.id] || {}));
const commit = (patch) => { const nd = Object.assign({}, db, patch); save(nd); this.setState({ db: nd }); };
const homeOs = (id) => db.sickOs[id] || (SICK.find((s) => s.id === id) || {}).os;
const whoOn = (iso, o) => { const ov = (db.overrides || {})[iso]; if (ov && ov[o]) return ov[o]; const r = T.find((x) => x[0] === iso); return r ? (r[OSI[o]] || 'brak szafarza') : ''; };
const plannedCount = (iso, o) => (db.plan[iso] && db.plan[iso][o] ? db.plan[iso][o].length : 0);
const plannedWhere = (iso, id) => (db.plan[iso] ? OS.find((o) => db.plan[iso][o].indexOf(id) >= 0) || null : null);
const goPlan = (iso, o) => save(Object.assign({}, db, { focus: { iso, os: o } }));
return { db, SUNDAYS, plannedCount, plannedWhere, goPlan, homeOs, commit, whoOn, fmt, fmtLong, chorych, OS, SICK };
})();
const TODAY = (() => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); })();
const OS = SZ.ref.osiedla;
const T = SZ.ref.harmonogram;
const WD = ['niedz.','pon.','wt.','śr.','czw.','pt.','sob.'];
const MON = ['Styczeń','Luty','Marzec','Kwiecień','Maj','Czerwiec','Lipiec','Sierpień','Wrzesień','Październik','Listopad','Grudzień'];
const GEN = ['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];
const parse = (iso) => { const p = iso.split('-').map(Number); return { y: p[0], m: p[1], d: p[2], wd: new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() }; };
const OVR = S.db.overrides || {};
const baseOf = (iso, o) => { const r = T.find((x) => x[0] === iso); return r ? r[SZ.ref.osiedlaIdx[o]] : ''; };
const terms = T.map((r) => ({ iso: r[0], name: r[1], who: Object.assign(Object.fromEntries(OS.map((o) => [o, r[SZ.ref.osiedlaIdx[o]]])), OVR[r[0]] || {}) }));
const ALLSZ = SZ.ref.szafarze;
const editKey = (this.state || {}).edit || null;
const setWho = (iso, o, from, to) => {
if (!to || to === from) { this.setState({ edit: null }); return; }
const ov = JSON.parse(JSON.stringify(S.db.overrides || {}));
ov[iso] = ov[iso] || {};
if (to === baseOf(iso, o)) delete ov[iso][o]; else ov[iso][o] = to;
const log = [{ ts: new Date().toISOString(), iso, os: o, from, to }].concat(S.db.changelog || []);
S.commit({ overrides: ov, changelog: log });
this.setState({ edit: null });
};

const next = terms.find((t) => t.iso >= TODAY);
const nextIso = next ? next.iso : '';
const st = this.state || {};
const day = st.day || 'upcoming';
const person = st.person || null;

let list = day === 'upcoming' ? terms.filter((t) => t.iso >= TODAY) : day === 'all' ? terms : terms.filter((t) => t.iso === day);
const osf = SZ.uklad === 'telefon' ? (st.osf || null) : null;   // filtr osiedla – tylko w układzie na telefon
if (person) list = list.filter((t) => (osf ? [osf] : OS).some((o) => t.who[o] === person));

const groups = [];
list.forEach((t) => {
const d = parse(t.iso);
const key = t.iso.slice(0, 7);
let g = groups[groups.length - 1];
if (!g || g.key !== key) { g = { key, label: MON[d.m - 1] + ' ' + d.y, rows: [] }; groups.push(g); }
const past = t.iso < TODAY;
const isNext = t.iso === nextIso;
g.rows.push({
dayNum: String(d.d),
wd: WD[d.wd] + ' ' + d.d + ' ' + GEN[d.m - 1],
nextTag: isNext,
badge: '',
changed: !!(OVR[t.iso] && Object.keys(OVR[t.iso]).length),
name: t.name,
edge: isNext ? 'var(--kolor-akcent)' : 'transparent',
op: past ? '0.55' : '1',
cols: osf ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
cells: (osf ? [osf] : OS).map((o) => {
const n = t.who[o];
const mine = person && n === person;
const dim = person && n !== person;
return {
os: o,
lbl: mine ? 'var(--tlo-karty)' : 'var(--kolor-akcent)',
name: n || 'brak',
changed: !!(OVR[t.iso] && OVR[t.iso][o]),
ring: (OVR[t.iso] && OVR[t.iso][o]) ? 'inset 0 0 0 2px #E08A1E' : 'none',
editable: !past,
isEditing: editKey === t.iso + '|' + o,
showLink: !past && editKey !== t.iso + '|' + o,
showPlain: past,
pick: () => this.setState({ edit: t.iso + '|' + o }),
cancel: () => this.setState({ edit: null }),
onSel: (e) => setWho(t.iso, o, n, e.target.value),
selId: 'sel-' + t.iso + '-' + o,
options: ALLSZ.map((x) => ({ v: x, label: x })),
link: S.SUNDAYS.indexOf(t.iso) >= 0,
cnt: S.SUNDAYS.indexOf(t.iso) >= 0 ? S.chorych(S.plannedCount(t.iso, o)) : '',
go: () => S.goPlan(t.iso, o),
aria: 'Osiedle ' + o + ': ' + n + (S.SUNDAYS.indexOf(t.iso) >= 0 ? ', ' + S.chorych(S.plannedCount(t.iso, o)) : ''),
bg: mine ? accent : dim ? 'var(--tlo-jasne)' : 'var(--tlo)',
fg: mine ? 'var(--tlo-karty)' : dim ? 'var(--tekst-pomocniczy)' : 'var(--tekst)',
fw: mine ? '900' : dim ? '400' : '700'
};
})
});
});

const n = list.length;
const word = n === 1 ? 'termin' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'terminy' : 'terminów';
const scope = day === 'upcoming' ? 'nadchodzące' : day === 'all' ? 'cały harmonogram' : 'wybrany dzień';
const resultText = 'Pokazano ' + n + ' ' + word + ' (' + scope + (person ? ', szafarz: ' + person : '') + ').';

const names = [];
terms.forEach((t) => OS.forEach((o) => { if (t.who[o] && names.indexOf(t.who[o]) < 0) names.push(t.who[o]); }));
names.sort((a, b) => a.localeCompare(b, 'pl'));
const chip = (label, value) => {
const on = value === person;
return { label, pressed: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst-2)', border: on ? accent : 'var(--obramowanie-pola)', pick: () => this.setState({ person: on ? null : value }) };
};
const people = [chip('Wszyscy', null)].concat(names.map((nm) => chip(nm, nm)));
const osTiles = OS.map((o) => { const on = o === osf; return { os: o, cnt: S.chorych(S.SICK.filter((x) => S.homeOs(x.id) === o).length), selected: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst)', sub: on ? 'rgba(255,255,255,.9)' : 'var(--tekst-pomocniczy)', border: on ? accent : 'var(--linia)', pick: () => this.setState({ osf: on ? null : o }) }; });


const dayOptions = [{ value: 'upcoming', label: 'Nadchodzące terminy' }, { value: 'all', label: 'Wszystkie terminy (' + SZ.ref.zakres.krotko + ')' }].concat(terms.map((t) => {
const d = parse(t.iso);
const dd = (d.d < 10 ? '0' : '') + d.d + '.' + (d.m < 10 ? '0' : '') + d.m + '.' + d.y;
return { value: t.iso, label: WD[d.wd] + ' ' + dd + ' · ' + t.name };
}));

let sum = { name: '', total: 0, upcoming: 0, nextDate: '', nextOs: '', perOs: [] };
if (person) {
const mineAll = terms.filter((t) => OS.some((o) => t.who[o] === person));
const mineUp = mineAll.filter((t) => t.iso >= TODAY);
const nx = mineUp[0];
const counts = OS.map((o) => ({ os: o, count: mineAll.filter((t) => t.who[o] === person).length }));
const max = Math.max.apply(null, counts.map((c) => c.count).concat([1]));
let nd = 'brak', no = '';
if (nx) { const d = parse(nx.iso); nd = WD[d.wd] + ' ' + d.d + ' ' + GEN[d.m - 1] + ' ' + d.y; no = 'Osiedle ' + OS.find((o) => nx.who[o] === person) + ' · ' + nx.name; }
sum = { name: person, total: mineAll.length, upcoming: mineUp.length, nextDate: nd, nextOs: no, perOs: counts.map((c) => ({ os: c.os, count: c.count, w: Math.round(c.count / max * 100) + '%' })) };
}

const NOW = Date.now();
const fmtTs = (ts) => { const d = new Date(ts); const z = (x) => (x < 10 ? '0' : '') + x; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
const logAll = (S.db.changelog || []).filter((e) => NOW - new Date(e.ts).getTime() <= 14 * 864e5).sort((a, b) => (a.ts < b.ts ? 1 : -1)).map((e) => { const d = parse(e.iso); return { when: fmtTs(e.ts), what: WD[d.wd] + ' ' + d.d + ' ' + GEN[d.m - 1] + ' · osiedle ' + e.os, from: e.from, to: e.to }; });
const logOpen = !!st.logOpen;
return {
accent,
logShown: logOpen ? logAll : logAll.slice(0, 3), hasLog: logAll.length > 0, noLog: logAll.length === 0, hasMoreLog: logAll.length > 3, logToggleLabel: logOpen ? 'Pokaż mniej' : 'Pokaż wszystkie (' + logAll.length + ')', toggleLog: () => this.setState({ logOpen: !logOpen }),
day,
dayOptions,
people,
osTiles,
months: groups,
isEmpty: n === 0,
resultText,
hasPerson: !!person,
sum,
onDay: (e) => this.setState({ day: e.target.value }),
reset: () => this.setState({ day: 'upcoming', person: null, osf: null })
};
}
}
SZ.mount(Component);
