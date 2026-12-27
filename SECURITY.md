# Bezpieczeństwo

Aplikacja przetwarza dane osób chorych, także wskazujące na wyznanie i stan zdrowia. Punkt odniesienia: OWASP ASVS 5.0 (cel: poziom 2), OWASP Top 10 i API Security Top 10. Formalnego audytu ani testu penetracyjnego nie było.

## Zastosowane zabezpieczenia

| Obszar | Rozwiązanie |
|---|---|
| Dostęp | wszystkie endpointy domyślnie zamknięte; publiczne są tylko `/api/v1/session`, `/healthz`, `/readyz` i pliki frontendu (bez danych) |
| Hasła | wspólnoty i Ustawień, ze zmiennych środowiskowych; zalecany skrót Argon2id |
| Sesje | losowy token 256 bitów; w bazie tylko jego SHA-256; `HttpOnly`, `Secure`, `SameSite=Strict`, przedrostek `__Host-` |
| Ważność sesji | wspólnota 400 dni od ostatniego użycia, Ustawienia 8 godzin; zmiana hasła zamyka wszystkie sesje |
| Brute force | 10 prób na 15 minut z adresu IP |
| CSRF | własny nagłówek `X-Requested-With` i kontrola `Origin` przy zapisie |
| XSS | React bez wstawiania HTML; CSP bez `unsafe-inline` |
| SQL Injection | wyłącznie parametryzowane zapytania SQLAlchemy |
| Mass assignment | nieznane pola odrzucane (422) |
| SSRF | stały adres źródła czytań, bez przekierowań, limit czasu i rozmiaru |
| Nadużycia | treść do 64 KB, 300 zapisów na 10 minut z adresu, limity czasu zapytań do bazy |
| Błędy i logi | użytkownik dostaje ogólny komunikat i identyfikator; logi JSON bez treści wyjątków i danych osobowych |
| Transport | HTTPS wymuszony, HSTS; połączenie z bazą po TLS |
| Rozliczalność | tabela `sz_logs`: każdy zapis oraz odkrycie i ukrycie nazwisk, z adresem IP |
| CI | bandit, pip-audit, npm audit, gitleaks |

## Znane ograniczenia i przyjęte ryzyka

1. **Wspólne hasło.** Log pokazuje adres IP, ale nie osobę. MFA nie ma zastosowania bez kont. Decyzja właściciela.
2. **Hasło jako zwykły tekst** w zmiennej środowiskowej jest nadal obsługiwane. Zalecana zamiana na skrót Argon2id (`docs/DEPLOYMENT.md`).
3. **Certyfikat bazy nie jest weryfikowany** (`sslmode=require`), dopóki nie zostanie ustawione `DATABASE_SSLMODE=verify-full` z zaufanym certyfikatem.
4. **Baza wspólna z aplikacją `aftech`** z tym samym kontem: przejęcie jednej aplikacji daje dostęp do danych drugiej. Zalecana osobna baza.
5. **Liczniki limitów są w pamięci procesu.** Przy więcej niż jednym dyno trzeba je przenieść do wspólnego magazynu.
6. **Zasłanianie nazwisk** chroni przed podglądaniem ekranu, nie przed osobą zalogowaną: API zwraca pełne dane.
7. **Log zawiera dane chorych** (stare i nowe wartości), także po usunięciu chorego – do końca okresu przechowywania.
8. **„Nawiguj” otwiera Mapy Google** z adresem chorego (bez nazwiska). Dzieje się to tylko po kliknięciu.
9. **Historia repozytorium zawiera nazwiska szafarzy** z dawnych danych startowych. Repozytorium powinno być prywatne.

## Zgłaszanie problemów i reagowanie

Podejrzenie wycieku lub przejęcia hasła: zmień `COMMUNITY_ENTRY` i `SETTING_ENTRY` (zamyka wszystkie sesje), sprawdź log w Ustawieniach i logi Heroku po `request_id`, zrób kopię bazy, powiadom proboszcza i inspektora ochrony danych.
