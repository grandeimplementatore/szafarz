import { defineConfig, devices } from '@playwright/test';

/** Testy na zbudowanym frontendzie podawanym przez prawdziwy backend i PostgreSQL (uruchamia je CI lub README). */
export default defineConfig({
  testDir: 'e2e',
  // Testy zapisują do jednej bazy, więc idą po kolei.
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://127.0.0.1:8000',
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'komputer', use: { ...devices['Desktop Chrome'] } },
    { name: 'telefon', use: { ...devices['Pixel 7'] } },
  ],
});
