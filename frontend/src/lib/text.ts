/** Odmiana i drobne przekształcenia tekstu. */

export function patientsCount(n: number): string {
  return `${n} ${n === 1 ? 'chory' : 'chorych'}`;
}

/** Polska odmiana rzeczownika przy liczbie: 1 termin, 2 terminy, 5 terminów. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return `${n} ${one}`;
  const units = n % 10;
  const teens = n % 100;
  return `${n} ${units >= 2 && units <= 4 && (teens < 12 || teens > 14) ? few : many}`;
}

/** Zastępuje litery znakiem x, żeby prawdziwego nazwiska nie było w treści strony. */
export function maskName(name: string): string {
  return name
    .split(' ')
    .map((word) => 'X' + 'x'.repeat(Math.max(2, word.length - 1)))
    .join(' ');
}
