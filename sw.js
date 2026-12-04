const V = "rnf-e5993bb3501f", FILES = ["./", "./app.js", "./apple-touch-icon.png", "./dados/danone/data.json.bin", "./dados/danone/est.json.bin", "./dados/danone/glob.json.bin", "./dados/danone/imgs.json.bin", "./dados/danone/metas.json.bin", "./dados/danone/mk.json.bin", "./dados/danone/mm.json.bin", "./dados/full/data.json.bin", "./dados/full/est.json.bin", "./dados/full/glob.json.bin", "./dados/full/imgs.json.bin", "./dados/full/metas.json.bin", "./dados/full/mk.json.bin", "./dados/full/mm.json.bin", "./dados/idx.bin", "./dados/kenvue/data.json.bin", "./dados/kenvue/est.json.bin", "./dados/kenvue/glob.json.bin", "./dados/kenvue/imgs.json.bin", "./dados/kenvue/metas.json.bin", "./dados/kenvue/mk.json.bin", "./dados/kenvue/mm.json.bin", "./dados/kimberly/data.json.bin", "./dados/kimberly/est.json.bin", "./dados/kimberly/glob.json.bin", "./dados/kimberly/imgs.json.bin", "./dados/kimberly/metas.json.bin", "./dados/kimberly/mk.json.bin", "./dados/kimberly/mm.json.bin", "./dados/omron/data.json.bin", "./dados/omron/est.json.bin", "./dados/omron/glob.json.bin", "./dados/omron/imgs.json.bin", "./dados/omron/metas.json.bin", "./dados/omron/mk.json.bin", "./dados/omron/mm.json.bin", "./dados/unilever/data.json.bin", "./dados/unilever/est.json.bin", "./dados/unilever/glob.json.bin", "./dados/unilever/imgs.json.bin", "./dados/unilever/metas.json.bin", "./dados/unilever/mk.json.bin", "./dados/unilever/mm.json.bin", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-hbn-180.png", "./icon-hbn-192.png", "./icon-hbn-512.png", "./index.html", "./manifest.webmanifest", "./v/cliente.html", "./v/danone.html", "./v/kenvue.html", "./v/kimberly.html", "./v/omron.html", "./v/painel.html", "./v/unilever.html"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("rnf-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // páginas: rede primeiro (pega atualização), cache se estiver sem internet
  if (e.request.mode === "navigate" || /\.(html|webmanifest)$|\/$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(fetch(e.request).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return res; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./index.html"))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return res;
  }).catch(() => caches.match("./index.html"))));
});
