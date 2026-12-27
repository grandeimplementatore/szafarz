"""Logowanie hasłem strefy."""

from pydantic import BaseModel, Field, SecretStr

from app.schemas.common import RequestModel


class LoginRequest(RequestModel):
    # Limit długości chroni przed kosztownym liczeniem skrótu z bardzo długiego hasła.
    password: SecretStr = Field(min_length=1, max_length=200)


class SessionStatus(BaseModel):
    community: bool
    settings: bool
    version: str
