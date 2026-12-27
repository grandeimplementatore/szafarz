"""Wspólne narzędzia testów: osobna baza PostgreSQL z migracjami i klient API."""

import os
import subprocess
import sys
from collections.abc import Callable, Iterator
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from starlette.testclient import TestClient

from app.core import clock
from app.core.config import Settings, load_settings
from app.main import create_app

BACKEND = Path(__file__).resolve().parents[1]
ADMIN_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:5432/postgres")
COMMUNITY_PASSWORD = "haslo-wspolnoty-test"
SETTINGS_PASSWORD = "haslo-ustawien-test"
HEADERS = {"X-Requested-With": "szafarz"}

# Środa; najbliższa niedziela harmonogramu to 2026-12-06.
TODAY = date(2026, 12, 2)
SUNDAY = "2026-12-06"
NEXT_SUNDAY = "2026-12-13"
PAST = "2026-11-29"

SEED = f"""
INSERT INTO sz_osiedla VALUES ('W','Osiedle W',1), ('T2','Osiedle T2',2);
INSERT INTO sz_szafarze (nazwisko) VALUES ('Testowy'), ('Przykładny'), ('Żółty');
INSERT INTO sz_terminy VALUES ('{PAST}','I Niedziela'), ('{SUNDAY}','II Niedziela'),
  ('2026-12-08','Święto we wtorek'), ('{NEXT_SUNDAY}','III Niedziela');
INSERT INTO sz_przydzialy (data, osiedle, szafarz_planowy_id)
  SELECT data, 'W', 1 FROM sz_terminy UNION ALL SELECT data, 'T2', 2 FROM sz_terminy;
"""
TABLES = (
    "sz_osiedla, sz_szafarze, sz_terminy, sz_przydzialy, sz_zmiany_szafarzy, sz_chorzy, sz_wizyty, sz_logs, sz_sesje"
)


def run_alembic(database_url: str, *args: str) -> subprocess.CompletedProcess[str]:
    env = {**os.environ, "DATABASE_URL": database_url, "DATABASE_SSLMODE": "prefer"}
    return subprocess.run(  # noqa: S603 – stałe polecenie testowe
        [sys.executable, "-m", "alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
    )


@pytest.fixture(scope="session")
def new_database() -> Iterator[Callable[[str], str]]:
    """Tworzy puste bazy o podanych nazwach i usuwa je po testach."""
    admin = create_engine(make_url(ADMIN_URL).set(drivername="postgresql+psycopg"), isolation_level="AUTOCOMMIT")
    created: list[str] = []

    def create(name: str) -> str:
        with admin.connect() as c:
            c.execute(text(f'DROP DATABASE IF EXISTS "{name}"'))
            c.execute(text(f'CREATE DATABASE "{name}"'))
        created.append(name)
        return make_url(ADMIN_URL).set(database=name).render_as_string(hide_password=False)

    yield create
    with admin.connect() as c:
        for name in created:
            c.execute(text(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)'))
    admin.dispose()


@pytest.fixture(scope="session")
def config(new_database: Callable[[str], str], tmp_path_factory: pytest.TempPathFactory) -> Settings:
    url = new_database("szafarz_test_api")
    result = run_alembic(url, "upgrade", "head")
    assert result.returncode == 0, result.stderr
    dist = tmp_path_factory.mktemp("dist")
    (dist / "assets").mkdir()
    (dist / "index.html").write_text("<!doctype html><title>Szafarz</title>")
    (dist / "assets" / "app-123.js").write_text("export {}")
    return load_settings(
        {
            "DATABASE_URL": url,
            "COMMUNITY_ENTRY": COMMUNITY_PASSWORD,
            "SETTING_ENTRY": SETTINGS_PASSWORD,
            "FRONTEND_DIST": str(dist),
        }
    )


@pytest.fixture(scope="session")
def engine(config: Settings) -> Iterator[Engine]:
    engine = create_engine(config.database_url.get_secret_value())
    yield engine
    engine.dispose()


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(clock, "today", lambda: TODAY)


@pytest.fixture
def sql(engine: Engine) -> Callable[..., list[Any]]:
    """Świeże dane przed każdym testem i bezpośredni dostęp do bazy do sprawdzania skutków."""

    def run(statement: str, **params: object) -> list[Any]:
        with engine.begin() as c:
            result = c.execute(text(statement), params)
            return list(result.tuples()) if result.returns_rows else []

    run(f"TRUNCATE {TABLES} RESTART IDENTITY CASCADE")
    run("UPDATE sz_atrybuty SET wartosc = 'false' WHERE klucz = 'nazwiska_ukryte'")
    run("UPDATE sz_atrybuty SET wartosc = '12' WHERE klucz = 'retencja_miesiecy'")
    run(SEED)
    return run


@pytest.fixture
def anonymous(config: Settings, sql: Callable[..., list[Any]]) -> Iterator[TestClient]:
    """Klient bez zalogowania."""
    with TestClient(create_app(config), headers=HEADERS) as client:
        yield client


@pytest.fixture
def community(anonymous: TestClient) -> TestClient:
    """Klient zalogowany hasłem wspólnoty."""
    assert anonymous.post("/api/v1/session", json={"password": COMMUNITY_PASSWORD}).status_code == 204
    return anonymous


@pytest.fixture
def admin(community: TestClient) -> TestClient:
    """Klient zalogowany do wspólnoty i do Ustawień."""
    assert community.post("/api/v1/settings-session", json={"password": SETTINGS_PASSWORD}).status_code == 204
    return community


@pytest.fixture
def patient(community: TestClient) -> dict[str, Any]:
    response = community.post("/api/v1/patients", json=PATIENT)
    assert response.status_code == 201
    created: dict[str, Any] = response.json()
    return created


PATIENT = {
    "first_name": "Anna",
    "last_name": "Przykładowa",
    "street": "ul. Próbna",
    "house_number": "1",
    "flat_number": "2",
    "floor": "3",
    "notes": "Domofon\n12",
    "district": "W",
}
