# Szafarz

Aplikacja Wspólnoty Szafarzy Nadzwyczajnych Komunii Świętej – parafia bł. Karoliny Kózkówny w Tychach. Wersja 4.0.0.

Harmonogram posługi, planowanie wizyt u chorych, lista chorych, teksty obrzędów i ustawienia. Działa na komputerze i telefonie.

## Budowa

| Katalog | Zawartość |
|---|---|
| `frontend/` | interfejs: React, TypeScript, Vite, Tailwind CSS, Lucide |
| `backend/` | REST API i logika biznesowa: FastAPI, Pydantic, SQLAlchemy, Alembic |
| `docs/` | specyfikacja, wdrożenie, kontrakt API (`openapi.json`), dokumenty Word |
| `tools/` | budowanie dokumentów Word |

Szczegóły: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [specyfikacja](<docs/Dokument specyfikacji analityczno-technicznej.md>).

## Uruchomienie lokalne

Potrzebne: Python 3.13, [uv](https://docs.astral.sh/uv/), Node.js 22, PostgreSQL 16.

```bash
cp .env.example .env            # wpisz własne hasła i adres lokalnej bazy
set -a; . ./.env; set +a

uv sync                         # zależności backendu
cd backend
uv run alembic upgrade head     # tabele
uv run python -m app.cli seed-demo   # fikcyjny harmonogram (tylko pusta baza, nigdy produkcja)
uv run uvicorn app.main:create_app --factory --reload

cd frontend                     # w drugim oknie
npm ci
npm run dev                     # http://localhost:5173, zapytania /api idą do backendu
```

## Kontrola jakości

```bash
uv run ruff format --check . && uv run ruff check . && uv run mypy
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/postgres uv run pytest

cd frontend
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
npx playwright install chromium && npm run test:e2e
```

Testy E2E wymagają zbudowanego frontendu i backendu na porcie 8000 z `COMMUNITY_ENTRY=e2e-wspolnota` i `SETTING_ENTRY=e2e-ustawienia`. GitHub Actions uruchamia wszystko przy każdym pushu.

## Zmiany

- **Zmiana schematu bazy:** nowa migracja w `backend/migrations/versions/`, zgodna wstecz.
- **Zmiana API:** `cd backend && uv run python -m app.cli export-openapi`, potem typy w `frontend/src/api/types.ts`.
- **Nowa wersja (SemVer):** numer w `pyproject.toml`, `package.json`, `frontend/package.json` i `backend/app/__init__.py`, wpis w `frontend/src/content/releaseNotes.json`, aktualizacja specyfikacji i `uv run --with python-docx python tools/build_docs.py`. Test pilnuje zgodności numerów.
