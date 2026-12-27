"""Kontrola działania dla monitoringu. Publiczna, bez szczegółów technicznych."""

from fastapi import APIRouter, Response
from sqlalchemy import text

from app.api.dependencies import Db

router = APIRouter(include_in_schema=False)


@router.get("/healthz")
def liveness() -> Response:
    """Proces działa (nie sprawdza bazy)."""
    return Response("ok", media_type="text/plain")


@router.get("/readyz")
def readiness(db: Db) -> Response:
    """Aplikacja może obsługiwać użytkowników: baza odpowiada (inaczej 503)."""
    db.execute(text("SELECT 1"))
    return Response("ok", media_type="text/plain")
