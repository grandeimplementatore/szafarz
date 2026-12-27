import { Plus } from 'lucide-react';
import { useState } from 'react';
import { addMinister, deleteMinister, updateMinister } from '../../api/endpoints';
import type { SettingsMinister } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/Field';
import { plural } from '../../lib/text';
import { ItemActions } from './ItemActions';
import { SettingsDialog } from './SettingsDialog';
import { usePaging } from './usePaging';

interface SectionProps {
  ministers: SettingsMinister[];
  onChanged: (message: string) => void;
}

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; minister: SettingsMinister };

const fullName = (m: SettingsMinister) => `${m.first_name} ${m.last_name}`.trim();

export function MinistersSection({ ministers, onChanged }: SectionProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { shown, hasMore, showMore } = usePaging(ministers);
  const close = () => {
    setDialog(null);
  };
  return (
    <Card
      title={`Szafarze (${ministers.length})`}
      actions={
        <Button
          onClick={() => {
            setDialog({ kind: 'add' });
          }}
        >
          <Plus aria-hidden />
          Dodaj szafarza
        </Button>
      }
    >
      <ul className="rows">
        {shown.map((minister) => (
          <li key={minister.id} className="row">
            <div className="row__main">
              <span className="row__title">{fullName(minister)}</span>
              <span className="muted">
                {plural(minister.upcoming, 'przydział', 'przydziały', 'przydziałów')} od dziś
              </span>
            </div>
            <ItemActions
              name={fullName(minister)}
              onEdit={() => {
                setDialog({ kind: 'edit', minister });
              }}
              onDelete={() => {
                setDialog({ kind: 'delete', minister });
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
        <MinisterDialog
          minister={dialog.kind === 'edit' ? dialog.minister : null}
          onChanged={onChanged}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <SettingsDialog
          title="Usunąć szafarza?"
          deleteLabel="Usuń szafarza"
          submit={() => deleteMinister(dialog.minister.id)}
          onChanged={onChanged}
          onClose={close}
        >
          <p>{fullName(dialog.minister)} zniknie z listy. W minionych terminach nazwisko pozostanie.</p>
        </SettingsDialog>
      )}
    </Card>
  );
}

interface MinisterDialogProps {
  minister: SettingsMinister | null;
  onChanged: (message: string) => void;
  onClose: () => void;
}

function MinisterDialog({ minister, onChanged, onClose }: MinisterDialogProps) {
  const [lastName, setLastName] = useState(minister?.last_name ?? '');
  const [firstName, setFirstName] = useState(minister?.first_name ?? '');
  const data = { last_name: lastName, first_name: firstName };
  return (
    <SettingsDialog
      title={minister === null ? 'Nowy szafarz' : 'Dane szafarza'}
      submit={() => (minister === null ? addMinister(data) : updateMinister(minister.id, data))}
      onChanged={onChanged}
      onClose={onClose}
    >
      <div className="form__grid">
        <TextField
          label="Nazwisko"
          required
          minLength={2}
          maxLength={40}
          value={lastName}
          onChange={(event) => {
            setLastName(event.target.value);
          }}
        />
        <TextField
          label="Imię"
          maxLength={40}
          value={firstName}
          onChange={(event) => {
            setFirstName(event.target.value);
          }}
        />
      </div>
    </SettingsDialog>
  );
}
