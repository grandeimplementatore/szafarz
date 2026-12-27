/** Jedyne miejsce, w którym aplikacja wysyła zapytania HTTP: nagłówki, limit czasu i jednolite błędy. */

const API_BASE = '/api/v1';
const TIMEOUT_MS = 15_000;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export class ApiError extends Error {
  /** Kod HTTP; 0 oznacza brak połączenia albo przekroczony czas. */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return new ApiError(0, 'Serwer nie odpowiedział na czas. Spróbuj ponownie.');
  }
  return new ApiError(0, 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.');
}

/** Wywoływane przy odpowiedzi 401, żeby pokazać ekran logowania. */
let onUnauthorized: () => void = () => undefined;

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

function readErrorMessage(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('error' in body)) return null;
  const { error } = body;
  if (typeof error !== 'object' || error === null || !('message' in error)) return null;
  return typeof error.message === 'string' ? error.message : null;
}

interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

/** Zwraca treść JSON albo null (204). Typ odpowiedzi nadaje api/endpoints.ts zgodnie z kontraktem OpenAPI. */
export async function request(
  method: HttpMethod,
  path: string,
  options: RequestOptions = {},
): Promise<unknown> {
  const hasBody = options.body !== undefined;
  let response: Response;
  let body: unknown = null;
  try {
    response = await fetch(API_BASE + path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        // Wymagany przez backend (ochrona przed CSRF).
        'X-Requested-With': 'szafarz',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    });
    // Odpowiedź 204 nie ma treści, choć FastAPI dodaje do niej nagłówek application/json.
    if (response.status !== 204 && response.headers.get('content-type')?.includes('application/json')) {
      body = await response.json();
    }
  } catch (error) {
    throw toApiError(error);
  }
  if (!response.ok) {
    if (response.status === 401) onUnauthorized();
    throw new ApiError(response.status, readErrorMessage(body) ?? 'Wystąpił błąd serwera. Spróbuj ponownie.');
  }
  return body;
}
