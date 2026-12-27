"""Identyfikator bieżącego żądania – łączy odpowiedź dla użytkownika z wpisami w logach."""

from contextvars import ContextVar

_request_id: ContextVar[str] = ContextVar("request_id", default="-")


def current_request_id() -> str:
    return _request_id.get()


def set_request_id(value: str) -> None:
    _request_id.set(value)
