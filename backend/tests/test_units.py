"""Testy jednostkowe bez bazy: Słowo na dziś, limity, hasła, porządek alfabetyczny."""

from datetime import date

import httpx2
import pytest

from app.core.config import Zone
from app.core.rate_limit import RateLimiter
from app.core.security import hash_password, password_fingerprint, verify_password
from app.core.text import polish_key
from app.services.readings import ReadingsService, parse_readings, source_url

# Fikcyjny tekst w układzie strony źródłowej.
PAGE = """
<html><head><style>p { color: red }</style><script>var x = "Ewangelia";</script></head><body>
<h2>Pierwsze czytanie</h2><p>(Rdz 15, 1-6; 21, 1-3)</p><p>Tekst przykładowy.</p>
<h2>Psalm</h2><p>Ps 105, 1-2</p>
<h2>Ewangelia</h2><p><em>(Łk 2, 22-40)</em></p><p>Słowa Ewangelii według przykładu</p>
<p>Wstęp do przykładu. Rzekł: «Zdanie przykładowe &oacute;sme! Drugie zdanie.»</p>
<p>Oto słowo Pańskie</p><h2>Kontakt</h2></body></html>
"""


def test_source_url_format() -> None:
    assert source_url(date(2026, 11, 29)).endswith("/slowo-na-dzisiaj?data=29-11-2026")


def test_readings_are_parsed() -> None:
    result = parse_readings(PAGE, "https://x")
    assert [(r.label, r.reference) for r in result.rows] == [
        ("I czytanie", "Rdz 15, 1-6; 21, 1-3"),
        ("Psalm", "Ps 105, 1-2"),
        ("Ewangelia", "Łk 2, 22-40"),
    ]
    assert result.quote == "Zdanie przykładowe ósme!"
    assert result.quote_reference == "Łk 2, 22-40"


def test_unknown_page_gives_only_link() -> None:
    result = parse_readings("<p>Coś innego</p>", "https://x")
    assert (result.rows, result.url) == ([], "https://x")


def test_readings_are_cached_and_survive_source_failure() -> None:
    calls: list[str] = []

    def fetch(url: str) -> str:
        calls.append(url)
        return PAGE

    service = ReadingsService(fetch)
    assert service.get(date(2026, 12, 1)).rows
    service.get(date(2026, 12, 1))
    assert len(calls) == 1

    def broken(_: str) -> str:
        raise httpx2.ConnectError("brak sieci")

    assert ReadingsService(broken).get(date(2026, 12, 1)).rows == []


def test_rate_limiter_window() -> None:
    now = [0.0]
    limiter = RateLimiter(window_s=60, limit=2, clock=lambda: now[0])
    assert [limiter.hit("a") for _ in range(3)] == [True, True, False]
    assert limiter.hit("b")
    now[0] = 61
    assert limiter.hit("a")
    limiter.reset("a")
    assert limiter.hit("a")


@pytest.mark.parametrize("configured", ["hasło", hash_password("hasło")])
def test_password_verification(configured: str) -> None:
    assert verify_password(configured, "hasło")
    assert not verify_password(configured, "Hasło")
    assert not verify_password("", "")


def test_invalid_hash_never_matches() -> None:
    assert not verify_password("$argon2id$uszkodzony", "$argon2id$uszkodzony")


def test_fingerprint_depends_on_zone_and_password() -> None:
    values = {password_fingerprint(z, p) for z in Zone for p in ("a", "b")}
    assert len(values) == 4


def test_polish_alphabetical_order() -> None:
    assert sorted(["Żak", "Zając", "Łoś", "Lis", "Ćma", "Cis"], key=polish_key) == [
        "Cis", "Ćma", "Lis", "Łoś", "Zając", "Żak",
    ]  # fmt: skip
