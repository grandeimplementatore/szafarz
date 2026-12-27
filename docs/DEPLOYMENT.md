# Wdrożenie na Heroku

## Przejście z wersji 3.x na 4.0 (jednorazowo)

Wersja 4.0 wymaga dwóch buildpacków. Bez nich faza `release` się nie powiedzie, a na produkcji zostanie wersja 3.1.

1. Kopia bazy: `heroku pg:backups:capture -a aftech`
2. Zatrzymanie wdrożeń bez testów: Heroku → `szafarz` → Deploy → zaznacz **Wait for CI to pass before deploy**.
3. Buildpacki (kolejność ma znaczenie):

   ```bash
   heroku buildpacks:clear -a szafarz
   heroku buildpacks:add heroku/nodejs -a szafarz
   heroku buildpacks:add heroku/python -a szafarz
   ```
4. Scalenie gałęzi `przebudowa-4.0` z `main` – Heroku wdroży ją automatycznie.
5. Sprawdzenie (status „success” na GitHubie oznacza tylko udane budowanie, nie uruchomienie): `https://<adres>/readyz` zwraca `ok`, logowanie działa, w Ustawieniach zgadza się liczba szafarzy i terminów.

Każdy użytkownik zaloguje się ponownie jeden raz.

## Co dzieje się przy wdrożeniu

1. Node.js buduje `frontend/dist`, Python instaluje zależności z `uv.lock`.
2. Faza `release` wykonuje migracje w jednej transakcji i usuwa dane po okresie przechowywania. Błąd zatrzymuje wdrożenie.
3. Startuje nowa wersja.

Migracje 4.0 niczego nie usuwają: dodają tabelę `sz_sesje`, `sz_alembic_version` i dwa indeksy.

**Powrót do poprzedniej wersji:** `heroku rollback -a szafarz`. Wersja 3.1 działa na schemacie 4.0.

## Zmienne środowiskowe

| Zmienna | Opis |
|---|---|
| `DATABASE_URL` | ustawia ją dodatek Heroku Postgres |
| `COMMUNITY_ENTRY`, `SETTING_ENTRY` | hasła; obecne wartości nadal działają |
| `DATABASE_SSLMODE` | domyślnie `require`; na Heroku wyłączenie TLS jest odrzucane |

Zamiana hasła na skrót: `cd backend && uv run python -m app.cli hash-password`, a wynik (w pojedynczych cudzysłowach) wpisz jako wartość zmiennej. Zmiana wartości wylogowuje wszystkie urządzenia. Tak samo wygląda rotacja haseł.

## Kopie zapasowe

```bash
heroku pg:backups:schedule DATABASE_URL --at "03:00 Europe/Warsaw" -a aftech
heroku pg:backups -a aftech
```

**Próba odtworzenia** (raz na kwartał, nigdy na produkcyjnej bazie):

```bash
heroku pg:backups:download -a aftech
createdb szafarz_proba && pg_restore --no-owner --no-acl -d szafarz_proba latest.dump
psql szafarz_proba -c "SELECT count(*) FROM sz_chorzy" && dropdb szafarz_proba && rm latest.dump
```

`heroku pg:backups:restore` nadpisuje całą bazę, także dane aplikacji `aftech`.

## Awaria

1. `heroku logs --tail -a szafarz` – szukaj `"level": "ERROR"` i `request_id` z komunikatu użytkownika.
2. `/healthz` nie odpowiada: proces nie działa. `/readyz` zwraca 503: problem z bazą.
3. Problem po wdrożeniu: `heroku rollback -a szafarz`.

Zalecany zewnętrzny monitoring adresu `/readyz` z powiadomieniem. Nie jest jeszcze skonfigurowany.
