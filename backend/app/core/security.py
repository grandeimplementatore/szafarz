"""Hasła stref i tokeny sesji. Wyłącznie standardowe algorytmy: Argon2id, scrypt, SHA-256, `secrets`."""

import hashlib
import hmac
import secrets
from functools import lru_cache

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import Zone

ARGON2_PREFIX = "$argon2id$"
_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(configured: str, given: str) -> bool:
    """Sprawdza hasło względem skrótu Argon2id albo – dla zgodności – zwykłego tekstu ze zmiennej środowiskowej."""
    if not configured:
        return False
    if configured.startswith(ARGON2_PREFIX):
        try:
            return _hasher.verify(configured, given)
        except (VerificationError, InvalidHashError):
            return False
    return hmac.compare_digest(configured.encode(), given.encode())


@lru_cache(maxsize=8)
def password_fingerprint(zone: Zone, configured: str) -> str:
    """Odcisk hasła zapisywany przy sesji: zmiana hasła unieważnia wszystkie sesje strefy.

    Scrypt (a nie szybki skrót) utrudnia odgadnięcie hasła komuś, kto zobaczyłby zawartość bazy.
    """
    salt = f"szafarz:{zone.value}".encode()
    return hashlib.scrypt(configured.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32).hex()


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def token_digest(token: str) -> str:
    """W bazie jest tylko skrót tokenu, więc jej wyciek nie pozwala przejąć sesji."""
    return hashlib.sha256(token.encode()).hexdigest()
