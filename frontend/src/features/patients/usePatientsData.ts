import { useState } from 'react';
import { getPatients, getSchedule, getVisits, recordPrivacyEvent } from '../../api/endpoints';
import type { Patient, PrivacyEvent, Schedule, Visit } from '../../api/types';
import { useResource } from '../../hooks/useResource';

export interface PatientsData {
  schedule: Schedule;
  patients: Patient[];
  visits: Visit[];
}

const load = async (): Promise<PatientsData> => {
  const [schedule, patients, visits] = await Promise.all([getSchedule(), getPatients(), getVisits()]);
  return { schedule, patients, visits };
};

/** Dane wspólne dla Plannera i listy chorych. */
export const usePatientsData = () => useResource(load);

/**
 * Widoczność nazwisk na ekranie: domyślnie według Ustawień, potem według wyboru użytkownika.
 * Każde odkrycie i ukrycie trafia do logu; nieudany wpis nie blokuje pracy.
 */
export function useNameVisibility(hiddenByDefault: boolean, page: PrivacyEvent['page']) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const allVisible = choice ?? !hiddenByDefault;

  const log = (event: PrivacyEvent) => {
    recordPrivacyEvent(event).catch(() => undefined);
  };

  return {
    allVisible,
    isVisible: (id: string) => allVisible || revealed.has(id),
    toggleAll: () => {
      log({ action: allVisible ? 'hidden' : 'revealed', page });
      setChoice(!allVisible);
      setRevealed(new Set());
    },
    toggleOne: (id: string) => {
      const next = new Set(revealed);
      const wasRevealed = next.delete(id);
      if (!wasRevealed) next.add(id);
      log({ action: wasRevealed ? 'hidden' : 'revealed', page, patient_id: id });
      setRevealed(next);
    },
  };
}
