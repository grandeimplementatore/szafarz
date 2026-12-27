/** Operacje API używane przez ekrany. Każda funkcja odpowiada jednemu endpointowi. */
import { request } from './client';
import type {
  AuditPage,
  District,
  Message,
  MinisterInput,
  Patient,
  PatientData,
  PrivacyEvent,
  Readings,
  Schedule,
  SessionStatus,
  SettingsOverview,
  TermInput,
  Visit,
} from './types';

const encode = encodeURIComponent;

// ---------- logowanie ----------
export const getSession = () => request('GET', '/session') as Promise<SessionStatus>;
export const logIn = (password: string) => request('POST', '/session', { body: { password } });
export const logOut = () => request('DELETE', '/session');
export const enterSettings = (password: string) =>
  request('POST', '/settings-session', { body: { password } });
export const leaveSettings = () => request('DELETE', '/settings-session');

// ---------- harmonogram ----------
export const getSchedule = () => request('GET', '/schedule') as Promise<Schedule>;
/** `minister` null przywraca szafarza z harmonogramu; `previous` to szafarz widoczny przed zmianą. */
export const changeAssignment = (
  date: string,
  district: string,
  minister: string | null,
  previous: string | null,
) => request('PUT', `/schedule/${date}/assignments/${encode(district)}`, { body: { minister, previous } });

// ---------- chorzy i wizyty ----------
export const getPatients = () => request('GET', '/patients') as Promise<Patient[]>;
/** `requestKey` (UUID) chroni przed dodaniem chorego dwa razy, gdy zapis jest ponawiany. */
export const addPatient = (data: PatientData, requestKey: string) =>
  request('POST', '/patients', { body: data, headers: { 'Idempotency-Key': requestKey } });
export const updatePatient = (id: string, data: PatientData, version: string) =>
  request('PUT', `/patients/${encode(id)}`, { body: { ...data, version } });
export const deletePatient = (id: string) => request('DELETE', `/patients/${encode(id)}`);
export const getVisits = () => request('GET', '/visits') as Promise<Visit[]>;
export const planVisit = (date: string, patientId: string, district: string) =>
  request('PUT', `/visits/${date}/${encode(patientId)}`, { body: { district } });
export const cancelVisit = (date: string, patientId: string) =>
  request('DELETE', `/visits/${date}/${encode(patientId)}`);
export const recordPrivacyEvent = (event: PrivacyEvent) =>
  request('POST', '/privacy-events', { body: event });

// ---------- Słowo na dziś ----------
export const getReadings = (date: string) =>
  request('GET', `/readings?date=${encode(date)}`) as Promise<Readings>;

// ---------- ustawienia ----------
const change = (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) =>
  request(method, `/settings/${path}`, { body }) as Promise<Message>;

export const getSettings = () => request('GET', '/settings') as Promise<SettingsOverview>;
export const getLogs = (before: number | null, limit: number) =>
  request(
    'GET',
    `/settings/logs?limit=${limit}${before === null ? '' : `&before=${before}`}`,
  ) as Promise<AuditPage>;

export const addMinister = (data: MinisterInput) => change('POST', 'ministers', data);
export const updateMinister = (id: number, data: MinisterInput) => change('PUT', `ministers/${id}`, data);
export const deleteMinister = (id: number) => change('DELETE', `ministers/${id}`);

export const addDistrict = (data: District) => change('POST', 'districts', data);
export const updateDistrict = (code: string, data: District) =>
  change('PUT', `districts/${encode(code)}`, data);
export const deleteDistrict = (code: string) => change('DELETE', `districts/${encode(code)}`);

export const addTerm = (data: TermInput) => change('POST', 'terms', data);
export const updateTerm = (date: string, data: TermInput) => change('PUT', `terms/${date}`, data);
export const deleteTerm = (date: string) => change('DELETE', `terms/${date}`);

export const setNamesHidden = (value: boolean) => change('PUT', 'names-hidden', { value });
export const setRetention = (value: number) => change('PUT', 'retention-months', { value });
