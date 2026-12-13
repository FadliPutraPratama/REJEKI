/* REJEKI service worker.
   - Kerangka aplikasi: network-first (versi terbaru selalu dipakai saat online, cache saat offline).
   - Tile penduduk & library CDN: cache-first (tidak berubah).
   - Data API (Overpass, Mapbox, Google, Anthropic): tidak di-cache. */
const V='rejeki-__BUILD__';
const SHELL=['./','index.html','css/rejeki.css','js/config.js','js/data.js','js/tema.js','js/lahan.js','js/pop.js','js/osm.js','js/ovt.js','js/atlas.js','js/app.js','js/geo.js','js/takeover.js','js/xlsx.js','js/rintis.js','js/rintis-xl.js','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','data/pop/index.json','vendor/leaflet/leaflet.js','vendor/leaflet/leaflet.css','vendor/leaflet/leaflet.markercluster.js','vendor/leaflet/MarkerCluster.css','vendor/leaflet/leaflet-heat.js','vendor/marked.min.js','vendor/purify.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='rejeki-pop').map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  const lib=/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.host);
  const own=u.origin===location.origin;
  if(!lib&&!own) return;
  if(own&&/\/data\/pop\/.+\.bin\.gz$/.test(u.pathname)){
    e.respondWith(caches.open('rejeki-pop').then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));
    return;
  }
  if(lib){e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})));return}
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(h=>h||caches.match('index.html'))));
});
