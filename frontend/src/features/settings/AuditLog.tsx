import { useCallback, useState } from 'react';
import { getLogs } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ResourceView } from '../../components/ui/States';
import { useResource } from '../../hooks/useResource';
import { formatTimestamp } from '../../lib/dates';

const PAGE_SIZE = 20;

/** Log interakcji (tylko odczyt): każda strona to osobne zapytanie o 20 wpisów. */
export function AuditLog() {
  return (
    <Card title="Log zmian">
      <p className="muted">Zapisy danych oraz odkrycia i ukrycia nazwisk, od najnowszych.</p>
      <AuditLogPage before={null} />
    </Card>
  );
}

function AuditLogPage({ before }: { before: number | null }) {
  const page = useResource(useCallback(() => getLogs(before, PAGE_SIZE), [before]));
  // Id ostatniego wpisu, od którego zaczyna się następna strona; null, dopóki nikt o nią nie poprosił.
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  return (
    <ResourceView resource={page}>
      {({ entries, has_more }) => (
        <>
          {before === null && entries.length === 0 && <EmptyState>Log jest pusty.</EmptyState>}
          <ul className="rows">
            {entries.map((entry) => (
              <li key={entry.id} className="row">
                <div className="row__main">
                  <span className="muted">
                    {formatTimestamp(entry.created_at)}
                    {entry.ip_address !== null && ` · IP ${entry.ip_address}`}
                  </span>
                  <span className="row__title">{entry.description}</span>
                  <span className="audit__change">{entry.change}</span>
                </div>
              </li>
            ))}
          </ul>
          {nextBefore !== null && <AuditLogPage before={nextBefore} />}
          {nextBefore === null && has_more && (
            <Button
              variant="secondary"
              onClick={() => {
                setNextBefore(entries.at(-1)?.id ?? null);
              }}
            >
              Doczytaj kolejne 20
            </Button>
          )}
        </>
      )}
    </ResourceView>
  );
}
