/* Serves the unlocked provider search project at app/. The files only exist here after the password has
   opened app.enc.txt on the page next to this one; without them, visitors are sent back to that page. */
const VERSION = 'd4fd920450-r2', CACHE = 'cf-ps-' + VERSION, TTL = 12 * 3600e3;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('cf-ps-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const scope = self.registration.scope, app = new URL('app/', scope).href;
  const url = new URL(e.request.url); url.search = ''; url.hash = '';
  if (e.request.method !== 'GET' || !url.href.startsWith(app)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const m = await c.match(app + '__unlocked');
    const ok = !!m && Date.now() - +(await m.text()) < TTL;
    if (!ok) {
      if (m) await caches.delete(CACHE);
      return e.request.mode === 'navigate' ? Response.redirect(scope + (m ? '?locked=1' : ''), 302) : new Response('', { status: 403 });
    }
    const key = url.href.endsWith('/') ? url.href + 'index.html' : url.href;
    return (await c.match(key)) || new Response('Not found', { status: 404 });
  })());
});
