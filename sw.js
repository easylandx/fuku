const V='fuku-v4',SH='fuku-share',A=['./','index.html','manifest.json','icon.svg','icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==SH).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function shareIn(r){try{const f=await r.formData(),c=await caches.open(SH);
 await c.put('shared/meta',new Response(JSON.stringify({title:f.get('title')||'',text:f.get('text')||'',url:f.get('url')||''}),{headers:{'content-type':'application/json'}}));
 let n=0;for(const x of f.getAll('files')){if(x&&typeof x==='object'&&x.size!==undefined)await c.put('shared/f'+(n++),new Response(x,{headers:{'content-type':x.type||'application/octet-stream','x-name':encodeURIComponent(x.name||'file')}}))}}catch{}
 return Response.redirect(new URL('./?shared=1',self.registration.scope).href,303)}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/share')){e.respondWith(shareIn(r));return}
if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate'||/\/(index\.html)?$/.test(u.pathname)){e.respondWith(fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(ch=>ch.put(r,c))}return x}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));return}
e.respondWith(caches.match(r).then(m=>{const n=fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(ch=>ch.put(r,c))}return x}).catch(()=>m||caches.match('index.html'));return m||n}))});
