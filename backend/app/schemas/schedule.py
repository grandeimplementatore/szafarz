"""Harmonogram wizyt i zamiany szafarzy."""

import datetime as dt

from pydantic import BaseModel

from app.schemas.common import RequestModel, SingleLine


class DistrictOut(BaseModel):
    code: str
    name: str


class AssignmentOut(BaseModel):
    district: str
    planned: str | None
    current: str | None
    changed: bool


class TermOut(BaseModel):
    date: dt.date
    name: str
    assignments: list[AssignmentOut]


class ScheduleChangeOut(BaseModel):
    changed_at: dt.datetime
    date: dt.date
    district: str
    from_minister: str
    to_minister: str


class ScheduleOut(BaseModel):
    today: dt.date
    # Jedyny dzień, na który można planować wizyty: najbliższa niedziela z harmonogramu.
    planning_date: dt.date | None
    names_hidden: bool
    districts: list[DistrictOut]
    ministers: list[str]
    terms: list[TermOut]
    changes: list[ScheduleChangeOut]


class AssignmentUpdate(RequestModel):
    # None przywraca szafarza zapisanego w harmonogramie.
    minister: SingleLine | None
    # Szafarz widoczny na stronie przed zmianą – do wykrycia, że ktoś zmienił go w międzyczasie.
    previous: SingleLine | None
