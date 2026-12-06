const VERSION='dm-ent-v654'; const CACHE=VERSION;
const CORE=['./','./index.html','./manifest.json'];
self.addEventListener('install',(e)=>{ self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE).catch(()=>{}))); });
self.addEventListener('activate',(e)=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',(e)=>{
  const r=e.request;
  if(r.method!=='GET') return;
  if(!r.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(r,{cache:'no-store'}).then((res)=>{ const cp=res.clone(); caches.open(CACHE).then(c=>c.put(r,cp).catch(()=>{})); return res; }).catch(()=>caches.match(r).then(m=>m||caches.match('./index.html'))));
});
