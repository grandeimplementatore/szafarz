"""Nagłówki, błędy, HTTPS, pliki frontendu, konfiguracja, migracje i kontrakt API."""

import json
import time
import tomllib
from collections.abc import Callable
from pathlib import Path
from threading import Event
from typing import Any

import pytest
from conftest import BACKEND, HEADERS, run_alembic
from sqlalchemy import create_engine, text
from starlette.testclient import TestClient

from app import __version__
from app.core.config import ConfigurationError, Settings, load_settings
from app.core.logging import JsonFormatter
from app.main import create_app
from app.services import audit
from app.services import schedule as schedule_service

REPO = BACKEND.parent


def _production(config: Settings) -> Settings:
    return config.model_copy(update={"production": True, "trust_proxy": True})


def test_security_headers_on_page_api_and_error(anonymous: TestClient) -> None:
    for path in ("/", "/api/v1/session", "/api/v1/patients", "/nie-ma"):
        headers = anonymous.get(path).headers
        assert "script-src 'self'" in headers["content-security-policy"]
        assert "unsafe" not in headers["content-security-policy"]
        assert headers["x-content-type-options"] == "nosniff"
        assert headers["x-frame-options"] == "DENY"
        assert headers["x-request-id"]
        assert "strict-transport-security" not in headers


def test_production_uses_https_hsts_and_host_cookie(config: Settings, sql: Callable[..., list[Any]]) -> None:
    with TestClient(create_app(_production(config)), headers=HEADERS, base_url="https://testserver") as client:
        redirect = client.get("/Chorzy", headers={"X-Forwarded-Proto": "http"}, follow_redirects=False)
        assert (redirect.status_code, redirect.headers["location"]) == (308, "https://testserver/Chorzy")
        assert "max-age" in client.get("/").headers["strict-transport-security"]
        assert client.get("/api/openapi.json").status_code == 404
        login = client.post(
            "/api/v1/session",
            json={"password": "haslo-wspolnoty-test"},
            headers={"X-Forwarded-For": "6.6.6.6, 203.0.113.7"},
        )
        assert login.headers["set-cookie"].startswith("__Host-szafarz_wspolnota=")
        assert "Secure" in login.headers["set-cookie"]
        client.post(
            "/api/v1/privacy-events",
            json={"action": "revealed", "page": "patients"},
            headers={"X-Forwarded-For": "6.6.6.6, 203.0.113.7"},
        )
    # podrobiony wpis z lewej strony jest ignorowany
    assert sql("SELECT adres_ip FROM sz_logs") == [("203.0.113.7",)]


def test_unexpected_error_hides_details(
    community: TestClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def fail(_: object) -> None:
        raise RuntimeError("sekret: Anna Przykładowa")

    monkeypatch.setattr(schedule_service, "get_schedule", fail)
    response = community.get("/api/v1/schedule")
    assert response.status_code == 500
    assert "sekret" not in response.text
    logs = "\n".join(JsonFormatter().format(record) for record in caplog.records)
    assert "unhandled_error" in logs
    assert "sekret" not in logs


def test_too_large_body_is_rejected(community: TestClient) -> None:
    response = community.post("/api/v1/patients", content=b"x" * 70_000, headers={"Content-Type": "application/json"})
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "payload_too_large"


def test_unknown_api_address_returns_json(anonymous: TestClient) -> None:
    response = anonymous.get("/api/stan")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_frontend_files(anonymous: TestClient) -> None:
    assert anonymous.get("/Planner").status_code == 200
    assert "immutable" in anonymous.get("/assets/app-123.js").headers["cache-control"]
    assert anonymous.get("/nie-ma").status_code == 404
    old = anonymous.get("/ChorzyTelefon", follow_redirects=False)
    assert old.headers["location"] == "/Chorzy"
    for path in ("/..%2f..%2fetc/passwd", "/assets/../../pyproject.toml", "/%2e%2e/%2e%2e/etc/passwd"):
        assert "root:" not in anonymous.get(path).text
        assert anonymous.get(path).status_code == 404


def test_health_checks(anonymous: TestClient) -> None:
    assert anonymous.get("/healthz").text == "ok"
    assert anonymous.get("/readyz").text == "ok"


def test_readiness_fails_without_database() -> None:
    config = load_settings({"DATABASE_URL": "postgresql://x@127.0.0.1:1/x"})
    client = TestClient(create_app(config))
    assert client.get("/healthz").status_code == 200
    assert client.get("/readyz").status_code == 503


def test_shutdown_waits_for_running_cleanup(config: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    """Regresja: sprzątanie w tle działało jeszcze po zamknięciu aplikacji i blokowało tabele."""
    started, finished = Event(), Event()

    def slow_cleanup(_: object) -> None:
        started.set()
        time.sleep(0.3)
        finished.set()

    monkeypatch.setattr(audit, "cleanup", slow_cleanup)
    with TestClient(create_app(config)):
        assert started.wait(5)
    assert finished.is_set()


def test_configuration_rules() -> None:
    with pytest.raises(ConfigurationError):
        load_settings({})
    with pytest.raises(ConfigurationError):
        load_settings({"DATABASE_URL": "postgres://x/y", "DYNO": "web.1", "DATABASE_SSLMODE": "disable"})
    production = load_settings({"DATABASE_URL": "postgres://x/y", "DYNO": "web.1"})
    assert production.production
    assert production.database_sslmode == "require"
    assert "postgres" not in repr(production)


def test_migration_keeps_data_from_version_3(new_database: Callable[[str], str]) -> None:
    url = new_database("szafarz_test_migracja")
    engine = create_engine(url.replace("postgresql://", "postgresql+psycopg://"))
    with engine.begin() as c:
        c.exec_driver_sql((Path(__file__).parent / "fixtures" / "schema_v3_1.sql").read_text())
        c.execute(text("UPDATE sz_atrybuty SET wartosc = 'true' WHERE klucz = 'nazwiska_ukryte'"))
        c.execute(text("INSERT INTO sz_osiedla VALUES ('W', 'Osiedle W', 1)"))
        c.execute(
            text(
                "INSERT INTO sz_chorzy (imie, nazwisko, ulica, nr_domu, osiedle) "
                "VALUES ('Anna', 'Przykładowa', 'Próbna', '1', 'W')"
            )
        )
        c.execute(text("CREATE TABLE inna_aplikacja (id int)"))
    result = run_alembic(url, "upgrade", "head")
    assert result.returncode == 0, result.stderr
    with engine.begin() as c:
        assert c.execute(text("SELECT nazwisko FROM sz_chorzy")).scalar() == "Przykładowa"
        assert c.execute(text("SELECT wartosc FROM sz_atrybuty WHERE klucz = 'nazwiska_ukryte'")).scalar() == "true"
        assert c.execute(text("SELECT to_regclass('inna_aplikacja')::text")).scalar() == "inna_aplikacja"
        assert c.execute(text("SELECT to_regclass('sz_sesje')::text")).scalar() == "sz_sesje"
    engine.dispose()
    # modele w kodzie odpowiadają schematowi bazy
    check = run_alembic(url, "check")
    assert check.returncode == 0, check.stdout + check.stderr


def test_versions_are_consistent() -> None:
    pyproject = tomllib.loads((REPO / "pyproject.toml").read_text(encoding="utf-8"))
    package = json.loads((REPO / "frontend" / "package.json").read_text(encoding="utf-8"))
    notes = json.loads((REPO / "frontend" / "src" / "content" / "releaseNotes.json").read_text(encoding="utf-8"))
    assert {pyproject["project"]["version"], package["version"], notes[0]["version"]} == {__version__}


def test_openapi_document_is_current(anonymous: TestClient) -> None:
    committed = json.loads((REPO / "docs" / "openapi.json").read_text(encoding="utf-8"))
    assert anonymous.get("/api/openapi.json").json() == committed, "uruchom: python -m app.cli export-openapi"
