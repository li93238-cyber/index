// Oddiy xizmat ishchisi: o'rnatish imkonini beradi. Har doim yangi sahifani internetdan oladi,
// internet bo'lmasa oxirgi saqlangan nusxani ko'rsatadi. Google Apps Script so'rovlariga tegmaydi.
const C = "tp-v1";
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)).catch(() => {}); return res; })
    .catch(() => caches.match(r).then(m => m || caches.match("./"))));
});
