import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { useAction } from './useAction';
import { useResource } from './useResource';

afterEach(cleanup);

it('po nieudanym odświeżeniu zostawia poprzednie dane i pokazuje błąd', async () => {
  const load = vi.fn<() => Promise<string>>().mockResolvedValueOnce('dane');
  const { result } = renderHook(() => useResource(load));
  await waitFor(() => {
    expect(result.current.data).toBe('dane');
  });
  load.mockRejectedValueOnce(new ApiError(503, 'Baza niedostępna'));
  await act(() => result.current.reload());
  expect(result.current.data).toBe('dane');
  expect(result.current.error?.message).toBe('Baza niedostępna');
});

it('ignoruje starszą odpowiedź, która przyszła po nowszej', async () => {
  const resolvers: ((value: string) => void)[] = [];
  const load = () => new Promise<string>((resolve) => resolvers.push(resolve));
  const stable = vi.fn(load);
  const { result } = renderHook(() => useResource(stable));
  await act(async () => {
    const second = result.current.reload();
    resolvers[1]?.('nowe');
    await second;
    resolvers[0]?.('stare');
  });
  expect(result.current.data).toBe('nowe');
});

it('nie wykonuje drugiego zapisu, gdy trwa pierwszy', async () => {
  let finish: () => void = () => undefined;
  const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  const { result } = renderHook(() => useAction());
  await act(async () => {
    const first = result.current.run(save);
    await expect(result.current.run(save)).resolves.toBe(false);
    finish();
    await expect(first).resolves.toBe(true);
  });
  expect(save).toHaveBeenCalledOnce();
});

it('udostępnia komunikat błędu zapisu', async () => {
  const { result } = renderHook(() => useAction());
  await act(async () => {
    await expect(result.current.run(() => Promise.reject(new ApiError(409, 'Konflikt')))).resolves.toBe(
      false,
    );
  });
  expect(result.current.error).toBe('Konflikt');
  expect(result.current.busy).toBe(false);
});
