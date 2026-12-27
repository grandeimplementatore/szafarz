"""Chorzy i ich wizyty."""

import datetime as dt
from typing import Self

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import MultiLine, RequestModel, SingleLine, check_length

FIELD_RULES = {
    # pole: (etykieta, najmniejsza długość, największa długość)
    "first_name": ("imię", 1, 60),
    "last_name": ("nazwisko", 1, 80),
    "street": ("ulica", 1, 120),
    "house_number": ("nr domu", 1, 20),
    "flat_number": ("nr mieszkania", 0, 20),
    "floor": ("piętro", 0, 20),
    "notes": ("uwagi", 0, 1000),
    "district": ("osiedle", 1, 10),
}


class PatientData(RequestModel):
    first_name: SingleLine
    last_name: SingleLine
    street: SingleLine
    house_number: SingleLine
    flat_number: SingleLine = ""
    floor: SingleLine = ""
    notes: MultiLine = ""
    district: SingleLine

    @model_validator(mode="after")
    def _check_lengths(self) -> Self:
        for field, (label, minimum, maximum) in FIELD_RULES.items():
            check_length(getattr(self, field), label, maximum, minimum)
        return self


class PatientUpdate(PatientData):
    version: str = Field(max_length=32)


class PatientOut(BaseModel):
    id: str
    first_name: str
    last_name: str
    street: str
    house_number: str
    flat_number: str
    floor: str
    notes: str
    district: str
    # Zmienia się przy każdej edycji; odesłana ze starą wartością oznacza konflikt (409).
    version: str


class VisitOut(BaseModel):
    date: dt.date
    patient_id: str
    district: str


class VisitUpdate(RequestModel):
    district: SingleLine = Field(max_length=10)
