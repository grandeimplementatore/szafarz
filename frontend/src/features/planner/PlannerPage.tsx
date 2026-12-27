import { ArrowRightLeft, Eye, EyeOff, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { cancelVisit, planVisit } from '../../api/endpoints';
import type { Patient } from '../../api/types';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button, ButtonLink, IconButton } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DistrictPicker } from '../../components/ui/DistrictPicker';
import { Notice } from '../../components/ui/Notice';
import { EmptyState, ResourceView } from '../../components/ui/States';
import { useToast } from '../../components/ui/toast-context';
import { useAction } from '../../hooks/useAction';
import { formatLong } from '../../lib/dates';
import { findTerm, ministerFor } from '../../lib/schedule';
import { patientsCount } from '../../lib/text';
import { patientAddress } from '../patients/address';
import { PatientName } from '../patients/PatientName';
import { type PatientsData, useNameVisibility, usePatientsData } from '../patients/usePatientsData';

export function PlannerPage() {
  const resource = usePatientsData();
  return (
    <div className="main">
      <PageHeader title="Planner wizyt" description="Wizyty planuje się tylko na najbliższą niedzielę" />
      <ResourceView resource={resource}>
        {(data) =>
          data.schedule.planning_date === null ? (
            <EmptyState>Harmonogram nie ma kolejnych niedziel. Dodaj terminy w Ustawieniach.</EmptyState>
          ) : (
            <PlannerView data={data} date={data.schedule.planning_date} reload={resource.reload} />
          )
        }
      </ResourceView>
    </div>
  );
}

interface PlannerViewProps {
  data: PatientsData;
  date: string;
  reload: () => Promise<void>;
}

function PlannerView({ data, date, reload }: PlannerViewProps) {
  const { schedule, patients, visits } = data;
  const showToast = useToast();
  const { busy, error, run } = useAction();
  const names = useNameVisibility(schedule.names_hidden, 'planner');
  // Wybrane osiedle jest w adresie strony, dzięki czemu działają odnośniki z innych ekranów.
  const [params, setParams] = useSearchParams();
  const codes = schedule.districts.map((d) => d.code);
  const district = codes.find((code) => code === params.get('osiedle')) ?? codes[0] ?? '';

  const plannedIn = new Map(visits.map((v) => [v.patient_id, v.district]));
  const planned = patients.filter((p) => plannedIn.get(p.id) === district);
  const own = patients.filter((p) => p.district === district && !plannedIn.has(p.id));
  const elsewhere = patients.filter(
    (p) => p.district === district && plannedIn.has(p.id) && plannedIn.get(p.id) !== district,
  );
  const others = patients.filter((p) => p.district !== district && !plannedIn.has(p.id));

  const save = (action: () => Promise<unknown>, message: string) => {
    void run(async () => {
      try {
        await action();
      } finally {
        // Także po błędzie: strona ma pokazać stan zapisany na serwerze.
        await reload();
      }
    }).then((ok) => {
      if (ok) showToast(message);
    });
  };
  const planAll = async () => {
    for (const patient of own) await planVisit(date, patient.id, district);
  };

  const row = (patient: Patient, detail: string, action: ReactNode) => (
    <li key={patient.id} className="row">
      <div className="row__main">
        <span className="row__title">
          <PatientName patient={patient} visible={names.allVisible} />
        </span>
        <span className="muted">{patientAddress(patient)}</span>
        {detail !== '' && <span className="muted">{detail}</span>}
      </div>
      <span className={`badge ${patient.district === district ? '' : 'badge--warning'}`}>
        <span className="sr-only">osiedle</span>
        {patient.district}
      </span>
      {action}
    </li>
  );
  const planButton = (patient: Patient, label: string, message: string, icon: ReactNode) => (
    <IconButton
      label={`${label}: ${patientAddress(patient)}`}
      disabled={busy}
      onClick={() => {
        save(() => planVisit(date, patient.id, district), message);
      }}
    >
      {icon}
    </IconButton>
  );
  const addRow = (patient: Patient) =>
    row(patient, '', planButton(patient, 'Dodaj do planu', 'Zaplanowano wizytę', <Plus aria-hidden />));

  return (
    <>
      <Card title={formatLong(date)}>
        <p className="muted">{findTerm(schedule, date)?.name}</p>
        <DistrictPicker
          selected={district}
          onSelect={(code) => {
            setParams({ osiedle: code }, { replace: true });
          }}
          options={codes.map((code) => ({
            code,
            minister: ministerFor(schedule, date, code),
            count: patientsCount(visits.filter((v) => v.district === code).length),
          }))}
        />
      </Card>
      {error !== null && <Notice kind="error">{error}</Notice>}
      <div className="planner-lists">
        <Card
          title={`Zaplanowani na ${district} (${planned.length})`}
          actions={
            <IconButton
              label={names.allVisible ? 'Ukryj nazwiska' : 'Odkryj nazwiska'}
              variant="secondary"
              onClick={names.toggleAll}
            >
              {names.allVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </IconButton>
          }
        >
          {planned.length === 0 && <EmptyState>Nikt nie jest jeszcze zaplanowany.</EmptyState>}
          <ul className="rows">
            {planned.map((patient) =>
              row(
                patient,
                patient.district === district ? '' : 'spoza osiedla',
                <IconButton
                  label={`Usuń z planu: ${patientAddress(patient)}`}
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    save(() => cancelVisit(date, patient.id), 'Usunięto z planu');
                  }}
                >
                  <X aria-hidden />
                </IconButton>,
              ),
            )}
          </ul>
        </Card>

        <Card
          title={`Do zaplanowania z ${district} (${own.length})`}
          actions={
            own.length > 1 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  save(planAll, `Zaplanowano: ${patientsCount(own.length)}`);
                }}
              >
                Dodaj wszystkich
              </Button>
            )
          }
        >
          {own.length + elsewhere.length === 0 && (
            <EmptyState>Wszyscy chorzy z tego osiedla są już zaplanowani.</EmptyState>
          )}
          <ul className="rows">
            {own.map(addRow)}
            {elsewhere.map((patient) => {
              const target = plannedIn.get(patient.id) ?? '';
              return row(
                patient,
                `zaplanowany na ${target} (${ministerFor(schedule, date, target)})`,
                planButton(
                  patient,
                  `Przenieś na ${district}`,
                  'Przeniesiono wizytę',
                  <ArrowRightLeft aria-hidden />,
                ),
              );
            })}
          </ul>
          {others.length > 0 && (
            <details>
              <summary className="summary">Z innych osiedli ({others.length})</summary>
              <ul className="rows">{others.map(addRow)}</ul>
            </details>
          )}
        </Card>
      </div>
      <div className="form__actions">
        <ButtonLink to="/Chorzy" variant="secondary">
          Lista chorych
        </ButtonLink>
        <ButtonLink to="/Kalendarz" variant="secondary">
          Harmonogram
        </ButtonLink>
      </div>
    </>
  );
}
