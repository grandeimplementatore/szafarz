"""Limit zdarzeń w oknie czasowym na klucz (adres IP).

Liczniki są w pamięci procesu: aplikacja działa na jednym dyno. Przy skalowaniu na wiele procesów
trzeba je przenieść do wspólnego magazynu (opisane w SECURITY.md).
"""

import time
from collections.abc import Callable
from threading import Lock

MAX_KEYS = 10_000


class RateLimiter:
    def __init__(self, window_s: float, limit: int, clock: Callable[[], float] = time.monotonic) -> None:
        self._window = window_s
        self._limit = limit
        self._clock = clock
        self._lock = Lock()
        self._hits: dict[str, tuple[float, int]] = {}

    def hit(self, key: str) -> bool:
        """Dolicza zdarzenie. Zwraca False, gdy limit jest przekroczony."""
        now = self._clock()
        with self._lock:
            if len(self._hits) >= MAX_KEYS:
                self._hits = {k: v for k, v in self._hits.items() if now - v[0] <= self._window}
            start, count = self._hits.get(key, (now, 0))
            if now - start > self._window:
                start, count = now, 0
            self._hits[key] = (start, count + 1)
            return count + 1 <= self._limit

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)
