"""„Słowo na dziś” ze strony Archidiecezji Katowickiej.

Adres źródła jest stały, a z żądania pochodzi wyłącznie sprawdzona data – użytkownik nie ma wpływu na to,
z jakim serwerem łączy się aplikacja (ochrona przed SSRF).
"""

import logging
import re
import time
from collections.abc import Callable
from datetime import date
from html.parser import HTMLParser
from threading import Lock

import httpx2

from app.schemas.readings import ReadingRow, ReadingsOut

logger = logging.getLogger("szafarz.readings")

SOURCE_URL = "https://www.archidiecezjakatowicka.pl/slowo-na-dzisiaj"
USER_AGENT = "Szafarz (aplikacja wspolnoty szafarzy, parafia bl. Karoliny Kozkowny w Tychach)"
TIMEOUT_S = 6.0
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
TTL_OK_S = 6 * 3600.0
TTL_ERROR_S = 600.0
CACHE_SIZE = 60
QUOTE_MAX_WORDS = 22

HEADINGS = {
    "pierwsze czytanie": "I czytanie",
    "drugie czytanie": "II czytanie",
    "psalm": "Psalm",
    "psalm responsoryjny": "Psalm",
    "ewangelia": "Ewangelia",
}
OTHER_HEADINGS = {
    "śpiew przed ewangelią",
    "aklamacja",
    "formacja",
    "pomoc",
    "inne instytucje",
    "media",
    "kontakt",
}
BLOCK_TAGS = {
    "p",
    "div",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "section",
    "article",
    "header",
    "em",
    "i",
    "br",
}
SKIPPED_TAGS = {"script", "style", "noscript"}
_IN_PARENTHESES = re.compile(r"\(([^()]*\d[^()]*)\)\s*$")
_BARE_REFERENCE = re.compile(r"^[1-3]?\s?[A-ZŁŚŻŹ][a-ząęółśżźćń]{0,4}\.?\s\d")


class _LineExtractor(HTMLParser):
    """Zamienia HTML na listę wierszy zwykłego tekstu."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in SKIPPED_TAGS:
            self._skip_depth += 1
        elif tag in BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in SKIPPED_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
        elif tag in BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip_depth:
            # Końce wierszy w źródle HTML są zwykłymi odstępami, nie podziałem tekstu.
            self._parts.append(re.sub(r"\s+", " ", data))

    def lines(self) -> list[str]:
        text = "".join(self._parts)
        return [line for raw in text.split("\n") if (line := re.sub(r"\s+", " ", raw).strip())]


def source_url(day: date) -> str:
    return f"{SOURCE_URL}?data={day:%d-%m-%Y}"


def _reference(line: str) -> str | None:
    """Sigla, np. „Łk 2, 22-40” – w nawiasie na końcu wiersza albo jako cały krótki wiersz."""
    match = _IN_PARENTHESES.search(line)
    if match:
        return match.group(1).strip()
    return line if len(line) < 60 and _BARE_REFERENCE.match(line) else None


def _quote(lines: list[str]) -> str:
    """Pierwsze zdanie słów Jezusa (w cudzysłowie «») albo pierwsze zdanie Ewangelii, skrócone."""
    body: list[str] = []
    for line in lines:
        lowered = line.lower()
        if lowered in HEADINGS or lowered in OTHER_HEADINGS or lowered.startswith("oto słowo pańskie"):
            break
        if lowered.startswith("słowa ewangelii według"):
            continue
        body.append(line)
        if sum(map(len, body)) >= 600:
            break
    text = " ".join(body)
    speech = re.search(r"«([^»]+)»", text)
    source = speech.group(1) if speech else text
    sentence = re.match(r".*?[.!?](?=[»”\"]?(\s|$))", source)
    first = (sentence.group(0) if sentence else (source if speech else "")).strip('„”"«» ')
    words = first.split(" ")
    return " ".join(words[: QUOTE_MAX_WORDS - 2]) + "…" if len(words) > QUOTE_MAX_WORDS else first


def parse_readings(html: str, url: str) -> ReadingsOut:
    """Odczytuje sigla i cytat. Gdy układ strony jest inny, zwraca pustą listę (strona pokaże sam link)."""
    extractor = _LineExtractor()
    extractor.feed(html)
    lines = extractor.lines()
    result = ReadingsOut(quote="", quote_reference="", rows=[], url=url)
    for index, line in enumerate(lines):
        label = HEADINGS.get(line.lower())
        if label is None:
            continue
        for offset, candidate in enumerate(lines[index + 1 : index + 4], start=index + 1):
            reference = _reference(candidate)
            if reference is None:
                continue
            result.rows.append(ReadingRow(label=label, reference=reference))
            if label == "Ewangelia" and not result.quote_reference:
                result.quote_reference = reference
                result.quote = _quote(lines[offset + 1 :])
            break
    return result


def download(url: str) -> str:
    """Pobiera stronę z limitem czasu i rozmiaru. Przekierowania są wyłączone celowo."""
    chunks: list[bytes] = []
    size = 0
    with httpx2.stream(
        "GET", url, timeout=TIMEOUT_S, follow_redirects=False, headers={"User-Agent": USER_AGENT}
    ) as response:
        if response.status_code != httpx2.codes.OK:
            raise httpx2.HTTPError(f"status {response.status_code}")
        for chunk in response.iter_bytes():
            size += len(chunk)
            if size > MAX_RESPONSE_BYTES:
                raise httpx2.HTTPError("response too large")
            chunks.append(chunk)
    return b"".join(chunks).decode("utf-8", errors="replace")


class ReadingsService:
    """Krótka pamięć podręczna, żeby nie odpytywać strony archidiecezji przy każdym wejściu."""

    def __init__(self, fetch: Callable[[str], str] = download) -> None:
        self._fetch = fetch
        self._cache: dict[date, tuple[float, ReadingsOut]] = {}
        self._lock = Lock()

    def get(self, day: date) -> ReadingsOut:
        now = time.monotonic()
        with self._lock:
            cached = self._cache.get(day)
        if cached and cached[0] > now:
            return cached[1]

        url = source_url(day)
        try:
            readings = parse_readings(self._fetch(url), url)
        except httpx2.HTTPError as exc:
            logger.warning("readings_unavailable", extra={"error_type": type(exc).__name__})
            readings = ReadingsOut(quote="", quote_reference="", rows=[], url=url)

        ttl = TTL_OK_S if readings.rows else TTL_ERROR_S
        with self._lock:
            self._cache[day] = (now + ttl, readings)
            if len(self._cache) > CACHE_SIZE:
                self._cache.pop(next(iter(self._cache)))
        return readings
