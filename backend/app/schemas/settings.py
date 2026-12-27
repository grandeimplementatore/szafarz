"""Ustawienia: szafarze, osiedla, terminy, atrybuty i log interakcji."""

import datetime as dt
import re
from typing import Literal, Self

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import RequestModel, SingleLine, check_length

DISTRICT_CODE = re.compile(r"[A-ZĄĆĘŁŃÓŚŹŻ0-9]{1,4}")


class MinisterData(RequestModel):
    last_name: SingleLine
    first_name: SingleLine = ""

    @model_validator(mode="after")
    def _check_lengths(self) -> Self:
        check_length(self.last_name, "nazwisko", 40, 2)
        check_length(self.first_name, "imię", 40)
        return self


class DistrictData(RequestModel):
    code: SingleLine
    name: SingleLine = ""

    @field_validator("code")
    @classmethod
    def _check_code(cls, value: str) -> str:
        code = value.upper()
        if not DISTRICT_CODE.fullmatch(code):
            raise ValueError("Kod osiedla: 1–4 litery lub cyfry, np. W, T2, NO.")
        return code

    @model_validator(mode="after")
    def _default_name(self) -> Self:
        self.name = check_length(self.name, "nazwa", 60) or f"Osiedle {self.code}"
        return self


class TermData(RequestModel):
    date: dt.date
    name: SingleLine
    # kod osiedla → nazwisko szafarza
    assignments: dict[str, SingleLine] = Field(max_length=100)

    @model_validator(mode="after")
    def _check_name(self) -> Self:
        check_length(self.name, "nazwa dnia", 80, 1)
        return self


class NamesHiddenUpdate(RequestModel):
    value: bool = Field(strict=True)


class RetentionUpdate(RequestModel):
    value: Literal[6, 12, 24, 36]


class SettingsMinister(BaseModel):
    id: int
    last_name: str
    first_name: str
    upcoming: int


class SettingsDistrict(BaseModel):
    code: str
    name: str
    patients: int
    upcoming_visits: int


class SettingsTerm(BaseModel):
    date: dt.date
    name: str
    visits: int
    past: bool
    assignments: dict[str, str]


class SettingsOut(BaseModel):
    ministers: list[SettingsMinister]
    districts: list[SettingsDistrict]
    terms: list[SettingsTerm]
    names_hidden: bool
    retention_months: int


class MessageOut(BaseModel):
    message: str


class AuditEntryOut(BaseModel):
    id: int
    description: str
    change: str
    created_at: dt.datetime
    ip_address: str | None


class AuditPage(BaseModel):
    entries: list[AuditEntryOut]
    has_more: bool
