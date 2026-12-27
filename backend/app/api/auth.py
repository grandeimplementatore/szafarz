"""Logowanie hasłem wspólnoty i hasłem Ustawień."""

import logging

from fastapi import APIRouter, Depends, Request, Response

from app import __version__
from app.api.dependencies import (
    AppSettings,
    ClientIp,
    Db,
    clear_session_cookie,
    read_token,
    require_community,
    set_session_cookie,
)
from app.core.config import Settings, Zone
from app.core.errors import TooManyRequestsError, UnauthorizedError
from app.schemas.auth import LoginRequest, SessionStatus
from app.services import sessions

logger = logging.getLogger("szafarz.security")
router = APIRouter(tags=["logowanie"])


def _status(request: Request, db: Db, settings: Settings) -> SessionStatus:
    community = sessions.is_valid(db, settings, Zone.COMMUNITY, read_token(request, settings, Zone.COMMUNITY))
    in_settings = community and sessions.is_valid(
        db, settings, Zone.SETTINGS, read_token(request, settings, Zone.SETTINGS)
    )
    return SessionStatus(community=community, settings=in_settings, version=__version__)


def _log_in(
    request: Request, response: Response, db: Db, settings: Settings, zone: Zone, body: LoginRequest, ip: str
) -> None:
    limiter = request.app.state.login_limiter
    key = f"{zone.value}|{ip}"
    # Próbę liczymy przed sprawdzeniem hasła, żeby równoległe żądania nie ominęły limitu.
    if not limiter.hit(key):
        logger.warning("login_blocked", extra={"zone": zone.value})
        raise TooManyRequestsError("Zbyt wiele błędnych prób. Spróbuj ponownie za 15 minut.")
    token = sessions.log_in(db, settings, zone, body.password.get_secret_value())
    if token is None:
        logger.warning("login_failed", extra={"zone": zone.value})
        raise UnauthorizedError("Nieprawidłowe hasło.")
    limiter.reset(key)
    logger.info("login_succeeded", extra={"zone": zone.value})
    set_session_cookie(response, settings, zone, token)


@router.get("/session")
def get_session(request: Request, db: Db, settings: AppSettings) -> SessionStatus:
    """Publiczny: mówi tylko, czy to urządzenie jest zalogowane."""
    return _status(request, db, settings)


@router.post("/session", status_code=204)
def log_in(
    request: Request, response: Response, db: Db, settings: AppSettings, ip: ClientIp, body: LoginRequest
) -> None:
    """Publiczny: logowanie hasłem wspólnoty (limit 10 prób na 15 minut z jednego adresu)."""
    _log_in(request, response, db, settings, Zone.COMMUNITY, body, ip)


@router.delete("/session", status_code=204)
def log_out(request: Request, response: Response, db: Db, settings: AppSettings) -> None:
    """Wylogowanie urządzenia z obu stref; sesje są usuwane z bazy."""
    tokens = [t for zone in Zone if (t := read_token(request, settings, zone))]
    sessions.log_out(db, tokens)
    for zone in Zone:
        clear_session_cookie(response, settings, zone)
    response.headers["Clear-Site-Data"] = '"cache", "storage"'


@router.post("/settings-session", status_code=204, dependencies=[Depends(require_community)])
def enter_settings(
    request: Request, response: Response, db: Db, settings: AppSettings, ip: ClientIp, body: LoginRequest
) -> None:
    _log_in(request, response, db, settings, Zone.SETTINGS, body, ip)


@router.delete("/settings-session", status_code=204, dependencies=[Depends(require_community)])
def leave_settings(request: Request, response: Response, db: Db, settings: AppSettings) -> None:
    if token := read_token(request, settings, Zone.SETTINGS):
        sessions.log_out(db, [token])
    clear_session_cookie(response, settings, Zone.SETTINGS)
