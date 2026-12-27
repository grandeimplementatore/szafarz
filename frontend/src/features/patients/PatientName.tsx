import type { Patient } from '../../api/types';
import { maskName } from '../../lib/text';

/** Imię i nazwisko albo zasłonięty odpowiednik (ochrona przed podglądaniem ekranu). */
export function PatientName({ patient, visible }: { patient: Patient; visible: boolean }) {
  const name = `${patient.first_name} ${patient.last_name}`;
  if (visible) return name;
  return (
    <>
      <span className="masked" aria-hidden>
        {maskName(name)}
      </span>
      <span className="sr-only">Nazwisko ukryte</span>
    </>
  );
}
