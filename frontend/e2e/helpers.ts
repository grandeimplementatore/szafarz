import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

/** Hasła testowe – takie same jak w konfiguracji uruchomienia testów (CI, README). */
export const COMMUNITY_PASSWORD = 'e2e-wspolnota';
export const SETTINGS_PASSWORD = 'e2e-ustawienia';

/** Test kończy się błędem, gdy na stronie wystąpi błąd JavaScript albo naruszenie CSP. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().includes('the server responded with a status of')) {
        errors.push(message.text());
      }
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

export async function logIn(page: Page, path = '/') {
  await page.goto(path);
  await page.getByLabel('Hasło wspólnoty').fill(COMMUNITY_PASSWORD);
  await page.getByRole('button', { name: 'Wejdź' }).click();
  await expect(page.getByRole('navigation', { name: 'Główna' })).toBeVisible();
}

/** Automatyczna kontrola WCAG 2.2 AA oraz przewijania w bok. */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export { expect };
