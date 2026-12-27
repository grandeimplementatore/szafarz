import { CalendarPlus, Eye, EyeOff, Navigation, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import type { Patient, Schedule, Visit } from '../../api/types';
import { IconButton } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { CITY } from '../../content/parish';
import { formatLong } from '../../lib/dates';
import { ministerFor } from '../../lib/schedule';
import { patientAddress } from './address';
import { PatientName } from './PatientName';

interface PatientCardProps {
  patient: Patient;
  schedule: Schedule;
  visit: Visit | undefined;
  nameVisible: boolean;
  /** null, gdy odkryte są wszystkie nazwiska i pojedynczy przełącznik nie ma sensu. */
  onToggleName: (() => void) | null;
  onEdit: () => void;
  onDelete: () => void;
}

function floorLabel(floor: string): string {
  if (floor === '') return 'piętro: brak danych';
  return floor.toLowerCase() === 'parter' ? 'parter' : `piętro ${floor}`;
}

function mapUrl(patient: Patient): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${patient.street} ${patient.house_number}, ${CITY}`,
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function PatientCard(props: PatientCardProps) {
  const { patient, schedule, visit, nameVisible, onToggleName, onEdit, onDelete } = props;
  return (
    <article className="patient">
      <div className="patient__head">
        <div>
          <h2 className="patient__name">
            <PatientName patient={patient} visible={nameVisible} />
          </h2>
          <p>{patientAddress(patient)}</p>
          <p className="muted">
            Osiedle {patient.district} · {floorLabel(patient.floor)}
          </p>
        </div>
        {onToggleName !== null && (
          <IconButton
            label={nameVisible ? 'Ukryj nazwisko' : 'Odkryj nazwisko'}
            variant="secondary"
            onClick={onToggleName}
          >
            {nameVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </IconButton>
        )}
      </div>
      {patient.notes !== '' && <Notice kind="warning">{patient.notes}</Notice>}
      {visit === undefined ? (
        <p className="muted">Brak wizyty w najbliższą niedzielę.</p>
      ) : (
        <Notice>
          <strong>{formatLong(visit.date)}</strong> · osiedle {visit.district}, szafarz:{' '}
          {ministerFor(schedule, visit.date, visit.district)}
          {visit.district !== patient.district && ' (poza swoim osiedlem)'}
        </Notice>
      )}
      <div className="patient__actions">
        <button type="button" className="patient__action" onClick={onEdit}>
          <Pencil aria-hidden />
          Edytuj
        </button>
        <a className="patient__action" href={mapUrl(patient)} target="_blank" rel="noopener noreferrer">
          <Navigation aria-hidden />
          Nawiguj
        </a>
        <Link className="patient__action" to={`/Planner?osiedle=${encodeURIComponent(patient.district)}`}>
          <CalendarPlus aria-hidden />
          Zaplanuj
        </Link>
        <button type="button" className="patient__action patient__action--danger" onClick={onDelete}>
          <Trash2 aria-hidden />
          Usuń
        </button>
      </div>
    </article>
  );
}
