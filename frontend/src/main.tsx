import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { ToastProvider } from './components/ui/ToastProvider';
import { AuthProvider } from './features/auth/AuthProvider';
import './styles/index.css';

/** Wersje 3.x trzymały na urządzeniu kopię danych (service worker). Usuwamy ją przy otwarciu aplikacji. */
async function removeOldDeviceCopies(): Promise<void> {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
}

removeOldDeviceCopies().catch(() => {
  // Niepowodzenie nie blokuje aplikacji; sprzątanie ponowi się przy następnym otwarciu.
});

const root = document.getElementById('root');
if (root === null) throw new Error('Brak elementu #root');
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
