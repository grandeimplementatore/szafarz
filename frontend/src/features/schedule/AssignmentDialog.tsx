import { useState } from 'react';
import { changeAssignment } from '../../api/endpoints';
import type { Assignment, Term } from '../../api/types';
import { FormDialog } from '../../components/ui/Dialog';
import { SelectField } from '../../components/ui/Field';
import { formatLong } from '../../lib/dates';

interface AssignmentDialogProps {
  term: Term;
  assignment: Assignment;
  ministers: string[];
  onSaved: () => void;
  onClose: () => void;
}

/** Zamiana szafarza w jednym terminie na jednym osiedlu. */
export function AssignmentDialog({ term, assignment, ministers, onSaved, onClose }: AssignmentDialogProps) {
  const { district, current, planned } = assignment;
  const [minister, setMinister] = useState(current ?? '');
  return (
    <FormDialog
      title="Zmień szafarza"
      onClose={onClose}
      onSaved={onSaved}
      // Wybór szafarza z harmonogramu (null) cofa zamianę, także gdy nie ma go już na liście.
      submit={() => changeAssignment(term.date, district, minister === planned ? null : minister, current)}
    >
      <div>
        <strong>
          {formatLong(term.date)} · osiedle {district}
        </strong>
        <p className="muted">{term.name}</p>
      </div>
      <SelectField
        label="Szafarz"
        required
        value={minister}
        onChange={(event) => {
          setMinister(event.target.value);
        }}
      >
        <option value="">— wybierz —</option>
        {[...new Set([...(planned === null ? [] : [planned]), ...ministers])].map((name) => (
          <option key={name} value={name}>
            {name}
            {name === planned ? ' (według harmonogramu)' : ''}
          </option>
        ))}
      </SelectField>
    </FormDialog>
  );
}
