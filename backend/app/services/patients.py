"""Chorzy i planowanie wizyt. Każda operacja dotyczy jednego rekordu i zostawia wpis w logu."""

from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core import clock
from app.core.errors import AppError, ConflictError, NotFoundError
from app.db.models import Patient, Visit
from app.db.session import write_transaction
from app.repositories import patients as repo
from app.repositories import schedule as schedule_repo
from app.schemas.patients import FIELD_RULES, PatientData, PatientOut, PatientUpdate, VisitOut
from app.services import audit

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
PATIENT_GONE = "Tego chorego nie ma już na liście – ktoś go usunął."


def _version(patient: Patient) -> str:
    """Wersja rekordu = czas ostatniej zmiany w mikrosekundach (liczony na liczbach całkowitych, bez zaokrągleń)."""
    return str((patient.updated_at - EPOCH) // timedelta(microseconds=1))


def _to_out(p: Patient) -> PatientOut:
    return PatientOut(
        id=p.id,
        first_name=p.first_name,
        last_name=p.last_name,
        street=p.street,
        house_number=p.house_number,
        flat_number=p.flat_number or "",
        floor=p.floor or "",
        notes=p.notes or "",
        district=p.district,
        version=_version(p),
    )


def _label(p: Patient) -> str:
    return f"{p.first_name} {p.last_name}"


def _address(p: Patient) -> str:
    return f"{p.street} {p.house_number}" + (f"/{p.flat_number}" if p.flat_number else "")


def _require_district(db: Session, code: str) -> None:
    if not schedule_repo.district_exists(db, code):
        raise AppError("Nie ma takiego osiedla.")


def list_patients(db: Session) -> list[PatientOut]:
    return [_to_out(p) for p in repo.all_patients(db)]


def add_patient(db: Session, data: PatientData, request_key: UUID | None, ip: str | None) -> PatientOut:
    """Dodaje chorego. `request_key` staje się identyfikatorem, więc ponowione żądanie nie utworzy duplikatu."""
    with write_transaction(db):
        if request_key is not None and (existing := db.get(Patient, str(request_key))) is not None:
            return _to_out(existing)
        _require_district(db, data.district)
        patient = Patient(**data.model_dump())
        if request_key is not None:
            patient.id = str(request_key)
        db.add(patient)
        db.flush()
        db.refresh(patient)
        details = [_label(patient), _address(patient), f"osiedle {patient.district}"]
        if patient.floor:
            details.append(f"piętro {patient.floor}")
        if patient.notes:
            details.append(f"uwagi: {audit.quoted(patient.notes)}")
        audit.record(db, "Dodano chorego", f"{', '.join(details)} [id {patient.id}]", ip)
        return _to_out(patient)


def update_patient(db: Session, patient_id: str, data: PatientUpdate, ip: str | None) -> PatientOut:
    with write_transaction(db):
        patient = db.get(Patient, patient_id)
        if patient is None:
            raise NotFoundError(PATIENT_GONE)
        if data.version != _version(patient):
            raise ConflictError("Ktoś inny zmienił w międzyczasie dane tego chorego.")
        _require_district(db, data.district)

        before = _label(patient)
        changes = []
        for field, (label, _, _) in FIELD_RULES.items():
            old, new = getattr(patient, field) or "", getattr(data, field)
            if old != new:
                setattr(patient, field, new)
                changes.append(f"{label}: {audit.quoted(old)} → {audit.quoted(new)}")
        if changes:
            patient.updated_at = func.clock_timestamp()
            db.flush()
            db.refresh(patient)
            audit.record(db, "Zmieniono dane chorego", f"{before} [id {patient_id}]: {'; '.join(changes)}", ip)
        return _to_out(patient)


def delete_patient(db: Session, patient_id: str, ip: str | None) -> None:
    """Usuwa chorego razem z wizytami. Ponowne usunięcie nie jest błędem."""
    with write_transaction(db):
        patient = db.get(Patient, patient_id)
        if patient is None:
            return
        visits = repo.count_visits_of(db, patient_id)
        suffix = f" (usunięte wizyty: {visits})" if visits else ""
        audit.record(
            db,
            "Usunięto chorego",
            f"{_label(patient)}, osiedle {patient.district} [id {patient_id}]{suffix}",
            ip,
        )
        repo.delete_patient(db, patient_id)


def list_visits(db: Session) -> list[VisitOut]:
    """Wizyty zaplanowane na najbliższą niedzielę."""
    day = schedule_repo.nearest_sunday(db, clock.today())
    if day is None:
        return []
    return [VisitOut(date=v.day, patient_id=v.patient_id, district=v.district) for v in repo.visits_on(db, day)]


def _require_planning_date(db: Session, day: date) -> None:
    if day != schedule_repo.nearest_sunday(db, clock.today()):
        raise ConflictError("Wizyty można planować tylko na najbliższą niedzielę z harmonogramu.")


def plan_visit(db: Session, day: date, patient_id: str, district: str, ip: str | None) -> None:
    """Planuje wizytę albo przenosi już zaplanowaną na inne osiedle."""
    with write_transaction(db):
        _require_planning_date(db, day)
        patient = db.get(Patient, patient_id)
        if patient is None:
            raise NotFoundError(PATIENT_GONE)
        _require_district(db, district)
        visit = db.get(Visit, (day, patient_id))
        who = f"{_label(patient)} [id {patient_id}]"
        if visit is None:
            db.add(Visit(day=day, patient_id=patient_id, district=district))
            audit.record(db, "Zaplanowano wizytę", f"{day}, osiedle {district}: {who}", ip)
        elif visit.district != district:
            audit.record(db, "Przeniesiono wizytę", f"{day}: {who}, osiedle {visit.district} → {district}", ip)
            visit.district = district


def cancel_visit(db: Session, day: date, patient_id: str, ip: str | None) -> None:
    with write_transaction(db):
        _require_planning_date(db, day)
        visit = db.get(Visit, (day, patient_id))
        patient = db.get(Patient, patient_id)
        if visit is None or patient is None:
            return
        audit.record(
            db,
            "Usunięto wizytę z planu",
            f"{day}, osiedle {visit.district}: {_label(patient)} [id {patient_id}]",
            ip,
        )
        db.delete(visit)
