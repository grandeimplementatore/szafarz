"""Uruchamianie migracji Alembic na bazie ze zmiennej DATABASE_URL."""

from alembic import context
from sqlalchemy import text

from app.core.config import load_settings
from app.db.models import Base
from app.db.session import WRITE_LOCK, build_engine


def include_name(name: str | None, type_: str, _parents: object) -> bool:
    """Baza jest wspólna z inną aplikacją – zajmujemy się wyłącznie tabelami `sz_*`."""
    return type_ != "table" or (name or "").startswith("sz_")


def run_migrations() -> None:
    engine = build_engine(load_settings())
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=Base.metadata,
            # Własna nazwa: domyślna `alembic_version` mogłaby się zderzyć z drugą aplikacją w tej samej bazie.
            version_table="sz_alembic_version",
            include_name=include_name,
        )
        with context.begin_transaction():
            connection.execute(text("SELECT pg_advisory_xact_lock(:lock)"), {"lock": WRITE_LOCK})
            context.run_migrations()
    engine.dispose()


run_migrations()
