import type { Patient } from '../../api/types';

/** Adres w jednym wierszu, np. „ul. Próbna 1/2”. */
export function patientAddress({ street, house_number, flat_number }: Patient): string {
  return `${street} ${house_number}${flat_number === '' ? '' : `/${flat_number}`}`;
}
