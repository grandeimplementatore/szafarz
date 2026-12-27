"""Ustawienia: szafarze, osiedla, terminy harmonogramu i atrybuty aplikacji."""

from datetime import date
from typing import Any

from sqlalchemy import Select, delete, func, or_, select, update
from sqlalchemy.orm import Session

from app.core import clock
from app.core.errors import AppError, ConflictError, NotFoundError
from app.core.text import polish_key
from app.db.models import Assignment, District, Minister, Patient, ScheduleChange, Term, Visit
from app.db.session import write_transaction
from app.repositories import attributes
from app.repositories import schedule as repo
from app.schemas.settings import (
    DistrictData,
    MinisterData,
    SettingsDistrict,
    SettingsMinister,
    SettingsOut,
    SettingsTerm,
    TermData,
)
from app.services import audit
from app.services.schedule import record_change

effective_minister = func.coalesce(Assignment.current_id, Assignment.planned_id)


def _polish_date(day: date) -> str:
    return f"{day:%d.%m.%Y}"


def _full_name(first_name: str | None, last_name: str) -> str:
    return f"{first_name} {last_name}" if first_name else last_name


def _in_terms(count: int) -> str:
    return f"{count} {'terminie' if count == 1 else 'terminach'}"


# ---------- odczyt ----------


def get_settings(db: Session) -> SettingsOut:
    today = clock.today()
    upcoming = _counts(
        db,
        select(effective_minister, func.count()).where(Assignment.day >= today).group_by(effective_minister),
    )
    patients = _counts(db, select(Patient.district, func.count()).group_by(Patient.district))
    visits_by_district = _counts(
        db, select(Visit.district, func.count()).where(Visit.day >= today).group_by(Visit.district)
    )
    visits_by_day = _counts(db, select(Visit.day, func.count()).group_by(Visit.day))
    names = repo.minister_names(db)
    by_day: dict[date, dict[str, str]] = {}
    for (day, district), row in repo.assignments(db).items():
        minister = row.effective_id
        by_day.setdefault(day, {})[district] = names.get(minister, "") if minister is not None else ""

    return SettingsOut(
        ministers=[
            SettingsMinister(
                id=m.id, last_name=m.last_name, first_name=m.first_name or "", upcoming=upcoming.get(m.id, 0)
            )
            for m in sorted(repo.active_ministers(db), key=lambda m: polish_key(m.last_name))
        ],
        districts=[
            SettingsDistrict(
                code=d.code,
                name=d.name,
                patients=patients.get(d.code, 0),
                upcoming_visits=visits_by_district.get(d.code, 0),
            )
            for d in repo.districts(db)
        ],
        terms=[
            SettingsTerm(
                date=t.day,
                name=t.name,
                visits=visits_by_day.get(t.day, 0),
                past=t.day < today,
                assignments=by_day.get(t.day, {}),
            )
            for t in repo.terms(db)
        ],
        names_hidden=attributes.names_hidden(db),
        retention_months=attributes.retention_months(db),
    )


def _counts(db: Session, query: Select[tuple[Any, int]]) -> dict[Any, int]:
    """Wynik zapytania „klucz, liczba” jako słownik (kluczem bywa kod osiedla, data albo id szafarza)."""
    return dict(db.execute(query).tuples().all())


# ---------- szafarze ----------


def _active_minister(db: Session, minister_id: int) -> Minister:
    minister = db.get(Minister, minister_id)
    if minister is None or not minister.active:
        raise NotFoundError("Nie ma takiego szafarza.")
    return minister


def add_minister(db: Session, data: MinisterData, ip: str | None) -> str:
    with write_transaction(db):
        existing = db.scalar(select(Minister).where(func.lower(Minister.last_name) == data.last_name.lower()))
        if existing is not None and existing.active:
            raise ConflictError(f"Szafarz o nazwisku „{data.last_name}” już jest na liście.")
        if existing is not None:
            # Usunięty wcześniej szafarz wraca na listę razem ze swoją historią.
            existing.active = True
            existing.last_name = data.last_name
            existing.first_name = data.first_name or None
        else:
            db.add(Minister(last_name=data.last_name, first_name=data.first_name or None))
        name = _full_name(data.first_name, data.last_name)
        audit.record(db, "Dodano szafarza", name + (" (przywrócony na listę)" if existing else ""), ip)
    return f"Dodano szafarza: {name}."


def update_minister(db: Session, minister_id: int, data: MinisterData, ip: str | None) -> str:
    with write_transaction(db):
        minister = _active_minister(db, minister_id)
        duplicate = db.scalar(
            select(Minister.id).where(
                func.lower(Minister.last_name) == data.last_name.lower(), Minister.id != minister_id
            )
        )
        if duplicate is not None:
            raise ConflictError(f"Szafarz o nazwisku „{data.last_name}” już istnieje.")
        changes = []
        if minister.last_name != data.last_name:
            changes.append(f"nazwisko: {audit.quoted(minister.last_name)} → {audit.quoted(data.last_name)}")
        if (minister.first_name or "") != data.first_name:
            changes.append(f"imię: {audit.quoted(minister.first_name)} → {audit.quoted(data.first_name)}")
        minister.last_name = data.last_name
        minister.first_name = data.first_name or None
        if changes:
            audit.record(db, "Zmieniono dane szafarza", "; ".join(changes), ip)
    return f"Zapisano zmiany: {_full_name(data.first_name, data.last_name)}."


def delete_minister(db: Session, minister_id: int, ip: str | None) -> str:
    with write_transaction(db):
        minister = _active_minister(db, minister_id)
        name = minister.last_name
        upcoming = _count(
            db,
            select(func.count())
            .select_from(Assignment)
            .where(effective_minister == minister_id, Assignment.day >= clock.today()),
        )
        if upcoming:
            raise ConflictError(
                f"{name} ma przydział w {_in_terms(upcoming)} od dziś. Najpierw przypisz tam innego szafarza "
                "w Harmonogramie albo usuń te terminy."
            )
        used = _count(
            db,
            select(func.count())
            .select_from(Assignment)
            .where(or_(Assignment.current_id == minister_id, Assignment.planned_id == minister_id)),
        )
        if used:
            minister.active = False  # nazwisko zostaje w minionych terminach
        else:
            db.delete(minister)
        audit.record(db, "Usunięto szafarza", name + (" (nazwisko zostaje w minionych terminach)" if used else ""), ip)
    return f"Usunięto szafarza: {name}."


def _count(db: Session, query: Select[tuple[int]]) -> int:
    return db.scalar(query) or 0


# ---------- osiedla ----------


def _district(db: Session, code: str) -> District:
    district = db.get(District, code)
    if district is None:
        raise NotFoundError("Nie ma takiego osiedla.")
    return district


def add_district(db: Session, data: DistrictData, ip: str | None) -> str:
    with write_transaction(db):
        if repo.district_exists(db, data.code):
            raise ConflictError(f"Osiedle {data.code} już jest na liście.")
        last = db.scalar(select(func.max(District.position))) or 0
        db.add(District(code=data.code, name=data.name, position=last + 1))
        db.flush()
        # W istniejących terminach nowe osiedle nie ma jeszcze szafarza – przypisuje się go w Harmonogramie.
        db.add_all(Assignment(day=t.day, district=data.code) for t in repo.terms(db))
        audit.record(db, "Dodano osiedle", f"{data.code} – {data.name}", ip)
    return f"Dodano osiedle {data.code}. W Harmonogramie przypisz do niego szafarzy w kolejnych terminach."


def update_district(db: Session, code: str, data: DistrictData, ip: str | None) -> str:
    with write_transaction(db):
        district = _district(db, code)
        changes = []
        if district.name != data.name:
            changes.append(f"nazwa: {audit.quoted(district.name)} → {audit.quoted(data.name)}")
        if data.code == code:
            district.name = data.name
        else:
            if repo.district_exists(db, data.code):
                raise ConflictError(f"Osiedle {data.code} już jest na liście.")
            changes.insert(0, f"kod: {audit.quoted(code)} → {audit.quoted(data.code)}")
            _rename_district(db, district, data)
        if changes:
            audit.record(db, "Zmieniono osiedle", "; ".join(changes), ip)
    return f"Zapisano zmiany osiedla {data.code}."


def _rename_district(db: Session, old: District, data: DistrictData) -> None:
    """Kod jest kluczem: nowy wpis, przeniesienie powiązanych danych i usunięcie starego wpisu."""
    db.add(District(code=data.code, name=data.name, position=old.position))
    db.flush()
    for model in (Patient, Visit, Assignment, ScheduleChange):
        db.execute(update(model).where(model.district == old.code).values(district=data.code))
    db.execute(delete(District).where(District.code == old.code))


def delete_district(db: Session, code: str, ip: str | None) -> str:
    with write_transaction(db):
        _district(db, code)
        if _count(db, select(func.count()).select_from(District)) <= 1:
            raise ConflictError("Musi zostać co najmniej jedno osiedle.")
        patients = _count(db, select(func.count()).select_from(Patient).where(Patient.district == code))
        if patients:
            raise ConflictError(
                f"Na osiedlu {code} jest {patients} {'chory' if patients == 1 else 'chorych'}. "
                "Najpierw przenieś ich na inne osiedle w „Nasi Chorzy”."
            )
        db.execute(delete(Visit).where(Visit.district == code))
        db.execute(delete(Assignment).where(Assignment.district == code))
        db.execute(delete(District).where(District.code == code))
        audit.record(db, "Usunięto osiedle", code, ip)
    return f"Usunięto osiedle {code}."


# ---------- terminy harmonogramu ----------


def add_term(db: Session, data: TermData, ip: str | None) -> str:
    with write_transaction(db):
        if db.get(Term, data.date) is not None:
            raise ConflictError(f"Termin {_polish_date(data.date)} już jest w harmonogramie.")
        ids = {m.last_name: m.id for m in repo.active_ministers(db)}
        codes = [d.code for d in repo.districts(db)]
        chosen = _resolve_ministers(codes, data.assignments, ids)
        db.add(Term(day=data.date, name=data.name))
        db.flush()
        db.add_all(
            Assignment(day=data.date, district=code, planned_id=chosen[code], current_id=chosen[code]) for code in codes
        )
        summary = ", ".join(f"{code}: {data.assignments[code]}" for code in codes)
        audit.record(db, "Dodano termin harmonogramu", f"{data.date} {audit.quoted(data.name)} – {summary}", ip)
    return f"Dodano termin {_polish_date(data.date)} ({data.name})."


def _resolve_ministers(codes: list[str], chosen: dict[str, str], ids: dict[str, int]) -> dict[str, int]:
    """Zamienia nazwiska na identyfikatory; każde osiedle musi mieć szafarza."""
    missing = [code for code in codes if chosen.get(code, "") not in ids]
    if missing:
        raise AppError(f"Wybierz szafarza dla osiedla: {', '.join(missing)}.")
    return {code: ids[chosen[code]] for code in codes}


def update_term(db: Session, day: date, data: TermData, ip: str | None) -> str:
    with write_transaction(db):
        term = db.get(Term, day)
        if term is None:
            raise NotFoundError("Nie ma takiego terminu.")
        names = repo.minister_names(db)
        active = {m.last_name: m.id for m in repo.active_ministers(db)}
        rows = {code: row for (row_day, code), row in repo.assignments(db).items() if row_day == day}
        before = {code: row.effective_id for code, row in rows.items()}
        codes = [d.code for d in repo.districts(db)]
        chosen: dict[str, int] = {}
        for code in codes:
            current = before.get(code)
            # Bez zmian może zostać także szafarz usunięty z listy (miniony termin).
            allowed = active | ({names[current]: current} if current is not None else {})
            chosen |= _resolve_ministers([code], data.assignments, allowed)

        changes = []
        if data.date != day:
            if db.get(Term, data.date) is not None:
                raise ConflictError(f"Termin {_polish_date(data.date)} już jest w harmonogramie.")
            changes.append(f"data: {day} → {data.date}")
        if term.name != data.name:
            changes.append(f"nazwa: {audit.quoted(term.name)} → {audit.quoted(data.name)}")
        if data.date != day:
            _move_term(db, day, data)
        else:
            term.name = data.name

        for code in codes:
            old = before.get(code)
            if old == chosen[code]:
                continue
            _assign(db, data.date, code, chosen[code], exists=code in rows)
            old_name = names[old] if old is not None else ""
            new_name = names[chosen[code]]
            record_change(db, data.date, code, old_name, new_name)
            changes.append(f"{code}: {old_name or '(brak)'} → {new_name}")
        if changes:
            audit.record(db, "Zmieniono termin harmonogramu", f"{data.date}: {'; '.join(changes)}", ip)
    return f"Zapisano termin {_polish_date(data.date)} ({data.name})."


def _move_term(db: Session, day: date, data: TermData) -> None:
    """Data jest kluczem terminu: nowy wpis, przeniesienie przydziałów, wizyt i historii, usunięcie starego."""
    db.add(Term(day=data.date, name=data.name))
    db.flush()
    for model in (Assignment, Visit, ScheduleChange):
        db.execute(
            update(model).where(model.day == day).values(day=data.date).execution_options(synchronize_session=False)
        )
    db.execute(delete(Term).where(Term.day == day))


def _assign(db: Session, day: date, code: str, minister_id: int, *, exists: bool) -> None:
    if exists:
        db.execute(
            update(Assignment)
            .where(Assignment.day == day, Assignment.district == code)
            .values(planned_id=minister_id, current_id=minister_id)
            .execution_options(synchronize_session=False)
        )
    else:
        db.add(Assignment(day=day, district=code, planned_id=minister_id, current_id=minister_id))


def delete_term(db: Session, day: date, ip: str | None) -> str:
    with write_transaction(db):
        term = db.get(Term, day)
        if term is None:
            raise NotFoundError("Nie ma takiego terminu.")
        name = term.name
        visits = _count(db, select(func.count()).select_from(Visit).where(Visit.day == day))
        # Przydziały i wizyty usuwa baza (ON DELETE CASCADE).
        db.execute(delete(Term).where(Term.day == day))
        suffix = f" (usunięte wizyty: {visits})" if visits else ""
        audit.record(db, "Usunięto termin harmonogramu", f"{day} {audit.quoted(name)}{suffix}", ip)
    return f"Usunięto termin {_polish_date(day)} ({name}) razem z zaplanowanymi na ten dzień wizytami."


# ---------- atrybuty ----------


def set_names_hidden(db: Session, value: bool, ip: str | None) -> str:
    with write_transaction(db):
        _change_attribute(db, attributes.NAMES_HIDDEN, "true" if value else "false", ip)
    return f"Nazwiska chorych będą domyślnie {'ukryte' if value else 'widoczne'}."


def set_retention(db: Session, months: int, ip: str | None) -> str:
    with write_transaction(db):
        _change_attribute(db, attributes.RETENTION_MONTHS, str(months), ip)
        audit.delete_expired(db)
    return f"Log zmian i historia harmonogramu będą przechowywane przez {months} miesięcy; starsze wpisy usunięto."


def _change_attribute(db: Session, key: str, value: str, ip: str | None) -> None:
    old = attributes.get(db, key)
    attributes.put(db, key, value)
    audit.record(db, "Zmieniono ustawienie", f"{key}: {old} → {value}", ip)
