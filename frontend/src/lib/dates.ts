/** Formatowanie dat po polsku. Daty z API (RRRR-MM-DD) liczymy w UTC, więc strefa urządzenia ich nie przesuwa. */

const PARISH_TIMEZONE = 'Europe/Warsaw';
export const WEEKDAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const WEEKDAYS_SHORT = ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
// prettier-ignore
const MONTHS_GENITIVE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
// prettier-ignore
const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];

interface DateParts {
  year: number;
  month: number;
  day: number;
  /** 0 – niedziela, 6 – sobota. */
  weekday: number;
}

export function parseIso(iso: string): DateParts {
  const date = new Date(`${iso}T00:00:00Z`);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
  };
}

/** Dzisiejsza data w strefie czasowej parafii. */
export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: PARISH_TIMEZONE }).format(now);
}

/** „Niedziela, 27 grudnia” (z rokiem: „Niedziela, 27 grudnia 2026”). */
export function formatLong(iso: string, withYear = false): string {
  const { year, month, day, weekday } = parseIso(iso);
  return `${WEEKDAYS[weekday] ?? ''}, ${day} ${MONTHS_GENITIVE[month - 1] ?? ''}${withYear ? ` ${year}` : ''}`;
}

/** „niedz. 27 grudnia”. */
export function formatShort(iso: string): string {
  const { month, day, weekday } = parseIso(iso);
  return `${WEEKDAYS_SHORT[weekday] ?? ''} ${day} ${MONTHS_GENITIVE[month - 1] ?? ''}`;
}

/** „27.12.2026”. */
export function formatNumeric(iso: string): string {
  return iso.split('-').reverse().join('.');
}

/** „Grudzień 2026”. */
export function formatMonth(iso: string): string {
  const { year, month } = parseIso(iso);
  return `${MONTHS[month - 1] ?? ''} ${year}`;
}

/** Czas zdarzenia z serwera, np. „27.12.2026, 10:29”. */
export function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: PARISH_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}
