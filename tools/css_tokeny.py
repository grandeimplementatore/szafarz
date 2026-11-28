# -*- coding: utf-8 -*-
# Zamiana styli w szablonach na tokeny i klasy ze static/style.css (kolory → var(--…), małe czcionki → --fs-xs/--fs-s,
# najczęstsze zestawy deklaracji → klasy). Używane przez generator widoku Ustawień; można też uruchomić na nowym szablonie.
import re, collections
KOLORY = {
 '#BD4F38': 'var(--kolor-marki)', '#A9442F': 'var(--kolor-marki-ciemny)', '#9A3E2B': 'var(--kolor-marki-ciemniejszy)',
 '#003C60': 'var(--kolor-akcent)', '#E8EEF3': 'var(--kolor-akcent-jasny)',
 '#1A1A1A': 'var(--tekst-mocny)', '#222222': 'var(--tekst)', '#333333': 'var(--tekst-2)', '#3F3F3F': 'var(--tekst-3)', '#444444': 'var(--tekst-3)',
 '#5D5D5D': 'var(--tekst-pomocniczy)', '#555555': 'var(--tekst-pomocniczy)', '#666666': 'var(--tekst-pomocniczy)', '#767676': 'var(--tekst-pomocniczy)',
 '#FFFFFF': 'var(--tlo-karty)', '#F0F0F0': 'var(--tlo)', '#F7F7F7': 'var(--tlo-jasne)', '#F5F5F5': 'var(--tlo-jasne)', '#FAFAFA': 'var(--tlo-jasne)', '#F2F2F2': 'var(--tlo)',
 '#DDDDDD': 'var(--linia)', '#EEEEEE': 'var(--linia-jasna)', '#E5E5E5': 'var(--linia-srednia)',
 '#B3261E': 'var(--blad)', '#8C3524': 'var(--blad-tekst)', '#FFF6F3': 'var(--blad-tlo)', '#F1D6CE': 'var(--blad-linia)',
 '#2E7D4F': 'var(--sukces)', '#1F5E3A': 'var(--sukces-tekst)', '#EEF6F1': 'var(--sukces-tlo)', '#BFDCCB': 'var(--sukces-linia)',
}
OBRAMOWANIA = {'#BDBDBD': 'var(--obramowanie-pola)', '#C9C9C9': 'var(--obramowanie-pola)', '#999999': 'var(--obramowanie-pola)',
               '#9FB4C7': 'var(--obramowanie-akcent)', '#E3B5AE': 'var(--obramowanie-blad)'}
# kolor biały tekstu na ciemnym tle – czytelniej jako osobny token
def kolor(prop, hexv):
    H = hexv.upper()
    if prop.startswith(('border', 'outline')) and H in OBRAMOWANIA: return OBRAMOWANIA[H]
    if H == '#FFFFFF' and prop in ('color', 'fill', 'stroke'): return 'var(--tekst-na-ciemnym)'
    if H in KOLORY: return KOLORY[H]
    if H in OBRAMOWANIA: return OBRAMOWANIA[H]
    return hexv
FS = {'11px': 'var(--fs-xs)', '12px': 'var(--fs-xs)', '13px': 'var(--fs-xs)', '14px': 'var(--fs-s)', '16px': 'var(--fs-m)', '18px': 'var(--fs-l)', '22px': 'var(--fs-xl)', '28px': 'var(--fs-2xl)'}
GLOWNY = ('var(--tekst)', 'var(--tekst-2)', 'var(--tekst-mocny)')

def deklaracje(style):
    out = []
    for d in style.split(';'):
        d = d.strip()
        if not d: continue
        if ':' not in d or '{{' in d.split(':', 1)[0]: out.append(d); continue
        p, v = d.split(':', 1); p = p.strip(); v = v.strip()
        v = re.sub(r'#[0-9A-Fa-f]{6}\b', lambda m: kolor(p, m.group(0)), v)
        out.append([p, v])
    # czcionka: 11–13 px → 13 px (etykiety); tekst w kolorze treści 13 px → 14 px; reszta wg skali
    props = {x[0]: x[1] for x in out if isinstance(x, list)}
    for x in out:
        if isinstance(x, list) and x[0] == 'font-size' and x[1] in FS:
            if x[1] == '13px' and props.get('color') in GLOWNY and props.get('text-transform') != 'uppercase': x[1] = 'var(--fs-s)'
            else: x[1] = FS[x[1]]
    return '; '.join(x if isinstance(x, str) else x[0] + ': ' + x[1] for x in out)

# Najczęstsze style (już po tokenizacji) → klasy
KLASY = {
 'display: flex; flex-direction: column; gap: 4px': 'kolumna-4',
 'display: flex; flex-direction: column; gap: 2px': 'kolumna-2',
 'display: flex; flex-direction: column; gap: 3px': 'kolumna-3',
 'display: flex; flex-direction: column': 'kolumna',
 'display: flex; gap: 8px': 'wiersz-8',
 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px': 'siatka-2',
 'flex: none': 'bez-rozciagania',
 'font-weight: 700': 'pogrubione',
 'opacity: .85': 'przygaszone',
 'font-size: var(--fs-xs); font-weight: 700; color: var(--tekst-3)': 'etykieta-tekst',
 'display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-xs); font-weight: 700; color: var(--tekst-3)': 'etykieta',
 'font-size: var(--fs-xs); font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tekst-3)': 'naglowek-sekcji',
 'font-size: var(--fs-xs); color: var(--tekst-pomocniczy)': 'tekst-pomocniczy',
 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)': 'sr-only',
 'min-height: 44px; padding: 0 10px; border: 1px solid var(--obramowanie-pola); border-radius: 4px; font-family: inherit; font-size: 15px; color: var(--tekst); width: 100%; box-sizing: border-box; background: var(--tlo-karty)': 'pole',
 'min-height: 44px; padding: 0 10px; border: 1px solid var(--obramowanie-pola); border-radius: 4px; font-family: inherit; font-size: 15px; color: var(--tekst); width: 100%; box-sizing: border-box': 'pole',
 'min-height: 42px; padding: 0 10px; border: 1px solid var(--obramowanie-pola); border-radius: 4px; font-family: inherit; font-size: 15px; color: var(--tekst); width: 100%; box-sizing: border-box': 'pole',
 'min-height: 36px; min-width: 72px; padding: 0 12px; font-family: inherit; font-size: var(--fs-xs); cursor: pointer; border: 1px solid var(--obramowanie-pola); background: var(--tlo-karty); color: var(--tekst-2); font-weight: 700': 'przycisk-maly',
 'display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 44px; padding: 8px 10px; border-radius: 6px; color: var(--tekst-na-ciemnym); text-decoration: none; font-size: var(--fs-xs); font-weight: 700': 'nav-link',
 'font-size: var(--fs-m); font-weight: 900; color: var(--tekst)': 'tytul-karty',
 'font-size: var(--fs-s); font-weight: 700; color: var(--tekst)': 'tytul-pozycji',
 'flex: none; width: 40px; height: 40px; border-radius: 50%; background: var(--kolor-akcent-jasny); color: var(--kolor-akcent); display: flex; align-items: center; justify-content: center': 'awatar',
 "background: var(--tlo); font-family: 'Lato', system-ui, sans-serif; color: var(--tekst-2); min-height: 100vh": 'strona',
 'background: var(--kolor-marki-ciemny); color: var(--tekst-na-ciemnym); font-size: var(--fs-xs)': 'pasek-gorny',
 'max-width: 1200px; margin: 0 auto; padding: 8px 20px; box-sizing: border-box; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 20px': 'pasek-gorny-wnetrze',
 'max-width: 1200px; margin: 0 auto; padding: 16px 20px; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px': 'naglowek-wnetrze',
 'flex: 1 1 auto; display: flex; align-items: center; gap: 14px; color: var(--tekst-na-ciemnym); text-decoration: none': 'marka',
 "font-family: 'Fondamento', Georgia, serif; font-size: clamp(16px, 1.5vw, 20px); line-height: 1.15; white-space: nowrap": 'marka-tytul',
}
stat = collections.Counter()
def tag_fix(m):
    tag = m.group(0)
    sm = re.search(r' style="([^"]*)"', tag)
    if not sm: return tag
    st = deklaracje(sm.group(1).rstrip('; ').strip())
    kl = KLASY.get(st) if '{{' not in st else None
    if kl:
        stat['klasa'] += 1
        tag = tag[:sm.start()] + tag[sm.end():]
        cm = re.search(r' class="([^"]*)"', tag)
        if cm: tag = tag[:cm.start()] + ' class="' + cm.group(1) + ' ' + kl + '"' + tag[cm.end():]
        else: tag = re.sub(r'^<([A-Za-z0-9-]+)', lambda x: '<' + x.group(1) + ' class="' + kl + '"', tag, count=1)
        return tag
    stat['styl'] += 1
    return tag[:sm.start()] + ' style="' + st + '"' + tag[sm.end():]


def przetworz(html):
    """Zwraca HTML ze stylami zamienionymi na tokeny i klasy."""
    return re.sub(r'<[A-Za-z][^<>]*\bstyle="[^"]*"[^<>]*>', tag_fix, html)
