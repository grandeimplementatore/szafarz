import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { Schedule } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatShort, formatTimestamp } from '../../lib/dates';

const WINDOW_MS = 14 * 24 * 3600 * 1000;
const SHORT_LIST = 3;

/** Zamiany szafarzy z ostatnich dwóch tygodni. */
export function RecentChanges({ schedule }: { schedule: Schedule }) {
  const [expanded, setExpanded] = useState(false);
  // Punktem odniesienia jest dzień podany przez serwer, więc wynik nie zależy od zegara urządzenia.
  const since = Date.parse(`${schedule.today}T00:00:00Z`) - WINDOW_MS;
  const changes = schedule.changes.filter((change) => Date.parse(change.changed_at) >= since);
  const shown = expanded ? changes : changes.slice(0, SHORT_LIST);
  return (
    <Card title="Ostatnie zmiany">
      {changes.length === 0 && <p className="muted">Brak zmian w ostatnich 2 tygodniach.</p>}
      <ul className="rows">
        {shown.map((change) => (
          <li key={`${change.changed_at}|${change.date}|${change.district}`} className="row">
            <div className="row__main">
              <span className="muted">{formatTimestamp(change.changed_at)}</span>
              <span className="row__title">
                {formatShort(change.date)} · osiedle {change.district}
              </span>
              <span className="assignment__label">
                {change.from_minister || 'brak'}
                <ArrowRight role="img" aria-label="zmieniono na" />
                <strong>{change.to_minister || 'brak'}</strong>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {changes.length > SHORT_LIST && (
        <Button
          variant="quiet"
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          {expanded ? 'Pokaż mniej' : `Pokaż wszystkie (${changes.length})`}
        </Button>
      )}
    </Card>
  );
}
