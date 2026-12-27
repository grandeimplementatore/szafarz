import { type ReactNode, useCallback, useEffect, useMemo } from 'react';
import { setUnauthorizedHandler } from '../../api/client';
import * as api from '../../api/endpoints';
import { ResourceView } from '../../components/ui/States';
import { useResource } from '../../hooks/useResource';
import { AuthContext } from './auth-context';

/** Stan logowania pochodzi wyłącznie z serwera; ciasteczko sesji jest niedostępne dla JavaScriptu (HttpOnly). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useResource(api.getSession);
  const { data: status, reload } = session;

  useEffect(() => {
    setUnauthorizedHandler(() => void reload());
    return () => {
      setUnauthorizedHandler(() => undefined);
    };
  }, [reload]);

  const logOut = useCallback(async () => {
    try {
      await api.logOut();
    } finally {
      // Pełne przeładowanie usuwa z pamięci strony wszystkie wczytane dane.
      window.location.assign('/');
    }
  }, []);

  const auth = useMemo(
    () => (status === null ? null : { ...status, refresh: reload, logOut }),
    [status, reload, logOut],
  );

  return (
    <ResourceView resource={session}>{() => <AuthContext value={auth}>{children}</AuthContext>}</ResourceView>
  );
}
