/* Szafarz 3.0 – strona „Obrzęd”: logika wspólna dla układu na komputer i na telefon (szablony w views/Obrzed.html). */
'use strict';
class Component extends DCLogic {
renderVals() { return Object.assign({}, this._rv0(), { lit: SZ_LITURGIA() }); }
_rv0() {
const accent = this.props.accent ?? 'var(--kolor-marki)';
const RITES = SZ.ref.obrzedy;
const st = this.state || {};
const cur = st.rite || 'zwykly';
const big = !!st.big;
const WHO = { S: 'Szafarz', W: 'Wszyscy', Ch: 'Chory', P: 'Przyjmujący Komunię' };
const blk = (b) => ({ isR: b.t === 'r', isAlt: b.t === 'alt', isRef: b.t === 'ref', isLine: b.t === 'l', text: b.x || '', who: WHO[b.w] || '', hasWho: !!WHO[b.w], whoColor: b.w === 'S' ? accent : 'var(--kolor-akcent)', size: big ? '22px' : (SZ.uklad === 'telefon' ? '17px' : '18px') });
const r = RITES.find((x) => x.id === cur) || RITES[0];
const tabs = RITES.map((x) => {
const on = x.id === cur;
return { label: SZ.uklad === 'telefon' ? x.short : x.tab, selected: on ? 'true' : 'false', bg: on ? accent : 'var(--tlo-karty)', fg: on ? 'var(--tlo-karty)' : 'var(--tekst-2)', border: on ? accent : 'var(--obramowanie-pola)', pick: () => this.setState({ rite: x.id }) };
});
const steps = r.steps.map((s, i) => ({ n: String(i + 1), section: s.sec, title: s.title, blocks: s.b.map(blk) }));
return {
accent,
tabs,
steps,
intro: r.intro,
hasIntro: !!r.intro,
riteTitle: r.title,
bigPressed: big ? 'true' : 'false',
bigBg: big ? 'var(--tlo-karty)' : 'transparent',
bigFg: big ? accent : 'var(--tlo-karty)',
toggleBig: () => this.setState({ big: !big })
};
}
}
SZ.mount(Component);
