/* Tara Romblon service worker: makes the site installable, shows phone notifications (Web Push), and keeps the app
   opening with weak or no signal. Pages still load fresh from the network; the last copy is used only when the network fails.
   The app's own data (listings, menus) is saved on the phone by the page itself. API calls are never cached here. */
const SW_CACHE = 'tr-pages-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tr-pages-') && k !== SW_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api')) return;
  const page = r.mode === 'navigate', asset = u.pathname === '/qr.js' || /^\/img\//.test(u.pathname);
  if (!page && !asset) return;
  const key = page ? u.origin + u.pathname : r.url;   /* one saved copy per page, whatever is after # or ? */
  e.respondWith(fetch(r).then(res => { if (res && res.ok && res.type === 'basic') { const c = res.clone(); caches.open(SW_CACHE).then(ca => ca.put(key, c)).catch(() => {}); } return res; })
    .catch(() => caches.open(SW_CACHE).then(ca => ca.match(key)).then(m => m || (page ? new Response('<!doctype html><meta name=viewport content="width=device-width"><body style="font:16px system-ui;padding:32px;color:#1B2433;background:#F6F2EC"><h2>You are offline</h2><p>Connect to the internet and try again.</p></body>', { headers: { 'content-type': 'text/html; charset=utf-8' } }) : Response.error()))));
});
/* which app this is (its own icon): merchant./rider./admin. sub-domains, or /merchant /rider /admin pages */
const swApp = url => { const h = /^(merchant|rider|admin)\./.exec(self.location.hostname), p = /^\/(merchant|rider|admin)/.exec(new URL(url || '/', self.location.origin).pathname); const a = (h && h[1]) || (p && p[1]); return a ? '?app=' + a : ''; };
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => L.forEach(c => c.postMessage({ type: 'tr-push' }))).catch(() => {});   /* open apps check for updates at once */
  e.waitUntil(self.registration.showNotification(d.title || 'Tara Romblon', { body: d.body || '', icon: '/api/icon' + swApp(d.url), badge: '/img/icon-192.png', tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || '/' }, vibrate: [120, 60, 120] }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href, path = new URL(url).pathname;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const same = list.find(c => new URL(c.url).pathname === path) || list.find(c => new URL(c.url).pathname.startsWith(path === '/' ? '/index' : path));
    if (same) { same.focus(); if (url.includes('#')) same.navigate(url).catch(() => {}); return; }
    return self.clients.openWindow(url);
  }));
});
