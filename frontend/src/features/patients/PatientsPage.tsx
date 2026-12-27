import { Eye, EyeOff, Plus } from 'lucide-react';
import { useState } from 'react';
import { deletePatient } from '../../api/endpoints';
import type { Patient } from '../../api/types';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Chips } from '../../components/ui/Chips';
import { FormDialog } from '../../components/ui/Dialog';
import { EmptyState, ResourceView } from '../../components/ui/States';
import { useToast } from '../../components/ui/toast-context';
import { patientAddress } from './address';
import { PatientCard } from './PatientCard';
import { PatientDialog } from './PatientDialog';
import { type PatientsData, useNameVisibility, usePatientsData } from './usePatientsData';

const ALL_DISTRICTS = '';

export function PatientsPage() {
  const resource = usePatientsData();
  return (
    <div className="main">
      <PageHeader title="Nasi Chorzy" description="Osoby przyjmujące Komunię Świętą w domu" />
      <ResourceView resource={resource}>
        {(data) => <PatientsView data={data} reload={resource.reload} />}
      </ResourceView>
    </div>
  );
}

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; patient: Patient };

function PatientsView({ data, reload }: { data: PatientsData; reload: () => Promise<void> }) {
  const { schedule, patients, visits } = data;
  const showToast = useToast();
  const names = useNameVisibility(schedule.names_hidden, 'patients');
  const [district, setDistrict] = useState(ALL_DISTRICTS);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  const visible = patients.filter((p) => district === ALL_DISTRICTS || p.district === district);
  const options = [
    { value: ALL_DISTRICTS, label: `Wszystkie (${patients.length})` },
    ...schedule.districts.map(({ code }) => ({
      value: code,
      label: `${code} (${patients.filter((p) => p.district === code).length})`,
    })),
  ];

  // Także po anulowaniu: po konflikcie lista ma pokazać dane zapisane przez inną osobę.
  const close = () => {
    setDialog(null);
    void reload();
  };
  const finish = (message: string) => {
    showToast(message);
    close();
  };

  return (
    <>
      <div className="page-header">
        <Chips label="Osiedle" selected={district} onSelect={setDistrict} options={options} />
        <div className="form__actions">
          <Button variant="secondary" onClick={names.toggleAll}>
            {names.allVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            {names.allVisible ? 'Ukryj nazwiska' : 'Odkryj nazwiska'}
          </Button>
          <Button
            onClick={() => {
              setDialog({ kind: 'add' });
            }}
          >
            <Plus aria-hidden />
            Dodaj chorego
          </Button>
        </div>
      </div>

      {visible.length === 0 && <EmptyState>Brak chorych na liście.</EmptyState>}
      {visible.map((patient) => (
        <PatientCard
          key={patient.id}
          patient={patient}
          schedule={schedule}
          visit={visits.find((v) => v.patient_id === patient.id)}
          nameVisible={names.isVisible(patient.id)}
          onToggleName={
            names.allVisible
              ? null
              : () => {
                  names.toggleOne(patient.id);
                }
          }
          onEdit={() => {
            setDialog({ kind: 'edit', patient });
          }}
          onDelete={() => {
            setDialog({ kind: 'delete', patient });
          }}
        />
      ))}

      {dialog !== null && dialog.kind !== 'delete' && (
        <PatientDialog
          patient={dialog.kind === 'edit' ? dialog.patient : null}
          nameVisible={dialog.kind === 'add' || names.isVisible(dialog.patient.id)}
          districts={schedule.districts}
          defaultDistrict={district || (schedule.districts[0]?.code ?? '')}
          onClose={close}
          onSaved={() => {
            finish(dialog.kind === 'add' ? 'Dodano chorego' : 'Zapisano dane chorego');
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <FormDialog
          title="Usunąć chorego z listy?"
          submitLabel="Usuń chorego"
          submitVariant="danger"
          submit={() => deletePatient(dialog.patient.id)}
          onSaved={() => {
            finish('Usunięto chorego');
          }}
          onClose={close}
        >
          <p>
            Adres: <strong>{patientAddress(dialog.patient)}</strong>. Zostaną też usunięte zaplanowane wizyty.
            Tej operacji nie można cofnąć.
          </p>
        </FormDialog>
      )}
    </>
  );
}
