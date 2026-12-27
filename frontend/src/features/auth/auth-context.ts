import { createContext, use } from 'react';
import type { SessionStatus } from '../../api/types';

export interface Auth extends SessionStatus {
  /** Sprawdza stan logowania na serwerze (po zalogowaniu albo wejściu do Ustawień). */
  refresh: () => Promise<void>;
  logOut: () => Promise<void>;
}

export const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (auth === null) throw new Error('useAuth wymaga AuthProvider');
  return auth;
}
