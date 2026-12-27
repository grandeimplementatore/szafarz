"""Słowo na dziś."""

from pydantic import BaseModel


class ReadingRow(BaseModel):
    label: str
    reference: str


class ReadingsOut(BaseModel):
    quote: str
    quote_reference: str
    rows: list[ReadingRow]
    url: str
