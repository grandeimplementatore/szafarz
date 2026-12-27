import { expect, expectAccessible, logIn, SETTINGS_PASSWORD, test } from './helpers';

const SCREENS = [
  ['/', 'Wspólnota Szafarzy Nadzwyczajnych'],
  ['/Kalendarz', 'Harmonogram'],
  ['/Planner', 'Planner wizyt'],
  ['/Chorzy', 'Nasi Chorzy'],
  ['/Obrzed', 'Obrzęd Komunii Świętej'],
  ['/ObrzedKroki', 'Krok po kroku'],
  ['/Wspolnota', 'Nasza Wspólnota'],
  ['/Ustawienia', 'Ustawienia'],
  ['/ReleaseNotes', 'Release Notes'],
] as const;

test('bez hasła nie widać danych, a błędne hasło jest odrzucane', async ({ page }) => {
  await page.goto('/Chorzy');
  await expect(page.getByLabel('Hasło wspólnoty')).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('Hasło wspólnoty').fill('złe hasło');
  await page.getByRole('button', { name: 'Wejdź' }).click();
  await expect(page.getByRole('alert')).toContainText('Nieprawidłowe hasło');
  const response = await page.request.get('/api/v1/patients', { headers: { 'X-Requested-With': 'szafarz' } });
  expect(response.status()).toBe(401);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`wszystkie ekrany są dostępne i mieszczą się w oknie (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await logIn(page);
    for (const [path, title] of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(title);
      await expect(page.getByText('Wczytywanie…')).toHaveCount(0);
      await expectAccessible(page);
    }
  });
}

test('chory: dodanie, zaplanowanie, edycja i usunięcie', async ({ page }, info) => {
  const street = `ul. Testowa-${info.project.name}`;
  await logIn(page, '/Chorzy');
  await page.getByRole('button', { name: 'Dodaj chorego' }).click();
  const dialog = page.getByRole('dialog');
  await expectAccessible(page);
  await dialog.getByLabel('Imię').fill('Anna');
  await dialog.getByLabel('Nazwisko').fill('Przykładowa');
  await dialog.getByLabel('Ulica').fill(street);
  await dialog.getByLabel('Nr domu').fill('7');
  await dialog.getByLabel('Uwagi').fill('<img src=x onerror=alert(1)>');
  await dialog.getByLabel('Osiedle').selectOption('U');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Dodano chorego')).toBeVisible();

  const card = page.getByRole('article').filter({ hasText: street });
  await expect(card).toContainText('Anna Przykładowa');
  // Uwagi z HTML są pokazywane jako zwykły tekst.
  await expect(card).toContainText('<img src=x onerror=alert(1)>');

  await card.getByRole('link', { name: 'Zaplanuj' }).click();
  await expect(page).toHaveURL(/\/Planner\?osiedle=U$/);
  await page.getByRole('button', { name: `Dodaj do planu: ${street} 7` }).click();
  await expect(page.getByRole('region', { name: /Zaplanowani na U/ })).toContainText(street);

  await page.goto('/Chorzy');
  await expect(card).toContainText('osiedle U, szafarz:');
  await card.getByRole('button', { name: 'Edytuj' }).click();
  await dialog.getByLabel('Piętro').fill('parter');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(card).toContainText('parter');

  await card.getByRole('button', { name: 'Usuń' }).click();
  await dialog.getByRole('button', { name: 'Usuń chorego' }).click();
  await expect(card).toHaveCount(0);
});

test('ukrywanie nazwisk usuwa je z treści strony', async ({ page }, info) => {
  const street = `ul. Ukryta-${info.project.name}`;
  await logIn(page, '/Chorzy');
  await page.request.post('/api/v1/patients', {
    headers: { 'X-Requested-With': 'szafarz' },
    data: { first_name: 'Ewa', last_name: 'Tajemnicza', street, house_number: '1', district: 'W' },
  });
  await page.reload();
  const card = page.getByRole('article').filter({ hasText: street });
  await expect(card).toContainText('Ewa Tajemnicza');
  await page.getByRole('button', { name: 'Ukryj nazwiska' }).click();
  await expect(card).not.toContainText('Tajemnicza');
  await expectAccessible(page);
  await card.getByRole('button', { name: 'Odkryj nazwisko' }).click();
  await expect(card).toContainText('Ewa Tajemnicza');
});

test('zmiana tego samego chorego przez dwie osoby kończy się komunikatem', async ({ page }, info) => {
  const street = `ul. Wspólna-${info.project.name}`;
  const headers = { 'X-Requested-With': 'szafarz' };
  const data = { first_name: 'Jan', last_name: 'Przykład', street, house_number: '1', district: 'W' };
  await logIn(page, '/Chorzy');
  const created = await page.request.post('/api/v1/patients', { headers, data });
  const { id, version } = (await created.json()) as { id: string; version: string };
  await page.reload();
  const card = page.getByRole('article').filter({ hasText: street });
  await card.getByRole('button', { name: 'Edytuj' }).click();
  await page.request.put(`/api/v1/patients/${id}`, { headers, data: { ...data, floor: '9', version } });
  await page.getByRole('dialog').getByLabel('Piętro').fill('1');
  await page.getByRole('dialog').getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('alert')).toContainText('Ktoś inny zmienił');
  await page.keyboard.press('Escape');
  await expect(card).toContainText('piętro 9');
});

test('zamiana szafarza i powrót do harmonogramu', async ({ page }) => {
  await logIn(page, '/Kalendarz');
  const term = page.getByRole('article').first();
  const cell = term.getByRole('button', { name: /Osiedle W/ });
  const planned = (await cell.innerText()).split('\n').at(-1) ?? '';
  const dialog = page.getByRole('dialog');
  const select = async (name: string) => {
    await cell.click();
    await dialog.getByLabel('Szafarz').selectOption(name);
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toHaveCount(0);
  };
  const other = planned === 'Testowy' ? 'Próbny' : 'Testowy';
  await select(other);
  await expect(cell).toContainText(other);
  await expect(cell).toContainText('zamiana');
  await expect(page.getByRole('region', { name: 'Ostatnie zmiany' })).toContainText(other);
  await select(planned);
  await expect(cell).not.toContainText('zamiana');
});

test('obrzęd krok po kroku', async ({ page }) => {
  await logIn(page, '/Obrzed');
  await page.getByRole('link', { name: 'Krok po kroku' }).click();
  await expect(page.getByText('Krok 1 z 8')).toBeVisible();
  for (let step = 1; step < 8; step++) await page.getByRole('button', { name: 'Dalej' }).click();
  await page.getByRole('button', { name: 'Zakończ' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Obrzęd zakończony');
});

test('Ustawienia wymagają drugiego hasła; dodanie i usunięcie szafarza jest w logu', async ({
  page,
}, info) => {
  const name = `Nowak-${info.project.name}`;
  await logIn(page, '/Ustawienia');
  await expect(page.getByText('Log zmian')).toHaveCount(0);
  await page.getByLabel('Hasło do ustawień').fill(SETTINGS_PASSWORD);
  await page.getByRole('button', { name: 'Wejdź' }).click();
  await expect(page.getByRole('region', { name: 'Log zmian' })).toBeVisible();
  await expect(page.getByText('Wczytywanie…')).toHaveCount(0);
  await expectAccessible(page);

  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Dodaj szafarza' }).click();
  await dialog.getByLabel('Nazwisko').fill(name);
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText(`Dodano szafarza: ${name}.`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Log zmian' })).toContainText(name);
  await page.getByRole('button', { name: `Usuń: ${name}` }).click();
  await dialog.getByRole('button', { name: 'Usuń szafarza' }).click();
  await expect(page.getByText(`Usunięto szafarza: ${name}.`)).toBeVisible();

  await page.getByRole('button', { name: 'Wyjdź z ustawień' }).click();
  await expect(page.getByLabel('Hasło do ustawień')).toBeVisible();
});

test('na urządzeniu nie zostają żadne dane, a stary service worker znika', async ({ page }) => {
  await logIn(page, '/Chorzy');
  await expect(page.getByText('Wczytywanie…')).toHaveCount(0);
  // Rejestracja jak w wersji 3.x: nowy plik /sw.js ma się sam wyrejestrować.
  await page.evaluate(async () => {
    await caches.open('szafarz-stare');
    await navigator.serviceWorker.register('/sw.js');
  });
  await expect
    .poll(() =>
      page
        .evaluate(async () => ({
          workers: (await navigator.serviceWorker.getRegistrations()).length,
          caches: (await caches.keys()).length,
          local: localStorage.length,
          session: sessionStorage.length,
          cookies: document.cookie,
        }))
        .catch(() => null),
    )
    .toEqual({ workers: 0, caches: 0, local: 0, session: 0, cookies: '' });
});

test('wylogowanie zamyka dostęp', async ({ page }) => {
  await logIn(page, '/Chorzy');
  await page.getByRole('button', { name: 'Wyloguj z tego urządzenia' }).click();
  await expect(page.getByLabel('Hasło wspólnoty')).toBeVisible();
  await page.goto('/Chorzy');
  await expect(page.getByLabel('Hasło wspólnoty')).toBeVisible();
});
