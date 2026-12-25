// Fotos de cada caso: páginas de los libros del juzgado. Se guardan en IndexedDB, solo en este teléfono
{const A=window.APP,$=i=>document.getElementById(i),E=A.E;
const LADO=2200,CAL=.75,MINI=360,BORRAR='proto-abogados-fotos-borrar';
let db,url=[],ocupado='',ver=null,pdf=null;const libro={};
const abreDB=()=>db??=new Promise((ok,no)=>{const q=indexedDB.open('abogados-fotos',1);q.onupgradeneeded=()=>q.result.createObjectStore('fotos',{keyPath:'id'}).createIndex('caso','caso');q.onsuccess=()=>ok(q.result);q.onerror=()=>{db=null;no(q.error)}});
const usa=async(modo,fn)=>{const t=(await abreDB()).transaction('fotos',modo);return new Promise((ok,no)=>{const q=fn(t.objectStore('fotos'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})};
const todas=async k=>(await usa('readonly',s=>s.index('caso').getAll(k))).sort((a,b)=>a.libro.localeCompare(b.libro,'es',{numeric:true})||a.n-b.n),una=id=>usa('readonly',s=>s.get(id)),pon=f=>usa('readwrite',s=>s.put(f)),quita=id=>usa('readwrite',s=>s.delete(id));
const cuenta=k=>usa('readonly',s=>s.index('caso').count(k));
const caso=()=>A.V.p=='caso'?A.C(A.V.id):null,mb=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB',pie=f=>[f.libro||'Sin libro',f.folio&&'folio '+f.folio].filter(Boolean).join(', ');
const falla=e=>e?.name=='QuotaExceededError'?'No hay espacio en el teléfono. La foto no se guardó.':'No se pudo guardar la foto en este teléfono.';
const enlace=b=>{const u=URL.createObjectURL(b);url.push(u);return u},suelta=()=>{url.forEach(u=>URL.revokeObjectURL(u));url=[]};

// Reducir: de unos 4 MB de la cámara a menos de 1 MB, sin perder la letra
const lee=async f=>{try{return await createImageBitmap(f,{imageOrientation:'from-image'})}catch{const i=new Image,u=URL.createObjectURL(f);try{i.src=u;await i.decode();return i}finally{URL.revokeObjectURL(u)}}};
const jpg=(im,lado,cal,giro)=>new Promise((ok,no)=>{const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,k=Math.min(1,lado/Math.max(w,h)),c=document.createElement('canvas'),W=Math.round(w*k),H=Math.round(h*k);c.width=giro?H:W;c.height=giro?W:H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';if(giro){x.translate(H,0);x.rotate(Math.PI/2)}x.drawImage(im,0,0,W,H);c.toBlob(b=>b?ok({b,w:c.width,h:c.height}):no(Error('jpg')),'image/jpeg',cal)});
const prepara=async(f,giro)=>{const im=await lee(f),g=await jpg(im,LADO,giro?.9:CAL,giro),m=await jpg(im,MINI,.7,giro);im.close?.();return{foto:g.b,w:g.w,h:g.h,mini:m.b}};

async function guarda(l){const c=caso();if(!c||!l.length)return;const k=c.fk,lib=(libro[k]||'').trim();let bien=0,mal='';
 A.save();navigator.storage?.persist?.().catch(()=>{});
 for(let i=0;i<l.length;i++){ocupado=l.length>1?`Guardando foto ${i+1} de ${l.length}…`:'Guardando la foto…';estado();
  let p;try{p=await prepara(l[i])}catch{mal='Una foto no se pudo abrir. Use fotos JPG o PNG.';continue}
  try{await pon({id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),caso:k,libro:lib,folio:'',nota:'',f:A.hoy(),n:Date.now()+i/1000,...p});bien++}catch(e){mal=falla(e);break}}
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
 $('ft-l').innerHTML=(l.length?Object.entries(g).map(([t,x])=>`<section style="margin-top:20px"><h2>${E(t||'Sin libro')}</h2><div class="fg">${x.map((f,i)=>`<button data-a="ftVer" data-id="${f.id}"><img src="${enlace(f.mini)}" alt=""><span>${f.folio?'Folio '+E(f.folio):'Foto '+(i+1)}</span></button>`).join('')}</div></section>`).join('')+`<button class="g" data-a="ftPdf">Crear PDF</button><p class="m" style="margin-top:12px">${l.length==1?'1 foto':l.length+' fotos'}, ${mb(l.reduce((a,f)=>a+f.foto.size+f.mini.size,0))}.</p>`:'<p class="m" style="margin-top:16px">Todavía no hay fotos en este caso.</p>')+'<p class="m" style="margin-top:6px">Las fotos quedan solo en este teléfono y sin cifrar. Por ahora use páginas de prueba.</p>';estado()}

// Ver una foto: acercar, girar, anotar folio, pasar a la siguiente
const cambios=()=>{if(!ver||!$('fv-fol'))return null;const v=i=>$(i).value.trim(),n={folio:v('fv-fol'),nota:v('fv-not'),libro:v('fv-lib')};return['folio','nota','libro'].some(k=>n[k]!=ver[k])?{...ver,...n}:null};
const guardaVer=async()=>{const n=cambios();if(!n)return;try{await pon(n);A.say('Foto actualizada')}catch{A.say('No se pudieron guardar los cambios.')}pinta()};
async function muestra(id){const f=await una(id);if(!f)return;const l=await todas(f.caso),i=l.findIndex(x=>x.id==id);if(A.D.open)A.D.close();ver=f;const u=enlace(f.foto);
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
ftCam(){$('ft-c').click()},ftGal(){$('ft-g').click()},
async ftVer(d){await guardaVer();ver=null;await muestra(d.id)},ftZoom(){acerca()},
async ftGira(){const n=cambios()||ver,b=document.querySelector('[data-a=ftGira]');if(b.disabled)return;b.disabled=true;try{const g={...n,...await prepara(n.foto,1)};await pon(g);ver=null;await muestra(g.id);pinta()}catch{b.disabled=false;A.say('No se pudo girar la foto.')}},
async ftQuita(){const b=$('fv-q');if(!b.dataset.si){b.dataset.si=1;b.textContent='Sí, eliminar. No se puede deshacer';return}const id=ver.id;try{await quita(id);ver=null;A.D.close();A.say('Foto eliminada')}catch{A.say('No se pudo eliminar la foto.')}pinta()},
async ftPdf(){const c=caso(),l=await todas(c.fk);A.abre('Crear PDF',`<p class="m">Quite la marca a las fotos que no quiera incluir.</p><ul>${l.map((f,i)=>`<li><label class="c"><input type="checkbox" id="fp${i}" data-fp="${f.id}" checked><img src="${enlace(f.mini)}" alt="" style="width:44px;height:56px;object-fit:cover;border-radius:4px"><span>${E(pie(f))}${f.nota?`<br><small>${E(f.nota)}</small>`:''}</span></label></li>`).join('')}</ul>`,'Crear PDF',()=>{const s=new Set([...A.D.querySelectorAll('[data-fp]:checked')].map(x=>x.dataset.fp)),e=l.filter(f=>s.has(f.id));if(!e.length)return A.say('No marcó ninguna foto.');
  const nom=('Fotos '+(/\d/.test(c.exp)?c.exp:c.cliente)).replace(/[^\p{L}\p{N} ._-]+/gu,'-').slice(0,80)+'.pdf';
  hazPdf(e).then(b=>{pdf=new File([b],nom,{type:'application/pdf'});let sh=false;try{sh=navigator.canShare?.({files:[pdf]})}catch{}
   A.D.innerHTML=`<h2 id="dt">PDF listo</h2><p style="margin:8px 0 14px">${e.length==1?'1 página':e.length+' páginas'}, ${mb(b.size)}.</p><div class="r"><a class="b" style="border-radius:8px;text-decoration:none" download="${E(nom)}" href="${enlace(pdf)}">Guardar en el teléfono</a>${sh?'<button class="g" data-a="ftComp">Compartir</button>':''}<button class="g" data-a="cerrar">Cerrar</button></div><p class="m" style="margin-top:12px">Al compartirlo, el PDF sale del teléfono. Revise bien a quién lo envía.</p>`;A.D.showModal()}).catch(()=>A.say('No se pudo crear el PDF.'))})},
async ftComp(){try{await navigator.share({files:[pdf],title:pdf.name})}catch(e){if(e.name!='AbortError')A.say('No se pudo compartir. Use «Guardar en el teléfono».')}}});
document.addEventListener('change',e=>{if(e.target.id=='ft-c'||e.target.id=='ft-g'){const l=[...e.target.files];e.target.value='';guarda(l)}});
document.addEventListener('input',e=>{if(e.target.id=='ft-lib'&&caso())libro[caso().fk]=e.target.value});

// Al eliminar un caso, sus fotos se borran la próxima vez que se abra la app, para que «Deshacer» funcione
const anota=l=>{try{localStorage.setItem(BORRAR,JSON.stringify([...new Set([...JSON.parse(localStorage.getItem(BORRAR)||'[]'),...l])]))}catch{}};
const borra=A.A.borrar;A.A.borrar=async()=>{const k=caso().fk;let n=0;try{n=await cuenta(k)}catch{}const y=()=>{if(n)anota([k]);borra()};if(!n)return y();A.abre('Eliminar caso',`<p>Este caso tiene ${n==1?'1 foto, que también se eliminará':n+' fotos, que también se eliminarán'}.</p>`,'Eliminar caso y fotos',y)};
const reini=A.A.reset;A.A.reset=()=>{anota(A.S.casos.map(c=>c.fk));reini()};
(async()=>{try{const l=JSON.parse(localStorage.getItem(BORRAR)||'[]'),viv=new Set(A.S.casos.map(c=>c.fk));for(const k of l)if(!viv.has(k))for(const f of await todas(k))await quita(f.id);if(l.length)localStorage.removeItem(BORRAR)}catch{}})();
A.trasDibujar=pinta;window.FOTOS={vista,todas,cuenta,hazPdf};A.draw()}
