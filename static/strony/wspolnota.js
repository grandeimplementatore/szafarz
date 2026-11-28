/* Szafarz 3.0 – strona „Wspolnota”: logika wspólna dla układu na komputer i na telefon (szablony w views/Wspolnota.html). */
'use strict';
class Component extends DCLogic {
renderVals() { return Object.assign({}, this._rv0(), { lit: SZ_LITURGIA() }); }
_rv0() {
return { accent: this.props.accent ?? 'var(--kolor-marki)' };
}
}
SZ.mount(Component);
