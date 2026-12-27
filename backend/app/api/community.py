"""Dane wspólnoty: harmonogram, chorzy, wizyty, Słowo na dziś. Wymagają hasła wspólnoty."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Path, Query, Request

from app.api.dependencies import ClientIp, Db, require_community
from app.core import clock
from app.core.errors import AppError, TooManyRequestsError
from app.schemas.patients import PatientData, PatientOut, PatientUpdate, VisitOut, VisitUpdate
from app.schemas.privacy import PrivacyEvent
from app.schemas.readings import ReadingsOut
from app.schemas.schedule import AssignmentUpdate, ScheduleOut
from app.services import patients, privacy, schedule

router = APIRouter(dependencies=[Depends(require_community)])

PatientId = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-]{1,40}$")]
DistrictCode = Annotated[str, Path(min_length=1, max_length=10)]
READINGS_RANGE_DAYS = 400


@router.get("/schedule", tags=["harmonogram"])
def get_schedule(db: Db) -> ScheduleOut:
    return schedule.get_schedule(db)


@router.put("/schedule/{day}/assignments/{district}", status_code=204, tags=["harmonogram"])
def change_assignment(day: date, district: DistrictCode, body: AssignmentUpdate, db: Db, ip: ClientIp) -> None:
    schedule.change_assignment(db, day, district, body, ip)


@router.get("/patients", tags=["chorzy"])
def list_patients(db: Db) -> list[PatientOut]:
    return patients.list_patients(db)


@router.post("/patients", status_code=201, tags=["chorzy"])
def add_patient(
    body: PatientData, db: Db, ip: ClientIp, idempotency_key: Annotated[UUID | None, Header()] = None
) -> PatientOut:
    """Nagłówek Idempotency-Key (UUID) sprawia, że ponowione żądanie nie doda chorego drugi raz."""
    return patients.add_patient(db, body, idempotency_key, ip)


@router.put("/patients/{patient_id}", tags=["chorzy"])
def update_patient(patient_id: PatientId, body: PatientUpdate, db: Db, ip: ClientIp) -> PatientOut:
    return patients.update_patient(db, patient_id, body, ip)


@router.delete("/patients/{patient_id}", status_code=204, tags=["chorzy"])
def delete_patient(patient_id: PatientId, db: Db, ip: ClientIp) -> None:
    patients.delete_patient(db, patient_id, ip)


@router.get("/visits", tags=["wizyty"])
def list_visits(db: Db) -> list[VisitOut]:
    return patients.list_visits(db)


@router.put("/visits/{day}/{patient_id}", status_code=204, tags=["wizyty"])
def plan_visit(day: date, patient_id: PatientId, body: VisitUpdate, db: Db, ip: ClientIp) -> None:
    patients.plan_visit(db, day, patient_id, body.district, ip)


@router.delete("/visits/{day}/{patient_id}", status_code=204, tags=["wizyty"])
def cancel_visit(day: date, patient_id: PatientId, db: Db, ip: ClientIp) -> None:
    patients.cancel_visit(db, day, patient_id, ip)


@router.post("/privacy-events", status_code=204, tags=["chorzy"])
def record_privacy_event(request: Request, body: PrivacyEvent, db: Db, ip: ClientIp) -> None:
    if not request.app.state.event_limiter.hit(ip):
        raise TooManyRequestsError("Zbyt wiele zdarzeń w krótkim czasie.")
    privacy.record_event(db, body, ip)


@router.get("/readings", tags=["słowo na dziś"])
def get_readings(request: Request, day: Annotated[date, Query(alias="date")]) -> ReadingsOut:
    if abs((day - clock.today()).days) > READINGS_RANGE_DAYS:
        raise AppError("Data jest poza dozwolonym zakresem.")
    readings: ReadingsOut = request.app.state.readings.get(day)
    return readings
