const V='charmaker-finelines1',CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('charmaker-')&&n!==V).map(n=>caches.delete(n)))).then(()=>clients.claim())));
/* newest copy when online, saved copy when not */
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const font=/fonts\.(googleapis|gstatic)\.com/.test(r.url);if(!font&&new URL(r.url).origin!==location.origin)return;
 const net=()=>fetch(r).then(x=>{if(x.ok||x.type==='opaque'){const c=x.clone();e.waitUntil(caches.open(V).then(q=>q.put(r,c)))}return x});
 e.respondWith(font?caches.match(r).then(m=>m||net()):net().catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./'):Response.error()))))});
