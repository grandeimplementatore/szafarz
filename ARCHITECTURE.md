# Architektura

Modularny monolit: jedna aplikacja FastAPI udostępnia REST API i zbudowany frontend z tej samej domeny. Źródła frontendu i backendu są rozdzielone.

```
przeglądarka (React) ── HTTPS, JSON, ciasteczko HttpOnly ──► FastAPI ── TLS ──► PostgreSQL
                                                              └── HTTPS ──► archidiecezjakatowicka.pl (Słowo na dziś)
```

## Warstwy backendu (`backend/app`)

| Warstwa | Odpowiedzialność |
|---|---|
| `api/` | HTTP: trasy, autoryzacja, CSRF, limity. Bez logiki biznesowej |
| `schemas/` | modele wejścia i wyjścia API (Pydantic), oddzielone od modeli bazy |
| `services/` | reguły biznesowe, transakcje, log zmian |
| `repositories/` | zapytania do bazy używane przez usługi |
| `db/` | modele tabel i połączenie |
| `core/` | konfiguracja, bezpieczeństwo, błędy, logi, middleware |

Zależności biegną w jedną stronę: `api → services → repositories → db`. Proste odczyty po kluczu usługi robią bezpośrednio przez modele z `db`.

## Warstwy frontendu (`frontend/src`)

| Katalog | Odpowiedzialność |
|---|---|
| `api/` | jedyne miejsce wysyłania zapytań, typy odpowiedzi |
| `features/` | ekrany, po jednym katalogu na obszar |
| `components/ui`, `components/layout` | komponenty wielokrotnego użytku i rama strony |
| `hooks/`, `lib/` | wczytywanie i zapis danych; czyste funkcje (daty, kalendarz liturgiczny) |
| `content/` | stałe treści: obrzędy, wspólnota, historia wersji |
| `styles/` | cały CSS: tokeny, podstawy, komponenty, układ, ekrany |

## Decyzje

1. **Jedna domena dla API i frontendu.** Ciasteczko `SameSite=Strict`, brak CORS, jedno wdrożenie.
2. **Sesje w bazie, a nie podpisane ciasteczka.** Wylogowanie i zmiana hasła naprawdę zamykają dostęp. Nie wymaga dodatkowego sekretu.
3. **Synchroniczny SQLAlchemy.** Endpointy `def` działają w puli wątków, więc nie blokują pętli zdarzeń, a kod jest prostszy.
4. **Zapisy kolejno (blokada doradcza PostgreSQL).** Reguły obejmują kilka tabel, a użytkowników jest kilkunastu. Równoczesną edycję tego samego rekordu wykrywa numer wersji (odpowiedź 409).
5. **Brak danych na urządzeniu.** Zasada projektu. Kosztem jest brak pracy bez internetu.
6. **Komponenty własne w stylu shadcn/ui.** Kod komponentów jest w repozytorium. Okna korzystają z natywnego `<dialog>`: biblioteka Radix wstawia style w treść strony, co wymagałoby osłabienia CSP.
7. **Style w plikach CSS.** Tailwind dostarcza reset i narzędzia przez `@apply`; komponenty używają nazwanych klas i tokenów.
8. **Migracje w osobnej tabeli `sz_alembic_version`.** Baza jest wspólna z aplikacją `aftech`; migracje dotyczą wyłącznie tabel `sz_*`.
9. **Własny hook zamiast biblioteki do pobierania danych.** Hook `useResource` (odświeżanie co minutę i po powrocie do karty) wystarcza w tej skali.
