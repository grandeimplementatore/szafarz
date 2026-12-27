import { useState } from 'react';
import { addTerm, updateTerm } from '../../api/endpoints';
import type { SettingsOverview, SettingsTerm } from '../../api/types';
import { SelectField, TextField } from '../../components/ui/Field';
import { SettingsDialog } from './SettingsDialog';

interface TermDialogProps {
  /** null – dodawanie nowego terminu. */
  term: SettingsTerm | null;
  overview: SettingsOverview;
  onChanged: (message: string) => void;
  onClose: () => void;
}

export function TermDialog({ term, overview, onChanged, onClose }: TermDialogProps) {
  const [date, setDate] = useState(term?.date ?? '');
  const [name, setName] = useState(term?.name ?? '');
  const [assignments, setAssignments] = useState<Record<string, string>>(term?.assignments ?? {});
  const names = overview.ministers.map((minister) => minister.last_name);
  const data = { date, name, assignments };
  return (
    <SettingsDialog
      title={term === null ? 'Nowy termin' : 'Zmień termin'}
      submit={() => (term === null ? addTerm(data) : updateTerm(term.date, data))}
      onChanged={onChanged}
      onClose={onClose}
    >
      <div className="form__grid">
        <TextField
          label="Data"
          type="date"
          required
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
          }}
        />
        <TextField
          label="Nazwa dnia"
          required
          maxLength={80}
          placeholder="np. II Niedziela Adwentu"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        {overview.districts.map(({ code }) => {
          const current = assignments[code] ?? '';
          // Szafarz usunięty z listy może pozostać w minionym terminie.
          const options = current === '' || names.includes(current) ? names : [current, ...names];
          return (
            <SelectField
              key={code}
              label={`Osiedle ${code}`}
              required
              value={current}
              onChange={(event) => {
                setAssignments({ ...assignments, [code]: event.target.value });
              }}
            >
              <option value="">— wybierz —</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </SelectField>
          );
        })}
      </div>
    </SettingsDialog>
  );
}
