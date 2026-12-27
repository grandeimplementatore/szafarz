/** Święta o stałej dacie – używane do nazwy dnia liturgicznego. */

export type LiturgicalColor = 'white' | 'red' | 'violet' | 'green';

export interface FixedFeast {
  month: number;
  day: number;
  name: string;
  color: LiturgicalColor;
  /** solemnity – uroczystość, lordFeast – święto Pańskie, feast – święto (ustępuje zwykłej niedzieli). */
  rank: 'solemnity' | 'lordFeast' | 'feast';
}

export const FIXED_FEASTS: readonly FixedFeast[] = [
  {
    month: 1,
    day: 1,
    name: 'Uroczystość Świętej Bożej Rodzicielki Maryi',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 1,
    day: 6,
    name: 'Uroczystość Objawienia Pańskiego',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 2,
    day: 2,
    name: 'Święto Ofiarowania Pańskiego',
    color: 'white',
    rank: 'lordFeast',
  },
  {
    month: 2,
    day: 22,
    name: 'Święto Katedry św. Piotra Apostoła',
    color: 'white',
    rank: 'feast',
  },
  {
    month: 3,
    day: 19,
    name: 'Uroczystość św. Józefa, Oblubieńca NMP',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 3,
    day: 25,
    name: 'Uroczystość Zwiastowania Pańskiego',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 5,
    day: 3,
    name: 'Uroczystość NMP Królowej Polski',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 6,
    day: 29,
    name: 'Uroczystość św. Apostołów Piotra i Pawła',
    color: 'red',
    rank: 'solemnity',
  },
  {
    month: 8,
    day: 6,
    name: 'Święto Przemienienia Pańskiego',
    color: 'white',
    rank: 'lordFeast',
  },
  {
    month: 8,
    day: 15,
    name: 'Uroczystość Wniebowzięcia NMP',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 8,
    day: 26,
    name: 'Uroczystość NMP Częstochowskiej',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 9,
    day: 14,
    name: 'Święto Podwyższenia Krzyża Świętego',
    color: 'red',
    rank: 'lordFeast',
  },
  {
    month: 11,
    day: 1,
    name: 'Uroczystość Wszystkich Świętych',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 11,
    day: 2,
    name: 'Wspomnienie wszystkich wiernych zmarłych',
    color: 'violet',
    rank: 'solemnity',
  },
  {
    month: 11,
    day: 18,
    name: 'Bł. Karoliny Kózkówny, patronki parafii',
    color: 'red',
    rank: 'solemnity',
  },
  {
    month: 11,
    day: 30,
    name: 'Święto św. Andrzeja, Apostoła',
    color: 'red',
    rank: 'feast',
  },
  {
    month: 12,
    day: 8,
    name: 'Uroczystość Niepokalanego Poczęcia NMP',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 12,
    day: 25,
    name: 'Uroczystość Narodzenia Pańskiego',
    color: 'white',
    rank: 'solemnity',
  },
  {
    month: 12,
    day: 26,
    name: 'Święto św. Szczepana, pierwszego męczennika',
    color: 'red',
    rank: 'feast',
  },
  {
    month: 12,
    day: 27,
    name: 'Święto św. Jana, Apostoła i Ewangelisty',
    color: 'white',
    rank: 'feast',
  },
  {
    month: 12,
    day: 28,
    name: 'Święto świętych Młodzianków, męczenników',
    color: 'red',
    rank: 'feast',
  },
];
