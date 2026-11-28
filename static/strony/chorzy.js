/* Szafarz 3.0 – strona „Chorzy”: logika wspólna dla układu na komputer i na telefon (szablony w views/Chorzy.html). */
'use strict';
class Component extends DCLogic {
renderVals() { return Object.assign({}, this._rv0(), { lit: SZ_LITURGIA() }); }
_rv0() {
const accent = this.props.accent ?? 'var(--kolor-marki)';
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
const mask = (s) => s.split(' ').map((w) => 'X' + 'x'.repeat(Math.max(2, w.length - 1))).join(' ');
const osSel = st.osf || 'all';
const revealed = st.revealed || {};
// czy nazwiska są odkryte: najpierw wybór na tej stronie, a domyślnie ustawienie z „Ustawień” (sz_atrybuty)
const allOn = st.all === undefined ? !SZ.nazwiskaUkryte : !!st.all;
const asking = st.asking || null;
const code = st.code || '';
const err = !!st.err;
const editing = st.editing || null;
const form = st.form || {};
const confirmDel = st.confirmDel || null;
const counts = {};
OS.forEach((o) => { counts[o] = SICK.filter((s) => homeOs(s.id) === o).length; });
const chips = [{ v: 'all', label: 'Wszystkie (' + SICK.length + ')' }].concat(OS.map((o) => ({ v: o, label: 'Os. ' + o + ' (' + counts[o] + ')' }))).map((c) => {
const on = c.v === osSel;
return { label: c.label, pressed: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst-2)', border: on ? accent : 'var(--obramowanie-pola)', pick: () => this.setState({ osf: on && c.v !== 'all' ? 'all' : c.v }) };
});
const osTiles = OS.map((o) => { const on = o === osSel; return { os: o, cnt: chorych(counts[o]), selected: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst)', sub: on ? 'rgba(255,255,255,.9)' : 'var(--tekst-pomocniczy)', border: on ? accent : 'var(--linia)', pick: () => this.setState({ osf: on ? 'all' : o }) }; });
const nf = st.nf || {};
const nfield = (k) => (e) => this.setState({ nf: Object.assign({}, nf, { [k]: e.target.value }), addErr: false });
const addOpen = !!st.adding;
const onAddSave = () => {
const v = { fn: (nf.fn || '').trim(), ln: (nf.ln || '').trim(), street: (nf.street || '').trim(), no: (nf.no || '').trim(), flat: (nf.flat || '').trim(), floor: (nf.floor || '').trim(), note: (nf.note || '').trim(), os: nf.os || (osSel !== 'all' ? osSel : OS[0]) };
if (!v.fn || !v.ln || !v.street || !v.no) { this.setState({ addErr: true }); return; }
v.id = 'n' + Date.now();
commit({ added: (db.added || []).concat([v]) });
this.setState({ adding: false, nf: {}, addErr: false, added: v.fn + ' ' + v.ln });
};
const field = (k) => (e) => this.setState({ form: Object.assign({}, form, { [k]: e.target.value }) });
const list = SICK.filter((s) => osSel === 'all' || homeOs(s.id) === osSel);
const people = list.map((s) => {
const o = homeOs(s.id);
const shown = !!revealed[s.id] || allOn;
const isAsking = asking === s.id;
const isEditing = editing === s.id;
const dest = s.street + ' ' + s.no + ', 43-100 Tychy';
const visits = SUNDAYS.slice(0, 1).map((iso) => { const w = plannedWhere(iso, s.id); return w ? { date: 'Zaplanowano: ' + fmtLong(iso), where: 'Osiedle ' + w + ' · szafarz: ' + whoOn(iso, w), foreign: w !== o, foreignLabel: 'spoza osiedla ' + o } : null; }).filter((x) => x);
const nearest = !!plannedWhere(SUNDAYS[0], s.id);
const planIso = nearest ? (SUNDAYS.find((iso) => !plannedWhere(iso, s.id)) || SUNDAYS[0]) : SUNDAYS[0];
return {
id: s.id, os: o, shown, hidden: !shown,
nameShown: s.fn + ' ' + s.ln, nameMasked: mask(s.fn + ' ' + s.ln),
address: s.street + ' ' + s.no + (s.flat ? '/' + s.flat : ''),
floorText: s.floor ? (s.floor === 'parter' ? 'parter' : 'piętro ' + s.floor) : 'piętro: brak danych',
note: s.note || '', hasNote: !!s.note,
mapUrl: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) + '&travelmode=driving',
mapAria: 'Nawiguj do: ' + s.street + ' ' + s.no + ', Tychy',
visits, hasVisits: visits.length > 0, noNearest: !nearest,
plan: () => goPlan(planIso, o),
isAsking, code: isAsking ? code : '', err: isAsking && err, inputId: 'kod-' + s.id,
onReveal: () => { SZ.zdarzenie('odkryte', s.id); this.setState({ revealed: Object.assign({}, revealed, { [s.id]: true }) }); },
onHide: () => { SZ.zdarzenie('ukryte', s.id); const r = Object.assign({}, revealed); delete r[s.id]; this.setState({ revealed: r }); },
onCode: (e) => this.setState({ code: e.target.value, err: false }),
onCancel: () => this.setState({ asking: null, code: '', err: false }),
isEditing, notEditing: !isEditing,
onEdit: () => this.setState({ editing: isEditing ? null : s.id, confirmDel: null, form: { fn: s.fn, ln: s.ln, street: s.street, no: s.no, flat: s.flat, floor: s.floor || '', note: s.note || '', os: o } }),
fid: 'f-' + s.id,
fFn: form.fn || '', fLn: form.ln || '', fStreet: form.street || '', fNo: form.no || '', fFlat: form.flat || '', fFloor: form.floor || '', fNote: form.note || '', fOs: form.os || o,
onFn: field('fn'), onLn: field('ln'), onStreet: field('street'), onNo: field('no'), onFlat: field('flat'), onFloor: field('floor'), onNote: field('note'), onFOs: field('os'),
canEditName: shown, cannotEditName: !shown,
osOptions: OS.map((x) => ({ v: x, label: 'Osiedle ' + x })),
onSave: (e) => {
if (e && e.preventDefault) e.preventDefault();
const ed = Object.assign({}, db.edits || {});
ed[s.id] = { fn: form.fn || s.fn, ln: form.ln || s.ln, street: form.street || s.street, no: form.no || s.no, flat: form.flat || '', floor: (form.floor || '').trim(), note: (form.note || '').trim() };
const so = Object.assign({}, db.sickOs); so[s.id] = form.os || o;
commit({ edits: ed, sickOs: so }); this.setState({ editing: null });
},
onCancelEdit: () => this.setState({ editing: null }),
isConfirm: confirmDel === s.id,
onDelete: () => this.setState({ confirmDel: confirmDel === s.id ? null : s.id, editing: null }),
onCancelDelete: () => this.setState({ confirmDel: null }),
onConfirmDelete: () => {
const np = {}; Object.keys(db.plan).forEach((iso) => { np[iso] = {}; OS.forEach((x) => { np[iso][x] = (db.plan[iso][x] || []).filter((id) => id !== s.id); }); });
commit({ removed: (db.removed || []).concat([s.id]), plan: np }); this.setState({ confirmDel: null });
}
};
});
const nextIso = SUNDAYS[0];
const nextRows = OS.map((o) => ({ os: o, who: whoOn(nextIso, o), cnt: chorych(plannedCount(nextIso, o)), go: () => goPlan(nextIso, o) }));
const maxC = Math.max.apply(null, OS.map((o) => counts[o]).concat([1]));
const bars = OS.map((o) => ({ os: o, count: String(counts[o]), w: Math.round(counts[o] / maxC * 100) + '%' }));
const askAll = asking === '__all';
return { isAdding: addOpen, notAdding: !addOpen, addErr: !!st.addErr, justAdded: !!st.added && !addOpen, justAddedText: 'Dodano chorego do listy. Możesz go teraz zaplanować w Plannerze.',
onAddOpen: () => this.setState({ adding: true, added: null, nf: { os: osSel !== 'all' ? osSel : OS[0] }, addErr: false }), onAddCancel: () => this.setState({ adding: false, nf: {}, addErr: false }), onAddSave,
nfFn: nf.fn || '', nfLn: nf.ln || '', nfStreet: nf.street || '', nfNo: nf.no || '', nfFlat: nf.flat || '', nfFloor: nf.floor || '', nfNote: nf.note || '', onNfFloor: nfield('floor'), onNfNote: nfield('note'), nfOs: nf.os || (osSel !== 'all' ? osSel : OS[0]),
onNfFn: nfield('fn'), onNfLn: nfield('ln'), onNfStreet: nfield('street'), onNfNo: nfield('no'), onNfFlat: nfield('flat'), onNfOs: nfield('os'),
nfOsOptions: OS.map((x) => ({ v: x, label: 'Osiedle ' + x })),
allLocked: !allOn, allUnlocked: allOn, namesState: allOn ? 'dane widoczne' : 'dane ukryte', askAll, codeAll: askAll ? code : '', errAll: askAll && err,
onRevealAll: () => { SZ.zdarzenie('odkryte'); this.setState({ all: true }); }, onHideAll: () => { SZ.zdarzenie('ukryte'); this.setState({ all: false, revealed: {} }); },
onCodeAll: (e) => this.setState({ code: e.target.value, err: false }), onCancelAll: () => this.setState({ asking: null, code: '', err: false }),
listCount: String(people.length),
accent, chips, osTiles, people, isEmpty: people.length === 0, nextDate: fmt(nextIso), nextName: (T.find((r) => r[0] === nextIso) || [])[1] || '', nextRows, bars, total: String(SICK.length) };
}
}
SZ.mount(Component);
