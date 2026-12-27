"""Ustawienia. Wymagają hasła wspólnoty i dodatkowo hasła Ustawień."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from app.api.dependencies import ClientIp, Db, require_settings
from app.schemas.settings import (
    AuditPage,
    DistrictData,
    MessageOut,
    MinisterData,
    NamesHiddenUpdate,
    RetentionUpdate,
    SettingsOut,
    TermData,
)
from app.services import audit
from app.services import settings as service

router = APIRouter(prefix="/settings", tags=["ustawienia"], dependencies=[Depends(require_settings)])

# Górna granica = zakres typu integer / bigint w PostgreSQL.
MinisterId = Annotated[int, Path(ge=1, le=2**31 - 1)]
DistrictCode = Annotated[str, Path(min_length=1, max_length=10)]


@router.get("")
def get_settings(db: Db) -> SettingsOut:
    return service.get_settings(db)


@router.get("/logs")
def get_logs(
    db: Db,
    before: Annotated[int | None, Query(ge=1, le=2**63 - 1)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AuditPage:
    """Log interakcji od najnowszych; `before` = id ostatniego wczytanego wpisu."""
    return audit.page(db, before, limit)


@router.post("/ministers", status_code=201)
def add_minister(body: MinisterData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.add_minister(db, body, ip))


@router.put("/ministers/{minister_id}")
def update_minister(minister_id: MinisterId, body: MinisterData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.update_minister(db, minister_id, body, ip))


@router.delete("/ministers/{minister_id}")
def delete_minister(minister_id: MinisterId, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.delete_minister(db, minister_id, ip))


@router.post("/districts", status_code=201)
def add_district(body: DistrictData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.add_district(db, body, ip))


@router.put("/districts/{code}")
def update_district(code: DistrictCode, body: DistrictData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.update_district(db, code, body, ip))


@router.delete("/districts/{code}")
def delete_district(code: DistrictCode, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.delete_district(db, code, ip))


@router.post("/terms", status_code=201)
def add_term(body: TermData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.add_term(db, body, ip))


@router.put("/terms/{day}")
def update_term(day: date, body: TermData, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.update_term(db, day, body, ip))


@router.delete("/terms/{day}")
def delete_term(day: date, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.delete_term(db, day, ip))


@router.put("/names-hidden")
def set_names_hidden(body: NamesHiddenUpdate, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.set_names_hidden(db, body.value, ip))


@router.put("/retention-months")
def set_retention(body: RetentionUpdate, db: Db, ip: ClientIp) -> MessageOut:
    return MessageOut(message=service.set_retention(db, body.value, ip))
