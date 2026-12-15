// jen kvůli instalaci jako aplikace – nic se neukládá do mezipaměti
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
