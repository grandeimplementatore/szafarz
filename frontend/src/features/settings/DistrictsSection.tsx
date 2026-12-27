import { Plus } from 'lucide-react';
import { useState } from 'react';
import { addDistrict, deleteDistrict, updateDistrict } from '../../api/endpoints';
import type { SettingsDistrict } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/Field';
import { patientsCount, plural } from '../../lib/text';
import { ItemActions } from './ItemActions';
import { SettingsDialog } from './SettingsDialog';
import { usePaging } from './usePaging';

interface SectionProps {
  districts: SettingsDistrict[];
  onChanged: (message: string) => void;
}

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; district: SettingsDistrict };

export function DistrictsSection({ districts, onChanged }: SectionProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { shown, hasMore, showMore } = usePaging(districts);
  const close = () => {
    setDialog(null);
  };
  return (
    <Card
      title={`Osiedla (${districts.length})`}
      actions={
        <Button
          onClick={() => {
            setDialog({ kind: 'add' });
          }}
        >
          <Plus aria-hidden />
          Dodaj osiedle
        </Button>
      }
    >
      <ul className="rows">
        {shown.map((district) => (
          <li key={district.code} className="row">
            <span className="badge">{district.code}</span>
            <div className="row__main">
              <span className="row__title">{district.name}</span>
              <span className="muted">
                {patientsCount(district.patients)} ·{' '}
                {plural(district.upcoming_visits, 'wizyta', 'wizyty', 'wizyt')} od dziś
              </span>
            </div>
            <ItemActions
              name={district.name}
              onEdit={() => {
                setDialog({ kind: 'edit', district });
              }}
              onDelete={() => {
                setDialog({ kind: 'delete', district });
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
        <DistrictDialog
          district={dialog.kind === 'edit' ? dialog.district : null}
          onChanged={onChanged}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <SettingsDialog
          title="Usunąć osiedle?"
          deleteLabel="Usuń osiedle"
          submit={() => deleteDistrict(dialog.district.code)}
          onChanged={onChanged}
          onClose={close}
        >
          <p>
            {dialog.district.name} zniknie także z całego harmonogramu, razem z zaplanowanymi wizytami. Tej
            operacji nie można cofnąć.
          </p>
        </SettingsDialog>
      )}
    </Card>
  );
}

interface DistrictDialogProps {
  district: SettingsDistrict | null;
  onChanged: (message: string) => void;
  onClose: () => void;
}

function DistrictDialog({ district, onChanged, onClose }: DistrictDialogProps) {
  const [code, setCode] = useState(district?.code ?? '');
  const [name, setName] = useState(district?.name ?? '');
  const data = { code, name };
  return (
    <SettingsDialog
      title={district === null ? 'Nowe osiedle' : 'Zmień osiedle'}
      submit={() => (district === null ? addDistrict(data) : updateDistrict(district.code, data))}
      onChanged={onChanged}
      onClose={onClose}
    >
      <div className="form__grid">
        <TextField
          label="Kod"
          required
          maxLength={4}
          placeholder="np. T2"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />
        <TextField
          label="Nazwa"
          maxLength={60}
          placeholder="np. Osiedle T2"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </div>
      {district !== null && (
        <p className="muted">Zmiana kodu przenosi chorych, wizyty i przydziały na nowy kod.</p>
      )}
    </SettingsDialog>
  );
}
