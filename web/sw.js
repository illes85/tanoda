// Kuko telepített alkalmazásként: minden mindig friss a szerverről jön (nincs elavult másolat, nem tárolunk tanulói adatot).
// Egyetlen feladata: ha nincs internet, érthető oldalt mutat a böngésző hibaoldala helyett.
const TAR = "kuko-1";
const OLDAL = `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kuko</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.5 system-ui,sans-serif;background:#f6f4ee;color:#1f2925;text-align:center}main{padding:24px;max-width:340px}img{width:132px;border-radius:28px}h1{font-size:1.35rem;margin:18px 0 6px}p{margin:0 0 20px;color:#5f675f}button{width:100%;padding:14px;border:0;border-radius:14px;background:#26714f;color:#fff;font:700 1rem system-ui}@media(prefers-color-scheme:dark){body{background:#131715;color:#ecefe9}p{color:#a3afa7}button{background:#7cc4a0;color:#06210f}}</style>
<main><img src="/ikon-192.png" alt=""><h1>Most nem érem el a Kukót</h1><p>Nézd meg, van-e internet a telefonodon. A haladásod megvan, semmi nem veszett el.</p><button onclick="location.reload()">Újra próbálom</button></main>
<script>const p=()=>fetch("/healthz",{cache:"no-store"}).then(r=>r.ok&&location.reload()).catch(()=>{});addEventListener("online",p);setInterval(p,4000)</script></html>`;
self.addEventListener("install", e => { e.waitUntil(caches.open(TAR).then(c => c.add("/ikon-192.png")).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== TAR).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => new Response(OLDAL, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
  else if (new URL(e.request.url).pathname === "/ikon-192.png") e.respondWith(fetch(e.request).catch(() => caches.match("/ikon-192.png")));
});
