"""Sesje urządzeń w bazie (unieważnianie przy wylogowaniu) i indeksy przydziałów.

Zmiana tylko dodaje tabelę i indeksy, więc wersja 3.x aplikacji nadal działa na tym schemacie (bezpieczny rollback).
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE sz_sesje (
          token_skrot   text PRIMARY KEY,
          strefa        text NOT NULL CHECK (strefa IN ('wspolnota', 'ustawienia')),
          odcisk_hasla  text NOT NULL,
          utworzono     timestamptz NOT NULL DEFAULT now(),
          wygasa        timestamptz NOT NULL
        );
        CREATE INDEX sz_sesje_wygasa_idx ON sz_sesje (wygasa);
        CREATE INDEX sz_przydzialy_szafarz_idx ON sz_przydzialy (szafarz_id);
        CREATE INDEX sz_przydzialy_planowy_idx ON sz_przydzialy (szafarz_planowy_id);
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DROP TABLE sz_sesje;
        DROP INDEX sz_przydzialy_szafarz_idx;
        DROP INDEX sz_przydzialy_planowy_idx;
        """
    )
