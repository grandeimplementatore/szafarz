/** Kalendarz liturgiczny: nazwa dnia i kolor szat, liczone z daty Wielkanocy i Adwentu. */
import { FIXED_FEASTS, type LiturgicalColor } from '../content/feasts';
import { parseIso, WEEKDAYS } from './dates';

export interface LiturgicalDay {
  name: string;
  color: LiturgicalColor;
}

interface SeasonDay extends LiturgicalDay {
  /** Niedziela tego okresu ma pierwszeństwo przed świętami o stałej dacie. */
  privileged: boolean;
}

const MS_PER_DAY = 86_400_000;
// prettier-ignore
const HOLY_WEEK = ['', 'Wielki Poniedziałek', 'Wielki Wtorek', 'Wielka Środa', 'Wielki Czwartek', 'Wielki Piątek', 'Wielka Sobota'];
/** Dni liczone od Wielkanocy. */
const EASTER_DAYS: Record<number, string> = {
  0: 'Niedziela Zmartwychwstania Pańskiego',
  7: 'II Niedziela Wielkanocna, czyli Miłosierdzia Bożego',
  42: 'Uroczystość Wniebowstąpienia Pańskiego',
  49: 'Uroczystość Zesłania Ducha Świętego',
  50: 'Święto Najświętszej Maryi Panny, Matki Kościoła',
  56: 'Uroczystość Najświętszej Trójcy',
  60: 'Uroczystość Najświętszego Ciała i Krwi Chrystusa',
  68: 'Uroczystość Najświętszego Serca Pana Jezusa',
};

/** Kolejny numer dnia – dodawanie i porównywanie dat staje się zwykłą arytmetyką. */
const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / MS_PER_DAY;
const weekdayOf = (n: number) => new Date(n * MS_PER_DAY).getUTCDay();

export function toRoman(value: number): string {
  const tens = 'X'.repeat(Math.floor(value / 10));
  return tens + (['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][value % 10] ?? '');
}

/** Numer dnia Wielkanocy w kalendarzu gregoriańskim (algorytm Meeusa/Jonesa/Butchera). */
function easter(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return dayNumber(year, Math.floor(n / 31), (n % 31) + 1);
}

/** Pierwsza niedziela Adwentu: czwarta niedziela przed Bożym Narodzeniem. */
function firstAdventSunday(year: number): number {
  const christmas = dayNumber(year, 12, 25);
  return christmas - (weekdayOf(christmas) || 7) - 21;
}

/** Święto Świętej Rodziny: niedziela w oktawie Narodzenia Pańskiego, a gdy jej nie ma – 30 grudnia. */
function holyFamily(year: number): number {
  for (let n = dayNumber(year, 12, 26); n <= dayNumber(year, 12, 31); n++) {
    if (weekdayOf(n) === 0) return n;
  }
  return dayNumber(year, 12, 30);
}

function seasonDay(iso: string): SeasonDay {
  const { year, month, day, weekday } = parseIso(iso);
  const today = dayNumber(year, month, day);
  const sunday = today - weekday;
  const isSunday = weekday === 0;
  const weekdayName = WEEKDAYS[weekday] ?? '';
  const easterDay = easter(year);
  const fromEaster = today - easterDay;
  const ashWednesday = easterDay - 46;
  const advent = firstAdventSunday(year);
  const christmas = dayNumber(year, 12, 25);
  const epiphany = dayNumber(year, 1, 6);
  const baptism = epiphany + (7 - weekdayOf(epiphany));

  /** Numer tygodnia okresu, który zaczął się w niedzielę `start`. */
  const week = (start: number) => toRoman(Math.floor((sunday - start) / 7) + 1);
  const named = (sundayName: string, weekdayText: string) =>
    isSunday ? sundayName : `${weekdayName} ${weekdayText}`;
  const ordinary = (number: string): SeasonDay => ({
    name: named(`${number} Niedziela zwykła`, `${number} tygodnia zwykłego`),
    color: 'green',
    privileged: false,
  });

  if (today >= christmas || today <= baptism) {
    const isHolyFamily = today >= christmas && today === holyFamily(year);
    let name = named('II Niedziela po Narodzeniu Pańskim', 'okresu Narodzenia Pańskiego');
    if (today === baptism) name = 'Święto Chrztu Pańskiego';
    else if (isHolyFamily) name = 'Święto Świętej Rodziny: Jezusa, Maryi i Józefa';
    else if (today > christmas) name = `${weekdayName} w oktawie Narodzenia Pańskiego`;
    return { name, color: 'white', privileged: isHolyFamily };
  }

  if (today >= advent) {
    const number = week(advent);
    const name = named(`${number} Niedziela Adwentu`, `${number} tygodnia Adwentu`);
    return { name, color: 'violet', privileged: true };
  }

  if (today < ashWednesday) return ordinary(week(baptism));

  if (fromEaster < 0) {
    const firstSunday = ashWednesday + 4;
    const lent = (name: string, color: LiturgicalColor = 'violet') => ({ name, color, privileged: true });
    if (today === ashWednesday) return lent('Środa Popielcowa');
    if (today < firstSunday) return lent(`${weekdayName} po Popielcu`);
    if (fromEaster === -7) return lent('Niedziela Palmowa Męki Pańskiej', 'red');
    if (fromEaster > -7) {
      const colors: Record<number, LiturgicalColor> = { 4: 'white', 5: 'red' };
      return lent(HOLY_WEEK[weekday] ?? '', colors[weekday]);
    }
    const number = week(firstSunday);
    return lent(named(`${number} Niedziela Wielkiego Postu`, `${number} tygodnia Wielkiego Postu`));
  }

  const special = EASTER_DAYS[fromEaster];
  if (fromEaster <= 49) {
    const number = week(easterDay);
    const regular =
      fromEaster < 7
        ? `${weekdayName} w oktawie Wielkanocy`
        : named(`${number} Niedziela Wielkanocna`, `${number} tygodnia wielkanocnego`);
    return { name: special ?? regular, color: fromEaster === 49 ? 'red' : 'white', privileged: true };
  }

  const movable = today === advent - 7 ? 'Uroczystość Jezusa Chrystusa, Króla Wszechświata' : special;
  if (movable !== undefined) return { name: movable, color: 'white', privileged: false };
  // Tygodnie po Zesłaniu Ducha Świętego liczy się wstecz: ostatni przed Adwentem jest zawsze trzydziesty czwarty.
  return ordinary(toRoman(35 - (advent - sunday) / 7));
}

export function getLiturgicalDay(iso: string): LiturgicalDay {
  const { year, month, day, weekday } = parseIso(iso);
  const { privileged, ...season } = seasonDay(iso);
  const feast = FIXED_FEASTS.find((f) => f.month === month && f.day === day);
  if (feast === undefined) return season;
  const nearEaster = Math.abs(dayNumber(year, month, day) - easter(year)) <= 7;
  const givesWayToSunday = weekday === 0 && (privileged || feast.rank === 'feast');
  return nearEaster || givesWayToSunday ? season : { name: feast.name, color: feast.color };
}
