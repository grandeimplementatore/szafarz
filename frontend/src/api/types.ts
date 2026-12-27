/** Typy odpowiedzi API – odpowiadają schematom w docs/openapi.json. Daty bez godziny mają postać RRRR-MM-DD. */

export interface SessionStatus {
  community: boolean;
  settings: boolean;
  version: string;
}

export interface District {
  code: string;
  name: string;
}

export interface Assignment {
  district: string;
  planned: string | null;
  current: string | null;
  changed: boolean;
}

export interface Term {
  date: string;
  name: string;
  assignments: Assignment[];
}

export interface ScheduleChange {
  changed_at: string;
  date: string;
  district: string;
  from_minister: string;
  to_minister: string;
}

export interface Schedule {
  today: string;
  /** Jedyny dzień, na który można planować wizyty (najbliższa niedziela), albo null po końcu harmonogramu. */
  planning_date: string | null;
  names_hidden: boolean;
  districts: District[];
  ministers: string[];
  terms: Term[];
  changes: ScheduleChange[];
}

export interface PatientData {
  first_name: string;
  last_name: string;
  street: string;
  house_number: string;
  flat_number: string;
  floor: string;
  notes: string;
  district: string;
}

export interface Patient extends PatientData {
  id: string;
  version: string;
}

export interface Visit {
  date: string;
  patient_id: string;
  district: string;
}

export interface Readings {
  quote: string;
  quote_reference: string;
  rows: { label: string; reference: string }[];
  url: string;
}

export interface PrivacyEvent {
  action: 'revealed' | 'hidden';
  page: 'patients' | 'planner';
  patient_id?: string;
}

export interface SettingsMinister {
  id: number;
  last_name: string;
  first_name: string;
  upcoming: number;
}

export interface SettingsDistrict {
  code: string;
  name: string;
  patients: number;
  upcoming_visits: number;
}

export interface SettingsTerm {
  date: string;
  name: string;
  visits: number;
  past: boolean;
  assignments: Record<string, string>;
}

export interface SettingsOverview {
  ministers: SettingsMinister[];
  districts: SettingsDistrict[];
  terms: SettingsTerm[];
  names_hidden: boolean;
  retention_months: number;
}

export interface MinisterInput {
  last_name: string;
  first_name: string;
}

export interface TermInput {
  date: string;
  name: string;
  assignments: Record<string, string>;
}

export interface AuditEntry {
  id: number;
  description: string;
  change: string;
  created_at: string;
  ip_address: string | null;
}

export interface AuditPage {
  entries: AuditEntry[];
  has_more: boolean;
}

export interface Message {
  message: string;
}
