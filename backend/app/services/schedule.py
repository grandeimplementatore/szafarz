"""Harmonogram: odczyt i zamiana szafarza w terminie."""

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import clock
from app.core.errors import AppError, ConflictError, NotFoundError
from app.core.text import polish_key
from app.db.models import Assignment, Minister, ScheduleChange
from app.db.session import write_transaction
from app.repositories import attributes
from app.repositories import schedule as repo
from app.schemas.schedule import (
    AssignmentOut,
    AssignmentUpdate,
    DistrictOut,
    ScheduleChangeOut,
    ScheduleOut,
    TermOut,
)
from app.services import audit

CHANGES_LIMIT = 500


def get_schedule(db: Session) -> ScheduleOut:
    today = clock.today()
    names = repo.minister_names(db)
    assigned = repo.assignments(db)
    districts = repo.districts(db)

    def assignment(day: date, district: str) -> AssignmentOut:
        row = assigned.get((day, district))
        planned = names.get(row.planned_id) if row and row.planned_id is not None else None
        effective = row.effective_id if row else None
        current = names.get(effective) if effective is not None else None
        return AssignmentOut(district=district, planned=planned, current=current, changed=current != planned)

    return ScheduleOut(
        today=today,
        planning_date=repo.nearest_sunday(db, today),
        names_hidden=attributes.names_hidden(db),
        districts=[DistrictOut(code=d.code, name=d.name) for d in districts],
        ministers=sorted((m.last_name for m in repo.active_ministers(db)), key=polish_key),
        terms=[
            TermOut(date=t.day, name=t.name, assignments=[assignment(t.day, d.code) for d in districts])
            for t in repo.terms(db)
        ],
        changes=[
            ScheduleChangeOut(
                changed_at=c.changed_at,
                date=c.day,
                district=c.district,
                from_minister=c.from_minister or "",
                to_minister=c.to_minister or "",
            )
            for c in repo.recent_changes(db, CHANGES_LIMIT)
        ],
    )


def change_assignment(db: Session, day: date, district: str, data: AssignmentUpdate, ip: str | None) -> None:
    with write_transaction(db):
        row = db.get(Assignment, (day, district))
        if row is None:
            raise NotFoundError("Nie ma takiego terminu lub osiedla w harmonogramie.")
        if day < clock.today():
            raise ConflictError("Ten termin już minął – nie można zmienić szafarza.")

        names = repo.minister_names(db)
        current = names.get(row.effective_id, "") if row.effective_id is not None else ""
        if (data.previous or "") != current:
            raise ConflictError(
                f"Ktoś inny zmienił w międzyczasie szafarza w tym terminie (teraz: {current or 'brak'})."
            )

        target_id = row.planned_id
        if data.minister:
            target_id = db.scalar(select(Minister.id).where(Minister.last_name == data.minister, Minister.active))
            if target_id is None:
                raise AppError("Nie ma takiego szafarza na liście.")
        if target_id == row.effective_id:
            return

        target = names.get(target_id, "") if target_id is not None else ""
        row.current_id = target_id
        record_change(db, day, district, current, target)
        audit.record(
            db,
            "Zmieniono szafarza w harmonogramie",
            f"{day}, osiedle {district}: {current or '(brak)'} → {target or '(brak)'}",
            ip,
        )


def record_change(db: Session, day: date, district: str, before: str, after: str) -> None:
    """Wpis w historii zmian. `clock_timestamp()` daje różne czasy także w obrębie jednej transakcji."""
    db.add(
        ScheduleChange(
            changed_at=func.clock_timestamp(),
            day=day,
            district=district,
            from_minister=before,
            to_minister=after,
        )
    )
