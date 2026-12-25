// Fotos de cada caso: páginas de los libros del juzgado. Se guardan cifradas en el teléfono y con copia en la nube
{const A=window.APP,Q=window.CUENTA,$=i=>document.getElementById(i),E=A.E;
const LADO=2200,CAL=.75,MINI=360;
let url=[],ocupado='',ver=null,pdf=null;const libro={};
// Cada foto: ficha (e) y miniatura (m) cifradas en «fotos»; la imagen completa, cifrada, en «grandes».
// suc: hay cambios sin subir; sube: falta subir la imagen; baja: falta bajarla; borrada: falta avisar a la nube
const FICHA=['libro','folio','nota','f','n','w','h','arch'],bytes=b=>b.arrayBuffer();
const crudas=k=>Q.usa('fotos','readonly',t=>k?t.objectStore('fotos').index('caso').getAll(k):t.objectStore('fotos').getAll()),fila=id=>Q.usa('fotos','readonly',t=>t.objectStore('fotos').get(id)),mete=r=>Q.usa('fotos','readwrite',t=>t.objectStore('fotos').put(r));
const saca=id=>Q.usa(['fotos','grandes'],'readwrite',t=>{t.objectStore('fotos').delete(id);t.objectStore('grandes').delete(id)});
const abreF=async r=>({id:r.id,caso:r.caso,tam:r.tam||0,...JSON.parse(await Q.texto(r.e)),mini:r.m?new Blob([await Q.des(r.m)],{type:'image/jpeg'}):null});
const todas=async k=>(await Promise.all((await crudas(k)).filter(r=>!r.borrada).map(abreF))).sort((a,b)=>a.libro.localeCompare(b.libro,'es',{numeric:true})||a.n-b.n);
const grande=async id=>{const g=await Q.usa('grandes','readonly',t=>t.objectStore('grandes').get(id));return g?new Blob([await Q.des(g.g)],{type:'image/jpeg'}):null},una=async id=>{const r=await fila(id);return r&&!r.borrada?{...await abreF(r),foto:await grande(id)}:null};
const ficha=f=>Object.fromEntries(FICHA.map(k=>[k,f[k]]));
// Guardar: con f.foto la imagen es nueva; sin ella solo cambian los datos
async function pon(f,nueva){const a=await fila(f.id),r={...a,id:f.id,caso:f.caso,suc:1};if(nueva){if(a?.arch&&!a.sube)r.vieja=a.arch;f.arch=r.arch=f.id+'-'+Date.now().toString(36)+'.jpg';r.sube=1;delete r.baja;r.tam=f.foto.size+f.mini.size;r.m=await Q.cif(await bytes(f.mini));const g=await Q.cif(await bytes(f.foto));r.e=await Q.cif(JSON.stringify(ficha(f)));await Q.usa(['fotos','grandes'],'readwrite',t=>{t.objectStore('grandes').put({id:f.id,g});t.objectStore('fotos').put(r)})}else{r.e=await Q.cif(JSON.stringify(ficha(f)));await mete(r)}Q.fotoNueva()}
const quita=async id=>{const r=await fila(id);if(!r)return;if(!r.v){await saca(id);return}await Q.usa(['fotos','grandes'],'readwrite',t=>{t.objectStore('grandes').delete(id);t.objectStore('fotos').put({id,caso:r.caso,v:r.v,arch:r.arch,vieja:r.vieja,borrada:1,suc:1})});Q.fotoNueva()};
const cuenta=async k=>(await crudas(k)).filter(r=>!r.borrada).length;

// Con la nube
const ruta=(c,a)=>`/storage/v1/object/fotos/${c}/${a}`;
// Las imágenes viejas no se borran desde aquí: el servidor las limpia a los 30 días, por si hay que recuperarlas
async function recibe(filas){let toca=0;for(const d of filas){const id=d.clave.slice(5),r=await fila(id);if(r?.v==d.v)continue;toca=1;if(d.borrado){if(r)await saca(id);continue}
  if(r?.suc){await mete({...r,v:d.v});continue}
  const x=d.datos,f={libro:Q.st(x.libro,60),folio:Q.st(x.folio,20),nota:Q.st(x.nota,200),f:Q.fe(x.f)||A.hoy(),n:+x.n||0,w:+x.w||1,h:+x.h||1,arch:/^[\w-]+\.jpg$/.test(x.arch)?x.arch:''};
  await mete({...r,id,caso:d.caso,v:d.v,arch:f.arch,e:await Q.cif(JSON.stringify(f)),...(r?.arch==f.arch?{}:{baja:1})})}if(toca)pinta()}
async function envia(){for(const r0 of(await crudas()).filter(r=>r.suc)){const r=await fila(r0.id);if(!r?.suc||!Q.subido(r.caso)&&!r.borrada)continue;const q='/rest/v1/docs?select=v&clave=eq.foto:'+r.id;
  if(r.borrada){await Q.pideA(q,{metodo:'PATCH',cab:Q.VUELVE,cuerpo:{datos:{},borrado:true}});await saca(r.id);continue}
  if(r.sube){const g=await grande(r.id);if(!g){await saca(r.id);continue}try{await Q.pideA(ruta(r.caso,r.arch),{metodo:'POST',cuerpo:g,cab:{'Content-Type':'image/jpeg'}})}catch(e){const ya=e.estado==409||e.codigo=='409'||/exist/i.test(e.message);if(!ya){if([400,403,413].includes(e.estado)){Q.tope();continue}throw e}}}
  const datos=JSON.parse(await Q.texto(r.e));let z;try{if(!r.v){try{z=await Q.pideA('/rest/v1/docs?select=v',{metodo:'POST',cab:Q.VUELVE,cuerpo:{clave:'foto:'+r.id,tipo:'foto',caso:r.caso,dueno:Q.dueno(r.caso),datos}})}catch(e){if(e.estado!=409)throw e}}
  z??=await Q.pideA(q+'&borrado=is.false',{metodo:'PATCH',cab:Q.VUELVE,cuerpo:{datos}})}catch(e){if(e.estado!=413)throw e;Q.tope();continue}if(!z[0]){await saca(r.id);pinta();continue}
  const h=await fila(r.id);if(!h)continue;h.v=z[0].v;if(h.borrada||h.arch!=r.arch){await mete(h);continue}delete h.vieja;delete h.sube;if(Q.canon(JSON.parse(await Q.texto(h.e)))==Q.canon(datos))delete h.suc;await mete(h)}}
async function trae(){let bien=true;for(const r0 of(await crudas()).filter(r=>r.baja)){if(!Q.abierta)return true;try{const b=new Blob([await Q.pideA(ruta(r0.caso,r0.arch),{crudo:1})],{type:'image/jpeg'}),im=await lee(b),m=await jpg(im,MINI,.7);im.close?.();const g=await Q.cif(await bytes(b)),mi=await Q.cif(await bytes(m.b)),r=await fila(r0.id);if(!r||r.arch!=r0.arch||r.borrada)continue;delete r.baja;r.m=mi;r.tam=b.size+m.b.size;await Q.usa(['fotos','grandes'],'readwrite',t=>{t.objectStore('grandes').put({id:r.id,g});t.objectStore('fotos').put(r)});pinta()}catch(e){if(e.codigo=='red'||e.estado==401)throw e;bien=false}}return bien}
const faltan=async()=>(await crudas()).filter(r=>r.suc).length,olvida=async k=>{for(const r of await crudas(k))await saca(r.id)};
// Al eliminar un caso, sus fotos se borran la próxima vez que se abra la app, para que «Deshacer» funcione
const limpia=async l=>{const v=new Set(A.S.casos.map(c=>c.fk));for(const k of l)if(!v.has(k))for(const r of await crudas(k))await quita(r.id)};
const caso=()=>A.V.p=='caso'?A.C(A.V.id):null,mb=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB',pie=f=>[f.libro||'Sin libro',f.folio&&'folio '+f.folio].filter(Boolean).join(', ');
const falla=e=>e?.name=='QuotaExceededError'?'No hay espacio en el teléfono. La foto no se guardó.':'No se pudo guardar la foto en este teléfono.';
const enlace=b=>{const u=URL.createObjectURL(b);url.push(u);return u},suelta=()=>{url.forEach(u=>URL.revokeObjectURL(u));url=[]};

// Reducir: de unos 4 MB de la cámara a menos de 1 MB, sin perder la letra
const lee=async f=>{try{return await createImageBitmap(f,{imageOrientation:'from-image'})}catch{const i=new Image,u=URL.createObjectURL(f);try{i.src=u;await i.decode();return i}finally{URL.revokeObjectURL(u)}}};
const jpg=(im,lado,cal,giro)=>new Promise((ok,no)=>{const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,k=Math.min(1,lado/Math.max(w,h)),c=document.createElement('canvas'),W=Math.round(w*k),H=Math.round(h*k);c.width=giro?H:W;c.height=giro?W:H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';if(giro){x.translate(H,0);x.rotate(Math.PI/2)}x.drawImage(im,0,0,W,H);c.toBlob(b=>b?ok({b,w:c.width,h:c.height}):no(Error('jpg')),'image/jpeg',cal)});
const prepara=async(f,giro)=>{const im=await lee(f),g=await jpg(im,LADO,giro?.9:CAL,giro),m=await jpg(im,MINI,.7,giro);im.close?.();return{foto:g.b,w:g.w,h:g.h,mini:m.b}};

async function guarda(l){const c=caso();if(!c||!l.length||!Q.libre())return;const k=c.fk,lib=(libro[k]||'').trim();let bien=0,mal='';

 for(let i=0;i<l.length;i++){ocupado=l.length>1?`Guardando foto ${i+1} de ${l.length}…`:'Guardando la foto…';estado();
  let p;try{p=await prepara(l[i])}catch{mal='Una foto no se pudo abrir. Use fotos JPG o PNG.';continue}
  try{await pon({id:crypto.randomUUID(),caso:k,libro:lib,folio:'',nota:'',f:A.hoy(),n:Date.now()+i/1000,...p},1);bien++}catch(e){mal=falla(e);break}}
 ocupado='';A.say(mal?(bien?`${bien} guardadas. `:'')+mal:bien>1?`${bien} fotos guardadas`:'Foto guardada');pinta()}
const estado=()=>{if($('fe-est'))$('fe-est').textContent=ocupado;for(const i of['ft-cam','ft-gal'])if($(i))$(i).disabled=!!ocupado};

const vista=()=>`<div id="fotos"><label for="ft-lib">Libro o tomo<input id="ft-lib" list="ft-libs" maxlength="60" placeholder="Ejemplo: Libro de entradas 2026" autocomplete="off"></label><datalist id="ft-libs"></datalist>
 <div class="r" style="margin-top:12px"><button class="b" id="ft-cam" data-a="ftCam">Tomar foto</button><button class="g" id="ft-gal" data-a="ftGal">Escoger del teléfono</button></div>
 <input type="file" id="ft-c" accept="image/*" capture="environment" hidden><input type="file" id="ft-g" accept="image/*" multiple hidden>
 <p id="fe-est" role="status" style="font-weight:600;margin-top:10px"></p><div id="ft-l"></div></div>`;
let turno=0;
async function pinta(){const c=caso();if(!c||A.V.tab!='Fotos'||!$('ft-l'))return;const mio=++turno;let l;
 try{l=await todas(c.fk)}catch{if($('ft-l'))$('ft-l').innerHTML='<p class="m">Este navegador no deja guardar fotos aquí. Abra la app instalada en el teléfono, fuera del modo incógnito.</p>';return}
 if(mio!=turno||!$('ft-l')||caso()?.fk!=c.fk)return;suelta();
 libro[c.fk]??=[...l].sort((a,b)=>b.n-a.n)[0]?.libro||'';if(document.activeElement!=$('ft-lib'))$('ft-lib').value=libro[c.fk];
 const g={};for(const f of l)(g[f.libro]??=[]).push(f);$('ft-libs').innerHTML=Object.keys(g).filter(Boolean).map(x=>`<option value="${E(x)}">`).join('');
 $('ft-l').innerHTML=(l.length?Object.entries(g).map(([t,x])=>`<section style="margin-top:20px"><h2>${E(t||'Sin libro')}</h2><div class="fg">${x.map((f,i)=>`<button data-a="ftVer" data-id="${f.id}">${f.mini?`<img src="${enlace(f.mini)}" alt="">`:'<i class="fx">Bajando…</i>'}<span>${f.folio?'Folio '+E(f.folio):'Foto '+(i+1)}</span></button>`).join('')}</div></section>`).join('')+`<button class="g" data-a="ftPdf">Crear PDF</button><p class="m" style="margin-top:12px">${l.length==1?'1 foto':l.length+' fotos'}, ${mb(l.reduce((a,f)=>a+f.tam,0))}.</p>`:'<p class="m" style="margin-top:16px">Todavía no hay fotos en este caso.</p>')+'<p class="m" style="margin-top:6px">Las fotos se guardan cifradas en este teléfono y con copia en la nube. Por ahora use páginas de prueba.</p>';estado()}

// Ver una foto: acercar, girar, anotar folio, pasar a la siguiente
const cambios=()=>{if(!ver||!$('fv-fol'))return null;const v=i=>$(i).value.trim(),n={folio:v('fv-fol'),nota:v('fv-not'),libro:v('fv-lib')};return['folio','nota','libro'].some(k=>n[k]!=ver[k])?{...ver,...n}:null};
const guardaVer=async()=>{const n=cambios();if(!n||!Q.libre())return;try{await pon(n);A.say('Foto actualizada')}catch{A.say('No se pudieron guardar los cambios.')}pinta()};
async function muestra(id){const f=await una(id);if(!f)return;if(!f.foto)return A.say('Esta foto todavía se está bajando. Hace falta Internet.');const l=await todas(f.caso),i=l.findIndex(x=>x.id==id);if(A.D.open)A.D.close();ver=f;const u=enlace(f.foto);
 A.abre(`Foto ${i+1} de ${l.length}`,`<div id="fv" tabindex="0" role="group" aria-label="Foto de la página"><img id="fv-i" src="${u}" alt="${E(pie(f))}"></div><div class="r"><button class="g" type="button" data-a="ftVer" data-id="${l[i-1]?.id}" ${i?'':'disabled'}>Anterior</button><button class="g" type="button" data-a="ftVer" data-id="${l[i+1]?.id}" ${i<l.length-1?'':'disabled'}>Siguiente</button><button class="g" type="button" data-a="ftZoom" id="fv-z">Acercar</button><button class="g" type="button" data-a="ftGira">Girar</button></div>
 <label for="fv-fol">Folio o página<input id="fv-fol" maxlength="20" value="${E(f.folio)}" autocomplete="off"></label><label for="fv-lib">Libro o tomo<input id="fv-lib" maxlength="60" list="ft-libs" value="${E(f.libro)}" autocomplete="off"></label><label for="fv-not">Nota<input id="fv-not" maxlength="200" value="${E(f.nota)}"></label><p class="m">Tomada o agregada el ${A.F(f.f,{dateStyle:'long'})}.</p><div><button class="g" type="button" data-a="ftQuita" id="fv-q">Eliminar foto</button></div>`,'Guardar',()=>{guardaVer()});
 $('fv').focus();$('fv-i').onclick=e=>acerca(e)}
const acerca=e=>{const c=$('fv'),i=$('fv-i'),g=c.classList.toggle('z');$('fv-z').textContent=g?'Alejar':'Acercar';const r=i.getBoundingClientRect(),b=c.getBoundingClientRect();if(g){const px=e?.offsetX!=null&&i.dataset.w?e.offsetX/i.dataset.w:.5,py=e?.offsetY!=null&&i.dataset.h?e.offsetY/i.dataset.h:.2;c.scrollTo(px*r.width-b.width/2,py*r.height-b.height/2)}};
document.addEventListener('pointerdown',e=>{if(e.target.id=='fv-i'){e.target.dataset.w=e.target.clientWidth;e.target.dataset.h=e.target.clientHeight}});

// PDF hecho aquí mismo, sin Internet: una foto por página con su libro y folio
async function hazPdf(l){const cod=new TextEncoder,tr=[],pos=[];let n=0;const mete=x=>{if(typeof x=='string')x=Uint8Array.from(x,c=>c.charCodeAt(0));tr.push(x);n+=x.size??x.length},obj=(i,x)=>{pos[i]=n;mete(i+' 0 obj\n'+x+'\nendobj\n')};
 const lat=s=>[...s.normalize('NFC').replace(/[–—]/g,'-').replace(/[“”]/g,'"').replace(/[‘’]/g,"'")].map(c=>c.charCodeAt(0)>255||c.charCodeAt(0)<32?'?':c).join('').replace(/[\\()]/g,'\\$&'),corto=s=>s.length>95?s.slice(0,92)+'...':s;
 mete('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${l.length}/Kids[${l.map((_,i)=>4+i*3+' 0 R').join(' ')}]>>`);obj(3,'<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
 l.forEach((f,i)=>{const a=4+i*3,[W,H]=f.w>f.h?[792,612]:[612,792],k=Math.min((W-40)/f.w,(H-76)/f.h),w=f.w*k,h=f.h*k,x=(W-w)/2,y=56+(H-76-h)/2;
  const c=`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /F Do Q\nBT /T 10 Tf 20 34 Td (${lat(corto(`${i+1} de ${l.length}. ${pie(f)}. ${A.F(f.f,{dateStyle:'long'})}`))}) Tj 0 -14 Td (${lat(corto(f.nota))}) Tj ET`;
  obj(a,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</T 3 0 R>>/XObject<</F ${a+2} 0 R>>>>/Contents ${a+1} 0 R>>`);obj(a+1,`<</Length ${c.length}>>\nstream\n${c}\nendstream`);
  pos[a+2]=n;mete(`${a+2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${f.w}/Height ${f.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${f.foto.size}>>\nstream\n`);mete(f.foto);mete('\nendstream\nendobj\n')});
 const m=4+l.length*3,x=n;mete(`xref\n0 ${m}\n0000000000 65535 f \n`+Array.from({length:m-1},(_,i)=>String(pos[i+1]).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${m}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
 return new Blob(tr,{type:'application/pdf'})}

Object.assign(A.A,{
ftCam(){if(Q.libre())$('ft-c').click()},ftGal(){if(Q.libre())$('ft-g').click()},
async ftVer(d){await guardaVer();ver=null;await muestra(d.id)},ftZoom(){acerca()},
async ftGira(){if(!Q.libre())return;const n=cambios()||ver,b=document.querySelector('[data-a=ftGira]');if(b.disabled)return;b.disabled=true;try{const g={...n,...await prepara(n.foto,1)};await pon(g,1);ver=null;await muestra(g.id);pinta()}catch{b.disabled=false;A.say('No se pudo girar la foto.')}},
async ftQuita(){if(!Q.libre())return;const b=$('fv-q');if(!b.dataset.si){b.dataset.si=1;b.textContent='Sí, eliminar esta foto';return}const id=ver.id;try{await quita(id);ver=null;A.D.close();A.say('Foto eliminada')}catch{A.say('No se pudo eliminar la foto.')}pinta()},
async ftPdf(){const c=caso(),l=await todas(c.fk);A.abre('Crear PDF',`<p class="m">Quite la marca a las fotos que no quiera incluir.</p><ul>${l.map((f,i)=>`<li><label class="c"><input type="checkbox" id="fp${i}" data-fp="${f.id}" checked><img src="${f.mini?enlace(f.mini):'data:,'}" alt="" style="width:44px;height:56px;object-fit:cover;border-radius:4px"><span>${E(pie(f))}${f.nota?`<br><small>${E(f.nota)}</small>`:''}</span></label></li>`).join('')}</ul>`,'Crear PDF',()=>{const s=new Set([...A.D.querySelectorAll('[data-fp]:checked')].map(x=>x.dataset.fp)),sl=l.filter(f=>s.has(f.id));if(!sl.length)return A.say('No marcó ninguna foto.');
  const nom=('Fotos '+(/\d/.test(c.exp)?c.exp:c.cliente)).replace(/[^\p{L}\p{N} ._-]+/gu,'-').slice(0,80)+'.pdf';
  Promise.all(sl.map(f=>una(f.id))).then(z=>{const e=z.filter(f=>f?.foto);if(e.length<sl.length)throw Error('baja');return hazPdf(e).then(b=>[b,e])}).then(([b,e])=>{pdf=new File([b],nom,{type:'application/pdf'});let sh=false;try{sh=navigator.canShare?.({files:[pdf]})}catch{}
   A.D.innerHTML=`<h2 id="dt">PDF listo</h2><p style="margin:8px 0 14px">${e.length==1?'1 página':e.length+' páginas'}, ${mb(b.size)}.</p><div class="r"><a class="b" style="border-radius:8px;text-decoration:none" download="${E(nom)}" href="${enlace(pdf)}">Guardar en el teléfono</a>${sh?'<button class="g" data-a="ftComp">Compartir</button>':''}<button class="g" data-a="cerrar">Cerrar</button></div><p class="m" style="margin-top:12px">Al compartirlo, el PDF sale del teléfono. Revise bien a quién lo envía.</p>`;A.D.showModal()}).catch(e=>A.say(e.message=='baja'?'Faltan fotos por bajar. Espere a que terminen e intente otra vez.':'No se pudo crear el PDF.'))})},
async ftComp(){try{await navigator.share({files:[pdf],title:pdf.name})}catch(e){if(e.name!='AbortError')A.say('No se pudo compartir. Use «Guardar en el teléfono».')}}});
document.addEventListener('change',e=>{if(e.target.id=='ft-c'||e.target.id=='ft-g'){const l=[...e.target.files];e.target.value='';guarda(l)}});
document.addEventListener('input',e=>{if(e.target.id=='ft-lib'&&caso())libro[caso().fk]=e.target.value});

const borra=A.A.borrar;A.A.borrar=async()=>{const k=caso().fk;let n=0;try{n=await cuenta(k)}catch{}if(!Q.libre())return;const y=()=>{if(n)Q.borrar(k);borra()};if(!n)return y();A.abre('Eliminar caso',`<p>Este caso tiene ${n==1?'1 foto, que también se eliminará':n+' fotos, que también se eliminarán'}.</p>`,'Eliminar caso y fotos',y)};
A.trasDibujar=pinta;window.FOTOS={vista,todas,cuenta,hazPdf,recibe,envia,trae,faltan,olvida,limpia,agrega:f=>pon(f,1),prepara}}
