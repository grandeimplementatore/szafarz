"""Harmonogram, chorzy, wizyty, log i zdarzenia prywatności."""

from collections.abc import Callable
from typing import Any
from uuid import uuid4

import pytest
from conftest import NEXT_SUNDAY, PAST, PATIENT, SUNDAY
from starlette.testclient import TestClient

Sql = Callable[..., list[Any]]


def _message(response: Any) -> str:
    return str(response.json()["error"]["message"])


def _logs(sql: Sql) -> list[tuple[str, str]]:
    return sql("SELECT opis, zmiana FROM sz_logs ORDER BY id")


# ---------- harmonogram ----------


def test_schedule_contains_plan_and_planning_date(community: TestClient) -> None:
    data = community.get("/api/v1/schedule").json()
    assert data["today"] == "2026-12-02"
    assert data["planning_date"] == SUNDAY
    assert data["ministers"] == ["Przykładny", "Testowy", "Żółty"]
    assert [t["date"] for t in data["terms"]] == [PAST, SUNDAY, "2026-12-08", NEXT_SUNDAY]
    assert data["terms"][1]["assignments"][0] == {
        "district": "W",
        "planned": "Testowy",
        "current": "Testowy",
        "changed": False,
    }


def test_minister_swap_and_restore(community: TestClient, sql: Sql) -> None:
    url = f"/api/v1/schedule/{SUNDAY}/assignments/W"
    assert community.put(url, json={"minister": "Żółty", "previous": "Testowy"}).status_code == 204
    schedule = community.get("/api/v1/schedule").json()
    assert schedule["terms"][1]["assignments"][0]["current"] == "Żółty"
    assert schedule["terms"][1]["assignments"][0]["changed"] is True
    assert (schedule["changes"][0]["from_minister"], schedule["changes"][0]["to_minister"]) == ("Testowy", "Żółty")
    assert _logs(sql)[-1] == (
        "Zmieniono szafarza w harmonogramie",
        f"{SUNDAY}, osiedle W: Testowy → Żółty",
    )
    # None przywraca szafarza z harmonogramu
    assert community.put(url, json={"minister": None, "previous": "Żółty"}).status_code == 204
    assert community.get("/api/v1/schedule").json()["terms"][1]["assignments"][0]["changed"] is False


def test_minister_swap_conflict_and_errors(community: TestClient) -> None:
    url = f"/api/v1/schedule/{SUNDAY}/assignments/W"
    stale = community.put(url, json={"minister": "Żółty", "previous": "Przykładny"})
    assert stale.status_code == 409
    assert "Testowy" in _message(stale)
    assert community.put(url, json={"minister": "Obcy", "previous": "Testowy"}).status_code == 400
    unknown = "/api/v1/schedule/2030-01-01/assignments/W"
    assert community.put(unknown, json={"minister": "Żółty", "previous": None}).status_code == 404
    past = f"/api/v1/schedule/{PAST}/assignments/W"
    assert community.put(past, json={"minister": "Żółty", "previous": "Testowy"}).status_code == 409


# ---------- chorzy ----------


def test_patient_lifecycle(community: TestClient, sql: Sql) -> None:
    created = community.post("/api/v1/patients", json={**PATIENT, "first_name": "  Anna   Maria "})
    assert created.status_code == 201
    patient = created.json()
    assert patient["first_name"] == "Anna Maria"
    assert patient["notes"] == "Domofon\n12"

    body = {**PATIENT, "floor": "parter", "version": patient["version"]}
    updated = community.put(f"/api/v1/patients/{patient['id']}", json=body)
    assert updated.status_code == 200
    assert updated.json()["version"] != patient["version"]
    assert "piętro: „3” → „parter”" in _logs(sql)[-1][1]

    assert community.delete(f"/api/v1/patients/{patient['id']}").status_code == 204
    assert community.get("/api/v1/patients").json() == []
    # ponowne usunięcie nie jest błędem i nie tworzy wpisu w logu
    count = len(_logs(sql))
    assert community.delete(f"/api/v1/patients/{patient['id']}").status_code == 204
    assert len(_logs(sql)) == count


def test_simultaneous_edit_is_reported_as_conflict(community: TestClient, patient: dict[str, Any]) -> None:
    url = f"/api/v1/patients/{patient['id']}"
    body = {**PATIENT, "version": patient["version"]}
    assert community.put(url, json={**body, "floor": "1"}).status_code == 200
    assert community.put(url, json={**body, "floor": "2"}).status_code == 409
    assert community.get("/api/v1/patients").json()[0]["floor"] == "1"


def test_unchanged_edit_keeps_version_and_log(community: TestClient, patient: dict[str, Any], sql: Sql) -> None:
    before = len(_logs(sql))
    response = community.put(f"/api/v1/patients/{patient['id']}", json={**PATIENT, "version": patient["version"]})
    assert response.json()["version"] == patient["version"]
    assert len(_logs(sql)) == before


def test_repeated_request_does_not_duplicate_patient(community: TestClient) -> None:
    headers = {"Idempotency-Key": str(uuid4())}
    first = community.post("/api/v1/patients", json=PATIENT, headers=headers)
    second = community.post("/api/v1/patients", json=PATIENT, headers=headers)
    assert first.json()["id"] == second.json()["id"]
    assert len(community.get("/api/v1/patients").json()) == 1


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"last_name": "  "}, "Uzupełnij pole: nazwisko."),
        ({"notes": "x" * 1001}, "Pole „uwagi” może mieć najwyżej 1000 znaków."),
        ({"street": "ul.\u0000"}, "Tekst zawiera niedozwolone znaki."),
        ({"id": "wlasny"}, "Nieprawidłowe dane."),
        ({"first_name": 5}, "Nieprawidłowe dane."),
    ],
)
def test_invalid_patient_is_rejected(community: TestClient, change: dict[str, Any], message: str) -> None:
    response = community.post("/api/v1/patients", json={**PATIENT, **change})
    assert response.status_code == 422
    assert _message(response) == message


def test_unknown_district_and_patient(community: TestClient) -> None:
    assert community.post("/api/v1/patients", json={**PATIENT, "district": "XX"}).status_code == 400
    missing = community.put(f"/api/v1/patients/{uuid4()}", json={**PATIENT, "version": "1"})
    assert missing.status_code == 404


def test_sql_and_html_are_stored_as_plain_text(community: TestClient, sql: Sql) -> None:
    nasty = "'); DROP TABLE sz_chorzy; -- <script>alert(1)</script>"
    response = community.post("/api/v1/patients", json={**PATIENT, "notes": nasty})
    assert response.json()["notes"] == nasty
    assert sql("SELECT count(*) FROM sz_chorzy") == [(1,)]


# ---------- wizyty ----------


def test_visit_plan_move_and_cancel(community: TestClient, patient: dict[str, Any], sql: Sql) -> None:
    url = f"/api/v1/visits/{SUNDAY}/{patient['id']}"
    assert community.put(url, json={"district": "W"}).status_code == 204
    assert community.put(url, json={"district": "W"}).status_code == 204
    assert community.put(url, json={"district": "T2"}).status_code == 204
    assert community.get("/api/v1/visits").json() == [{"date": SUNDAY, "patient_id": patient["id"], "district": "T2"}]
    assert community.delete(url).status_code == 204
    assert community.delete(url).status_code == 204
    assert [d for d, _ in _logs(sql)[1:]] == ["Zaplanowano wizytę", "Przeniesiono wizytę", "Usunięto wizytę z planu"]


@pytest.mark.parametrize("day", [PAST, NEXT_SUNDAY, "2026-12-08", "2030-01-06"])
def test_only_nearest_sunday_can_be_planned(community: TestClient, patient: dict[str, Any], day: str) -> None:
    response = community.put(f"/api/v1/visits/{day}/{patient['id']}", json={"district": "W"})
    assert response.status_code == 409


def test_visit_of_missing_patient(community: TestClient) -> None:
    response = community.put(f"/api/v1/visits/{SUNDAY}/{uuid4()}", json={"district": "W"})
    assert response.status_code == 404


def test_deleting_patient_removes_visits(community: TestClient, patient: dict[str, Any], sql: Sql) -> None:
    community.put(f"/api/v1/visits/{SUNDAY}/{patient['id']}", json={"district": "W"})
    community.delete(f"/api/v1/patients/{patient['id']}")
    assert sql("SELECT count(*) FROM sz_wizyty") == [(0,)]
    assert "(usunięte wizyty: 1)" in _logs(sql)[-1][1]


# ---------- log i prywatność ----------


def test_reveal_and_hide_are_logged_with_ip(community: TestClient, patient: dict[str, Any], sql: Sql) -> None:
    everyone = {"action": "revealed", "page": "planner"}
    one = {"action": "hidden", "page": "patients", "patient_id": patient["id"]}
    assert community.post("/api/v1/privacy-events", json=everyone).status_code == 204
    assert community.post("/api/v1/privacy-events", json=one).status_code == 204
    rows = sql("SELECT opis, adres_ip FROM sz_logs ORDER BY id DESC LIMIT 2")
    assert rows == [("Ukryto nazwisko chorego", "testclient"), ("Odkryto nazwiska chorych", "testclient")]
    unknown = {**one, "patient_id": "nie-ma"}
    assert community.post("/api/v1/privacy-events", json=unknown).status_code == 404


def test_failed_write_leaves_no_log(community: TestClient, sql: Sql) -> None:
    community.post("/api/v1/patients", json={**PATIENT, "district": "XX"})
    assert _logs(sql) == []
