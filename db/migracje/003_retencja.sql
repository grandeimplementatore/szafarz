-- Migracja 003: okres przechowywania logu interakcji i historii zmian harmonogramu (w miesiącach; zmiana w Ustawieniach).
INSERT INTO sz_atrybuty (klucz, wartosc) VALUES ('retencja_miesiecy', '12') ON CONFLICT (klucz) DO NOTHING;
