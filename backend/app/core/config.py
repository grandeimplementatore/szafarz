"""Konfiguracja aplikacji odczytywana wyłącznie ze zmiennych środowiskowych."""

import os
from collections.abc import Mapping
from enum import StrEnum
from pathlib import Path

from pydantic import BaseModel, ConfigDict, SecretStr

REPO_ROOT = Path(__file__).resolve().parents[3]
SSL_MODES = {"disable", "prefer", "require", "verify-ca", "verify-full"}
SECURE_SSL_MODES = {"require", "verify-ca", "verify-full"}


class ConfigurationError(RuntimeError):
    """Brakująca lub niebezpieczna konfiguracja – aplikacja nie powinna wystartować."""


class Zone(StrEnum):
    """Strefy chronione osobnymi hasłami. Wartości są zapisywane w bazie (sz_sesje.strefa)."""

    COMMUNITY = "wspolnota"
    SETTINGS = "ustawienia"


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True)

    production: bool
    database_url: SecretStr
    database_sslmode: str
    passwords: dict[Zone, SecretStr]
    trust_proxy: bool
    frontend_dist: Path


def _sqlalchemy_url(raw: str) -> str:
    """Heroku podaje adres `postgres://`; SQLAlchemy wymaga nazwy sterownika."""
    for prefix in ("postgres://", "postgresql://"):
        if raw.startswith(prefix):
            return "postgresql+psycopg://" + raw.removeprefix(prefix)
    return raw


def load_settings(env: Mapping[str, str] = os.environ) -> Settings:
    on_heroku = bool(env.get("DYNO"))
    production = on_heroku or env.get("APP_ENV") == "production"
    database_url = env.get("DATABASE_URL", "")
    if not database_url:
        raise ConfigurationError("Brak zmiennej DATABASE_URL")
    sslmode = env.get("DATABASE_SSLMODE") or ("require" if production else "prefer")
    if sslmode not in SSL_MODES:
        raise ConfigurationError("Nieprawidłowa wartość DATABASE_SSLMODE")
    if on_heroku and sslmode not in SECURE_SSL_MODES:
        raise ConfigurationError("Na produkcji połączenie z bazą musi używać TLS (DATABASE_SSLMODE=require)")
    return Settings(
        production=production,
        database_url=SecretStr(_sqlalchemy_url(database_url)),
        database_sslmode=sslmode,
        passwords={
            Zone.COMMUNITY: SecretStr(env.get("COMMUNITY_ENTRY", "")),
            Zone.SETTINGS: SecretStr(env.get("SETTING_ENTRY", "")),
        },
        # Nagłówkowi X-Forwarded-For ufamy tylko za routerem Heroku.
        trust_proxy=on_heroku,
        frontend_dist=Path(env.get("FRONTEND_DIST") or REPO_ROOT / "frontend" / "dist"),
    )
