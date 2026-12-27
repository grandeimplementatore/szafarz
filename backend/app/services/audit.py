"""Log interakcji (sz_logs) oraz usuwanie danych po okresie przechowywania."""

import logging

from sqlalchemy import delete, func, select
from sqlalchemy.engine import CursorResult
from sqlalchemy.orm import Session

from app.db.models import AuditLog, LoginSession, ScheduleChange
from app.db.session import write_transaction
from app.repositories import attributes
from app.schemas.settings import AuditEntryOut, AuditPage

logger = logging.getLogger("szafarz.audit")


def quoted(value: str | None) -> str:
    return f"„{value}”" if value else "(puste)"


def record(db: Session, description: str, change: str, ip: str | None) -> None:
    """Dopisuje wpis w bieżącej transakcji, więc log i zmiana zapisują się razem albo wcale."""
    db.add(AuditLog(description=description, change=change, ip_address=ip))


def page(db: Session, before: int | None, limit: int) -> AuditPage:
    query = select(AuditLog).order_by(AuditLog.id.desc()).limit(limit + 1)
    if before is not None:
        query = query.where(AuditLog.id < before)
    rows = db.scalars(query).all()
    return AuditPage(
        entries=[
            AuditEntryOut(
                id=row.id,
                description=row.description,
                change=row.change,
                created_at=row.created_at,
                ip_address=row.ip_address,
            )
            for row in rows[:limit]
        ],
        has_more=len(rows) > limit,
    )


def delete_expired(db: Session) -> None:
    """Usuwa wpisy starsze niż okres przechowywania i wygasłe sesje (w transakcji wywołującego)."""
    cutoff = func.now() - func.make_interval(0, attributes.retention_months(db))
    deleted = {
        "deleted_logs": _rowcount(db.execute(delete(AuditLog).where(AuditLog.created_at < cutoff))),
        "deleted_changes": _rowcount(db.execute(delete(ScheduleChange).where(ScheduleChange.changed_at < cutoff))),
        "deleted_sessions": _rowcount(db.execute(delete(LoginSession).where(LoginSession.expires_at < func.now()))),
    }
    logger.info("retention_cleanup", extra=deleted)


def cleanup(db: Session) -> None:
    with write_transaction(db):
        delete_expired(db)


def _rowcount(result: object) -> int:
    return result.rowcount if isinstance(result, CursorResult) else 0
