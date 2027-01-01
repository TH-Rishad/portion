const cache="portion-9dc7e5e7cd0d2b21"+'-'+self.registration.scope;
const files=["./400Regular.woff","./700Bold.woff","./OFL.txt","./config.js","./favicon.svg","./index.html","./install.html","./main.css","./main.js","./main.js.LEGAL.txt","./manifest.webmanifest","./portion-180.png","./portion-192.png","./portion-512.png","./setup.html"];
const fetchNew=async f=>{const r=await fetch(f+'?v='+cache.slice(8,24),{cache:'reload'});if(!r.ok)throw Error(f);return r};
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const got=await Promise.all(files.map(async f=>[f,await fetchNew(f)]));
 const c=await caches.open(cache);
 await Promise.all(got.map(([f,r])=>c.put(f,r)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('portion-')&&k.endsWith('-'+self.registration.scope)&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 const page=url.origin+url.pathname;
 const file=e.request.mode!=='navigate'?url.href:page.endsWith('.html')?page:'./index.html';
 e.respondWith(caches.open(cache).then(async c=>(await c.match(file))||fetch(e.request).then(async r=>{if(r.ok&&/\/ocr-[^/]+$/.test(url.pathname))await c.put(url.href,r.clone()).catch(()=>{});return r})));
});