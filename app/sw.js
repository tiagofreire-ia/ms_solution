// Service Worker para funcionamento Offline e Cache no Servidor Web (Hostinger)
const CACHE_NAME = 'ms-solucoes-agenda-v1.18.0';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './assets/css/styles.css',
  './assets/js/constants.js',
  './assets/js/storage.js',
  './assets/js/audio.js',
  './assets/js/modules/totp.js',
  './assets/js/modules/auth.js',
  './assets/js/modules/services.js',
  './assets/js/modules/appointments.js',
  './assets/js/modules/dashboard.js',
  './assets/js/modules/intelligence.js',
  './assets/js/modules/quotes.js',
  './assets/js/modules/finance.js',
  './assets/js/modules/clients.js',
  './assets/js/modules/alarms.js',
  './assets/js/modules/push.js',
  './assets/js/modules/reports.js',
  './assets/js/modules/ui.js',
  './assets/js/app.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/img/logo-ms.jpg',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/lucide@latest',
  'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Ignora chamadas à API MySQL (nunca cachear api.php)
  if (event.request.url.includes('api.php')) {
    return;
  }

  if (event.request.method !== 'GET') return;

  // Network-First: sempre prioriza o arquivo mais recente da rede e faz fallback para cache offline
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});

// Listener de Notificações Push Nativas (com celular bloqueado / app fechado)
self.addEventListener('push', (event) => {
  let pushData = {
    title: 'MS Soluções • Alerta de Agenda',
    body: 'Você tem um atendimento técnico programado na agenda!',
    icon: './assets/icons/icon-192.png',
    badge: './assets/icons/icon-192.png',
    tag: 'ms-agenda-' + Date.now(),
    url: './'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      pushData = { ...pushData, ...parsed };
    } catch (e) {
      const text = event.data.text();
      if (text) pushData.body = text;
    }
  }

  const notificationOptions = {
    body: pushData.body,
    icon: pushData.icon || './assets/icons/icon-192.png',
    badge: pushData.badge || './assets/icons/icon-192.png',
    tag: pushData.tag || 'ms-agenda-alert',
    renotify: true,
    vibrate: [200, 100, 200, 100, 300],
    data: {
      url: pushData.url || './',
      timestamp: Date.now()
    },
    actions: [
      { action: 'open', title: 'Abrir Agenda' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(pushData.title, notificationOptions)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL('./', self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
