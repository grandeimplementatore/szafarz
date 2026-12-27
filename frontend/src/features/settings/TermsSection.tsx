import { Plus } from 'lucide-react';
import { useState } from 'react';
import { deleteTerm } from '../../api/endpoints';
import type { SettingsOverview, SettingsTerm } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import { formatLong, formatNumeric } from '../../lib/dates';
import { ItemActions } from './ItemActions';
import { SettingsDialog } from './SettingsDialog';
import { TermDialog } from './TermDialog';
import { usePaging } from './usePaging';

interface SectionProps {
  overview: SettingsOverview;
  onChanged: (message: string) => void;
}

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; term: SettingsTerm };

export function TermsSection({ overview, onChanged }: SectionProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [withPast, setWithPast] = useState(false);
  const pastCount = overview.terms.filter((term) => term.past).length;
  const { shown, hasMore, showMore } = usePaging(overview.terms.filter((term) => withPast || !term.past));
  const close = () => {
    setDialog(null);
  };
  return (
    <Card
      title={`Terminy harmonogramu (${overview.terms.length})`}
      actions={
        <div className="form__actions">
          {pastCount > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                setWithPast(!withPast);
              }}
            >
              {withPast ? 'Ukryj minione' : `Pokaż minione (${pastCount})`}
            </Button>
          )}
          <Button
            onClick={() => {
              setDialog({ kind: 'add' });
            }}
          >
            <Plus aria-hidden />
            Dodaj termin
          </Button>
        </div>
      }
    >
      {shown.length === 0 && <EmptyState>Brak nadchodzących terminów.</EmptyState>}
      <ul className="rows">
        {shown.map((term) => (
          <li key={term.date} className="row">
            <div className="row__main">
              <span className="row__title">{formatLong(term.date, true)}</span>
              <span>{term.name}</span>
              <span className="muted">
                {overview.districts
                  .map(({ code }) => `${code}: ${term.assignments[code] || '—'}`)
                  .join(' · ')}
              </span>
            </div>
            <ItemActions
              name={formatNumeric(term.date)}
              onEdit={() => {
                setDialog({ kind: 'edit', term });
              }}
              onDelete={() => {
                setDialog({ kind: 'delete', term });
              }}
            />
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button variant="secondary" onClick={showMore}>
          Doczytaj kolejne 20
        </Button>
      )}
      {dialog !== null && dialog.kind !== 'delete' && (
        <TermDialog
          term={dialog.kind === 'edit' ? dialog.term : null}
          overview={overview}
          onChanged={onChanged}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <SettingsDialog
          title="Usunąć termin?"
          deleteLabel="Usuń termin"
          submit={() => deleteTerm(dialog.term.date)}
          onChanged={onChanged}
          onClose={close}
        >
          <p>
            <strong>{formatLong(dialog.term.date, true)}</strong> – {dialog.term.name}.
            {dialog.term.visits > 0 && ` Zostaną też usunięte zaplanowane wizyty: ${dialog.term.visits}.`} Tej
            operacji nie można cofnąć.
          </p>
        </SettingsDialog>
      )}
    </Card>
  );
}
