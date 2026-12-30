// Réseau d'abord, pour que chaque nouvelle version arrive seule ; copie gardée pour l'usage hors connexion.
const CACHE = 'hotel-costa';
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, k))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
addEventListener('push', e => { let m = {}; try { m = e.data.json(); } catch {} navigator.setAppBadge?.(m.nombre || undefined).catch(() => {}); e.waitUntil(registration.showNotification(m.titre || 'Projet Costa', { body: m.corps || 'Du nouveau dans la liste.', icon: 'icone-192.png', lang: 'fr' })); });
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => L[0] ? L[0].focus() : clients.openWindow('./'))); });
