"""Zapytania o chorych i wizyty."""

from collections.abc import Sequence
from datetime import date

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.models import Patient, Visit


def all_patients(db: Session) -> Sequence[Patient]:
    return db.scalars(select(Patient).order_by(Patient.last_name, Patient.first_name, Patient.id)).all()


def visits_on(db: Session, day: date) -> Sequence[Visit]:
    return db.scalars(select(Visit).where(Visit.day == day).order_by(Visit.planned_at, Visit.patient_id)).all()


def count_visits_of(db: Session, patient_id: str) -> int:
    return db.scalar(select(func.count()).select_from(Visit).where(Visit.patient_id == patient_id)) or 0


def delete_patient(db: Session, patient_id: str) -> None:
    """Wizyty usuwa baza (ON DELETE CASCADE)."""
    db.execute(delete(Patient).where(Patient.id == patient_id))
