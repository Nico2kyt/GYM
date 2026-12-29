// Offline-Start für Nicos Trainingstagebuch. Gehört neben die index.html.
// Merkt sich NUR die App-Datei (index.html). Trainingsdaten liegen in der IndexedDB und werden hier nie gelesen, gespeichert oder gelöscht.
// Ablauf: immer zuerst das Netz (= neueste Version), nur ohne Netz oder bei sehr langsamem Netz die gespeicherte Fassung.
const CACHE = 'nico-app-v1', KEY = './', WAIT = 5000;

const load = () => fetch(KEY, { cache: 'no-cache', credentials: 'same-origin' });
// Nur eine echte App-Seite merken (keine Fehlerseite, keine WLAN-Anmeldeseite)
async function keep(res){
  if(!res || !res.ok || res.redirected || !(res.headers.get('content-type') || '').includes('text/html')) return;
  const html = await res.text();
  if(!html.includes('Trainingstagebuch') || !html.includes('</html>')) return;
  const c = await caches.open(CACHE);
  await c.put(KEY, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
}
const saved = async () => (await caches.open(CACHE)).match(KEY);

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(load().then(keep).catch(() => {}));
});
self.addEventListener('activate', e => {
  // Nur eigene alte App-Caches aufräumen
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nico-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), root = new URL(KEY, self.registration.scope).pathname;
  if(r.method !== 'GET' || r.mode !== 'navigate' || u.origin !== self.location.origin || (u.pathname !== root && u.pathname !== root + 'index.html')) return;
  const net = load();
  e.waitUntil(net.then(x => keep(x.clone())).catch(() => {}));
  e.respondWith((async () => {
    const slow = new Promise(ok => setTimeout(ok, WAIT, null));
    const first = await Promise.race([net.catch(() => null), slow]);
    if(first && first.ok) return first;
    const old = await saved();
    return old || first || net;
  })());
});
