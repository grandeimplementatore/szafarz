# -*- coding: utf-8 -*-
# Generuje treść strony Ustawienia (oba układy: komputer i telefon) w views/Ustawienia.html.
# Użycie: python3 tools/ustawienia_widok.py  – po zmianie tego pliku; ręczne poprawki w części Ustawień zostałyby nadpisane.
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from css_tokeny import przetworz
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'views', '')
L = 'font-size: 12px; font-weight: 700; color: #3F3F3F'
INP = 'min-height: 44px; padding: 0 10px; border: 1px solid #BDBDBD; border-radius: 4px; font-family: inherit; font-size: 15px; color: #222222; width: 100%; box-sizing: border-box; background: #FFFFFF'
BTN = 'min-height: 44px; padding: 0 18px; border: 0; background: {{accent}}; color: #FFFFFF; font-family: inherit; font-size: 14px; font-weight: 900; cursor: pointer'
SMALL = 'min-height: 36px; min-width: 72px; padding: 0 12px; font-family: inherit; font-size: 13px; cursor: pointer'
EDIT = SMALL + '; border: 1px solid #9FB4C7; background: #FFFFFF; color: #003C60; font-weight: 700'
GHOST = SMALL + '; border: 1px solid #E3B5AE; background: #FFFFFF; color: #B3261E; font-weight: 700'
CANCEL = SMALL + '; border: 1px solid #BDBDBD; background: #FFFFFF; color: #333333; font-weight: 700'
DANGER = SMALL + '; border: 0; background: #B3261E; color: #FFFFFF; font-weight: 900'
SAVE = SMALL + '; border: 0; background: {{accent}}; color: #FFFFFF; font-weight: 900'
LI = 'display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 10px 0; border-bottom: 1px solid #EEEEEE'
EDITBOX = 'flex-basis: 100%; display: flex; flex-direction: column; gap: 10px; padding: 12px; background: #F3F6F9; border: 1px solid #D5DEE7'


def actions(it):
    return f'''<sc-if value="{{{{{it}.idle}}}}" hint-placeholder-val="{{{{ true }}}}"><span style="display: flex; gap: 6px"><button type="button" onClick="{{{{{it}.edit}}}}" style="{EDIT}">Zmień</button><button type="button" onClick="{{{{{it}.ask}}}}" style="{GHOST}">Usuń</button></span></sc-if>
<sc-if value="{{{{{it}.confirm}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="alertdialog" aria-label="Potwierdź usunięcie" style="flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; background: #FFF6F3; border: 1px solid #F1D6CE"><span style="flex: 1 1 220px; font-size: 14px; font-weight: 700; color: #8C3524">{{{{{it}.question}}}}</span><sc-if value="{{{{{it}.canYes}}}}" hint-placeholder-val="{{{{ true }}}}"><button type="button" onClick="{{{{{it}.yes}}}}" style="{DANGER}">Tak, usuń</button></sc-if><button type="button" onClick="{{{{{it}.no}}}}" style="{CANCEL}">Anuluj</button></div></sc-if>'''


def edit_buttons(it):
    return f'''<div style="display: flex; gap: 8px"><button type="button" onClick="{{{{{it}.save}}}}" style="{SAVE}">Zapisz</button><button type="button" onClick="{{{{{it}.cancelEdit}}}}" style="{CANCEL}">Anuluj</button></div>'''


def loglist(phone):
    if phone:
        return '''<ol aria-label="Wpisy logu" style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column">
<sc-for list="{{logi}}" as="l" hint-placeholder-count="4"><li style="padding: 10px 0; border-bottom: 1px solid #EEEEEE; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 12px; color: #5D5D5D">{{l.czas}} · IP {{l.ip}}</span><span style="font-size: 15px; font-weight: 900; color: #222222">{{l.opis}}</span><span style="font-size: 13px; color: #333333; overflow-wrap: anywhere">{{l.zmiana}}</span></li></sc-for>
</ol>'''
    cols = 'display: grid; grid-template-columns: 160px 220px minmax(0, 1fr) 120px'
    th = 'padding: 8px 10px; font-size: 12px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: #3F3F3F'
    td = 'padding: 8px 10px; font-size: 14px; overflow-wrap: anywhere'
    return f'''<div role="table" aria-label="Log zmian" style="max-height: 560px; overflow: auto; border: 1px solid #E5E5E5">
<div role="rowgroup" style="position: sticky; top: 0; background: #FFFFFF; border-bottom: 2px solid #333333"><div role="row" style="{cols}"><span role="columnheader" style="{th}">Czas</span><span role="columnheader" style="{th}">Czynność</span><span role="columnheader" style="{th}">Zmiana</span><span role="columnheader" style="{th}">IP</span></div></div>
<div role="rowgroup"><sc-for list="{{{{logi}}}}" as="l" hint-placeholder-count="5"><div role="row" class="log-wiersz" style="{cols}; border-bottom: 1px solid #EEEEEE"><span role="cell" style="{td}; white-space: nowrap; color: #444444">{{{{l.czas}}}}</span><span role="cell" style="{td}; font-weight: 700">{{{{l.opis}}}}</span><span role="cell" style="{td}">{{{{l.zmiana}}}}</span><span role="cell" style="{td}; color: #444444">{{{{l.ip}}}}</span></div></sc-for></div>
</div>'''


# „Doczytaj kolejne 20” pod listą: p = przedrostek wartości (szWiecej, szDoczytaj, szPokazano)
MORE = 'min-height: 44px; padding: 0 16px; border: 1px solid #BDBDBD; background: #FFFFFF; color: #333333; font-family: inherit; font-size: 14px; font-weight: 900; cursor: pointer'
def wiecej(p):
    return ('<sc-if value="{{' + p + 'Wiecej}}" hint-placeholder-val="{{ true }}"><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px">'
            '<button type="button" onClick="{{' + p + 'Doczytaj}}" style="' + MORE + '">Doczytaj kolejne 20</button>'
            '<span style="font-size: 13px; color: #555555">{{' + p + 'Pokazano}}</span></div></sc-if>')


def content(phone):
    h2 = "margin: 0; font-family: 'Fondamento', Georgia, serif; font-weight: 400; font-size: %s; color: {{accent}}" % ('22px' if phone else '26px')
    card = 'background: #FFFFFF; border: 1px solid #DDDDDD; padding: %s; display: flex; flex-direction: column; gap: %s; min-width: 0' % (('14px', '12px') if phone else ('20px', '14px'))
    span2 = '' if phone else '; grid-column: span 2'
    return (f'''<div style="display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; color: #555555"><span>Ustawienia są chronione hasłem. Wejście jest ważne przez 8 godzin.</span><a href="/ustawienia/wyjscie" style="font-weight: 700">Wyjdź z ustawień</a></div>
<sc-if value="{{{{loading}}}}" hint-placeholder-val="{{{{ false }}}}"><p style="margin: 0; font-size: 15px; color: #555555">Wczytywanie…</p></sc-if>
<sc-if value="{{{{msg}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="padding: 10px 12px; background: #EEF6F1; border: 1px solid #BFDCCB; font-size: 14px; font-weight: 700; color: #1F5E3A">{{{{msg}}}}</div></sc-if>
<sc-if value="{{{{err}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="alert" style="padding: 10px 12px; background: #FFF6F3; border: 1px solid #F1D6CE; font-size: 14px; font-weight: 700; color: #8C3524">{{{{err}}}}</div></sc-if>
<sc-if value="{{{{ready}}}}" hint-placeholder-val="{{{{ true }}}}">
<section aria-labelledby="h-pr" style="{card}">
<h2 id="h-pr" style="{h2}">Lista chorych</h2>
<label for="ust-ukryte" style="display: flex; align-items: flex-start; gap: 12px; cursor: pointer">
<input id="ust-ukryte" type="checkbox" checked="{{{{nazwUkryte}}}}" onChange="{{{{toggleUkryte}}}}" style="flex: none; width: 22px; height: 22px; margin: 2px 0 0; accent-color: {{{{accent}}}}; cursor: pointer">
<span style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 16px; font-weight: 900; color: #222222">Domyślnie ukrywaj nazwiska chorych</span>
<span style="font-size: 14px; line-height: 1.5; color: #444444">Włączone: na liście chorych i w Plannerze imiona i nazwiska są rozmyte, a odkrywa się je przyciskiem „Odkryj nazwiska”. Wyłączone: nazwiska widać od razu, a ukryć je można przyciskiem z okiem.</span>
<span style="font-size: 13px; font-weight: 700; color: #003C60">{{{{ukryteStan}}}}</span></span>
</label>
</section>
<section aria-labelledby="h-ret" style="{card}">
<h2 id="h-ret" style="{h2}">Przechowywanie danych</h2>
<label for="ust-retencja" style="display: flex; flex-direction: column; gap: 6px; {L}">Log zmian i historia zmian w harmonogramie są przechowywane przez
<sc-select id="ust-retencja" value="{{{{retencja}}}}" onChange="{{{{onRetencja}}}}" style="{INP}; max-width: 260px"><sc-for list="{{{{retOpcje}}}}" as="o" hint-placeholder-count="4"><sc-option value="{{{{o.v}}}}">{{{{o.label}}}}</sc-option></sc-for></sc-select></label>
<span style="font-size: 14px; line-height: 1.5; color: #444444">Starsze wpisy są usuwane automatycznie raz na dobę. Okres warto uzgodnić z proboszczem i inspektorem ochrony danych archidiecezji.</span>
</section>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax({'260px' if phone else '300px'}, 1fr)); gap: 20px; align-items: start">

<section aria-labelledby="h-sz" style="{card}">
<h2 id="h-sz" style="{h2}">Szafarze ({{{{szCount}}}})</h2>
<ul style="margin: 0; padding: 0; list-style: none">
<sc-for list="{{{{szafarze}}}}" as="s" hint-placeholder-count="4"><li style="{LI}"><span style="flex: 1 1 150px; display: flex; flex-direction: column"><span style="font-size: 16px; font-weight: 900; color: #222222">{{{{s.label}}}}</span><span style="font-size: 13px; color: #5D5D5D">{{{{s.info}}}}</span></span>
{actions('s')}
<sc-if value="{{{{s.editing}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="group" aria-label="Zmień dane szafarza" style="{EDITBOX}"><div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Nazwisko *<input id="{{{{s.eid}}}}-n" value="{{{{s.eNazw}}}}" onChange="{{{{s.onENazw}}}}" autoComplete="off" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Imię<input id="{{{{s.eid}}}}-i" value="{{{{s.eImie}}}}" onChange="{{{{s.onEImie}}}}" autoComplete="off" style="{INP}"></label></div>
{edit_buttons('s')}</div></sc-if></li></sc-for>
</ul>
{wiecej('sz')}
<div role="group" aria-label="Dodaj szafarza" style="display: flex; flex-direction: column; gap: 10px; padding: 14px; background: #F7F7F7">
<span style="font-size: 12px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: #3F3F3F">Dodaj szafarza</span>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Nazwisko *<input id="ust-sz-nazw" value="{{{{fNazw}}}}" onChange="{{{{onNazw}}}}" onKeyDown="{{{{keySz}}}}" autoComplete="off" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Imię<input id="ust-sz-imie" value="{{{{fImie}}}}" onChange="{{{{onImie}}}}" onKeyDown="{{{{keySz}}}}" autoComplete="off" style="{INP}"></label>
</div>
<button type="button" onClick="{{{{addSz}}}}" style="{BTN}">Dodaj szafarza</button>
</div>
</section>

<section aria-labelledby="h-os" style="{card}">
<h2 id="h-os" style="{h2}">Osiedla ({{{{osCount}}}})</h2>
<ul style="margin: 0; padding: 0; list-style: none">
<sc-for list="{{{{osiedla}}}}" as="o" hint-placeholder-count="4"><li style="{LI}"><span aria-hidden="true" style="flex: none; min-width: 44px; height: 36px; padding: 0 6px; box-sizing: border-box; background: #003C60; color: #FFFFFF; font-size: 15px; font-weight: 900; display: flex; align-items: center; justify-content: center">{{{{o.kod}}}}</span><span style="flex: 1 1 130px; display: flex; flex-direction: column"><span style="font-size: 16px; font-weight: 900; color: #222222">{{{{o.nazwa}}}}</span><span style="font-size: 13px; color: #5D5D5D">{{{{o.info}}}}</span></span>
{actions('o')}
<sc-if value="{{{{o.editing}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="group" aria-label="Zmień osiedle" style="{EDITBOX}"><div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Kod *<input id="{{{{o.eid}}}}-k" value="{{{{o.eKod}}}}" onChange="{{{{o.onEKod}}}}" maxLength="4" autoComplete="off" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Nazwa<input id="{{{{o.eid}}}}-n" value="{{{{o.eNazwa}}}}" onChange="{{{{o.onENazwa}}}}" autoComplete="off" style="{INP}"></label></div>
<span style="font-size: 12px; color: #555555">Zmiana kodu przenosi chorych, wizyty i przydziały na nowy kod.</span>
{edit_buttons('o')}</div></sc-if></li></sc-for>
</ul>
{wiecej('os')}
<div role="group" aria-label="Dodaj osiedle" style="display: flex; flex-direction: column; gap: 10px; padding: 14px; background: #F7F7F7">
<span style="font-size: 12px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: #3F3F3F">Dodaj osiedle</span>
<div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Kod *<input id="ust-os-kod" value="{{{{fKod}}}}" onChange="{{{{onKod}}}}" onKeyDown="{{{{keyOs}}}}" placeholder="np. P" maxLength="4" autoComplete="off" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Nazwa<input id="ust-os-nazwa" value="{{{{fONazwa}}}}" onChange="{{{{onONazwa}}}}" onKeyDown="{{{{keyOs}}}}" placeholder="np. Osiedle P" autoComplete="off" style="{INP}"></label>
</div>
<button type="button" onClick="{{{{addOs}}}}" style="{BTN}">Dodaj osiedle</button>
</div>
</section>
</div>

<section aria-labelledby="h-t" style="{card}">
<div style="display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px">
<h2 id="h-t" style="{h2}">Harmonogram wizyt ({{{{tCount}}}})</h2>
<sc-if value="{{{{hasPast}}}}" hint-placeholder-val="{{{{ true }}}}"><button type="button" onClick="{{{{togglePast}}}}" style="border: 0; background: transparent; color: {{{{accent}}}}; font-family: inherit; font-size: 14px; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 0">{{{{pastToggle}}}}</button></sc-if>
</div>
<div role="group" aria-label="Dodaj termin" style="display: flex; flex-direction: column; gap: 10px; padding: 14px; background: #F7F7F7">
<span style="font-size: 12px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: #3F3F3F">Dodaj termin</span>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Data *<input id="ust-t-data" type="date" value="{{{{fTData}}}}" onChange="{{{{onTData}}}}" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}{span2}">Nazwa dnia *<input id="ust-t-nazwa" value="{{{{fTNazwa}}}}" onChange="{{{{onTNazwa}}}}" onKeyDown="{{{{keyT}}}}" placeholder="np. II Niedziela Adwentu" autoComplete="off" style="{INP}"></label>
</div>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px">
<sc-for list="{{{{selects}}}}" as="x" hint-placeholder-count="4"><label style="display: flex; flex-direction: column; gap: 4px; {L}">Osiedle {{{{x.os}}}} *<sc-select id="{{{{x.id}}}}" value="{{{{x.value}}}}" onChange="{{{{x.onChange}}}}" style="{INP}"><sc-option value="">— wybierz —</sc-option><sc-for list="{{{{x.options}}}}" as="n" hint-placeholder-count="3"><sc-option value="{{{{n}}}}">{{{{n}}}}</sc-option></sc-for></sc-select></label></sc-for>
</div>
<button type="button" onClick="{{{{addT}}}}" style="{BTN}">Dodaj termin</button>
</div>
<sc-if value="{{{{noTerms}}}}" hint-placeholder-val="{{{{ false }}}}"><p style="margin: 0; padding: 14px; border: 1px dashed #C9C9C9; text-align: center; font-size: 14px; color: #555555">Brak nadchodzących terminów.</p></sc-if>
<ul style="margin: 0; padding: 0; list-style: none">
<sc-for list="{{{{terminy}}}}" as="t" hint-placeholder-count="5"><li style="{LI}; opacity: {{{{t.op}}}}"><span style="flex: 1 1 240px; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 16px; font-weight: 900; color: #222222">{{{{t.date}}}} <span style="font-weight: 400; color: #555555">· {{{{t.nazwa}}}}</span></span><span style="font-size: 13px; color: #333333">{{{{t.who}}}}</span></span>
{actions('t')}
<sc-if value="{{{{t.editing}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="group" aria-label="Zmień termin" style="{EDITBOX}">
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px">
<label style="display: flex; flex-direction: column; gap: 4px; {L}">Data *<input id="{{{{t.eid}}}}-d" type="date" value="{{{{t.eData}}}}" onChange="{{{{t.onEData}}}}" style="{INP}"></label>
<label style="display: flex; flex-direction: column; gap: 4px; {L}{span2}">Nazwa dnia *<input id="{{{{t.eid}}}}-n" value="{{{{t.eNazwa}}}}" onChange="{{{{t.onENazwa}}}}" autoComplete="off" style="{INP}"></label>
</div>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px">
<sc-for list="{{{{t.eSelects}}}}" as="x" hint-placeholder-count="4"><label style="display: flex; flex-direction: column; gap: 4px; {L}">Osiedle {{{{x.os}}}} *<sc-select id="{{{{x.id}}}}" value="{{{{x.value}}}}" onChange="{{{{x.onChange}}}}" style="{INP}"><sc-option value="">— wybierz —</sc-option><sc-for list="{{{{x.options}}}}" as="n" hint-placeholder-count="3"><sc-option value="{{{{n}}}}">{{{{n}}}}</sc-option></sc-for></sc-select></label></sc-for>
</div>
<span style="font-size: 12px; color: #555555">Zmiana szafarza zapisuje się w historii zmian harmonogramu.</span>
{edit_buttons('t')}</div></sc-if></li></sc-for>
</ul>
{wiecej('t')}
</section>

<section aria-labelledby="h-log" style="{card}">
<h2 id="h-log" style="{h2}">Log zmian</h2>
<p style="margin: 0; font-size: 14px; color: #444444">Każdy zapis danych w aplikacji oraz odkrycie i ukrycie nazwisk chorych. Tylko do odczytu. {{{{logiInfo}}}}</p>
<sc-if value="{{{{logiErr}}}}" hint-placeholder-val="{{{{ false }}}}"><div role="alert" style="padding: 10px 12px; background: #FFF6F3; border: 1px solid #F1D6CE; font-size: 14px; font-weight: 700; color: #8C3524">{{{{logiErr}}}}</div></sc-if>
{{LOGLIST}}
<sc-if value="{{{{logiLoading}}}}" hint-placeholder-val="{{{{ false }}}}"><p style="margin: 0; font-size: 14px; color: #555555">Wczytywanie…</p></sc-if>
{wiecej('logi')}
</section>
</sc-if>
</div>''').replace('{LOGLIST}', loglist(phone))


START = '<div style="display: flex; flex-direction: column; gap: 20px">'
p = R + 'Ustawienia.html'
s = open(p, encoding='utf-8').read()
for uklad, phone, end in [('komputer', False, '\n</div>\n</main>'), ('telefon', True, '\n</div>\n</div>\n</template>')]:
    t0 = s.index('<template id="tpl-' + uklad + '">')
    a = s.index(START, t0)
    b = s.index(end, a)
    s = s[:a] + przetworz(content(phone)) + s[b:]
open(p, 'w', encoding='utf-8').write(s)
print('ok')
