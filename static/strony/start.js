/* Szafarz 3.0 – strona „Strona główna”: logika wspólna dla układu na komputer i na telefon (szablony w views/Main.html). */
'use strict';
class Component extends DCLogic {
renderVals() { return Object.assign({}, this._rv0(), { lit: SZ_LITURGIA() }); }
_rv0() {
const accent = this.props.accent ?? 'var(--kolor-marki)';
const open = !!(this.state && this.state.menu);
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
const nextIso = S.SUNDAYS[0];
const nextHead = { date: nextIso ? S.fmtLong(nextIso) : '', name: ((SZ.ref.harmonogram.find((r) => r[0] === nextIso) || [])[1] || '') };
const visitRows = S.OS.map((o, k) => { const n = S.plannedCount(nextIso, o); const f = S.db.plan[nextIso][o].filter((id) => S.homeOs(id) !== o).length; return { os: o, who: S.whoOn(nextIso, o), cnt: S.chorych(n), sub: 'Osiedle ' + o + ' · ' + S.chorych(n) + (f ? ' (w tym ' + f + ' spoza)' : ''), border: k < 3 ? '1px solid #E5E5E5' : '0', changed: !!((S.db.overrides || {})[nextIso] && S.db.overrides[nextIso][o]), go: () => S.goPlan(nextIso, o) }; });
return { accent, nextHead, visitRows, isMenu: open, menuOpen: open ? 'true' : 'false', openMenu: () => this.setState({ menu: true }), closeMenu: () => this.setState({ menu: false }) };
}
}
SZ.mount(Component);
