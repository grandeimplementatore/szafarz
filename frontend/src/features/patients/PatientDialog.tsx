import { type ChangeEvent, useState } from 'react';
import { addPatient, updatePatient } from '../../api/endpoints';
import type { District, Patient, PatientData } from '../../api/types';
import { FormDialog } from '../../components/ui/Dialog';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';

interface PatientDialogProps {
  /** null – dodawanie nowego chorego. */
  patient: Patient | null;
  nameVisible: boolean;
  districts: District[];
  defaultDistrict: string;
  onSaved: () => void;
  onClose: () => void;
}

function initialData(patient: Patient | null, defaultDistrict: string): PatientData {
  return {
    first_name: patient?.first_name ?? '',
    last_name: patient?.last_name ?? '',
    street: patient?.street ?? '',
    house_number: patient?.house_number ?? '',
    flat_number: patient?.flat_number ?? '',
    floor: patient?.floor ?? '',
    notes: patient?.notes ?? '',
    district: patient?.district ?? defaultDistrict,
  };
}

/** Dodawanie i edycja chorego w tym samym formularzu. Ostateczna walidacja jest na serwerze. */
export function PatientDialog(props: PatientDialogProps) {
  const { patient, nameVisible, districts, defaultDistrict, onSaved, onClose } = props;
  const [data, setData] = useState(() => initialData(patient, defaultDistrict));
  // Jeden klucz na otwarte okno: ponowienie po błędzie sieci nie doda chorego drugi raz.
  const [requestKey] = useState(() => crypto.randomUUID());

  const bind = (field: keyof PatientData) => ({
    value: data[field],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setData({ ...data, [field]: event.target.value });
    },
  });

  return (
    <FormDialog
      title={patient === null ? 'Nowy chory' : 'Dane chorego'}
      onClose={onClose}
      onSaved={onSaved}
      submit={() =>
        patient === null ? addPatient(data, requestKey) : updatePatient(patient.id, data, patient.version)
      }
    >
      {nameVisible ? (
        <div className="form__grid">
          <TextField label="Imię" required maxLength={60} {...bind('first_name')} />
          <TextField label="Nazwisko" required maxLength={80} {...bind('last_name')} />
        </div>
      ) : (
        <Notice>Aby zmienić imię i nazwisko, zamknij to okno i najpierw odkryj nazwisko.</Notice>
      )}
      <div className="form__grid">
        <TextField label="Ulica" required wide maxLength={120} {...bind('street')} />
        <TextField label="Nr domu" required maxLength={20} {...bind('house_number')} />
        <TextField label="Nr mieszkania" maxLength={20} {...bind('flat_number')} />
        <TextField label="Piętro" maxLength={20} {...bind('floor')} />
        <SelectField label="Osiedle" required {...bind('district')}>
          {districts.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextAreaField label="Uwagi" wide maxLength={1000} {...bind('notes')} />
      </div>
    </FormDialog>
  );
}
