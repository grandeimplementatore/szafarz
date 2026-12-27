import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Resource } from '../../hooks/useResource';
import { Button } from './Button';
import { Notice } from './Notice';

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="state">{children}</div>;
}

interface ResourceViewProps<T> {
  resource: Resource<T>;
  children: (data: T) => ReactNode;
}

/** Wspólne stany danych: wczytywanie, błąd z ponowieniem i treść (z ostrzeżeniem, gdy jest nieaktualna). */
export function ResourceView<T>({ resource, children }: ResourceViewProps<T>) {
  const { data, error, reload } = resource;
  if (data !== null) {
    return (
      <>
        {error !== null && (
          <Notice kind="warning">
            Nie udało się odświeżyć danych – mogą być nieaktualne. {error.message}
          </Notice>
        )}
        {children(data)}
      </>
    );
  }
  if (error === null) {
    return (
      <div className="state" role="status">
        <LoaderCircle className="spinner" aria-hidden />
        Wczytywanie…
      </div>
    );
  }
  return (
    <div className="state">
      <Notice kind="error">{error.message}</Notice>
      <Button variant="secondary" onClick={() => void reload()}>
        Spróbuj ponownie
      </Button>
    </div>
  );
}
