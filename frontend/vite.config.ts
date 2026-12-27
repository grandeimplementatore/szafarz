import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Bez osadzania plików w kodzie (data:) – pasuje do restrykcyjnej polityki CSP.
    assetsInlineLimit: 0,
  },
  server: {
    // Podczas pracy lokalnej frontend i backend działają osobno; zapytania API trafiają do FastAPI.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
