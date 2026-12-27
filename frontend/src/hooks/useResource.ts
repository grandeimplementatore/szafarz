import { useCallback, useEffect, useRef, useState } from 'react';
import { type ApiError, toApiError } from '../api/client';

const REFRESH_MS = 60_000;

export interface Resource<T> {
  data: T | null;
  error: ApiError | null;
  /** Wczytuje dane ponownie; poprzednie zostają na ekranie do czasu odpowiedzi. */
  reload: () => Promise<void>;
}

/**
 * Wczytuje dane z API i odświeża je co minutę oraz po powrocie do karty, żeby było widać zmiany innych osób.
 * Dane są wyłącznie w pamięci strony. `load` musi być stałą funkcją (spoza komponentu lub z useCallback).
 */
export function useResource<T>(load: () => Promise<T>): Resource<T> {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const current = ++latest.current;
    try {
      const data = await load();
      // Starsza odpowiedź, która przyszła później, nie może nadpisać nowszej.
      if (current === latest.current) setState({ data, error: null });
    } catch (error) {
      const apiError = toApiError(error);
      if (current === latest.current) setState((previous) => ({ data: previous.data, error: apiError }));
    }
  }, [load]);

  useEffect(() => {
    const requests = latest;
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      // Unieważnia odpowiedzi, które przyjdą po opuszczeniu ekranu.
      requests.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [reload]);

  return { ...state, reload };
}
