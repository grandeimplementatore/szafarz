"""Ustrukturyzowane logi (jeden obiekt JSON w wierszu) na standardowe wyjście."""

import json
import logging
import sys
from datetime import UTC, datetime

from app.core.request_context import current_request_id

# Pola z `extra=`, które wolno zapisać. Zamknięta lista chroni przed przypadkowym logowaniem danych osobowych.
ALLOWED_EXTRA = (
    "method",
    "path",
    "status",
    "duration_ms",
    "error_type",
    "zone",
    "deleted_logs",
    "deleted_changes",
    "deleted_sessions",
    "location",
)


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, object] = {
            "time": datetime.now(UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": current_request_id(),
        }
        entry.update({key: getattr(record, key) for key in ALLOWED_EXTRA if hasattr(record, key)})
        return json.dumps(entry, ensure_ascii=False)


def configure_logging() -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.INFO)
    # Klient HTTP loguje pełne adresy zapytań – wystarczą ostrzeżenia.
    for noisy in ("httpx", "httpx2", "httpcore", "httpcore2"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
