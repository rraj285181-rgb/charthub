const CACHE_NAME = 'chartphisher-pwa-v33';
const APP_SHELL = [
  '/',
  '/styles/app.css',
  '/modules/appBootstrap.js',
  '/modules/pineEngine.js',
  '/modules/pineParser.js',
  '/modules/pineStdlib.js',
  '/modules/indicatorMath.js',
  '/modules/indicatorCache.js',
  '/modules/chartEngine.js',
  '/modules/chartLayers.js',
  '/modules/marketCatalog.js',
  '/modules/screenerHeatmap.js',
  '/modules/backtestUi.js',
  '/modules/paperBrokerPanel.js',
  '/modules/proIndicators.js',
  '/modules/showcaseMarketsUi.js',
  '/modules/authAccountUi.js',
  '/modules/alertsTemplatesUi.js',
  '/modules/replayController.js',
  '/modules/alertsWatchlistUi.js',
  '/modules/toolsBrokerShowcaseUi.js',
  '/modules/chartWorkspaceUi.js',
  '/modules/marketDataFeedUi.js',
  '/modules/homeDashboardUi.js',
  '/modules/proFeaturesIndicatorsUi.js',
  '/modules/terminalBootController.js',
  '/modules/compareWorkspaceOverlaysUi.js',
  '/modules/pwaDataHubNav.js',
  '/modules/computeWorker.js',
  '/modules/workerClient.js',
  '/modules/marketStream.js',
  '/modules/serverAlerts.js',
  '/modules/liveBroker.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/chartphisher_logo_icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL.map((assetUrl) =>
          fetch(assetUrl, { cache: 'no-cache' })
            .then((res) => (res && res.ok ? cache.put(assetUrl, res) : null))
            .catch(() => null)
        )
      )
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  const url = new URL(req.url);
  // Only handle same-origin requests; let the browser handle third-party CDNs/SDKs directly
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match('/').then((cached) =>
            cached || new Response('<!doctype html><html><body style="background:#000;color:#cbd5e1;font-family:sans-serif;padding:24px;">ChartPhisher server is reconnecting... Please refresh.</body></html>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            })
          )
        )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && APP_SHELL.includes(url.pathname)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || Response.error()))
  );
});
