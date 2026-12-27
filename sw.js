// Opens from the saved copy at once, and refreshes that copy when online.
const CACHE = 'score-keeper-v2';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const FONT = 'https://fonts.googleapis.com/css2?family=Rubik:wght@500;700;800&display=swap';

async function saveFont(cache) {
  const res = await fetch(FONT);
  const css = await res.clone().text();
  await cache.put(FONT, res);
  const urls = css.split('/* latin */').slice(1).map(s => s.match(/url\((https:[^)]+)\)/)?.[1]).filter(Boolean);
  await Promise.all([...new Set(urls)].map(u => cache.add(u)));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await saveFont(cache).catch(() => {}); // the app still works with the phone's own font
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('score-keeper-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const page = e.request.mode === 'navigate';
  const key = page ? './' : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key, { ignoreVary: true });
    const fresh = (page ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then(async res => {
      if (res.ok) await cache.put(key, res.clone());
      return res;
    });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return saved;
  })());
});
