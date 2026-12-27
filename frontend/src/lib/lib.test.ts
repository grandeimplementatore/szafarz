import { describe, expect, it } from 'vitest';
import type { Term } from '../api/types';
import { formatLong, formatMonth, formatNumeric, formatShort, todayIso } from './dates';
import { getLiturgicalDay, toRoman } from './liturgy';
import { groupByMonth } from './schedule';
import { maskName, patientsCount, plural } from './text';

describe('daty', () => {
  it('formatuje po polsku', () => {
    expect(formatLong('2026-12-27')).toBe('Niedziela, 27 grudnia');
    expect(formatLong('2027-01-03', true)).toBe('Niedziela, 3 stycznia 2027');
    expect(formatShort('2026-12-30')).toBe('śr. 30 grudnia');
    expect(formatNumeric('2026-12-27')).toBe('27.12.2026');
    expect(formatMonth('2027-05-01')).toBe('Maj 2027');
  });

  it('liczy dzień w strefie czasowej parafii', () => {
    expect(todayIso(new Date('2026-12-27T23:30:00Z'))).toBe('2026-12-28');
  });
});

describe('tekst', () => {
  it('odmienia rzeczowniki', () => {
    expect([1, 2, 5, 12, 22, 0].map((n) => plural(n, 'termin', 'terminy', 'terminów'))).toEqual([
      '1 termin',
      '2 terminy',
      '5 terminów',
      '12 terminów',
      '22 terminy',
      '0 terminów',
    ]);
    expect([patientsCount(1), patientsCount(3)]).toEqual(['1 chory', '3 chorych']);
  });

  it('maskuje wszystkie litery nazwiska', () => {
    expect(maskName('Anna Zet')).toBe('Xxxx Xxx');
  });
});

describe('kalendarz liturgiczny', () => {
  it.each([
    ['2026-11-29', 'I Niedziela Adwentu', 'violet'],
    ['2026-12-08', 'Uroczystość Niepokalanego Poczęcia NMP', 'white'],
    ['2026-12-25', 'Uroczystość Narodzenia Pańskiego', 'white'],
    ['2026-12-27', 'Święto Świętej Rodziny: Jezusa, Maryi i Józefa', 'white'],
    ['2027-01-01', 'Uroczystość Świętej Bożej Rodzicielki Maryi', 'white'],
    ['2027-01-10', 'Święto Chrztu Pańskiego', 'white'],
    ['2027-01-17', 'II Niedziela zwykła', 'green'],
    ['2027-02-10', 'Środa Popielcowa', 'violet'],
    ['2027-03-21', 'Niedziela Palmowa Męki Pańskiej', 'red'],
    ['2027-03-25', 'Wielki Czwartek', 'white'],
    ['2027-03-26', 'Wielki Piątek', 'red'],
    ['2027-03-28', 'Niedziela Zmartwychwstania Pańskiego', 'white'],
    ['2027-04-04', 'II Niedziela Wielkanocna, czyli Miłosierdzia Bożego', 'white'],
    ['2027-05-16', 'Uroczystość Zesłania Ducha Świętego', 'red'],
    ['2027-05-27', 'Uroczystość Najświętszego Ciała i Krwi Chrystusa', 'white'],
    ['2027-11-21', 'Uroczystość Jezusa Chrystusa, Króla Wszechświata', 'white'],
  ])('%s: %s', (iso, name, color) => {
    expect(getLiturgicalDay(iso)).toEqual({ name, color });
  });

  it('zapisuje liczby rzymskie', () => {
    expect([4, 9, 14, 34].map(toRoman)).toEqual(['IV', 'IX', 'XIV', 'XXXIV']);
  });
});

it('grupuje terminy miesiącami', () => {
  const term = (date: string): Term => ({ date, name: '', assignments: [] });
  const groups = groupByMonth([term('2026-12-20'), term('2026-12-27'), term('2027-01-03')]);
  expect(groups.map((g) => [g.month, g.terms.length])).toEqual([
    ['2026-12', 2],
    ['2027-01', 1],
  ]);
});
