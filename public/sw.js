// Hanya pemutar offline statis dan aset berversi. Tidak menyimpan respons API atau percakapan di Cache Storage.
const prefix='nurza-assets-'
const bucket=prefix+'v2'
self.addEventListener('install',e=>e.waitUntil(caches.open(bucket).then(cache=>cache.addAll(['/offline.html','/offline.js'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==bucket).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==location.origin)return
 if(url.pathname==='/offline.js'){
  e.respondWith(caches.open(bucket).then(async c=>await c.match('/offline.js')||fetch(e.request)))
 }else if(e.request.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/offline.html'||url.pathname==='/pasang'||/^\/chat(?:\/|$)/.test(url.pathname))){
  e.respondWith(fetch(e.request).catch(async()=>await (await caches.open(bucket)).match('/offline.html')||new Response('Anda sedang offline.',{status:503})))
 }else if(/^\/assets\/[^/]+-[\w-]{8,}\.(?:js|css|woff2|webp|jpg)$/.test(url.pathname)){
  e.respondWith(caches.open(bucket).then(async c=>{const hit=await c.match(e.request);if(hit)return hit
    const res=await fetch(e.request);if(res.status===200&&res.type==='basic'&&!res.redirected)await c.put(e.request,res.clone()).catch(()=>{});return res
  }))
 }
})
