"""Ustawienia aplikacji zapisane w sz_atrybuty."""

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.models import Attribute

NAMES_HIDDEN = "nazwiska_ukryte"
RETENTION_MONTHS = "retencja_miesiecy"
DEFAULTS = {NAMES_HIDDEN: "false", RETENTION_MONTHS: "12"}


def get(db: Session, key: str) -> str:
    value = db.scalar(select(Attribute.value).where(Attribute.key == key))
    return DEFAULTS[key] if value is None else value


def put(db: Session, key: str, value: str) -> None:
    statement = insert(Attribute).values(key=key, value=value)
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[Attribute.key],
            set_={Attribute.value: value, Attribute.updated_at: func.now()},
        )
    )


def names_hidden(db: Session) -> bool:
    return get(db, NAMES_HIDDEN) == "true"


def retention_months(db: Session) -> int:
    raw = get(db, RETENTION_MONTHS)
    # Wartość spoza zakresu nie może ani wyłączyć sprzątania, ani skasować świeżych wpisów.
    return min(max(int(raw), 1), 120) if raw.isdigit() else 12
