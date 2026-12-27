/* Wersje 3.x zapisywały na urządzeniu kopię stron i danych chorych (service worker).
 * Ten plik zastępuje tamten: usuwa wszystkie kopie, wyrejestrowuje się i odświeża otwarte karty.
 * Musi pozostać pod adresem /sw.js, dopóki mogą istnieć urządzenia ze starą wersją. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) await client.navigate(client.url);
    })(),
  );
});
