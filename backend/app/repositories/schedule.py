"""Zapytania o harmonogram: terminy, osiedla, szafarze, przydziały i historia zmian."""

from collections.abc import Sequence
from datetime import date

from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session

from app.db.models import Assignment, District, Minister, ScheduleChange, Term

SUNDAY = 7  # numer dnia tygodnia ISO


def districts(db: Session) -> Sequence[District]:
    return db.scalars(select(District).order_by(District.position, District.code)).all()


def district_exists(db: Session, code: str) -> bool:
    return db.get(District, code) is not None


def terms(db: Session) -> Sequence[Term]:
    return db.scalars(select(Term).order_by(Term.day)).all()


def assignments(db: Session) -> dict[tuple[date, str], Assignment]:
    """Wszystkie przydziały jednym zapytaniem (bez problemu N+1), indeksowane terminem i osiedlem."""
    return {(a.day, a.district): a for a in db.scalars(select(Assignment))}


def minister_names(db: Session) -> dict[int, str]:
    """Nazwiska wszystkich szafarzy, także nieaktywnych (widocznych w minionych terminach)."""
    return {row.id: row.last_name for row in db.execute(select(Minister.id, Minister.last_name))}


def active_ministers(db: Session) -> Sequence[Minister]:
    return db.scalars(select(Minister).where(Minister.active)).all()


def recent_changes(db: Session, limit: int) -> Sequence[ScheduleChange]:
    return db.scalars(
        select(ScheduleChange).order_by(ScheduleChange.changed_at.desc(), ScheduleChange.id.desc()).limit(limit)
    ).all()


def nearest_sunday(db: Session, today: date) -> date | None:
    """Najbliższa niedziela z harmonogramu (włącznie z dzisiejszą)."""
    return db.scalar(select(func.min(Term.day)).where(Term.day >= today, extract("isodow", Term.day) == SUNDAY))
