"""Ustawienia: szafarze, osiedla, terminy, atrybuty, log i okres przechowywania."""

from collections.abc import Callable
from typing import Any

import pytest
from conftest import NEXT_SUNDAY, PAST, PATIENT, SUNDAY
from starlette.testclient import TestClient

Sql = Callable[..., list[Any]]
API = "/api/v1/settings"


def _message(response: Any) -> str:
    return str(response.json()["error"]["message"])


def test_overview(admin: TestClient) -> None:
    data = admin.get(API).json()
    assert [m["last_name"] for m in data["ministers"]] == ["Przykładny", "Testowy", "Żółty"]
    assert [m["upcoming"] for m in data["ministers"]] == [3, 3, 0]
    assert data["terms"][0] == {
        "date": PAST,
        "name": "I Niedziela",
        "visits": 0,
        "past": True,
        "assignments": {"W": "Testowy", "T2": "Przykładny"},
    }
    assert (data["names_hidden"], data["retention_months"]) == (False, 12)


# ---------- szafarze ----------


def test_minister_add_edit_delete(admin: TestClient) -> None:
    added = admin.post(f"{API}/ministers", json={"last_name": "Nowy", "first_name": "Jan"})
    assert added.status_code == 201
    assert added.json()["message"] == "Dodano szafarza: Jan Nowy."
    assert admin.post(f"{API}/ministers", json={"last_name": "nowy"}).status_code == 409
    [new] = [m for m in admin.get(API).json()["ministers"] if m["last_name"] == "Nowy"]
    assert admin.put(f"{API}/ministers/{new['id']}", json={"last_name": "Testowy"}).status_code == 409
    assert admin.put(f"{API}/ministers/{new['id']}", json={"last_name": "Nowszy"}).status_code == 200
    assert admin.delete(f"{API}/ministers/{new['id']}").status_code == 200
    assert admin.delete(f"{API}/ministers/{new['id']}").status_code == 404


def test_minister_with_upcoming_terms_cannot_be_deleted(admin: TestClient) -> None:
    response = admin.delete(f"{API}/ministers/1")
    assert response.status_code == 409
    assert "3 terminach" in _message(response)


def test_minister_with_past_terms_is_deactivated_and_can_return(admin: TestClient, sql: Sql) -> None:
    sql("DELETE FROM sz_terminy WHERE data > :day", day=PAST)
    assert admin.delete(f"{API}/ministers/1").status_code == 200
    assert sql("SELECT aktywny FROM sz_szafarze WHERE id = 1") == [(False,)]
    assert admin.get("/api/v1/schedule").json()["terms"][0]["assignments"][0]["current"] == "Testowy"
    assert admin.post(f"{API}/ministers", json={"last_name": "Testowy"}).status_code == 201
    assert sql("SELECT aktywny FROM sz_szafarze WHERE id = 1") == [(True,)]


# ---------- osiedla ----------


def test_new_district_appears_in_every_term_without_minister(admin: TestClient) -> None:
    assert admin.post(f"{API}/districts", json={"code": "u"}).status_code == 201
    schedule = admin.get("/api/v1/schedule").json()
    assert schedule["districts"][-1] == {"code": "U", "name": "Osiedle U"}
    assert all(t["assignments"][-1]["current"] is None for t in schedule["terms"])
    url = f"/api/v1/schedule/{SUNDAY}/assignments/U"
    assert admin.put(url, json={"minister": "Żółty", "previous": None}).status_code == 204


@pytest.mark.parametrize("code", ["", "ABCDE", "a b", "<b>"])
def test_invalid_district_code(admin: TestClient, code: str) -> None:
    assert admin.post(f"{API}/districts", json={"code": code}).status_code == 422


def test_renaming_district_moves_related_data(admin: TestClient, sql: Sql) -> None:
    patient = admin.post("/api/v1/patients", json=PATIENT).json()
    admin.put(f"/api/v1/visits/{SUNDAY}/{patient['id']}", json={"district": "W"})
    assert admin.put(f"{API}/districts/W", json={"code": "W1", "name": "Nowa"}).status_code == 200
    assert admin.put(f"{API}/districts/W1", json={"code": "T2"}).status_code == 409
    assert sql("SELECT osiedle FROM sz_chorzy UNION SELECT osiedle FROM sz_wizyty") == [("W1",)]
    assert admin.get("/api/v1/schedule").json()["terms"][0]["assignments"][0]["current"] == "Testowy"


def test_district_with_patients_and_last_district_are_protected(admin: TestClient) -> None:
    patient = admin.post("/api/v1/patients", json=PATIENT).json()
    assert admin.delete(f"{API}/districts/W").status_code == 409
    admin.delete(f"/api/v1/patients/{patient['id']}")
    assert admin.delete(f"{API}/districts/W").status_code == 200
    assert "co najmniej jedno" in _message(admin.delete(f"{API}/districts/T2"))


# ---------- terminy ----------


def test_term_add_and_validation(admin: TestClient) -> None:
    body = {"date": "2026-12-20", "name": "IV Niedziela", "assignments": {"W": "Żółty", "T2": "Testowy"}}
    assert admin.post(f"{API}/terms", json=body).status_code == 201
    assert admin.post(f"{API}/terms", json=body).status_code == 409
    incomplete = {**body, "date": "2026-12-27", "assignments": {"W": "Żółty"}}
    assert _message(admin.post(f"{API}/terms", json=incomplete)) == "Wybierz szafarza dla osiedla: T2."
    assert admin.post(f"{API}/terms", json={**body, "date": "2026-02-30"}).status_code == 422


def test_moving_term_keeps_visits_and_records_changes(admin: TestClient, sql: Sql) -> None:
    patient = admin.post("/api/v1/patients", json=PATIENT).json()
    admin.put(f"/api/v1/visits/{SUNDAY}/{patient['id']}", json={"district": "W"})
    body = {"date": "2026-12-05", "name": "Sobota", "assignments": {"W": "Żółty", "T2": "Przykładny"}}
    assert admin.put(f"{API}/terms/{SUNDAY}", json=body).status_code == 200
    assert sql("SELECT data::text FROM sz_wizyty") == [("2026-12-05",)]
    assert sql("SELECT z_szafarza, na_szafarza FROM sz_zmiany_szafarzy") == [("Testowy", "Żółty")]
    assert sql("SELECT count(*) FROM sz_przydzialy WHERE data = '2026-12-05'") == [(2,)]
    assert sql("SELECT count(*) FROM sz_terminy WHERE data = :day", day=SUNDAY) == [(0,)]
    occupied = {**body, "date": NEXT_SUNDAY}
    assert admin.put(f"{API}/terms/2026-12-05", json=occupied).status_code == 409


def test_past_term_may_keep_removed_minister(admin: TestClient, sql: Sql) -> None:
    sql("UPDATE sz_szafarze SET aktywny = false WHERE id = 1")
    body = {"date": PAST, "name": "Poprawiona nazwa", "assignments": {"W": "Testowy", "T2": "Przykładny"}}
    assert admin.put(f"{API}/terms/{PAST}", json=body).status_code == 200
    moved = {**body, "assignments": {"W": "Przykładny", "T2": "Testowy"}}
    assert admin.put(f"{API}/terms/{PAST}", json=moved).status_code == 400


def test_deleting_term_removes_visits(admin: TestClient, sql: Sql) -> None:
    patient = admin.post("/api/v1/patients", json=PATIENT).json()
    admin.put(f"/api/v1/visits/{SUNDAY}/{patient['id']}", json={"district": "W"})
    assert admin.delete(f"{API}/terms/{SUNDAY}").status_code == 200
    assert sql("SELECT count(*) FROM sz_wizyty") == [(0,)]
    assert admin.delete(f"{API}/terms/{SUNDAY}").status_code == 404


# ---------- atrybuty i log ----------


def test_names_hidden(admin: TestClient) -> None:
    assert admin.put(f"{API}/names-hidden", json={"value": True}).status_code == 200
    assert admin.get("/api/v1/schedule").json()["names_hidden"] is True
    assert admin.put(f"{API}/names-hidden", json={"value": "tak"}).status_code == 422


def test_retention_deletes_only_old_entries(admin: TestClient, sql: Sql) -> None:
    sql(
        "INSERT INTO sz_logs (opis, czas) VALUES "
        "('stary', now() - interval '7 months'), ('nowy', now() - interval '5 months')"
    )
    sql("INSERT INTO sz_zmiany_szafarzy (czas, data, osiedle) VALUES (now() - interval '7 months', now(), 'W')")
    assert admin.put(f"{API}/retention-months", json={"value": 7}).status_code == 422
    assert admin.put(f"{API}/retention-months", json={"value": 6}).status_code == 200
    assert sql("SELECT opis FROM sz_logs WHERE opis IN ('stary', 'nowy')") == [("nowy",)]
    assert sql("SELECT count(*) FROM sz_zmiany_szafarzy") == [(0,)]


def test_log_is_paged_from_newest(admin: TestClient, sql: Sql) -> None:
    sql("INSERT INTO sz_logs (opis) SELECT 'wpis ' || n FROM generate_series(1, 45) n")
    first = admin.get(f"{API}/logs", params={"limit": 20}).json()
    assert (len(first["entries"]), first["has_more"]) == (20, True)
    assert first["entries"][0]["description"] == "wpis 45"
    last = admin.get(f"{API}/logs", params={"limit": 20, "before": first["entries"][-1]["id"] - 20}).json()
    assert (len(last["entries"]), last["has_more"]) == (5, False)
    assert admin.get(f"{API}/logs", params={"limit": 5000}).status_code == 422
