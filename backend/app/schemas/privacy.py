"""Zdarzenia odkrycia i ukrycia nazwisk chorych."""

from typing import Literal

from pydantic import Field

from app.schemas.common import RequestModel


class PrivacyEvent(RequestModel):
    action: Literal["revealed", "hidden"]
    page: Literal["patients", "planner"]
    # Brak identyfikatora = wszystkie nazwiska na stronie.
    patient_id: str | None = Field(default=None, max_length=40)
