const cache="portion-5037db89f8e2dc1a"+'-'+self.registration.scope;
const files=["./400Regular.woff","./700Bold.woff","./OFL.txt","./config.js","./favicon.svg","./index.html","./main.css","./main.js","./main.js.LEGAL.txt","./manifest.webmanifest","./portion-180.png","./portion-192.png","./portion-512.png","./setup.html"];
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('portion-')&&k.endsWith('-'+self.registration.scope)&&k!==cache).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 const file=e.request.mode==='navigate'?'./index.html':url.href;
 e.respondWith(caches.open(cache).then(async c=>(await c.match(file))||fetch(e.request)));
});