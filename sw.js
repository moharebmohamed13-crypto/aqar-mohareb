// بيحفظ ملفات الويب سايت الثابتة بس (اللي ليها ?v= والخطوط والمكتبة). الصفحات والأسعار والتواريخ دايمًا من النت، عمرها ما بتتحفظ هنا.
const C = 'aqar-static-1';
const ok = (u) => u.origin === self.location.origin && !/\.html$|\/data\//.test(u.pathname) && (/^\?v=[\w]+$/.test(u.search) || /^\/(fonts|vendor)\//.test(u.pathname)) && /\.(js|css|woff2|webp|png|jpg|svg)$/.test(u.pathname);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await self.clients.claim(); })()));
async function put(c, req, res) {
  if (!res || !res.ok || res.type !== 'basic') return;
  const u = new URL(req.url); await c.put(req, res);
  // النسخة القديمة من نفس الملف تتمسح
  for (const k of await c.keys()) { const x = new URL(k.url); if (x.pathname === u.pathname && x.search !== u.search) await c.delete(k); }
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url); if (!ok(u)) return;
  e.respondWith((async () => {
    const c = await caches.open(C); const hit = await c.match(req);
    if (!hit) { const res = await fetch(req); e.waitUntil(put(c, req, res.clone())); return res; }
    // أول يوم بس بنتأكد في الخلفية إن الملف هو آخر نسخة (لو اتحمّل وقت النشر بالظبط)
    const age = Date.now() - Date.parse(hit.headers.get('date') || 0);
    if (age > 6e5 && age < 864e5 * 2) e.waitUntil(fetch(req.url, { cache: 'no-cache' }).then((r) => put(c, req, r)).catch(() => {}));
    return hit;
  })());
});
