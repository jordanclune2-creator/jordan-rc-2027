// Network first so new results show straight away; cache fallback for no signal at the track.
const C="jordan27-v1";
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","replay3d.js","three-lite.js","car_top.png","track_chargers.jpg","races.json","events.json","tips.json","parts.json","tracks.json","carinfo.json","field.json","champ.json","manifest.json"]).catch(()=>{})));});
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
