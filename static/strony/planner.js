/* Szafarz 3.0 – strona „Planner”: logika wspólna dla układu na komputer i na telefon (szablony w views/Planner.html). */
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

const unlocked = st.unlocked === undefined ? !SZ.nazwiskaUkryte : !!st.unlocked;   // domyślnie wg ustawienia z „Ustawień”
const asking = !!st.asking;
const code = st.code || '';
const err = !!st.err;
const focus = db.focus && SUNDAYS.indexOf(db.focus.iso) >= 0 ? db.focus : null;
const selIso = st.iso || (focus ? focus.iso : SUNDAYS[0]);
const selOs = (st.os && OS.indexOf(st.os) >= 0) ? st.os : (focus && OS.indexOf(focus.os) >= 0 ? focus.os : OS[0]);
const showOthers = !!st.others;
const plan = db.plan[selIso];
const byId = (id) => SICK.find((s) => s.id === id);
const mask = (s) => s.split(' ').map((w) => 'X' + 'x'.repeat(Math.max(2, w.length - 1))).join(' ');
const setPlan = (iso, o, ids) => { const np = Object.assign({}, db.plan); np[iso] = Object.assign({}, np[iso]); np[iso][o] = ids; commit({ plan: np, focus: { iso, os: o } }); };
const person = (s) => { const h = homeOs(s.id); const own = h === selOs; return { id: s.id, shown: unlocked, hidden: !unlocked, nameShown: s.fn + ' ' + s.ln, nameMasked: mask(s.fn + ' ' + s.ln), address: s.street + ' ' + s.no + (s.flat ? '/' + s.flat : ''), home: h, badgeBg: own ? 'var(--kolor-akcent)' : '#FFF1DC', badgeFg: own ? 'var(--tlo-karty)' : '#8A4B00' }; };

const dates = SUNDAYS.map((iso, k) => {
const on = iso === selIso;
const total = OS.reduce((a, o) => a + plannedCount(iso, o), 0);
return { label: fmtLong(iso), sub: k === 0 ? 'najbliższa niedziela' : 'kolejna niedziela', total: total ? 'zaplanowano: ' + total : 'nic nie zaplanowano', selected: on ? 'true' : 'false', bg: on ? 'var(--kolor-akcent)' : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst)', sub2: on ? 'rgba(255,255,255,.85)' : 'var(--tekst-pomocniczy)', border: on ? 'var(--kolor-akcent)' : 'var(--obramowanie-pola)', pick: () => this.setState({ iso, others: false }) };
});

const osCards = OS.map((o) => {
const on = o === selOs;
const ids = plan[o];
const foreign = ids.filter((id) => homeOs(id) !== o).length;
return { os: o, who: whoOn(selIso, o), cnt: chorych(ids.length), foreign: foreign ? 'w tym ' + foreign + ' spoza' : '', selected: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst)', sub: on ? 'rgba(255,255,255,.9)' : 'var(--tekst-pomocniczy)', border: on ? accent : 'var(--linia)', pick: () => this.setState({ os: o, others: false }) };
});

const ids = plan[selOs];
const planned = ids.map((id) => { const s = byId(id); const h = homeOs(id); return Object.assign(person(s), { foreign: h !== selOs, foreignLabel: 'Spoza osiedla – na co dzień os. ' + h, remove: () => setPlan(selIso, selOs, ids.filter((x) => x !== id)) }); });
const own = SICK.filter((s) => homeOs(s.id) === selOs && !plannedWhere(selIso, s.id)).map((s) => Object.assign(person(s), { add: () => setPlan(selIso, selOs, ids.concat([s.id])) }));
const ownElsewhere = SICK.filter((s) => homeOs(s.id) === selOs && plannedWhere(selIso, s.id) && plannedWhere(selIso, s.id) !== selOs).map((s) => { const w = plannedWhere(selIso, s.id); return Object.assign(person(s), { where: 'Zaplanowany na os. ' + w + ' (' + whoOn(selIso, w) + ')', move: () => { const np = Object.assign({}, db.plan); np[selIso] = Object.assign({}, np[selIso]); np[selIso][w] = np[selIso][w].filter((x) => x !== s.id); np[selIso][selOs] = ids.concat([s.id]); commit({ plan: np, focus: { iso: selIso, os: selOs } }); } }); });
const others = SICK.filter((s) => homeOs(s.id) !== selOs && !plannedWhere(selIso, s.id)).map((s) => Object.assign(person(s), { add: () => setPlan(selIso, selOs, ids.concat([s.id])) }));

return {
accent,
unlocked, locked: !unlocked, asking, code, err,
onUnlock: () => { SZ.zdarzenie('odkryte'); this.setState({ unlocked: true }); },
onLock: () => { SZ.zdarzenie('ukryte'); this.setState({ unlocked: false }); },
onCode: (e) => this.setState({ code: e.target.value, err: false }),
onCancelCode: () => this.setState({ asking: false, code: '', err: false }),
dates,
osCards,
selOs,
selWho: whoOn(selIso, selOs),
selDate: fmtLong(selIso),
selCount: String(ids.length),
planned, hasPlanned: planned.length > 0, noPlanned: planned.length === 0,
own, hasOwn: own.length > 0, ownTitle: 'Chorzy z osiedla ' + selOs + ' (' + own.length + ')',
addAllOwn: () => setPlan(selIso, selOs, ids.concat(own.map((p) => p.id))),
ownDone: own.length === 0 && ownElsewhere.length === 0,
ownElsewhere, hasOwnElsewhere: ownElsewhere.length > 0,
others, hasOthers: others.length > 0, noOthers: others.length === 0, othersOpen: showOthers, othersLabel: (showOthers ? 'Ukryj niezaplanowanych z innych osiedli' : 'Pokaż niezaplanowanych z innych osiedli') + ' (' + others.length + ')',
toggleOthers: () => this.setState({ others: !showOthers })
};

}
}
SZ.mount(Component);
