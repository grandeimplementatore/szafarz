"""Polecenia administracyjne: python -m app.cli <polecenie> (uruchamiane w katalogu backend)."""

import argparse
import getpass
import json
import sys
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select

from app.core import clock
from app.core.config import REPO_ROOT, Settings, load_settings
from app.core.logging import configure_logging
from app.core.security import hash_password
from app.db.models import Assignment, District, Minister, Term
from app.db.session import build_engine, build_session_factory, write_transaction
from app.services import audit

DEMO_DISTRICTS = {"W": "Osiedle W", "T2": "Osiedle T2", "U": "Osiedle U", "NO": "Osiedle NO"}
DEMO_MINISTERS = ["Przykładny", "Próbny", "Testowy", "Wzorcowy"]
DEMO_WEEKS = 30


def cleanup(config: Settings) -> None:
    """Usuwa dane po okresie przechowywania (faza release na Heroku)."""
    with build_session_factory(build_engine(config))() as db:
        audit.cleanup(db)


def seed_demo(config: Settings) -> None:
    """Fikcyjny harmonogram do pracy lokalnej i testów. Nigdy na produkcji i tylko w pustej bazie."""
    if config.production:
        sys.exit("Dane przykładowe są niedostępne na produkcji.")
    with build_session_factory(build_engine(config))() as db, write_transaction(db):
        if db.scalar(select(Term.day).limit(1)) is not None:
            sys.exit("Baza zawiera już harmonogram – nic nie zmieniono.")
        db.add_all(District(code=c, name=n, position=i) for i, (c, n) in enumerate(DEMO_DISTRICTS.items(), 1))
        ministers = [Minister(last_name=name) for name in DEMO_MINISTERS]
        db.add_all(ministers)
        today = clock.today()
        # Pierwszy termin to poprzednia niedziela, żeby był widoczny także miniony termin.
        first = today - timedelta(days=today.isoweekday())
        days = [first + timedelta(weeks=week) for week in range(DEMO_WEEKS)]
        db.add_all(Term(day=day, name=f"Niedziela przykładowa {i}") for i, day in enumerate(days, 1))
        db.flush()
        for week, day in enumerate(days):
            for position, code in enumerate(DEMO_DISTRICTS):
                minister = ministers[(week + position) % len(ministers)]
                db.add(Assignment(day=day, district=code, planned_id=minister.id, current_id=minister.id))


def export_openapi(target: Path) -> None:
    from app.main import create_app

    config = load_settings({"DATABASE_URL": "postgresql://openapi@localhost/openapi"})
    schema = create_app(config).openapi()
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(schema, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("cleanup", help="usuń dane po okresie przechowywania")
    commands.add_parser("seed-demo", help="wczytaj fikcyjny harmonogram (tylko lokalnie)")
    commands.add_parser("hash-password", help="wylicz skrót Argon2id hasła do zmiennej środowiskowej")
    openapi = commands.add_parser("export-openapi", help="zapisz kontrakt API")
    openapi.add_argument("target", type=Path, nargs="?", default=REPO_ROOT / "docs" / "openapi.json")
    args = parser.parse_args()

    if args.command == "hash-password":
        sys.stdout.write(hash_password(getpass.getpass("Hasło: ")) + "\n")
        return
    if args.command == "export-openapi":
        export_openapi(args.target)
        return
    configure_logging()
    {"cleanup": cleanup, "seed-demo": seed_demo}[args.command](load_settings())


if __name__ == "__main__":
    main()
