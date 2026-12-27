# Dokument specyfikacji analityczno-technicznej

Aplikacja: Szafarz – Wspólnota Szafarzy Nadzwyczajnych Komunii Świętej

Parafia Błogosławionej Karoliny Kózkówny w Tychach

Wersja 4.0.0, stan na 27.12.2026. Wersja przygotowana i przetestowana, przed wdrożeniem na produkcję.

## 1. Cel i użytkownicy

Aplikacja organizuje posługę szafarzy: pokazuje, kto i kiedy odwiedza chorych, pozwala zaplanować wizyty na najbliższą niedzielę i daje pod ręką teksty obrzędów.

| Rola | Dostęp | Możliwości |
|---|---|---|
| Szafarz | hasło wspólnoty | harmonogram, zamiany, chorzy, planowanie, obrzędy |
| Osoba prowadząca | dodatkowo hasło Ustawień | szafarze, osiedla, terminy, prywatność, log zmian |

Aplikacja nie ma kont osobistych. Urządzenie po zalogowaniu pamięta dostęp.

## 2. Funkcje

### 2.1 Strona główna

Kafelki wszystkich części aplikacji, najbliższe wizyty z podziałem na osiedla oraz „Słowo na dziś”: dzień liturgiczny, kolor szat, sigla i krótki cytat z Ewangelii ze strony Archidiecezji Katowickiej. Gdy źródło nie odpowiada, zostaje data, dzień liturgiczny i odnośnik.

### 2.2 Harmonogram

- Terminy pogrupowane miesiącami, z wyróżnieniem najbliższego i zamian.
- Filtr szafarza i terminu; dla wybranego szafarza podsumowanie posługi.
- Zamiana szafarza w terminie dzisiejszym lub przyszłym. Wybór osoby z harmonogramu cofa zamianę.
- Historia zmian z ostatnich 14 dni.

### 2.3 Planner wizyt

- Planuje się tylko najbliższą niedzielę obecną w harmonogramie (także dzisiejszą).
- Chorego można dodać, usunąć z planu, przenieść z innego osiedla albo dodać wszystkich z osiedla.
- Jeden chory ma najwyżej jedną wizytę w terminie.

### 2.4 Nasi Chorzy

- Lista z filtrem osiedla, adresem, piętrem, uwagami i stanem najbliższej wizyty.
- Dodawanie, edycja i usuwanie. Usunięcie chorego usuwa jego wizyty.
- Nawigacja do adresu w Mapach Google.
- Ukrywanie i odkrywanie nazwisk; imię i nazwisko można edytować dopiero po odkryciu.

### 2.5 Obrzęd Komunii Świętej

Trzy obrzędy: zwykły, skrócony i Wiatyk. Pełny tekst albo tryb „krok po kroku”, z możliwością powiększenia.

### 2.6 Nasza Wspólnota i Release Notes

Informacje o wspólnocie i spotkaniach. Release Notes: historia wersji opisana językiem użytkownika.

### 2.7 Ustawienia

- Szafarze: dodawanie, zmiana, usuwanie. Szafarza z przydziałem od dziś nie można usunąć. Usunięty zostaje w minionych terminach.
- Osiedla: zmiana kodu przenosi powiązane dane. Nie można usunąć osiedla z chorymi ani ostatniego.
- Terminy: data, nazwa dnia i szafarz każdego osiedla. Zmiana daty przenosi wizyty.
- Prywatność: domyślne ukrywanie nazwisk, okres przechowywania logu (6, 12, 24 lub 36 miesięcy).
- Log zmian: tylko do odczytu, po 20 wpisów.

## 3. Wymagania niefunkcjonalne

| Obszar | Wymaganie |
|---|---|
| Urządzenia | komputer, tablet, telefon; tryb jasny i ciemny |
| Dostępność | WCAG 2.2 AA, sprawdzane automatycznie w testach |
| Prywatność | żadne dane nie są zapisywane na urządzeniu; potrzebny jest internet |
| Praca równoczesna | wykrywanie konfliktów, odświeżanie danych co minutę |
| Język | polski, strefa czasowa Europe/Warsaw |

## 4. Architektura

Modularny monolit: FastAPI udostępnia REST API i zbudowany frontend React z jednej domeny. Dane są w PostgreSQL. Szczegóły i uzasadnienie decyzji zawiera plik ARCHITECTURE.md.

| Warstwa | Technologie |
|---|---|
| Frontend | React 19.3, TypeScript 6.0, Vite 8.4, Tailwind CSS 4.3, React Router 8.5, Lucide 1.96 |
| Backend | Python 3.13, FastAPI 0.168, Pydantic 2.14, SQLAlchemy 2.0, Alembic 1.20, Uvicorn 0.58 |
| Biblioteki backendu | psycopg 3.3 (PostgreSQL), argon2-cffi 25.1 (hasła), httpx2 2.18 (pobieranie czytań) |
| Baza | PostgreSQL (testy na wersji 16) |
| Testy i jakość | pytest, Vitest 5.1, Playwright 1.66, axe-core, Ruff, mypy, ESLint, Prettier, bandit, pip-audit, gitleaks |
| Hosting | Heroku, GitHub Actions |

Dokładne wersje wszystkich zależności są w plikach uv.lock i frontend/package-lock.json.

## 5. Baza danych

Wszystkie tabele mają przedrostek sz_, bo baza jest wspólna z inną aplikacją. W bazie są tylko dane zmienne; stałe treści są w kodzie.

### 5.1 sz_osiedla – osiedla

| Kolumna | Typ | Opis |
|---|---|---|
| kod | text, klucz główny | 1–4 litery lub cyfry, np. T2 |
| nazwa | text, wymagane | nazwa do wyświetlania |
| kolejnosc | integer, wymagane | kolejność na ekranach |

### 5.2 sz_szafarze – szafarze

| Kolumna | Typ | Opis |
|---|---|---|
| id | serial, klucz główny | identyfikator |
| nazwisko | text, unikalne | nazwisko |
| imie | text | imię |
| aktywny | boolean, domyślnie true | false: usunięty z listy, zostaje w historii |

### 5.3 sz_terminy – terminy harmonogramu

| Kolumna | Typ | Opis |
|---|---|---|
| data | date, klucz główny | dzień posługi |
| nazwa | text, wymagane | nazwa dnia liturgicznego |

### 5.4 sz_przydzialy – szafarz na osiedlu w terminie

| Kolumna | Typ | Opis |
|---|---|---|
| data | date, klucz główny, klucz obcy do sz_terminy | usuwane razem z terminem |
| osiedle | text, klucz główny, klucz obcy do sz_osiedla | osiedle |
| szafarz_planowy_id | integer, klucz obcy do sz_szafarze | według harmonogramu |
| szafarz_id | integer, klucz obcy do sz_szafarze | po zamianie; puste oznacza planowego |

Indeksy: szafarz_id, szafarz_planowy_id.

### 5.5 sz_zmiany_szafarzy – historia zamian

| Kolumna | Typ | Opis |
|---|---|---|
| id | serial, klucz główny | identyfikator |
| czas | timestamptz, wymagane, indeks | kiedy zmieniono |
| data, osiedle | date, text, wymagane | którego przydziału dotyczy |
| z_szafarza, na_szafarza | text | nazwiska w chwili zmiany |

Trójka czas, data, osiedle jest unikalna.

### 5.6 sz_chorzy – chorzy

| Kolumna | Typ | Opis |
|---|---|---|
| id | text, klucz główny | UUID |
| imie, nazwisko | text, wymagane | do 60 i 80 znaków |
| ulica, nr_domu | text, wymagane | do 120 i 20 znaków |
| nr_mieszkania, pietro | text | do 20 znaków |
| uwagi | text | do 1000 znaków |
| osiedle | text, klucz obcy do sz_osiedla | osiedle chorego |
| utworzono, zmieniono | timestamptz | zmieniono służy też jako wersja rekordu |

### 5.7 sz_wizyty – zaplanowane wizyty

| Kolumna | Typ | Opis |
|---|---|---|
| data | date, klucz główny, klucz obcy do sz_terminy | usuwane razem z terminem |
| chory_id | text, klucz główny, klucz obcy do sz_chorzy, indeks | usuwane razem z chorym |
| osiedle | text, klucz obcy do sz_osiedla | kto odwiedza (osiedle szafarza) |
| zaplanowano | timestamptz | kiedy zaplanowano |

### 5.8 sz_atrybuty – ustawienia

| Kolumna | Typ | Opis |
|---|---|---|
| klucz | text, klucz główny | nazwiska_ukryte, retencja_miesiecy; wersja_schematu pozostała po wersji 3.x |
| wartosc | text, wymagane | wartość |
| zmieniono | timestamptz | czas zmiany |

### 5.9 sz_logs – log interakcji

| Kolumna | Typ | Opis |
|---|---|---|
| id | bigserial, klucz główny | identyfikator |
| opis | text, wymagane | czynność |
| zmiana | text, wymagane | stara i nowa wartość |
| czas | timestamptz, indeks | czas |
| adres_ip | text | adres IP |

### 5.10 sz_sesje – sesje urządzeń (nowa w 4.0)

| Kolumna | Typ | Opis |
|---|---|---|
| token_skrot | text, klucz główny | SHA-256 tokenu z ciasteczka |
| strefa | text, wymagane | wspolnota albo ustawienia |
| odcisk_hasla | text, wymagane | zmiana hasła unieważnia sesję |
| utworzono | timestamptz | czas zalogowania |
| wygasa | timestamptz, wymagane, indeks | koniec ważności |

Tabela sz_alembic_version przechowuje numer ostatniej migracji.

## 6. REST API

Adres bazowy: /api/v1. Każde zapytanie wymaga nagłówka X-Requested-With: szafarz. Pełny kontrakt: docs/openapi.json.

| Operacja | Opis |
|---|---|
| GET, POST, DELETE /session | stan, logowanie, wylogowanie (publiczne) |
| POST, DELETE /settings-session | wejście do Ustawień i wyjście |
| GET /schedule | harmonogram, zamiany, historia, dzień planowania |
| PUT /schedule/{data}/assignments/{osiedle} | zamiana szafarza |
| GET, POST /patients | lista i dodanie chorego (Idempotency-Key) |
| PUT, DELETE /patients/{id} | zmiana (wymaga wersji) i usunięcie |
| GET /visits | wizyty na najbliższą niedzielę |
| PUT, DELETE /visits/{data}/{id} | zaplanowanie lub przeniesienie, usunięcie z planu |
| POST /privacy-events | odkrycie lub ukrycie nazwisk |
| GET /readings?date= | Słowo na dziś |
| GET /settings, GET /settings/logs | dane Ustawień i log |
| POST, PUT, DELETE /settings/ministers, districts, terms | szafarze, osiedla, terminy |
| PUT /settings/names-hidden, retention-months | prywatność |

Błędy mają jeden format: kod, komunikat po polsku i identyfikator żądania. Kody: 400 i 422 błędne dane, 401 brak logowania, 403 niedozwolone źródło, 404 brak, 409 konflikt, 413 za duże dane, 429 limit, 503 niedostępne.

## 7. Bezpieczeństwo

- Wszystkie dane wymagają hasła wspólnoty; Ustawienia dodatkowo drugiego hasła. Uprawnienia sprawdza serwer przy każdym żądaniu.
- Sesje są w bazie. Wylogowanie i zmiana hasła zamykają je od razu.
- Blokada po 10 próbach logowania na 15 minut, ochrona CSRF, restrykcyjna polityka CSP, HTTPS i HSTS.
- Log i historia zmian są usuwane po ustawionym okresie, raz na dobę i przy każdym wdrożeniu.

Znane ograniczenia i przyjęte ryzyka opisuje plik SECURITY.md.

## 8. Testy

| Rodzaj | Zakres |
|---|---|
| Backend (84) | API, autoryzacja każdego endpointu, walidacja, konflikty, migracja danych z wersji 3.1 |
| Frontend (33) | kalendarz liturgiczny, daty, odmiana, klient API, zapis danych |
| End-to-end (11 scenariuszy na komputerze i telefonie) | główne ścieżki, dostępność, tryb ciemny, brak danych na urządzeniu |

Pokrycie kodu backendu: 91%. Nie wykonano: testów obciążeniowych, testu penetracyjnego, próby na kopii bazy produkcyjnej ani próby odtworzenia kopii zapasowej.

## 9. Wdrożenie i utrzymanie

Kroki przejścia na 4.0, kopie zapasowe, powrót do poprzedniej wersji i postępowanie przy awarii opisuje plik docs/DEPLOYMENT.md. Wersje są numerowane według SemVer: pierwsza liczba rośnie przy dużych zmianach, druga przy nowych funkcjach, trzecia przy poprawkach.
