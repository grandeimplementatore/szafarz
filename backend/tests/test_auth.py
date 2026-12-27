"""Logowanie, sesje, CSRF i kontrola dostępu do każdego endpointu."""

from collections.abc import Callable, Iterator
from typing import Any

import pytest
from conftest import COMMUNITY_PASSWORD, HEADERS, SETTINGS_PASSWORD
from fastapi.routing import APIRoute
from starlette.testclient import TestClient

from app.core.config import Settings, load_settings
from app.core.security import hash_password
from app.main import create_app

PUBLIC = {("GET", "/api/v1/session"), ("POST", "/api/v1/session"), ("DELETE", "/api/v1/session")}
PATH_VALUES = {
    "{day}": "2026-12-06",
    "{district}": "W",
    "{patient_id}": "abc",
    "{minister_id}": "1",
    "{code}": "W",
}


def _operations(client: TestClient) -> Iterator[tuple[str, str]]:
    """Wszystkie operacje z kontraktu OpenAPI – nowy endpoint jest sprawdzany automatycznie."""
    schema = client.get("/api/openapi.json").json()
    for path, methods in schema["paths"].items():
        for method in methods:
            yield method.upper(), path


def _fill(path: str) -> str:
    for name, value in PATH_VALUES.items():
        path = path.replace(name, value)
    assert "{" not in path, f"uzupełnij PATH_VALUES dla {path}"
    return path


def test_every_protected_endpoint_rejects_anonymous(anonymous: TestClient) -> None:
    protected = [op for op in _operations(anonymous) if op not in PUBLIC]
    assert len(protected) > 20
    for method, path in protected:
        response = anonymous.request(method, _fill(path))
        assert response.status_code == 401, f"{method} {path}: {response.status_code}"


def test_every_settings_endpoint_requires_second_password(community: TestClient) -> None:
    operations = [
        op for op in _operations(community) if op[1].startswith("/api/v1/settings/") or op[1].endswith("/settings")
    ]
    assert len(operations) > 10
    for method, path in operations:
        response = community.request(method, _fill(path))
        assert response.status_code == 401, f"{method} {path}: {response.status_code}"


def test_every_api_route_is_versioned(config: Settings) -> None:
    routes = [r for r in create_app(config).routes if isinstance(r, APIRoute) and r.include_in_schema]
    assert all(r.path.startswith("/api/v1/") for r in routes)


def test_login_sets_strict_http_only_cookie(anonymous: TestClient) -> None:
    response = anonymous.post("/api/v1/session", json={"password": COMMUNITY_PASSWORD})
    cookie = response.headers["set-cookie"]
    assert response.status_code == 204
    assert "HttpOnly" in cookie
    assert "samesite=strict" in cookie.lower()
    assert anonymous.get("/api/v1/session").json()["community"] is True
    assert anonymous.get("/api/v1/patients").status_code == 200


def test_wrong_password_is_rejected_without_cookie(anonymous: TestClient) -> None:
    response = anonymous.post("/api/v1/session", json={"password": "złe"})
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert response.json()["error"]["message"] == "Nieprawidłowe hasło."


def test_login_is_blocked_after_ten_failures(anonymous: TestClient) -> None:
    for _ in range(10):
        assert anonymous.post("/api/v1/session", json={"password": "złe"}).status_code == 401
    blocked = anonymous.post("/api/v1/session", json={"password": COMMUNITY_PASSWORD})
    assert blocked.status_code == 429


def test_logout_revokes_session_on_server(community: TestClient, sql: Callable[..., list[Any]]) -> None:
    stolen = community.cookies.get("szafarz_wspolnota")
    assert community.delete("/api/v1/session").status_code == 204
    assert sql("SELECT count(*) FROM sz_sesje") == [(0,)]
    community.cookies.set("szafarz_wspolnota", stolen or "")
    assert community.get("/api/v1/patients").status_code == 401


def test_token_is_not_stored_in_plain_text(community: TestClient, sql: Callable[..., list[Any]]) -> None:
    [(stored,)] = sql("SELECT token_skrot FROM sz_sesje")
    assert stored != community.cookies.get("szafarz_wspolnota")


def test_expired_session_is_rejected(community: TestClient, sql: Callable[..., list[Any]]) -> None:
    sql("UPDATE sz_sesje SET wygasa = now() - interval '1 minute'")
    assert community.get("/api/v1/patients").status_code == 401


def test_session_is_renewed_when_used(community: TestClient, sql: Callable[..., list[Any]]) -> None:
    sql("UPDATE sz_sesje SET wygasa = now() + interval '10 days'")
    response = community.get("/api/v1/patients")
    assert "szafarz_wspolnota" in response.headers["set-cookie"]
    assert sql("SELECT wygasa > now() + interval '399 days' FROM sz_sesje") == [(True,)]


def test_settings_session_is_not_renewed(admin: TestClient, sql: Callable[..., list[Any]]) -> None:
    sql("UPDATE sz_sesje SET wygasa = now() + interval '1 hour' WHERE strefa = 'ustawienia'")
    assert admin.get("/api/v1/settings").status_code == 200
    assert sql("SELECT wygasa < now() + interval '2 hours' FROM sz_sesje WHERE strefa = 'ustawienia'") == [(True,)]


def test_community_token_does_not_open_settings(community: TestClient) -> None:
    community.cookies.set("szafarz_ustawienia", community.cookies.get("szafarz_wspolnota") or "")
    assert community.get("/api/v1/settings").status_code == 401


def test_leaving_settings_keeps_community_session(admin: TestClient) -> None:
    assert admin.delete("/api/v1/settings-session").status_code == 204
    assert admin.get("/api/v1/session").json() == {"community": True, "settings": False, "version": "4.0.0"}


def _with_password(config: Settings, community: str) -> Settings:
    return load_settings(
        {
            "DATABASE_URL": config.database_url.get_secret_value(),
            "COMMUNITY_ENTRY": community,
            "SETTING_ENTRY": SETTINGS_PASSWORD,
            "FRONTEND_DIST": str(config.frontend_dist),
        }
    )


def test_changing_password_logs_out_all_devices(community: TestClient, config: Settings) -> None:
    token = community.cookies.get("szafarz_wspolnota") or ""
    with TestClient(create_app(_with_password(config, "nowe-haslo")), headers=HEADERS) as client:
        client.cookies.set("szafarz_wspolnota", token)
        assert client.get("/api/v1/patients").status_code == 401


def test_password_may_be_configured_as_argon2_hash(anonymous: TestClient, config: Settings) -> None:
    hashed = _with_password(config, hash_password("tajne"))
    with TestClient(create_app(hashed), headers=HEADERS) as client:
        assert client.post("/api/v1/session", json={"password": "inne"}).status_code == 401
        assert client.post("/api/v1/session", json={"password": "tajne"}).status_code == 204
        assert client.get("/api/v1/patients").status_code == 200


def test_without_configured_password_application_stays_closed(anonymous: TestClient, config: Settings) -> None:
    with TestClient(create_app(_with_password(config, "")), headers=HEADERS) as client:
        assert client.post("/api/v1/session", json={"password": "x"}).status_code == 503
        assert client.get("/api/v1/patients").status_code == 401


def test_request_without_application_header_is_rejected(community: TestClient) -> None:
    assert community.get("/api/v1/patients", headers={"X-Requested-With": ""}).status_code == 403


@pytest.mark.parametrize("origin", ["https://evil.example", "null", "http://testserver.evil.example"])
def test_write_from_other_origin_is_rejected(community: TestClient, origin: str) -> None:
    response = community.post("/api/v1/patients", json={}, headers={"Origin": origin})
    assert response.status_code == 403


def test_write_from_same_origin_is_accepted(community: TestClient) -> None:
    response = community.delete("/api/v1/patients/nie-ma", headers={"Origin": "http://testserver"})
    assert response.status_code == 204
