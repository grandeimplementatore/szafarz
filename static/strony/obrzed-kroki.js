/* Szafarz 3.0 – strona „Obrzęd krok po kroku”: logika wspólna dla układu na komputer i na telefon (szablony w views/ObrzedKroki.html). */
'use strict';
class Component extends DCLogic {
renderVals() {
const accent = this.props.accent ?? 'var(--kolor-marki)';
const RITES = SZ.ref.obrzedy;
const st = this.state || {};
const riteId = st.rite || null;
const i = st.step || 0;
const done = !!st.done;
const big = !!st.big;
const WHO = { S: 'Szafarz', W: 'Wszyscy', Ch: 'Chory', P: 'Przyjmujący Komunię' };
const blk = (b) => ({ isR: b.t === 'r', isAlt: b.t === 'alt', isRef: b.t === 'ref', isLine: b.t === 'l', text: b.x || '', who: WHO[b.w] || '', hasWho: !!WHO[b.w], whoColor: b.w === 'S' ? accent : 'var(--kolor-akcent)', size: big ? '25px' : '20px' });
const r = RITES.find((x) => x.id === riteId) || null;
const n = r ? r.steps.length : 0;
const go = (k) => this.setState({ step: Math.max(0, Math.min(n - 1, k)) });
const riteCards = RITES.map((x) => ({ title: x.tab, intro: x.intro || x.title, count: x.steps.length + ' kroków', pick: () => this.setState({ rite: x.id, step: 0, done: false }) }));
let cur = { section: '', title: '', blocks: [] };
let segs = [];
if (r) {
const s = r.steps[i];
cur = { section: s.sec, title: s.title, blocks: s.b.map(blk) };
segs = r.steps.map((x, k) => ({ aria: 'Krok ' + (k + 1) + ': ' + x.title, current: k === i ? 'step' : 'false', bg: k <= i ? accent : 'var(--linia)', h: k === i ? '10px' : '6px', pick: () => go(k) }));
}
const last = i >= n - 1;
return {
accent,
headTitle: r ? r.tab : 'Obrzęd Komunii',
isStart: !r,
isStep: !!r && !done,
isDone: !!r && done,
riteCards,
cur,
segs,
stepNo: String(i + 1),
stepTotal: String(n),
nextTitle: r ? (last ? 'zakończenie obrzędu' : r.steps[i + 1].title) : '',
backLabel: i === 0 ? 'Zmień obrzęd' : 'Wstecz',
nextLabel: last ? 'Zakończ' : 'Dalej',
isLast: !!r && last,
notLast: !(!!r && last),
goBack: () => (i === 0 ? this.setState({ rite: null, step: 0 }) : go(i - 1)),
goNext: () => (last ? this.setState({ done: true }) : go(i + 1)),
doneText: r ? 'Ukończono: ' + r.tab.toLowerCase() + '. Niech Pan wynagrodzi Twoją posługę.' : '',
restart: () => this.setState({ rite: null, step: 0, done: false }),
again: () => this.setState({ step: 0, done: false }),
bigPressed: big ? 'true' : 'false',
bigBg: big ? 'var(--tlo-karty)' : 'transparent',
bigFg: big ? accent : 'var(--tlo-karty)',
toggleBig: () => this.setState({ big: !big })
};
}
}
SZ.mount(Component);
