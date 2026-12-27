import { CalendarDays, CalendarPlus, Church, HeartHandshake, LogOut, Users, WifiOff } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { APP_NAME, ARCHDIOCESE, OFFICE, PARISH_NAME } from '../../content/parish';
import { useAuth } from '../../features/auth/auth-context';

const NAVIGATION = [
  { to: '/Kalendarz', label: 'Harmonogram', icon: CalendarDays },
  { to: '/Planner', label: 'Planner', icon: CalendarPlus },
  { to: '/Chorzy', label: 'Chorzy', icon: HeartHandshake },
  { to: '/Obrzed', label: 'Obrzęd', icon: Church },
  { to: '/Wspolnota', label: 'Wspólnota', icon: Users },
];

function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Rama aplikacji: nagłówek, nawigacja, treść ekranu i stopka. */
export function AppLayout() {
  const { logOut, version } = useAuth();
  const { pathname } = useLocation();
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  // Po przejściu na inny ekran fokus i przewinięcie wracają na początek treści.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <header className="header">
        <div className="header__inner">
          <Link to="/" className="header__brand">
            <img className="header__logo" src="/img/icon-192.png" alt="" width="36" height="36" />
            <span className="header__name">
              Wspólnota Szafarzy
              <span className="header__parish">bł. Karoliny w Tychach</span>
            </span>
          </Link>
          <nav className="nav" aria-label="Główna">
            {NAVIGATION.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className="nav__link">
                <Icon aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      {!online && (
        <div className="offline" role="status">
          <WifiOff aria-hidden />
          Brak internetu – zmian nie da się teraz zapisać.
        </div>
      )}
      <main id="tresc" className="content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer__inner">
          <div>
            <p className="footer__name">{APP_NAME}</p>
            <p>{PARISH_NAME}</p>
            <p>{ARCHDIOCESE}</p>
          </div>
          <div>
            <p>
              <strong>Kancelaria parafialna</strong>
            </p>
            <p>{OFFICE.address}</p>
            <a href={OFFICE.phoneHref}>tel. {OFFICE.phone}</a>
          </div>
          <div>
            <p>
              <Link to="/ReleaseNotes">Wersja {version}</Link>
            </p>
            <button type="button" className="footer__button" onClick={() => void logOut()}>
              <LogOut aria-hidden />
              Wyloguj z tego urządzenia
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
