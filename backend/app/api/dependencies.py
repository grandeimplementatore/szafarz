"""Zależności wspólne dla endpointów: baza, adres klienta, ochrona CSRF i autoryzacja."""

from collections.abc import Iterator
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings, Zone
from app.core.errors import ForbiddenError, TooManyRequestsError, UnauthorizedError
from app.services import sessions

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
APP_HEADER = "szafarz"


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db(request: Request) -> Iterator[Session]:
    with request.app.state.session_factory() as db:
        yield db


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Db = Annotated[Session, Depends(get_db)]


def get_client_ip(request: Request, settings: AppSettings) -> str:
    """Adres klienta. Za routerem Heroku ufamy wyłącznie ostatniemu wpisowi X-Forwarded-For – dopisuje go router."""
    ip = request.client.host if request.client else ""
    if settings.trust_proxy:
        forwarded = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        ip = forwarded[-1] if forwarded else ip
    return ip.removeprefix("::ffff:")[:45]


ClientIp = Annotated[str, Depends(get_client_ip)]


def verify_request_origin(request: Request) -> None:
    """Ochrona przed CSRF: własny nagłówek (obca strona nie wyśle go bez zgody CORS) i zgodny Origin przy zapisie."""
    if request.headers.get("x-requested-with") != APP_HEADER:
        raise ForbiddenError("Niedozwolone żądanie.")
    origin = request.headers.get("origin")
    if request.method not in SAFE_METHODS and origin and urlsplit(origin).netloc != request.headers.get("host"):
        raise ForbiddenError("Niedozwolone żądanie.")


def limit_writes(request: Request, ip: ClientIp) -> None:
    if request.method not in SAFE_METHODS and not request.app.state.write_limiter.hit(ip):
        raise TooManyRequestsError("Zbyt wiele zmian w krótkim czasie. Odczekaj chwilę.")


# ---------- ciasteczka sesji ----------


def cookie_name(settings: Settings, zone: Zone) -> str:
    # Przedrostek __Host- wymusza Secure i Path=/ oraz blokuje podstawienie ciasteczka z subdomeny.
    prefix = "__Host-" if settings.production else ""
    return f"{prefix}szafarz_{zone.value}"


def read_token(request: Request, settings: Settings, zone: Zone) -> str | None:
    return request.cookies.get(cookie_name(settings, zone))


def set_session_cookie(response: Response, settings: Settings, zone: Zone, token: str) -> None:
    response.set_cookie(
        cookie_name(settings, zone),
        token,
        max_age=int(sessions.LIFETIME[zone].total_seconds()),
        path="/",
        secure=settings.production,
        httponly=True,
        samesite="strict",
    )


def clear_session_cookie(response: Response, settings: Settings, zone: Zone) -> None:
    response.delete_cookie(
        cookie_name(settings, zone), path="/", secure=settings.production, httponly=True, samesite="strict"
    )


# ---------- autoryzacja ----------


def require_community(request: Request, response: Response, db: Db, settings: AppSettings) -> None:
    token = read_token(request, settings, Zone.COMMUNITY)
    if token is None or not sessions.is_valid(db, settings, Zone.COMMUNITY, token):
        raise UnauthorizedError("Podaj hasło wspólnoty.")
    if sessions.renew_if_due(db, Zone.COMMUNITY, token):
        set_session_cookie(response, settings, Zone.COMMUNITY, token)


def require_settings(
    request: Request, db: Db, settings: AppSettings, _: Annotated[None, Depends(require_community)]
) -> None:
    """Ustawienia wymagają obu haseł: wspólnoty i Ustawień."""
    if not sessions.is_valid(db, settings, Zone.SETTINGS, read_token(request, settings, Zone.SETTINGS)):
        raise UnauthorizedError("Wejście do ustawień wygasło – podaj hasło ponownie.")
