"""Wspólne typy pól: normalizacja odstępów i odrzucanie znaków sterujących."""

import re
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict

# Znaki sterujące poza tabulatorem i końcem wiersza (m.in. NUL, którego PostgreSQL nie przyjmuje).
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


class RequestModel(BaseModel):
    """Dane wejściowe. Nieznane pola są odrzucane (ochrona przed mass assignment)."""

    model_config = ConfigDict(extra="forbid")


def _single_line(value: object) -> object:
    return re.sub(r"\s+", " ", value).strip() if isinstance(value, str) else value


def _multi_line(value: object) -> object:
    return re.sub(r"\r\n?", "\n", value).strip() if isinstance(value, str) else value


def _no_control_chars(value: str) -> str:
    if _CONTROL_CHARS.search(value):
        raise ValueError("Tekst zawiera niedozwolone znaki.")
    return value


SingleLine = Annotated[str, BeforeValidator(_single_line), AfterValidator(_no_control_chars)]
MultiLine = Annotated[str, BeforeValidator(_multi_line), AfterValidator(_no_control_chars)]


def check_length(value: str, label: str, maximum: int, minimum: int = 0) -> str:
    """Sprawdza długość i podaje po polsku, którego pola dotyczy błąd."""
    if len(value) < minimum:
        raise ValueError(
            f"Uzupełnij pole: {label}." if minimum == 1 else f"Pole „{label}” musi mieć co najmniej {minimum} znaki."
        )
    if len(value) > maximum:
        raise ValueError(f"Pole „{label}” może mieć najwyżej {maximum} znaków.")
    return value
