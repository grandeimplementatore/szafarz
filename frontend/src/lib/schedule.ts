/** Proste zapytania o dane harmonogramu, wspólne dla ekranów. */
import type { Schedule, Term } from '../api/types';

export function findTerm(schedule: Schedule, date: string): Term | undefined {
  return schedule.terms.find((term) => term.date === date);
}

export function ministerFor(schedule: Schedule, date: string, district: string): string {
  const assignment = findTerm(schedule, date)?.assignments.find((a) => a.district === district);
  return assignment?.current ?? 'brak szafarza';
}

/** Terminy pogrupowane miesiącami (RRRR-MM), w kolejności z harmonogramu. */
export function groupByMonth(terms: readonly Term[]): { month: string; terms: Term[] }[] {
  const groups: { month: string; terms: Term[] }[] = [];
  for (const term of terms) {
    const month = term.date.slice(0, 7);
    const last = groups.at(-1);
    if (last?.month === month) last.terms.push(term);
    else groups.push({ month, terms: [term] });
  }
  return groups;
}
