"""Rejestrowanie odkrycia i ukrycia nazwisk chorych."""

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.models import Patient
from app.schemas.privacy import PrivacyEvent
from app.services import audit

PAGES = {"patients": "Nasi Chorzy", "planner": "Planner"}


def record_event(db: Session, event: PrivacyEvent, ip: str | None) -> None:
    verb = "Odkryto" if event.action == "revealed" else "Ukryto"
    direction = "ukryte → widoczne" if event.action == "revealed" else "widoczne → ukryte"
    page = f"strona: {PAGES[event.page]}"
    if event.patient_id is None:
        audit.record(db, f"{verb} nazwiska chorych", f"{page}, nazwiska: {direction}", ip)
    else:
        patient = db.get(Patient, event.patient_id)
        if patient is None:
            raise NotFoundError("Nie ma takiego chorego.")
        who = f"{patient.first_name} {patient.last_name} (osiedle {patient.district}) [id {patient.id}]"
        audit.record(db, f"{verb} nazwisko chorego", f"{page}, {who}, nazwisko: {direction}", ip)
    db.commit()
