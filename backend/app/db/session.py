"""Połączenie z PostgreSQL i transakcje zapisu."""

from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings

# Wspólny numer blokady doradczej (ten sam co w wersji 3.x, więc obie wersje się nie zderzą podczas wdrożenia).
WRITE_LOCK = 4224242


def build_engine(settings: Settings) -> Engine:
    return create_engine(
        settings.database_url.get_secret_value(),
        pool_size=5,
        max_overflow=0,
        pool_timeout=10,
        pool_pre_ping=True,
        # Bez wartości parametrów w wyjątkach i logach – mogą to być dane chorych.
        hide_parameters=True,
        connect_args={
            "sslmode": settings.database_sslmode,
            "connect_timeout": 5,
            "options": "-c statement_timeout=10000 -c lock_timeout=5000",
        },
    )


def build_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(engine, expire_on_commit=False)


@contextmanager
def write_transaction(db: Session) -> Iterator[None]:
    """Zapis w jednej transakcji, kolejno po sobie: przy błędzie nic nie zostaje zapisane.

    Blokada doradcza chroni reguły obejmujące kilka tabel (np. „nie usuwaj osiedla z chorymi”).
    Przy kilku użytkownikach naraz koszt czekania jest pomijalny.
    """
    try:
        db.execute(select(func.pg_advisory_xact_lock(WRITE_LOCK)))
        yield
        db.commit()
    except BaseException:
        db.rollback()
        raise
