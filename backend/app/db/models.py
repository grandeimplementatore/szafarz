"""Modele tabel (SQLAlchemy 2.0). Nazwy tabel i kolumn są takie jak w istniejącej bazie produkcyjnej."""

from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    type_annotation_map = {str: Text, datetime: DateTime(timezone=True)}


class District(Base):
    """Osiedle."""

    __tablename__ = "sz_osiedla"

    code: Mapped[str] = mapped_column("kod", primary_key=True)
    name: Mapped[str] = mapped_column("nazwa")
    position: Mapped[int] = mapped_column("kolejnosc", Integer)


class Minister(Base):
    """Szafarz. Nieaktywny zostaje w bazie, gdy jego nazwisko jest w minionych terminach."""

    __tablename__ = "sz_szafarze"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    last_name: Mapped[str] = mapped_column("nazwisko", unique=True)
    first_name: Mapped[str | None] = mapped_column("imie")
    active: Mapped[bool] = mapped_column("aktywny", Boolean, server_default=text("true"), default=True)


class Term(Base):
    """Termin posługi w harmonogramie."""

    __tablename__ = "sz_terminy"

    day: Mapped[date] = mapped_column("data", Date, primary_key=True)
    name: Mapped[str] = mapped_column("nazwa")


class Assignment(Base):
    """Przydział szafarza do osiedla w terminie: planowy (z harmonogramu) i aktualny (po zamianie)."""

    __tablename__ = "sz_przydzialy"
    __table_args__ = (
        Index("sz_przydzialy_szafarz_idx", "szafarz_id"),
        Index("sz_przydzialy_planowy_idx", "szafarz_planowy_id"),
    )

    day: Mapped[date] = mapped_column("data", Date, ForeignKey("sz_terminy.data", ondelete="CASCADE"), primary_key=True)
    district: Mapped[str] = mapped_column("osiedle", ForeignKey("sz_osiedla.kod"), primary_key=True)
    planned_id: Mapped[int | None] = mapped_column("szafarz_planowy_id", ForeignKey("sz_szafarze.id"))
    current_id: Mapped[int | None] = mapped_column("szafarz_id", ForeignKey("sz_szafarze.id"))

    @property
    def effective_id(self) -> int | None:
        return self.current_id if self.current_id is not None else self.planned_id


class ScheduleChange(Base):
    """Historia zamian szafarzy. Przechowuje nazwiska, żeby pozostała czytelna po usunięciu szafarza."""

    __tablename__ = "sz_zmiany_szafarzy"
    __table_args__ = (
        UniqueConstraint("czas", "data", "osiedle"),
        Index("sz_zmiany_szafarzy_czas_idx", "czas"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    changed_at: Mapped[datetime] = mapped_column("czas")
    day: Mapped[date] = mapped_column("data", Date)
    district: Mapped[str] = mapped_column("osiedle")
    from_minister: Mapped[str | None] = mapped_column("z_szafarza")
    to_minister: Mapped[str | None] = mapped_column("na_szafarza")


class Patient(Base):
    """Chory przyjmujący Komunię Świętą w domu. Dane szczególnie chronione."""

    __tablename__ = "sz_chorzy"

    id: Mapped[str] = mapped_column(primary_key=True, server_default=text("gen_random_uuid()::text"))
    first_name: Mapped[str] = mapped_column("imie")
    last_name: Mapped[str] = mapped_column("nazwisko")
    street: Mapped[str] = mapped_column("ulica")
    house_number: Mapped[str] = mapped_column("nr_domu")
    flat_number: Mapped[str | None] = mapped_column("nr_mieszkania")
    floor: Mapped[str | None] = mapped_column("pietro")
    notes: Mapped[str | None] = mapped_column("uwagi")
    district: Mapped[str] = mapped_column("osiedle", ForeignKey("sz_osiedla.kod"))
    created_at: Mapped[datetime] = mapped_column("utworzono", server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column("zmieniono", server_default=func.now())


class Visit(Base):
    """Zaplanowana wizyta: jeden chory najwyżej raz w danym terminie."""

    __tablename__ = "sz_wizyty"
    __table_args__ = (Index("sz_wizyty_chory_idx", "chory_id"),)

    day: Mapped[date] = mapped_column("data", Date, ForeignKey("sz_terminy.data", ondelete="CASCADE"), primary_key=True)
    patient_id: Mapped[str] = mapped_column(
        "chory_id", ForeignKey("sz_chorzy.id", ondelete="CASCADE"), primary_key=True
    )
    district: Mapped[str] = mapped_column("osiedle", ForeignKey("sz_osiedla.kod"))
    planned_at: Mapped[datetime] = mapped_column("zaplanowano", server_default=func.now())


class Attribute(Base):
    """Ustawienia aplikacji zmieniane w „Ustawieniach” (klucz–wartość)."""

    __tablename__ = "sz_atrybuty"

    key: Mapped[str] = mapped_column("klucz", primary_key=True)
    value: Mapped[str] = mapped_column("wartosc")
    updated_at: Mapped[datetime] = mapped_column("zmieniono", server_default=func.now())


class AuditLog(Base):
    """Log interakcji: każdy zapis danych oraz odkrycie i ukrycie nazwisk."""

    __tablename__ = "sz_logs"
    __table_args__ = (Index("sz_logs_czas_idx", "czas"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    description: Mapped[str] = mapped_column("opis")
    change: Mapped[str] = mapped_column("zmiana", server_default="")
    created_at: Mapped[datetime] = mapped_column("czas", server_default=func.now())
    ip_address: Mapped[str | None] = mapped_column("adres_ip")


class LoginSession(Base):
    """Sesja urządzenia po podaniu hasła strefy. Nie wskazuje osoby – hasła są wspólne."""

    __tablename__ = "sz_sesje"
    __table_args__ = (Index("sz_sesje_wygasa_idx", "wygasa"),)

    token_hash: Mapped[str] = mapped_column("token_skrot", primary_key=True)
    zone: Mapped[str] = mapped_column("strefa")
    password_fingerprint: Mapped[str] = mapped_column("odcisk_hasla")
    created_at: Mapped[datetime] = mapped_column("utworzono", server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column("wygasa")
