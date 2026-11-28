# Szafarz 3.0

Aplikacja Wspólnoty Szafarzy Nadzwyczajnych Komunii Świętej – Parafia bł. Karoliny Kózkówny w Tychach.

Strony: Strona główna, Harmonogram, Planner wizyt, Nasi Chorzy, Obrzęd Komunii Świętej (także krok po kroku), Nasza Wspólnota, Ustawienia. Każda strona ma jeden adres i dwa układy – na komputer i na telefon – przełączane na żywo zależnie od szerokości okna (granica: 900 px).

## Dostęp

- **Hasło wspólnoty** (`COMMUNITY_ENTRY`) chroni całą aplikację: strony, dane chorych, harmonogram i wszystkie zapisy. Po jednym zalogowaniu urządzenie dostaje ciasteczko ważne 400 dni, odnawiane przy korzystaniu – na swoim telefonie szafarz loguje się praktycznie raz. „Wyloguj z tego urządzenia” jest w stopce strony głównej; usuwa ciasteczko i kopię danych z urządzenia. **Zmiana hasła wylogowuje wszystkie urządzenia.** Bez ustawionej zmiennej aplikacja jest niedostępna.
- **Hasło Ustawień** (`SETTING_ENTRY`) – dodatkowo dla strony Ustawienia; wejście ważne 8 godzin, „Wyjdź z ustawień” kończy je od razu.
- Po 10 błędnych hasłach z jednego adresu – 15 minut blokady. Ciasteczka: `HttpOnly`, `SameSite=Lax`, `Secure`, podpisane HMAC z kluczem wyprowadzonym z hasła.
- Rozmycie nazwisk chorych to tylko ochrona przed podglądaniem ekranu (np. w tramwaju): przycisk „Odkryj nazwiska” / oko odkrywa je od razu, bez kodu. Domyślny stan ustawia się w Ustawieniach.

## Gdzie są dane

**Baza PostgreSQL** – tylko dane, które się zmieniają:

| Tabela | Zawartość |
|---|---|
| `sz_terminy`, `sz_przydzialy` | harmonogram wizyt: terminy i szafarz każdego osiedla (planowy i aktualny po zamianie) |
| `sz_zmiany_szafarzy` | historia zmian harmonogramu (kto, na kogo, kiedy) – zapisuje ją serwer |
| `sz_szafarze` | lista szafarzy |
| `sz_osiedla` | lista osiedli |
| `sz_chorzy` | chorzy z atrybutami (adres, piętro, uwagi, osiedle); identyfikator (UUID) nadaje baza |
| `sz_wizyty` | zaplanowane wizyty |
| `sz_atrybuty` | ustawienia aplikacji: `nazwiska_ukryte`, `retencja_miesiecy` (okres przechowywania logu i historii) oraz `wersja_schematu` |
| `sz_logs` | log interakcji: każdy zapis do bazy oraz odkrycie/ukrycie nazwisk – opis czynności (`opis`), co zmieniono na jaką wartość (`zmiana`), czas (`czas`), IP (`adres_ip`) |

**Kod** – stałe treści: `static/tresci.js` (opis wspólnoty, spotkania, opiekun, dane kancelarii, uwagi do harmonogramu, teksty obrzędów), kalendarz liturgiczny `static/liturgia.js` oraz interfejs w `views/` i `static/strony/`.

**API** – „Słowo na dziś” serwer pobiera ze strony Archidiecezji Katowickiej (`/api/slowo`, krótko w pamięci). Strona pokazuje się od razu, a czytania dochodzą, gdy przyjdą; gdy źródło nie odpowiada – data, dzień liturgiczny i link.

**Okres przechowywania**: log interakcji i historia zmian harmonogramu są usuwane po 12 miesiącach (zmiana w Ustawieniach: 6/12/24/36). Sprzątanie działa przy każdym wdrożeniu, przy starcie serwera i raz na dobę. Okres warto uzgodnić z proboszczem i inspektorem ochrony danych archidiecezji – dane o chorych przyjmujących Komunię w domu wymagają szczególnej ochrony (Dekret ogólny KEP z 13.03.2018).

## Zapis danych i praca kilku osób naraz

Strony zapisują zmiany pojedynczymi operacjami REST (jedna operacja = jeden rekord) – `static/sync.js` porównuje dane na stronie z ostatnim stanem potwierdzonym przez serwer i wysyła kolejne operacje:

| Operacja | Zapytanie | Konflikt |
|---|---|---|
| dodanie chorego | `POST /api/chorzy` → `{ id, wersja }` | – (id nadaje baza) |
| zmiana chorego | `PUT /api/chorzy/:id` z `wersja` | 409, gdy ktoś zmienił tego chorego w międzyczasie |
| usunięcie chorego | `DELETE /api/chorzy/:id` (razem z wizytami) | – (ponowne usunięcie → 200) |
| wizyta | `PUT /api/wizyty/:data/:id` `{ osiedle }`, `DELETE /api/wizyty/:data/:id` | 404, gdy chorego już nie ma |
| zamiana szafarza | `PUT /api/przydzialy/:data/:osiedle` `{ szafarz, poprzedni }` (pusty `szafarz` = powrót do harmonogramu) | 409, gdy `poprzedni` nie zgadza się z bazą |
| odczyt | `GET /api/stan` → harmonogram, chorzy z wersjami, wizyty, zamiany, historia, skrót stanu | |

Dwie osoby pracujące równocześnie nie przeszkadzają sobie; konflikt pojawia się tylko przy zmianie tego samego chorego lub tego samego przydziału – wtedy strona pokazuje komunikat i wczytuje aktualne dane bez przeładowania. Cudze zmiany pojawiają się same (co minutę i po powrocie do karty). Stan zapisu widać na dole ekranu („Zapisywanie…”, „Zapisano”); błąd zostaje na ekranie z przyciskiem „Spróbuj ponownie”, a bez zasięgu zmiana zapisze się sama po powrocie połączenia.

Ustawienia: `GET /api/ustawienia`, `PUT /api/ustawienia/atrybuty/{nazwiska_ukryte|retencja_miesiecy}`, `POST /api/ustawienia/{szafarze|osiedla|terminy}`, `PUT` i `DELETE` na `/api/ustawienia/szafarze/:id`, `/osiedla/:kod`, `/terminy/:data`, `GET /api/ustawienia/logi?przed=<id>`. Zdarzenia nazwisk: `POST /api/zdarzenie`.

Każdy zapis wymaga nagłówka `X-Requested-With: szafarz` i tej samej domeny (`Origin`); limit 300 zapisów na 10 minut z jednego adresu.

## Praca bez zasięgu

Service worker (`static/sw.js`) trzyma na urządzeniu kopię stron, skryptów, czcionek i ostatnich danych. Bez połączenia aplikacja działa z tej kopii (z paskiem „Brak połączenia – wyświetlam dane zapisane na tym urządzeniu (data)”). Kopia powstaje tylko po zalogowaniu; Ustawienia i logowanie nie są zapisywane. Wylogowanie usuwa kopię.

## Bezpieczeństwo

- `Content-Security-Policy`: skrypty, czcionki i połączenia tylko z serwera aplikacji (`script-src 'self'`, bez skryptów w treści stron), bez ramek; do tego HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- Czcionki Lato i Fondamento są na serwerze aplikacji (`static/fonts`, licencja SIL OFL) – przeglądarka nie łączy się z Google.
- IP (limity, log): na Heroku ostatni wpis `X-Forwarded-For`, który dopisuje router i którego nie da się podrobić; lokalnie adres połączenia.
- Wszystkie zapytania SQL są parametryzowane; zapisy w transakcjach z blokadą doradczą.

## Wygląd (CSS)

`static/style.css`: czcionki, tokeny (kolory marki, tekstu, teł i linii, skala czcionek `--fs-*`, odstępy `--od-*`) oraz klasy komponentów (`.pole`, `.etykieta`, `.przycisk`, `.przycisk-maly`, `.naglowek-sekcji`, `.awatar`, `.nav-link`, …). W szablonach kolory i małe czcionki są zawsze tokenami `var(--…)`. Najmniejszy tekst ma 13 px (etykiety pomocnicze), obramowania pól mają kontrast ≥ 3:1, a fokus – wyraźną obwódkę 3 px. `tools/css_tokeny.py` zamienia style nowego szablonu na tokeny i klasy.

## Operacje na bazie przy wdrożeniu

`Procfile` ma fazę `release: node db/deploy.js` – Heroku wykonuje ją przy każdym wdrożeniu, zanim uruchomi nową wersję. Skrypt w jednej transakcji:

1. wykonuje brakujące migracje z `db/migracje/` (numer ostatniej jest w `sz_atrybuty.wersja_schematu`; baza sprzed wersjonowania przechodzi wszystkie – są idempotentne),
2. w pustej bazie wczytuje dane startowe – osiedla, szafarzy i harmonogram 15.11.2026–9.05.2027 (`db/dane-startowe.sql`),
3. usuwa tabele, których aplikacja już nie używa (poprzednie wersje),
4. usuwa wpisy logu i historii starsze niż okres przechowywania.

Przy błędzie transakcja jest wycofywana, baza zostaje bez zmian, a Heroku nie uruchamia nowej wersji. Nowa zmiana schematu = nowy plik `db/migracje/NNN_opis.sql` (kolejny numer, `IF NOT EXISTS` / `ON CONFLICT`). Ręcznie: `npm run db` (z ustawionym `DATABASE_URL`).

## Wdrożenie na Heroku

```bash
heroku addons:attach aftech::DATABASE -a szafarz --as DATABASE   # baza podłączona jako DATABASE_URL
heroku config:set COMMUNITY_ENTRY='…' SETTING_ENTRY='…' -a szafarz
```

Wdrożenie: Deploy → GitHub → gałąź `main`. Przy włączonych automatycznych wdrożeniach zaznacz „Wait for CI to pass before deploy” – wtedy Heroku wdraża tylko po zielonych testach z GitHub Actions.

Kopie zapasowe bazy (baza należy do aplikacji `aftech`):

```bash
heroku pg:backups:schedules -a aftech                                  # czy kopie są włączone
heroku pg:backups:schedule DATABASE_URL --at "03:00 Europe/Warsaw" -a aftech
heroku pg:backups:capture -a aftech                                    # kopia teraz
heroku pg:backups:restore <ID-kopii> DATABASE_URL -a aftech            # odtworzenie (nadpisuje bazę!)
```

## Budowa

- `server.js` – serwer: logowanie, strony z `views/`, pliki z `static/` (ETag, gzip), API.
- `lib/chorzy.js` – operacje REST na chorych, wizytach i przydziałach (walidacja, konflikty, log); `lib/ustawienia.js` – Ustawienia.
- `lib/db.js` – odczyt danych, log interakcji, okres przechowywania; `lib/wejscie.js` – hasła i ciasteczka; `lib/http.js` – pomocnicze (IP, limity, pochodzenie); `lib/slowo.js` – Słowo na dziś.
- `db/` – migracje, dane startowe i operacje przy wdrożeniu.
- `views/*.html` – szablony stron (`#tpl-komputer`, `#tpl-telefon`); `static/strony/*.js` – logika stron, wspólna dla obu układów.
- `static/runtime.js` – silnik stron (szablony → Preact, zapis, komunikaty), `static/sync.js` – synchronizacja, `static/vendor/preact.js` – Preact 10.25.4 (MIT), `static/sw.js` – praca bez zasięgu.
- `tools/ustawienia_widok.py` – generator części Ustawień w `views/Ustawienia.html` (`npm run widok:ustawienia`).

## Uruchomienie lokalne i testy

```bash
npm install
DATABASE_URL=postgres://localhost/szafarz DATABASE_SSL=false npm run db
DATABASE_URL=postgres://localhost/szafarz DATABASE_SSL=false COMMUNITY_ENTRY=test SETTING_ENTRY=test npm start   # http://localhost:3000
```

Testy (`npm test`): jednostkowe (`node --test`, bez bazy) oraz 8 zestawów przeglądarkowych i API w `test/e2e` – każdy na świeżej bazie, z własnym serwerem. Wymagają PostgreSQL (`TEST_DATABASE_URL`, domyślnie `postgres://postgres@127.0.0.1:5432/postgres`), klienta `psql` i Playwright z Chromium (`npm install --no-save playwright && npx playwright install chromium`). Wybrane zestawy: `node test/uruchom.js 05 07`. GitHub Actions (`.github/workflows/testy.yml`) uruchamia całość przy każdym pushu.

Zależności: `pg` przypięty do wersji 8.13.1. Plik `package-lock.json` warto wygenerować (`npm install`) i dodać do repozytorium – wtedy Heroku i CI instalują dokładnie te same wersje.
