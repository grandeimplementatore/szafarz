import { afterEach, expect, it, vi } from 'vitest';
import { ApiError, request, setUnauthorizedHandler } from './client';

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(() => undefined);
});

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Response ? Promise.resolve(response) : Promise.reject(response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

it('wysyła nagłówek aplikacji i treść JSON', async () => {
  const fetchMock = stubFetch(Response.json({ ok: true }));
  await expect(request('POST', '/patients', { body: { a: 1 } })).resolves.toEqual({ ok: true });
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe('/api/v1/patients');
  expect(init?.headers).toMatchObject({ 'X-Requested-With': 'szafarz', 'Content-Type': 'application/json' });
  expect(init?.body).toBe('{"a":1}');
});

it('zwraca null dla odpowiedzi bez treści', async () => {
  // Regresja: serwer wysyła przy 204 nagłówek application/json i pustą treść.
  stubFetch(new Response(null, { status: 204, headers: { 'Content-Type': 'application/json' } }));
  await expect(request('DELETE', '/x')).resolves.toBeNull();
});

it('przekazuje komunikat błędu z serwera', async () => {
  stubFetch(Response.json({ error: { message: 'Konflikt danych' } }, { status: 409 }));
  await expect(request('PUT', '/x')).rejects.toEqual(new ApiError(409, 'Konflikt danych'));
});

it('zgłasza wygasłe logowanie', async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  stubFetch(Response.json({ error: { message: 'Podaj hasło' } }, { status: 401 }));
  await expect(request('GET', '/x')).rejects.toThrow('Podaj hasło');
  expect(handler).toHaveBeenCalledOnce();
});

it.each([
  [new TypeError('failed to fetch'), 'Brak połączenia'],
  [new DOMException('timeout', 'TimeoutError'), 'nie odpowiedział na czas'],
])('tłumaczy błąd sieci na zrozumiały komunikat', async (error, message) => {
  stubFetch(error);
  await expect(request('GET', '/x')).rejects.toThrow(message);
});

it('nie pokazuje treści błędu, który nie jest w formacie API', async () => {
  stubFetch(new Response('<h1>stack trace</h1>', { status: 502, headers: { 'Content-Type': 'text/html' } }));
  await expect(request('GET', '/x')).rejects.toThrow('Wystąpił błąd serwera');
});
