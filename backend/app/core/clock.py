"""Data „dzisiaj” w strefie czasowej parafii (serwer działa w UTC)."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

PARISH_TIMEZONE = ZoneInfo("Europe/Warsaw")


def today() -> date:
    return datetime.now(PARISH_TIMEZONE).date()
