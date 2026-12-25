// Guarda la app para abrirla sin Internet. Al publicar cambios, suba el número de versión.
const V='abogados-v1.1',F=['./','index.html','voz.js','cuenta.js','fotos.js','membresia.js','terminos.js','arancel.js','motor/vosk.js','manifest.json','fuentes/400.woff2','fuentes/600.woff2','fuentes/800.woff2','iconos/192.png','iconos/512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('abogados-')&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 if(u.pathname.endsWith('/es-parte1.bin')||u.pathname.endsWith('/es-parte2.bin'))return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});

// Avisos: al tocarlos se abre el panel de membresías
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.titulo||'Abogados por voz',{body:d.texto||'',tag:d.etiqueta,icon:'iconos/192.png',lang:'es'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){c.postMessage('panel');return c.focus()}return self.clients.openWindow(self.registration.scope+'#panel')}))});
