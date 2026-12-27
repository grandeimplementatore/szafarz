"""Sesje urządzeń po podaniu hasła strefy: tworzenie, sprawdzanie, przedłużanie i unieważnianie."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, update
from sqlalchemy.orm import Session

from app.core.config import Settings, Zone
from app.core.errors import UnavailableError
from app.core.security import new_session_token, password_fingerprint, token_digest, verify_password
from app.db.models import LoginSession

# Wspólnota: urządzenie pamięta logowanie 400 dni od ostatniego użycia. Ustawienia: 8 godzin, bez przedłużania.
LIFETIME = {Zone.COMMUNITY: timedelta(days=400), Zone.SETTINGS: timedelta(hours=8)}
RENEW_AFTER = timedelta(days=1)


def _configured_password(settings: Settings, zone: Zone) -> str:
    return settings.passwords[zone].get_secret_value()


def log_in(db: Session, settings: Settings, zone: Zone, password: str) -> str | None:
    """Zwraca token nowej sesji albo None przy błędnym haśle."""
    configured = _configured_password(settings, zone)
    if not configured:
        raise UnavailableError("Ta część aplikacji jest niedostępna – administrator nie ustawił hasła.")
    if not verify_password(configured, password):
        return None
    token = new_session_token()
    db.add(
        LoginSession(
            token_hash=token_digest(token),
            zone=zone.value,
            password_fingerprint=password_fingerprint(zone, configured),
            expires_at=datetime.now(UTC) + LIFETIME[zone],
        )
    )
    db.commit()
    return token


def is_valid(db: Session, settings: Settings, zone: Zone, token: str | None) -> bool:
    configured = _configured_password(settings, zone)
    session = db.get(LoginSession, token_digest(token)) if token and configured else None
    return (
        session is not None
        and session.zone == zone.value
        and session.expires_at > datetime.now(UTC)
        and session.password_fingerprint == password_fingerprint(zone, configured)
    )


def renew_if_due(db: Session, zone: Zone, token: str) -> bool:
    """Przedłuża ważną sesję wspólnoty, najwyżej raz na dobę. Zwraca True, gdy trzeba odświeżyć ciasteczko."""
    now = datetime.now(UTC)
    result = db.execute(
        update(LoginSession)
        .where(
            LoginSession.token_hash == token_digest(token),
            LoginSession.expires_at < now + LIFETIME[zone] - RENEW_AFTER,
        )
        .values(expires_at=now + LIFETIME[zone])
        .returning(LoginSession.token_hash)
    )
    renewed = result.first() is not None
    if renewed:
        db.commit()
    return renewed


def log_out(db: Session, tokens: list[str]) -> None:
    db.execute(delete(LoginSession).where(LoginSession.token_hash.in_([token_digest(t) for t in tokens])))
    db.commit()
