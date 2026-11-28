-- Migracja 002: indeksy pod usuwanie chorych i przeglądanie logu; identyfikator chorego nadaje baza.
CREATE INDEX IF NOT EXISTS sz_wizyty_chory_idx ON sz_wizyty (chory_id);
CREATE INDEX IF NOT EXISTS sz_logs_czas_idx ON sz_logs (czas);
CREATE INDEX IF NOT EXISTS sz_zmiany_szafarzy_czas_idx ON sz_zmiany_szafarzy (czas);
ALTER TABLE sz_chorzy ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
