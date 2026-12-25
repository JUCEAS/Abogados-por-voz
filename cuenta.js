// Cuentas, cifrado en el teléfono y copia en la nube.
// En el teléfono todo se guarda cifrado con una llave que solo se abre con la contraseña del abogado.
{const A=window.APP,$=i=>document.getElementById(i),E=A.E;
const NUBE='https://bfgturxnyeqmieaefykg.supabase.co',PUB='sb_publishable_1atfl7gsWZAjozYChEdkSQ_99aNwmBE',LL='abogados-llave',VIEJO='proto-abogados-v1',VUELTAS=310000;
const DIN=['pact','ab','pago','gas','tra','cua','rec','contrato'],UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let K=null,ses=null,per=null,B={},cur=0,borrar=[],demo=false,abierta=false,com=[],aviso='';
const lee=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},pone=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};

// Almacén del teléfono
let _db;const base=()=>'abogados-'+(demo?'demo':'datos');
const db=()=>_db??=new Promise((ok,no)=>{const q=indexedDB.open(base(),1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('estado',{keyPath:'k'});d.createObjectStore('fotos',{keyPath:'id'}).createIndex('caso','caso');d.createObjectStore('grandes',{keyPath:'id'})};q.onsuccess=()=>ok(q.result);q.onerror=()=>{_db=null;no(q.error)}});
const usa=async(t,modo,fn)=>{const x=(await db()).transaction(t,modo);return new Promise((ok,no)=>{const q=fn(x);x.oncomplete=()=>ok(q?.result);x.onerror=x.onabort=()=>no(x.error)})};

// Cifrado AES-GCM. La contraseña abre la llave; la llave abre los datos
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),azar=n=>crypto.getRandomValues(new Uint8Array(n));
const importa=r=>crypto.subtle.importKey('raw',r,'AES-GCM',false,['encrypt','decrypt']);
const deClave=async(c,sal,v)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:v},await crypto.subtle.importKey('raw',new TextEncoder().encode(c),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const cif=async(x,k=K)=>{const i=azar(12);return{i,d:await crypto.subtle.encrypt({name:'AES-GCM',iv:i},k,typeof x=='string'?new TextEncoder().encode(x):x)}},des=(o,k=K)=>crypto.subtle.decrypt({name:'AES-GCM',iv:o.i},k,o.d),texto=async o=>new TextDecoder().decode(await des(o));
async function envuelve(cruda,clave,q){const sal=azar(16),o=await cif(cruda,await deClave(clave,sal,VUELTAS));pone(LL,{...q,sal:b64(sal),v:VUELTAS,i:b64(o.i),d:b64(o.d)})}
async function desenvuelve(clave){const l=lee(LL);return new Uint8Array(await des({i:de64(l.i),d:de64(l.d)},await deClave(clave,de64(l.sal),l.v)))}
const recuerda=r=>{try{sessionStorage.setItem(LL,b64(r))}catch{}},olvida=()=>{try{sessionStorage.removeItem(LL)}catch{}},cruda=()=>{try{const s=sessionStorage.getItem(LL);return s&&de64(s)}catch{return null}};

// Guardar en el teléfono, un guardado a la vez
let cola=Promise.resolve(),falta=false;
const escribe=()=>{if(!abierta||demo)return Promise.resolve();if(falta)return cola;falta=true;return cola=cola.then(async()=>{falta=false;const o={k:'todo',...await cif(JSON.stringify({S:A.S,B,cur,ses,per,borrar,com}))};await usa('estado','readwrite',t=>t.objectStore('estado').put(o))}).catch(()=>A.say('No se pudo guardar en este teléfono. Revise el espacio libre.'))};

// Servidor
class Falla extends Error{constructor(e,c,m){super(m||'');this.estado=e;this.codigo=c}}
let renueva=null;
async function ficha(){if(ses.fin-Date.now()>60000)return ses.acc;return renueva??=(async()=>{try{await entraCon('refresh_token',{refresh_token:ses.ref});await escribe();return ses.acc}finally{renueva=null}})()}
async function pideA(ruta,{metodo='GET',cuerpo,cab={},libre,crudo}={}){const h={apikey:PUB,...cab};if(!libre)h.Authorization='Bearer '+await ficha();if(cuerpo!=null&&!(cuerpo instanceof Blob)){h['Content-Type']='application/json';cuerpo=JSON.stringify(cuerpo)}
 let r;try{r=await fetch(NUBE+ruta,{method:metodo,headers:h,body:cuerpo})}catch{throw new Falla(0,'red')}
 if(crudo&&r.ok)return r.blob();const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch{}
 if(!r.ok)throw new Falla(r.status,j?.error_code||j?.code||j?.statusCode||'',j?.mensaje||j?.message||j?.msg);return j}
async function entraCon(tipo,cuerpo){let r;try{r=await pideA('/auth/v1/token?grant_type='+tipo,{metodo:'POST',cuerpo,libre:1})}catch(e){if(tipo=='refresh_token'&&e.estado>=400&&e.estado<500&&e.estado!=429){aviso='sesion';throw new Falla(401,'sesion')}throw e}ses={acc:r.access_token,ref:r.refresh_token,fin:Date.now()+r.expires_in*1000,uid:r.user.id,correo:r.user.email};return ses}
const miPerfil=()=>pideA('/rest/v1/rpc/mi_estado',{metodo:'POST',cuerpo:{}});
// Vencida la membresía y su gracia, se ve todo pero no se cambia. El servidor también lo impide
const lectura=()=>!demo&&!!per?.limite&&A.hoy()>per.limite;

// Documentos: cada caso, sus honorarios y los ajustes viajan por separado
const canon=x=>Array.isArray(x)?'['+x.map(y=>canon(y===undefined?null:y)).join(',')+']':x&&typeof x=='object'?'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x??null);
const vacio=()=>({v:2,n:100,fer:['01-01','04-14','05-01','09-15','10-03','10-12','10-21','12-25'],mat:{},tar:{gen:0,mias:{},prop:[]},ing:[],pen:[],avi:{},casos:[]}),aju=S=>({fer:S.fer,mat:S.mat,tar:S.tar,ing:S.ing,pen:S.pen||[],avi:S.avi||{}});
const parte=S=>{const m={};if(!ses)return m;m['ajustes:'+ses.uid]={tipo:'ajustes',caso:null,dueno:ses.uid,datos:aju(S)};for(const c of S.casos){const a={},d={};for(const k in c)if(!['fk','ajeno','de'].includes(k))(DIN.includes(k)?d:a)[k]=c[k];m['caso:'+c.fk]={tipo:'caso',caso:c.fk,dueno:c.ajeno||ses.uid,datos:a};if(!c.ajeno)m['dinero:'+c.fk]={tipo:'dinero',caso:c.fk,dueno:ses.uid,datos:d}}return m};
// Unir cambios de dos teléfonos: b es la última copia común, l la de aquí, r la de la nube
const fichas=l=>{const v={},m=new Map;for(const x of l){let k=x&&typeof x=='object'&&x.id!=null?'id'+x.id:canon(x);v[k]=(v[k]||0)+1;m.set(k+'#'+v[k],x)}return m};
function une(b,l,r){if(canon(l)==canon(b)||l===undefined&&b===undefined)return r;if(canon(r)==canon(b)||r===undefined&&b===undefined)return l;
 if(Array.isArray(l)&&Array.isArray(r)){const x=fichas(Array.isArray(b)?b:[]),y=fichas(l),z=fichas(r),o=[];for(const[k,e]of z)if(y.has(k))o.push(k.startsWith('id')?une(x.get(k),y.get(k),e):e);else if(!x.has(k)||canon(x.get(k))!=canon(e))o.push(e);for(const[k,e]of y)if(!z.has(k)&&(!x.has(k)||canon(x.get(k))!=canon(e)))o.push(e);return o}
 if(l&&r&&typeof l=='object'&&typeof r=='object'&&!Array.isArray(l)&&!Array.isArray(r)){const o={};for(const k of new Set([...Object.keys(l),...Object.keys(r)])){const v=une(b?.[k],l[k],r[k]);if(v!==undefined)o[k]=v}return o}return l}
// Lo que llega de otra persona se revisa antes de mostrarlo
const FE=/^\d{4}-\d\d-\d\d$/,fe=x=>FE.test(x)?x:'',st=(x,n=4000)=>x==null?'':String(x).slice(0,n),nu=x=>Number.isFinite(+x)?+x:0,li=x=>Array.isArray(x)?x.filter(y=>y&&typeof y=='object'):[];
const limpio=(a,d,fk)=>({...a,...d,fk,id:nu(a.id),nombre:st(a.nombre,200)||'Caso',materia:st(a.materia,60)||'Sin definir',papel:st(a.papel,60),cliente:st(a.cliente,200),tel:st(a.tel,60),contra:st(a.contra,200),exp:st(a.exp,120),juz:st(a.juz,200),eta:st(a.eta,60)||'Preparación',hechos:st(a.hechos,20000),ini:fe(a.ini),x:Object.fromEntries(Object.entries(a.x&&typeof a.x=='object'?a.x:{}).map(([k,v])=>[k,st(v)])),
 bit:li(a.bit).map(b=>({...b,f:fe(b.f)||A.hoy(),t:st(b.t,20000)})),ev:li(a.ev).map(e=>{const o={...e,id:nu(e.id),tipo:['Audiencia','Plazo','Seguimiento'].includes(e.tipo)?e.tipo:'Plazo',t:st(e.t,300),f:fe(e.f)||A.hoy()};if('h'in e)o.h=/^\d\d:\d\d$/.test(e.h)?e.h:'';if('rep'in e)o.rep=A.REP.includes(e.rep)?e.rep:'';if('a'in e)o.a=st(e.a,120);if('imp'in e)o.imp=e.imp?1:0;if('auto'in e)o.auto=e.auto?1:0;return o}),pru:li(a.pru).map(p=>({...p,t:st(p.t,500),ok:p.ok?1:0})),
 ab:li(d?.ab).map(x=>({...x,m:nu(x.m),f:fe(x.f),r:st(x.r,60)})),gas:li(d?.gas).map(x=>({...x,m:nu(x.m),f:fe(x.f),t:st(x.t,300)})),pact:nu(d?.pact),cua:nu(d?.cua),rec:nu(d?.rec),tra:st(d?.tra,40),pago:fe(d?.pago),contrato:d?.contrato?1:0});
function arma(m){const j={...vacio(),...(m['ajustes:'+ses.uid]?.datos||aju(A.S))},ant=new Map(A.S.casos.map((c,i)=>[c.fk,i])),l=[];
 for(const k in m)if(m[k].tipo=='caso'){const q=m[k],c=limpio(q.datos,m['dinero:'+q.caso]?.datos,q.caso);if(q.dueno!=ses.uid){c.ajeno=q.dueno;c.de=com.find(x=>x.caso==q.caso&&x.usuario==ses.uid)?.dueno_nombre||'otro abogado'}l.push(c)}
 const v=new Set;for(const c of l){while(!c.id||v.has(c.id))c.id=A.nid();v.add(c.id)}
 j.casos=l.sort((a,b)=>(b.cre||0)-(a.cre||0)||(ant.get(a.fk)??-1)-(ant.get(b.fk)??-1));return j}
const difs=()=>{const m=parte(A.S),l=[];for(const k in m){const j=canon(m[k].datos);if(!B[k])l.push({k,...m[k],nuevo:1});else if(B[k].j!=j)l.push({k,...m[k]})}for(const k in B)if(!m[k]&&!B[k].borr&&B[k].dueno==ses?.uid)l.push({k,borrado:1});return l.sort((a,b)=>(a.tipo=='caso'?0:1)-(b.tipo=='caso'?0:1))};

const ocupado=()=>A.D.open||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')&&$('m').contains(document.activeElement)&&document.activeElement.type!='checkbox';
async function baja(){const filas=[];let d=cur;for(;;){const l=await pideA(`/rest/v1/docs?select=clave,tipo,caso,dueno,datos,borrado,v&v=gt.${d}&order=v&limit=200`);filas.push(...l);if(l.length)d=l.at(-1).v;if(l.length<200)break}
 const lc=await pideA('/rest/v1/compartidos?select=caso,usuario,dueno,nombre,correo,dueno_nombre'),veo=new Set(lc.filter(x=>x.usuario==ses.uid).map(x=>x.caso)),fuera=Object.keys(B).filter(k=>B[k].dueno!=ses.uid&&!veo.has(B[k].caso));
 const nuevas=filas.filter(r=>r.tipo!='foto'&&B[r.clave]?.v!=r.v);
 if((nuevas.length||fuera.length)&&ocupado())return false;
 com=lc;
 if(nuevas.length||fuera.length){const m=parte(A.S);let toca=0;const quitados=new Set;
  for(const r of nuevas){const b=B[r.clave],l=m[r.clave];if(r.borrado){if(l){toca=1;if(r.tipo=='caso')quitados.add(r.caso)}delete m[r.clave];B[r.clave]={v:r.v,j:null,borr:1,caso:r.caso,dueno:r.dueno};continue}
   const cb=b?.j?JSON.parse(b.j):r.tipo=='ajustes'?JSON.parse(canon(aju(vacio()))):{},n=l?une(cb,l.datos,r.datos):r.datos;if(!l||canon(n)!=canon(l.datos))toca=1;m[r.clave]={tipo:r.tipo,caso:r.caso,dueno:r.dueno,datos:n};B[r.clave]={v:r.v,j:canon(r.datos),caso:r.caso,dueno:r.dueno}}
  for(const k of fuera){if(m[k]){toca=1;quitados.add(B[k].caso)}delete m[k];delete B[k]}
  for(const c of quitados){delete m['caso:'+c];delete m['dinero:'+c]}
  if(toca){A.pon(arma(m));A.draw()}for(const c of quitados)await window.FOTOS.olvida(c)}
 await window.FOTOS.recibe(filas.filter(r=>r.tipo=='foto'&&(r.dueno==ses.uid||veo.has(r.caso))));
 cur=d;await escribe();return true}
const VUELVE={Prefer:'return=representation'};
async function sube(){let otra=false;for(const x of difs()){const q='/rest/v1/docs?select=v&clave=eq.'+encodeURIComponent(x.k),b=B[x.k];
  if(x.nuevo){let r;try{r=await pideA('/rest/v1/docs?select=v',{metodo:'POST',cab:VUELVE,cuerpo:{clave:x.k,tipo:x.tipo,caso:x.caso,dueno:x.dueno,datos:x.datos}})}catch(e){if(e.estado!=409)throw e;const[z]=await pideA(q.replace('select=v','select=v,borrado'));if(!z)throw e;r=await pideA(q+'&v=eq.'+z.v,{metodo:'PATCH',cab:VUELVE,cuerpo:{datos:x.datos,borrado:false}})}if(r[0])B[x.k]={v:r[0].v,j:canon(x.datos),caso:x.caso,dueno:x.dueno};else otra=true}
  else{const r=await pideA(q+'&v=eq.'+b.v,{metodo:'PATCH',cab:VUELVE,cuerpo:x.borrado?{datos:{},borrado:true}:{datos:x.datos,...(b.borr?{borrado:false}:{})}});if(!r[0])otra=true;else B[x.k]={v:r[0].v,j:x.borrado?null:canon(x.datos),caso:b.caso,dueno:b.dueno,...(x.borrado?{borr:1}:{})}}
  await escribe()}return otra}

let corre=false,pide=false,reloj,ultima=0,estado='';
const pinta=()=>{const n=pend(),t=demo?'Ejemplo: nada de esto se guarda':aviso=='sesion'?'Vuelva a entrar para guardar en la nube':lectura()&&n?'Membresía vencida: hay cambios sin subir':estado||(!navigator.onLine?(n?`Sin Internet: ${n==1?'1 cambio sin subir':n+' cambios sin subir'}`:'Sin Internet'):n?(n==1?'1 cambio sin subir':n+' cambios sin subir'):ultima?'Todo guardado en la nube':'Conectando con la nube…');for(const e of document.querySelectorAll('[data-nube]'))e.textContent=t;window.MEMBRESIA?.tras()};
let nf=0;const pend=()=>abierta&&!demo?difs().length+nf:0;
const programa=(ms=1500)=>{clearTimeout(reloj);if(abierta&&!demo)reloj=setTimeout(sinc,ms)};
async function sinc(){if(!abierta||demo||aviso=='sesion')return;if(corre){pide=true;return}if(!navigator.onLine)return pinta();corre=true;pide=false;estado='Guardando en la nube…';pinta();let luego=60000;
 try{const p=await miPerfil();if(!p?.activo)return suspende(p);const an=JSON.stringify(per);per=p;if(an!=JSON.stringify(p)&&!ocupado())A.draw();
  if(await baja()){if(!lectura()){if(await sube())luego=500;await window.FOTOS.envia()}nf=await window.FOTOS.faltan();estado='';ultima=Date.now();if(!await window.FOTOS.trae())luego=5000}else luego=4000}
 catch(e){if(e.estado==401&&aviso!='sesion')ses.fin=0;luego=aviso=='sesion'?0:e.estado?20000:15000}
 finally{corre=false;estado='';if(abierta){nf=await window.FOTOS.faltan().catch(()=>nf);pone('abogados-pend',pend());pinta();if(luego)programa(pide?800:luego)}}}
const suspende=p=>{per=p;const l=lee(LL);pone(LL,{...l,bloq:1});olvida();abierta=false;K=null;A.pon(vacio());A.draw();muestra('espera')};

// Pantallas de entrada
const campo=(id,t,o)=>`<label for="${id}">${t}<input id="${id}" required ${o}></label>`,CL='type="password" minlength="10" maxlength="72"';
const PAN={
entrar:()=>`<h1>Abogados por voz</h1><p>Entre con su cuenta. Sus casos quedan cifrados en este teléfono y con copia en la nube.</p>${campo('ec','Correo','type="email" autocomplete="username"')}${campo('ep','Contraseña','type="password" autocomplete="current-password"')}<button class="b">Entrar</button><button class="g" type="button" data-c="crear">Crear una cuenta</button><button class="g" type="button" data-c="demo">Ver con casos de ejemplo</button>`,
crear:()=>`<h1>Crear cuenta</h1><p>El administrador la revisa. Al aceptarla empieza su prueba gratis.</p>${campo('en','Nombre completo','maxlength="80" autocomplete="name"')}${campo('ew','WhatsApp','type="tel" minlength="8" maxlength="20" autocomplete="tel"')}<label for="eg">Número de colegiado, si lo tiene<input id="eg" maxlength="30"></label>${campo('ec','Correo','type="email" autocomplete="username"')}${campo('ep','Contraseña, mínimo 10 caracteres',CL+' autocomplete="new-password"')}${campo('er','Repita la contraseña',CL+' autocomplete="new-password"')}<button class="b">Crear cuenta</button><button class="g" type="button" data-c="entrar">Ya tengo cuenta</button>`,
abrir:()=>`<h1>Abogados por voz</h1><p>${E(lee(LL).correo)}</p><input type="email" autocomplete="username" value="${E(lee(LL).correo)}" hidden>${campo('ep','Contraseña','type="password" autocomplete="current-password"')}<button class="b">Abrir</button><button class="g" type="button" data-c="otra">Usar otra cuenta</button>`,
espera:()=>per&&!per.aprobado?`<h1>Solicitud enviada</h1><p>El administrador debe aceptar su cuenta, ${E(per.nombre)}. Después entre con su correo y contraseña.</p><button class="b" type="button" data-c="avisa">Avisarme cuando la acepten</button><button class="g" type="button" data-c="inicio">Volver</button>`:`<h1>Cuenta suspendida</h1><p>Hable con el administrador para reactivarla.</p><button class="b" type="button" data-c="inicio">Volver</button>`,
otra:()=>{const n=lee('abogados-pend')||0;return`<h1>Usar otra cuenta</h1><p>Se borran de este teléfono los datos de ${E(lee(LL).correo)}. Lo que ya está en la nube no se pierde.</p>${n?`<p class="ek">Hay ${n==1?'1 cambio que no se ha subido':n+' cambios que no se han subido'}. Se ${n==1?'perderá':'perderán'}.</p>`:''}<button class="b" type="button" data-c="limpia">Borrar de este teléfono</button><button class="g" type="button" data-c="inicio">Cancelar</button>`},
anterior:()=>{const n=lee('abogados-pend')||0;return`<h1>Cambió su contraseña</h1><p>Lo guardado en este teléfono se abre con la contraseña anterior.${n?` Hay ${n==1?'1 cambio':n+' cambios'} sin subir.`:''}</p>${campo('ep','Contraseña anterior','type="password" autocomplete="off"')}<button class="b">Abrir</button><button class="g" type="button" data-c="denuevo">No la recuerdo: bajar todo de la nube</button>${n?'<p class="m">Si no la recuerda, los cambios sin subir se pierden.</p>':''}`}};
let pan='',nueva=null;
const css=document.createElement('style');css.textContent='#ent{position:fixed;inset:0;z-index:5;background:var(--bg);overflow-y:auto;padding:max(24px,8vh) 20px 40px}#ent form{max-width:420px;margin:auto}#ent h1{color:var(--lnk)}.ek{background:var(--mark);color:#26060f;padding:10px 12px;border-radius:8px}#ee:empty{display:none}[data-nube]{display:block}';document.head.append(css);
const ent=document.createElement('div');ent.id='ent';ent.hidden=true;document.body.append(ent);
function muestra(p,m=''){pan=p;$('app').inert=true;const v=$('voz');if(v)v.inert=true;ent.hidden=false;ent.innerHTML=`<form id="ef" novalidate>${PAN[p]()}<p id="ee" class="ek" role="alert"></p></form>`;$('ee').textContent=m;ent.scrollTop=0;ent.querySelector('input:not([hidden])')?.focus()}
const inicio=()=>muestra(lee(LL)&&!lee(LL).bloq?'abrir':'entrar');
const di=t=>{if($('ee'))$('ee').textContent=t},SINRED='No hay Internet. Para entrar la primera vez hace falta conexión.';
async function abre(){abierta=true;aviso='';ent.hidden=true;ent.innerHTML='';$('app').inert=false;if($('voz'))$('voz').inert=false;await window.FOTOS.limpia(borrar);borrar=[];nf=await window.FOTOS.faltan();A.draw();pinta();if(!demo)window.MEMBRESIA.abre();navigator.storage?.persist?.().catch(()=>{});programa(50);if(!demo)viejos()}
async function carga(){const f=await usa('estado','readonly',t=>t.objectStore('estado').get('todo'));if(!f)return false;const o=JSON.parse(await texto(f));({B,cur,ses,per,borrar,com}=o);A.pon(o.S);return true}
const borraTodo=async()=>{olvida();pone(LL,null);pone('abogados-pend',null);await cola;await usa(['estado','fotos','grandes'],'readwrite',t=>{for(const n of['estado','fotos','grandes'])t.objectStore(n).clear()})};
async function primera(clave){const r=azar(32);K=await importa(r);B={};cur=0;borrar=[];com=[];A.pon(vacio());await envuelve(r,clave,{uid:ses.uid,correo:ses.correo});recuerda(r);abierta=true;await escribe();await abre()}
const ACC={
async entrar(){const c=$('ec').value.trim().toLowerCase(),p=$('ep').value;await entraCon('password',{email:c,password:p});per=await miPerfil();if(!per?.activo)return muestra('espera');const l=lee(LL);if(l?.uid==ses.uid){delete l.bloq;pone(LL,l);return conLlave(p)}if(l)await borraTodo();await primera(p)},
async crear(){if($('ep').value!=$('er').value)throw new Falla(1,'','Las dos contraseñas no son iguales.');const c=$('ec').value.trim();await pideA('/functions/v1/cuentas',{metodo:'POST',libre:1,cuerpo:{accion:'crear',nombre:$('en').value.trim(),correo:c,clave:$('ep').value,whatsapp:$('ew').value,colegiado:$('eg').value}});await entraCon('password',{email:c.toLowerCase(),password:$('ep').value});per=await miPerfil();muestra('espera')},
async abrir(){const p=$('ep').value;let r;try{r=await desenvuelve(p)}catch{if(!navigator.onLine)throw new Falla(1,'','Contraseña incorrecta.');await entraCon('password',{email:lee(LL).correo,password:p});per=await miPerfil();if(!per?.activo)return muestra('espera');nueva=p;return muestra('anterior')}return conRaw(r)},
async anterior(){let r;try{r=await desenvuelve($('ep').value)}catch{throw new Falla(1,'','Esa no es la contraseña anterior.')}const s=ses;await envuelve(r,nueva,{uid:s.uid,correo:s.correo});await conRaw(r,s);nueva=null}};
async function conLlave(p){try{return await conRaw(await desenvuelve(p),ses)}catch{nueva=p;muestra('anterior')}}
async function conRaw(r,s){K=await importa(r);recuerda(r);if(!await carga()){if(!s)throw new Falla(1,'','Faltan los datos de este teléfono. Use «Usar otra cuenta» y entre de nuevo.');B={};cur=0;com=[];borrar=[];A.pon(vacio())}if(s)ses=s;abierta=true;await abre();escribe()}
const BOT={async avisa(){const t=await window.MEMBRESIA.activa();di(t)},crear:()=>muestra('crear'),entrar:()=>muestra('entrar'),otra:()=>muestra('otra'),inicio,async limpia(){await borraTodo();muestra('entrar')},async denuevo(){const s=ses,p=nueva;await borraTodo();ses=s;nueva=null;await primera(p)},
async demo(){demo=true;_db=null;await new Promise(ok=>{const q=indexedDB.deleteDatabase('abogados-demo');q.onsuccess=q.onerror=q.onblocked=ok});K=await importa(azar(32));A.ejemplo();await abre()}};
let espera=false;const hace=async fn=>{if(espera)return;espera=true;for(const b of ent.querySelectorAll('button'))b.disabled=true;di('');try{await fn()}catch(e){di(e.estado==1||e.estado>=400&&e.message&&/cuentas|contraseña|correo|administrador|Intente/i.test(e.message)?e.message:e.codigo=='red'?SINRED:e.codigo=='invalid_credentials'?'Correo o contraseña incorrectos.':e.estado==429?'Demasiados intentos. Espere unos minutos.':'No se pudo entrar. Intente otra vez.')}finally{espera=false;for(const b of ent.querySelectorAll('button'))b.disabled=false}};
ent.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();const f=e.target;if(!f.checkValidity()){const i=f.querySelector(':invalid');di(i.id=='ec'?'Escriba un correo válido.':i.id=='ew'&&!i.validity.valueMissing?'Revise el número de WhatsApp.':i.validity.valueMissing?'Llene todos los datos.':'La contraseña debe tener al menos 10 caracteres.');return i.focus()}hace(ACC[pan])});
ent.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)hace(BOT[b.dataset.c])});

// Casos de la versión anterior, que estaban sin cifrar
const viejas=()=>new Promise(ok=>{const q=indexedDB.open('abogados-fotos',1);q.onupgradeneeded=()=>q.transaction.abort();q.onerror=()=>ok([]);q.onsuccess=()=>{const d=q.result;try{const r=d.transaction('fotos').objectStore('fotos').getAll();r.onsuccess=()=>{d.close();ok(r.result)};r.onerror=()=>{d.close();ok([])}}catch{d.close();ok([])}}});
async function viejos(){const o=lee(VIEJO);if(o?.v!=1)return;const fo=await viejas(),l=o.casos.filter(c=>!/^EJEMPLO-/.test(c.exp||'')&&c.tel!='5550-0104'||fo.some(f=>f.caso==c.fk));const quita=()=>{pone(VIEJO,null);try{localStorage.removeItem('proto-abogados-fotos-borrar');indexedDB.deleteDatabase('abogados-fotos')}catch{}};if(!l.length)return quita();
 if(A.D.open)return;A.alAbrir?.();A.D.innerHTML=`<h2 id="dt">Casos de la versión anterior</h2><p style="margin:10px 0">Este teléfono tiene ${l.length==1?'1 caso guardado':l.length+' casos guardados'} sin cifrar: ${E(l.slice(0,5).map(c=>c.nombre).join(', '))}${l.length>5?'…':''}.</p><div class="r"><button class="b" id="vp">Pasarlos a mi cuenta</button><button class="g" id="vb">Borrarlos</button><button class="g" data-a="cerrar">Decidir después</button></div>`;A.D.showModal();
 $('vb').onclick=()=>{quita();A.D.close();A.say('Casos anteriores borrados')};
 $('vp').onclick=async()=>{$('vp').disabled=$('vb').disabled=true;const fk={};A.S.casos.push(...l.map(c=>{const n=crypto.randomUUID();fk[c.fk]=n;return limpio({...c,id:A.nid(),cre:1,ev:(c.ev||[]).map(e=>({...e,id:A.nid()}))},c,n)}));A.S.mat={...o.mat,...A.S.mat};for(const f of fo)if(fk[f.caso])await window.FOTOS.agrega({...f,id:crypto.randomUUID(),caso:fk[f.caso]});await escribe();quita();A.D.close();A.draw();A.say('Casos pasados a su cuenta');programa(100)}}

// Pestaña Cuenta
const vista=()=>demo?'<section class="big"><h2>Casos de ejemplo</h2><p>Nada de lo que haga aquí se guarda.</p><div><button class="b" data-a="cuSale">Entrar o crear una cuenta</button></div></section>':`<section class="big"><h2>${E(per?.nombre)}</h2><p>${E(ses?.correo)}</p><p data-nube style="font-weight:600"></p><div class="r"><button class="b" data-a="cuSinc">${aviso=='sesion'?'Volver a entrar':'Guardar ahora'}</button></div></section><section><h2>Seguridad</h2><div class="r" style="margin-top:10px"><button class="g" data-a="cuCierra">Bloquear la app</button><button class="g" data-a="cuClave">Cambiar contraseña</button><button class="g" data-a="cuSal">Cerrar sesión</button></div><p class="m" style="margin-top:10px">Si olvida la contraseña, el administrador puede ponerle una nueva.</p></section>${window.MEMBRESIA?.seccion()||''}`;
const falla=e=>A.say(e.codigo=='red'?'Hace falta Internet.':e.codigo=='same_password'?'La contraseña nueva debe ser distinta.':e.codigo=='weak_password'?'Esa contraseña es muy fácil de adivinar. Use otra.':/^[A-ZÁÉÍÓÚ].*\.$/.test(e.message)?e.message:'No se pudo. Intente otra vez.');
const inp=(id,t,o='')=>`<label for="${id}">${t}<input id="${id}" ${o}></label>`;
Object.assign(A.A,{
cuSale(){location.reload()},cuCierra(){cola.then(()=>{olvida();location.reload()})},
cuSinc(){if(aviso=='sesion')return A.abre('Volver a entrar',inp('kp','Contraseña actual','type="password" required autocomplete="current-password"'),'Entrar',async()=>{const p=$('kp').value;try{const u=ses.uid;await entraCon('password',{email:ses.correo,password:p});const r=cruda();if(r)await envuelve(r,p,{uid:u,correo:ses.correo});aviso='';await escribe();A.draw();sinc()}catch(e){A.say(e.codigo=='invalid_credentials'?'Contraseña incorrecta.':'No se pudo entrar. Intente otra vez.')}});if(!navigator.onLine)return A.say('No hay Internet. Se guardará solo cuando vuelva la señal.');sinc()},
cuClave(){A.abre('Cambiar contraseña',inp('ka','Contraseña actual','type="password" required autocomplete="current-password"')+inp('kn','Contraseña nueva, mínimo 10 caracteres',CL+' required autocomplete="new-password"')+inp('kr','Repita la nueva',CL+' required autocomplete="new-password"'),'Cambiar',async()=>{const a=$('ka').value,n=$('kn').value,r2=$('kr').value;if(n!=r2)return A.say('Las dos contraseñas nuevas no son iguales.');let r;try{r=await desenvuelve(a)}catch{return A.say('La contraseña actual no es correcta.')}try{await pideA('/auth/v1/user',{metodo:'PUT',cuerpo:{password:n,current_password:a}});await envuelve(r,n,{uid:ses.uid,correo:ses.correo});A.say('Contraseña cambiada')}catch(e){falla(e)}})},
async cuSal(){const n=pend();A.abre('Cerrar sesión',`<p>Se borran los datos de este teléfono. La copia de la nube se conserva.</p>${n?`<p class="ek">Hay ${n==1?'1 cambio sin subir, que se perderá':n+' cambios sin subir, que se perderán'}. Conéctese a Internet y espere a que diga «Todo guardado en la nube».</p>`:''}`,n?'Cerrar y perder los cambios':'Cerrar sesión',async()=>{await window.MEMBRESIA.apaga();abierta=false;try{await pideA('/auth/v1/logout?scope=local',{metodo:'POST'})}catch{}await borraTodo();location.reload()})},
cuPone(d){if(A.D.open)A.D.close();A.abre('Clave nueva para '+E(d.v),inp('kn','Contraseña nueva, mínimo 10 caracteres','type="text" minlength="10" maxlength="72" required autocomplete="off"')+'<p class="m">Désela en persona y pídale que la cambie al entrar. Con esta clave usted también podría entrar a esa cuenta, así que úsela solo si el abogado se lo pide.</p>','Poner clave',async()=>{try{await pideA('/functions/v1/cuentas',{metodo:'POST',cuerpo:{accion:'clave',usuario:d.id,clave:$('kn').value}});A.say('Clave cambiada')}catch(e){falla(e)}})},
compartir(){const c=A.C(A.V.id);if(!libre())return;if(demo)return A.say('En el ejemplo no se puede compartir.');const l=com.filter(x=>x.caso==c.fk&&x.dueno==ses.uid);A.abre('Compartir caso',`<p class="m">Su colega verá y podrá cambiar los datos, notas, fechas, pruebas y fotos. No verá los honorarios ni podrá eliminar el caso.</p>${l.length?`<ul>${l.map(x=>`<li class="r sp"><span>${E(x.nombre)}<br><small>${E(x.correo)}</small></span><button class="g" type="button" data-a="descomparte" data-id="${E(x.usuario)}">Quitar</button></li>`).join('')}</ul>`:''}`+inp('ko','Correo del colega','type="email" required'),'Compartir',async()=>{const o=$('ko').value;try{if(!B['caso:'+c.fk]?.j)return A.say('Este caso aún no se ha subido. Espere unos segundos e intente otra vez.');const ok=await pideA('/rest/v1/rpc/compartir',{metodo:'POST',cuerpo:{p_caso:c.fk,p_correo:o}});A.say(ok?'Caso compartido':'No hay una cuenta aprobada con ese correo.');sinc()}catch(e){falla(e)}})},
async descomparte(d){const c=A.C(A.V.id);A.D.close();try{await pideA(`/rest/v1/compartidos?caso=eq.${c.fk}&usuario=eq.${d.id}`,{metodo:'DELETE'});com=com.filter(x=>!(x.caso==c.fk&&x.usuario==d.id));A.draw();A.say('Ya no tiene acceso');sinc()}catch(e){falla(e)}}});

// Antes de cualquier cambio: false si la membresía venció
const libre=()=>{if(!lectura())return true;A.say('Su membresía venció. Puede ver sus casos, pero no hacer cambios. Vaya a Admin. > Cuenta para pagar.');return false};
window.CUENTA={vista,libre,get lectura(){return lectura()},get per(){return per},pinta,guarda(){escribe();programa();pinta()},get demo(){return demo},get abierta(){return abierta},get uid(){return ses?.uid},con:fk=>com.filter(x=>x.caso==fk&&x.dueno==ses?.uid).map(x=>x.nombre),
 cif,des,texto,usa,pideA,VUELVE,dueno:fk=>B['caso:'+fk]?.dueno,subido:fk=>!!B['caso:'+fk]&&!B['caso:'+fk].borr,borrar:fk=>{borrar.push(fk)},UUID,fe,st,programa,fotoNueva(){nf++;pone('abogados-pend',pend());pinta();programa()},une,canon,sinc,get B(){return B}};
addEventListener('online',()=>{pinta();programa(500)});addEventListener('offline',pinta);
let oculto=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){oculto=Date.now();return}if(abierta&&!ocupado())A.draw();if(!abierta||demo)return;if(oculto&&Date.now()-oculto>36e5)return cola.then(()=>{olvida();location.reload()});programa(300)});
// Una sola ventana abierta a la vez, para que dos copias no se pisen
window.CUENTA.arranca=async()=>{if(!crypto.subtle||!window.indexedDB)return muestra('entrar','Este navegador no permite guardar datos cifrados. Use la app instalada.');
 if(navigator.locks){const libre=await new Promise(ok=>navigator.locks.request('abogados-abierta',{ifAvailable:true},l=>{ok(!!l);return l?new Promise(()=>{}):undefined}).catch(()=>ok(true)));if(!libre){ent.hidden=false;$('app').inert=true;ent.innerHTML='<form><h1>La app ya está abierta</h1><p>Ciérrela en la otra ventana y vuelva a intentarlo.</p><button class="b" type="button" onclick="location.reload()">Intentar otra vez</button></form>';return}}
 const r=cruda(),l=lee(LL);if(r&&l&&!l.bloq){try{return await conRaw(r)}catch{olvida()}}inicio()}}
