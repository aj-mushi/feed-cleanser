const version='fc-v8-review'
const files=['./index.html','./icon.png','./mobile.css','./manifest.webmanifest','./model.js','./topics.js','./storage.js','./imports.js','./clean.js','./explore.js','./app.js','./studio.js','./counts.js','./transfer.js','./center.js','./sync.js','./reader.js']
const urls=files.map(x=>new URL(x,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fc-v')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==location.origin)return
 const key=req.mode==='navigate'&&u.pathname===new URL(self.registration.scope).pathname?urls[0]:u.href
 if(!urls.includes(key))return
 e.respondWith(fetch(req).then(r=>{if(r.status===200&&!r.redirected){const clone=r.clone();caches.open(version).then(c=>c.put(key,clone)).catch(()=>{})}return r}).catch(()=>caches.match(key)))
})
