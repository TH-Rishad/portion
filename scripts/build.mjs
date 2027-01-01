import { build } from 'esbuild'
import { cp, rm, writeFile, readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
// google-client-id.txt keeps the public client ID in the repository so that every
// build and every device uses the same one.
const saved = await readFile('google-client-id.txt', 'utf8').catch(() => '')
const client = (process.env.PORTION_GOOGLE_CLIENT_ID || saved).trim()
if (client && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(client))
  throw Error('Expected a public web client ID.')
await rm('docs', { recursive: true, force: true })
await cp('public', 'docs', { recursive: true })
await build({
  entryPoints: ['app/main.jsx'],
  outdir: 'docs',
  bundle: true,
  jsx: 'automatic',
  minify: true,
  legalComments: 'external',
  target: ['safari16.4', 'chrome110'],
  external: ['./400Regular.woff', './700Bold.woff'],
  define: { 'process.env.NODE_ENV': '"production"' },
})
await writeFile('docs/config.js', 'window.PORTION_CLIENT_ID=' + JSON.stringify(client))
// The label reader runs in the browser. It is downloaded on the first scan, not at install.
const reader = {
  'ocr-worker.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'ocr-core.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'ocr-eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'ocr-LICENSE.txt': 'node_modules/tesseract.js-core/LICENSE',
}
for (const [name, source] of Object.entries(reader)) await cp(source, 'docs/' + name)
const files = (await readdir('docs')).sort()
const hash = createHash('sha256')
for (const path of files) hash.update(await readFile('docs/' + path))
const cache = 'portion-' + hash.digest('hex').slice(0, 16)
await writeFile(
  'docs/sw.js',
  `const cache=${JSON.stringify(cache)}+'-'+self.registration.scope;
const files=${JSON.stringify(files.filter((x) => !(x in reader)).map((x) => './' + x))};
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
 e.respondWith(caches.open(cache).then(async c=>(await c.match(file))||fetch(e.request).then(async r=>{if(r.ok&&/\\/ocr-[^/]+$/.test(url.pathname))await c.put(url.href,r.clone()).catch(()=>{});return r})));
});`,
)
console.log('Built', cache, 'in docs/')
