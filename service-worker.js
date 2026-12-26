// Guarda la app para abrirla sin Internet. Al publicar cambios, suba el número de versión.
const V='abogados-v1.4',F=['./','index.html','marco.js','app.js','arranca.js','voz.js','cuenta.js','fotos.js','membresia.js','agenda.js','terminos.js','arancel.js','motor/vosk.js','motor/vosk-obrero.js','manifest.json','fuentes/400.woff2','fuentes/600.woff2','fuentes/800.woff2','iconos/icono.svg','iconos/mibufete-192.png','iconos/mibufete-512.png','iconos/aviso.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('abogados-')&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 if(u.pathname.endsWith('/es-parte1.bin')||u.pathname.endsWith('/es-parte2.bin'))return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});

// Avisos. Los de la agenda llevan «Enterado»: tocarlo, o abrir el aviso, evita que se repita
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}const o={body:d.texto||'',icon:'iconos/mibufete-192.png',badge:'iconos/aviso.png',lang:'es',data:{ir:d.ir||'panel',id:d.id}};if(d.etiqueta){o.tag=d.etiqueta;o.renotify=true}if(d.fuerte){o.requireInteraction=true;o.vibrate=[400,150,400,150,800]}if(d.id)o.actions=[{action:'enterado',title:'Enterado'}];e.waitUntil(self.registration.showNotification(d.titulo||'Mi Bufete Digital',o))});
self.addEventListener('notificationclick',e=>{const n=e.notification,d=n.data||{};n.close();const v=d.id?fetch('https://bfgturxnyeqmieaefykg.supabase.co/functions/v1/avisos',{method:'POST',mode:'no-cors',body:JSON.stringify({enterado:d.id})}).catch(()=>{}):0;
 e.waitUntil(Promise.all([v,e.action=='enterado'?0:self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));if(c){c.postMessage(d.ir);return c.focus()}return self.clients.openWindow(self.registration.scope+'#'+d.ir)})]))});
