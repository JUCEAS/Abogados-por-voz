// Control por voz. Funciona sin Internet con el paquete de voz (motor Vosk) guardado en el teléfono.
{
const $=i=>document.getElementById(i),A=window.APP,PUB=!!window.claude;
// Quita tildes sin cambiar el largo del texto, para poder recortar el original en las mismas posiciones
const n=s=>[...s.normalize('NFC').toLowerCase()].map(c=>{const b=c.normalize('NFD')[0];return /[a-z0-9:]/.test(b)?b:' '}).join('');
const lim=s=>s.replace(/\s+/g,' ').trim(),may=s=>s?s[0].toUpperCase()+s.slice(1):s,tit=s=>s.replace(/(^|\s)(\p{L})(?=\p{L}{2})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/ (De|Del|La|Las|Los)(?= )/g,m=>m.toLowerCase());
const NUM={cero:0,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiuno:21,veintiun:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900,primero:1};
// Cambia los números dichos con palabras por cifras: «dos mil quinientos» → 2500
function cifras(s){s=s.replace(/(\d)[,.](?=\d{3}\b)/g,'$1');const w=s.split(/\s+/),o=[];let i=0;
 while(i<w.length){let k=n(w[i]).trim();if(!(k in NUM)&&k!='mil'&&!(k=='un'&&n(w[i+1]||'')=='mil')){o.push(w[i++]);continue}
  let tot=0,p=0,ult=1e9;for(;i<w.length;i++){k=n(w[i]).trim();if(k=='un'&&n(w[i+1]||'')=='mil'){p+=1;continue}
   if(k=='mil'){if(tot)break;tot=(p||1)*1000;p=0;ult=1e9;continue}
   if(k=='y'&&ult>=30&&ult<100&&(NUM[n(w[i+1]||'').trim()]<10||n(w[i+1]||'').trim()=='un'))continue;
   if(k=='un'&&ult>=30&&ult<100){p+=1;ult=1;continue}
   if(!(k in NUM))break;const v=NUM[k];if(v>=ult||(ult<30))break;if(ult>=30&&ult<100&&n(w[i-1])!='y')break;p+=v;ult=v}
  o.push(String(tot+p))}
 return o.join(' ')}
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],DIA=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
// Cada buscador devuelve el valor y el texto sin la parte encontrada
const corta=(s,m)=>lim(s.slice(0,m.index)+' '+s.slice(m.index+m[0].length));
function fecha(s){const t=n(s),h=A.hoy();let m;
 if(m=t.match(/\b(el |para el |del )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)( (de|del) (\d{4}))?/)){const me=MES.indexOf(m[3].replace('setiembre','septiembre')),y=+h.slice(0,4),d=+m[2];const f=a=>`${a}-${String(me+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;let r=m[6]?f(m[6]):f(y);if(!m[6]&&r<A.add(h,-180))r=f(y+1);const x=new Date(r+'T12:00');if(x.getDate()!=d)return{v:'',s};return{v:r,s:corta(s,m)}}
 if(m=t.match(/\b(para )?pasado manana\b/))return{v:A.add(h,2),s:corta(s,m)};
 for(const q of t.matchAll(/\b(para )?manana\b/g))if(!/(la|esta) $/.test(t.slice(0,q.index)))return{v:A.add(h,1),s:corta(s,q)};
 if(m=t.match(/\b(para )?hoy\b/))return{v:h,s:corta(s,m)};
 if(m=t.match(/\bayer\b/))return{v:A.add(h,-1),s:corta(s,m)};
 if(m=t.match(/\b(el |para el )?(proximo )?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/)){const k=(DIA.indexOf(m[3])-new Date(h+'T12:00').getDay()+7)%7||7;return{v:A.add(h,k),s:corta(s,m)}}
 return{v:'',s}}
function hora(s){const m=n(s).match(/\ba las? (\d{1,2})(?::(\d{2})| y (media|cuarto|\d{1,2}))?( en punto)?( (?:de|por) la (manana|tarde|noche)| del mediodia)?/);if(!m||+m[1]>23)return{v:'',s};
 let h=+m[1],q=m[2]||{media:30,cuarto:15}[m[3]]||m[3]||0;if((m[6]=='tarde'||m[6]=='noche')&&h<12)h+=12;else if(!m[5]&&h>0&&h<7)h+=12;return{v:String(h).padStart(2,'0')+':'+String(q).padStart(2,'0'),s:corta(s,m)}}
const cant=s=>{const m=s.match(/\d+(\.\d+)?/);return m?{v:m[0],s:corta(s,m)}:{v:'',s}};
// Parecido entre palabras, para tolerar errores del reconocimiento
function dist(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!=b[j-1]));p=q}return p[b.length]}
const casi=(a,b)=>a==b||(a.length>3&&b.length>3&&dist(a,b)<=(Math.min(a.length,b.length)>=7?2:1));
const VAC=new Set('de del el la los las a al en y o que un una por para con caso es me hay'.split(' ')),pal=s=>n(s).split(/\s+/).filter(w=>w&&!VAC.has(w));
function casoDe(s){const q=pal(s);if(!q.length)return[];const r=A.S.casos.map(c=>{const w=pal([c.nombre,c.cliente,c.contra].join(' ')),z=pal(c.cliente+' '+c.nombre);return{c,p:q.reduce((a,x)=>a+(z.some(y=>casi(x,y))?1:w.some(y=>casi(x,y))?.6:0),0)/q.length}}).filter(x=>x.p>=.5).sort((a,b)=>b.p-a.p);return r.filter(x=>x.p==r[0].p).map(x=>x.c)}
const pon=(i,v)=>{const e=$(i);if(!e||v==null||v==='')return;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
const prop=()=>'la fecha propuesta es '+A.F($('fl').value,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'.';
const REV='Revise los datos y diga «guardar» o «cancelar».';
const rot=l=>pal((l.childNodes[0].nodeType==3?l.childNodes[0].textContent:l.textContent).replace(/\(.*?\)/g,''));
function enForm(s){const t=lim(n(s)),fo=$('fo');
 if(/^(cancelar|cerrar|salir)$/.test(t)){A.D.close();return'Cancelado.'}
 if(/^(guardar?|guarda|crear|crear caso|calcular|agregar|listo guardar|guardar cambios|guardar plazo)$/.test(t)){const f=fo.querySelector(':invalid:not(fieldset)');if(f){f.focus();return f.id=='cf'?'Falta su confirmación: toque la casilla después de revisar la ley.':'Falta: '+(f.labels[0]?.childNodes[0].textContent||'un dato')+'.'}fo.requestSubmit();return'Guardado.'}
 // «teléfono 9999…», «fecha mañana»: el nombre del campo y su valor
 const w=[...n(s).matchAll(/\S+/g)];let best;
 for(const l of fo.querySelectorAll('label[for]')){const r=rot(l);let k=0,i=0;while(i<w.length&&k<r.length){if(casi(w[i][0],r[k])){k++;i++}else if(k&&VAC.has(w[i][0]))i++;else if(k&&r.length>k+1&&casi(w[i][0],r[k+1]))k++;else break}if(k&&(!best||k>best.k))best={k,l,i}}
 const ult=A.D.dataset.u&&$(A.D.dataset.u);
 if(best&&best.i<w.length){let v=lim(s.slice(w[best.i].index)).replace(/^(es|son) /i,'');const e=$(best.l.htmlFor),c=cifras(v);
  if(e.type=='date')v=fecha(c).v;else if(e.type=='time')v=hora(/^a la/.test(n(c))?c:'a las '+c).v;else if(e.type=='number')v=cant(c).v;else if(e.tagName=='SELECT')v=[...e.options].find(o=>pal(o.value).some(x=>pal(v).some(y=>casi(x,y))))?.value;else if(e.type=='tel')v=c.replace(/[^\d+]/g,'');else v=/^(nom|cli|con)$/.test(e.id)?tit(v):may(v);
  if(!v)return'No entendí el valor. Repita el campo y el dato.';pon(e.id,v);A.D.dataset.u=e.id;e.scrollIntoView({block:'center'});return best.l.childNodes[0].textContent+': '+(e.type=='date'?A.F(v,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):v)+($('fl')&&/^(fe|di|ti)$/.test(e.id)?'. Ahora '+prop():'')}
 const e=ult&&/^(text|textarea)$/.test(ult.type)?ult:fo.querySelector('textarea');
 if(e){pon(e.id,e.value?e.value+' '+s:may(s));return'Agregado al texto.'}
 return null}
const VIS={hoy:'hoy',inicio:'hoy',casos:'casos',agenda:'agenda',calendario:'agenda',honorarios:'dinero',cobros:'dinero'},TAB={datos:'Datos',bitacora:'Bitácora',plazos:'Plazos',audiencias:'Plazos',pruebas:'Pruebas',dinero:'Dinero',pagos:'Dinero'};
const NOM={hoy:'Hoy',casos:'Casos',agenda:'Agenda',dinero:'Honorarios'};
function orden(raw){const s=lim(raw.replace(/[¿?¡!.;]+/g,' ')),t=lim(n(s));if(!t)return null;let m;
 if(A.D.open&&$('fo'))return enForm(s);
 if(/^(ayuda|que puedo decir|comandos)$/.test(t)){panel();return'Estas son las órdenes.'}
 if(/^deshacer/.test(t)){A.A.undo();return'Último cambio deshecho.'}
 if(/^(volver|atras|regresar)$/.test(t)){A.A.ir({p:A.V.p=='caso'?'casos':'hoy'});return'Listo.'}
 const p=A.evs().filter(e=>!e.ok&&A.dif(e.f)>=0),di=e=>`${e.t}, ${e.c.nombre}, ${A.F(e.f,{weekday:'long',day:'numeric',month:'long'})}${e.h?' a las '+e.h:''}`;
 if(/^(que tengo|resumen|que hay)/.test(t)){A.A.ir({p:'hoy'});const f=/pasado manana/.test(t)?2:/manana/.test(t)?1:0,l=p.filter(e=>A.dif(e.f)==f),d=['hoy','mañana','pasado mañana'][f];return l.length?`Para ${d}: ${l.map(di).join('. ')}.`:`No tiene nada para ${d}.${p[0]?' Lo próximo: '+di(p[0])+'.':''}`}
 if(/proxim[ao] audiencia|cuando (es|tengo) (la )?audiencia/.test(t)){const e=p.find(e=>e.tipo=='Audiencia');A.A.ir({p:'hoy'});return e?di(e)+'.':'No hay audiencias pendientes.'}
 if(/plazos?.*\b(vencer|vencen|vence|pendientes?)\b|^que (se )?vence/.test(t)){A.A.ir({p:'hoy'});const l=p.filter(e=>e.tipo=='Plazo').slice(0,3);return l.length?l.map(di).join('. ')+'.':'No hay plazos pendientes.'}
 if(/^(quien|quienes) .*(debe|deben|debia)|pagos atrasados/.test(t)){A.A.ir({p:'dinero'});const l=A.S.casos.filter(c=>c.pact>A.ab(c));return l.length?l.map(c=>`${c.cliente}, ${A.L(c.pact-A.ab(c))}`).join('. ')+'.':'Nadie debe honorarios.'}
 if(m=t.match(/^cuanto (me )?debe (.+)/)){const l=casoDe(m[2]);if(l.length==1){A.A.caso({id:l[0].id,tab:'Dinero'});return`${l[0].cliente} debe ${A.L(l[0].pact-A.ab(l[0]))}.`}return'No encontré ese cliente.'}
 if(m=t.match(/^(nuevo|crear|abrir nuevo|agregar) caso( (de|para) )?/)){const r=lim(s.slice(m[0].length));A.A.nuevo();if(m[2]&&r){pon('cli',tit(r));pon('nom','Caso de '+tit(r))}return'Diga cada campo y su dato, por ejemplo «cliente Ana López». Al final diga «guardar».'}
 if(m=t.match(/^buscar (.+)/)){const q=lim(s.slice(7));A.V.q=q;A.V.f='Todos';A.A.ir({p:'casos'});return`Buscando «${q}».`}
 // Órdenes que escriben en un caso
 let c=A.V.p=='caso'?A.C(A.V.id):null,x=s;const z=n(s).match(/ en el caso de (.+)$/);if(z){const l=casoDe(z[1]);if(l.length!=1)return'No encontré ese caso.';c=l[0];x=s.slice(0,z.index)}
 const y=cifras(x),u=n(y);let acc;
 if(m=u.match(/^\s*(agregar|agrega|nueva|poner|anotar|programar)?\s*(una )?audiencia\b/))acc=()=>{const h=hora(y.slice(m[0].length)),f=fecha(h.s);A.A['f-aud']();pon('tx',may(lim('audiencia '+f.s.replace(/^de /,''))));pon('fe',f.v);pon('ho',h.v);return(f.v?'':'Falta la fecha. ')+(h.v?'':'Falta la hora. ')+REV};
 else if(m=u.match(/^\s*(calcular|calcula|nuevo|agregar|poner|anotar)?\s*(un )?plazo\b/))acc=()=>{const r=y.slice(m[0].length),d=n(r).match(/(de )?(\d+) dias?( habiles| calendario| corridos)?/);A.A['f-pla']();let q=r;if(d){pon('di',d[2]);pon('ti',/cal|cor/.test(d[3]||'')?'Calendario':'Hábiles');q=corta(r,d)}pon('tx',may(lim(q.replace(/^\s*(para|de) /i,''))));return(d?'Contando desde hoy, '+prop()+' ':'')+'Diga «fecha de notificación» y el día. Luego toque la casilla para confirmar.'};
 else if(m=u.match(/^\s*(registrar[a]?|registra|anotar|agregar|nuevo)?\s*(un )?(abono|pago)\b/)||(/^\s*registrar?a?\b/.test(u)&&/lempiras/.test(u)&&['']))acc=()=>{const a=cant(y),f=fecha(a.s);A.A['f-abo']();pon('mo',a.v);pon('fe',f.v);return(a.v?'':'Falta el monto. ')+REV};
 else if(m=u.match(/^\s*(anotar|registrar|agregar|nuevo)?\s*(un )?gasto\b/))acc=()=>{const a=cant(y.slice(m[0].length)),f=fecha(a.s);A.A['f-gas']();pon('ti','Gasto pagado');pon('mo',a.v);pon('fe',f.v);pon('tx',may(lim(f.s.replace(/\blempiras?\b/i,'').replace(/^(\s|de |en |por |para )+/i,''))));return(a.v?'':'Falta el monto. ')+REV};
 else if(m=n(x).match(/^\s*(agregar|anotar|nueva|poner)\s+(una )?pruebas?\b/))acc=()=>{A.A['f-pru']();pon('tx',may(lim(x.slice(m[0].length).replace(/^\s*(de|el|la) /i,''))));return REV};
 else if(m=n(x).match(/^\s*(anotar|anota|apuntar|apunta|escribir)\b( que\b)?/))acc=()=>{A.A['f-bit']();pon('tx',may(lim(x.slice(m[0].length))));return REV};
 if(acc){if(!c)return'Primero abra un caso. Por ejemplo: «abrir el caso de Marta Lagos».';if(A.V.p!='caso'||A.V.id!=c.id)A.A.caso({id:c.id});return acc()}
 if(m=t.match(/^editar/)){if(A.V.p!='caso')return'Primero abra un caso.';A.A.editar();return'Diga el campo y el dato nuevo. Al final diga «guardar».'}
 // Abrir pantallas, pestañas o casos
 m=t.match(/^(abrir|abre|abra|ir|ve|ver|vea|mostrar|muestra|muestre|entrar)\b/);const w=pal(m?t.slice(m[0].length):t),deCaso=/\bcaso de\b/.test(t);
 if(w.length&&w.length<3&&!deCaso){const k=w[w.length-1],b=(o)=>Object.keys(o).find(q=>casi(k,q));if(A.V.p=='caso'&&b(TAB)){A.A.tab({v:TAB[b(TAB)]});return TAB[b(TAB)]+'.'}if(b(VIS)){A.A.ir({p:VIS[b(VIS)]});return NOM[VIS[b(VIS)]]+'.'}if(b(TAB))return'Primero abra un caso.'}
 if(/^(ir a |ver |abrir )?(los |mis )?casos$/.test(t)){A.A.ir({p:'casos'});return'Casos.'}
 const l=casoDe(w.join(' '));if(l.length==1&&(m||deCaso||w.length>1)){A.A.caso({id:l[0].id});return l[0].nombre+'.'}
 if(l.length>1&&(m||deCaso)){A.V.q=w.join(' ');A.V.f='Todos';A.A.ir({p:'casos'});return'Hay varios. Diga el nombre completo.'}
 return null}
// Recuadro de voz
const bar=document.createElement('div');bar.id='voz';bar.innerHTML=`<p id="vr" role="status"></p><div class="vz"><button id="va" class="g" type="button" aria-label="Ayuda y paquete de voz">?</button><input id="vt" type="text" autocomplete="off" enterkeyhint="go" placeholder="Diga o escriba una orden" aria-label="Orden por voz o escrita"><button id="vm" type="button" aria-pressed="false" aria-label="Hablar"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button></div>`;
const casa=()=>$('app').insertBefore(bar,$('nav'));casa();
A.alAbrir=()=>{casa()};A.abierto=()=>{A.D.append(bar);A.D.dataset.u=''};A.D.addEventListener('close',casa);A.D.addEventListener('focusin',e=>{if(e.target.closest('#fo'))A.D.dataset.u=e.target.id});
const leer=k=>{try{return localStorage.getItem(k)}catch{return null}},pone=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
const dice=t=>$('vr').textContent=t;let hablando=false,alta=leer('voz-alta')=='1';
function habla(t){if(!alta||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);const v=speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));u.voice=v.find(x=>x.localService)||v[0]||null;u.lang=u.voice?.lang||'es-MX';hablando=true;u.onend=u.onerror=()=>setTimeout(()=>hablando=false,300);speechSynthesis.cancel();speechSynthesis.speak(u);setTimeout(()=>hablando=false,20000)}
function ejecuta(txt,alt){let r=orden(txt),o=txt;if(r==null&&alt&&!A.D.open&&!/\[unk\]/.test(alt)){r=orden(alt);o=alt}
 dice(r==null?`Oí «${txt}», pero no reconozco esa orden. Toque ? para ver ejemplos.`:r);$('vt').value=o;habla(r??'No entendí. Repita, por favor.');return r}
$('vt').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();const v=e.target.value.trim();if(v){ejecuta(v);$('vt').select()}}};$('vt').onfocus=e=>e.target.select();
// Motor sin Internet
let modelo,ctx,flujo,nodo,rec,gra,activo=false,reloj,nat;// Dirección completa: el motor corre aparte y no conoce la carpeta donde está publicada la app
const URLP=new URL('paquete/es.tar.gz',document.baseURI).href;
const guion=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(Error('No se pudo abrir el motor de voz'));document.head.append(s)});
async function carga(){if(modelo)return modelo;if(!window.Vosk)await guion('motor/vosk.js');
 return modelo=await new Promise((ok,no)=>{const M=new Vosk.Model(URLP,-1),t=setTimeout(()=>no(Error('El paquete tardó demasiado en abrir')),120000);M.on('load',e=>{clearTimeout(t);e.result?ok(M):no(Error('El paquete de voz está incompleto'))});M.on('error',e=>{clearTimeout(t);no(Error(e.error||'El paquete de voz no abrió'))})})}
async function descarga(av){if(!navigator.serviceWorker?.controller)throw Error('Cierre la app, ábrala de nuevo e intente otra vez');
 try{await navigator.storage?.persist?.()}catch{}
 const k=await caches.open('voz-v1'),TOT=34455485;let v=0;const part=[];
 for(const i of[1,2]){const r=await fetch(`paquete/es-parte${i}.bin`);if(!r.ok)throw Error('No se pudo descargar. Revise su Internet');const l=r.body.getReader();for(;;){const{done,value}=await l.read();if(done)break;part.push(value);v+=value.length;av(v/TOT)}}
 if(v!=TOT)throw Error('La descarga quedó incompleta. Intente otra vez');
 await k.put(URLP,new Response(new Blob(part),{headers:{'Content-Type':'application/octet-stream','Content-Length':String(TOT)}}));
 av(1,'Preparando la voz…');try{await carga();pone('voz-lista','1')}finally{await k.delete(URLP)}}
function gram(){const g=new Set(['que tengo hoy','que tengo mañana','cuál es la próxima audiencia','que plazos están por vencer','quien me debe','nuevo caso','ayuda','volver','ver datos','ver bitácora','ver plazos','ver pruebas','ver dinero','abrir agenda','abrir casos','abrir honorarios','ir a hoy','[unk]']);for(const c of A.S.casos)g.add('abrir el caso de '+lim(c.cliente.toLowerCase()));return JSON.stringify([...g])}
const RELOJ=()=>{clearTimeout(reloj);reloj=setTimeout(()=>para('Micrófono apagado.'),20000)};
async function local(){dice('Abriendo la voz…');const M=await carga();flujo=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
 ctx=new AudioContext();await ctx.resume();rec=new M.KaldiRecognizer(ctx.sampleRate);gra=new M.KaldiRecognizer(ctx.sampleRate,gram());let alt='';
 gra.on('result',e=>{if(e.result.text)alt=e.result.text});
 rec.on('partialresult',e=>{if(activo&&e.result.partial){$('vt').value=e.result.partial;RELOJ()}});
 rec.on('result',e=>{const x=e.result.text.trim();if(!activo||!x)return;RELOJ();gra?.retrieveFinalResult();setTimeout(()=>{ejecuta(x,alt);alt=''},250)});
 nodo=ctx.createScriptProcessor(4096,1,1);nodo.onaudioprocess=e=>{if(!activo||hablando)return;const d=e.inputBuffer.getChannelData(0);rec.acceptWaveformFloat(d.slice(),ctx.sampleRate);gra.acceptWaveformFloat(d.slice(),ctx.sampleRate)};ctx.createMediaStreamSource(flujo).connect(nodo);nodo.connect(ctx.destination)}
// Alternativa con Internet: reconocimiento del propio navegador
function linea(){const R=window.SpeechRecognition||window.webkitSpeechRecognition;nat=new R;nat.lang='es-HN';nat.interimResults=true;nat.continuous=false;
 nat.onresult=e=>{const r=e.results[e.results.length-1];$('vt').value=r[0].transcript;if(r.isFinal)ejecuta(r[0].transcript)};nat.onerror=e=>{if(e.error!='no-speech'&&e.error!='aborted')para(errMic(e.error))};nat.onend=()=>{if(activo)para()};nat.start()}
const errMic=x=>/not-allowed|NotAllowed|service/.test(x)?(PUB?'El micrófono no está disponible en esta vista. Escriba la orden, o use la versión instalable.':'Falta permiso para el micrófono. Actívelo en los ajustes del navegador.'):/NotFound|audio-capture/.test(x)?'No se encontró un micrófono.':/network/.test(x)?'Sin Internet. Descargue el paquete de voz para usarla sin conexión.':'No se pudo usar la voz: '+x;
function marca(v){activo=v;$('vm').setAttribute('aria-pressed',v);$('vm').setAttribute('aria-label',v?'Apagar micrófono':'Hablar')}
function para(t){marca(false);clearTimeout(reloj);try{nat?.abort()}catch{}nat=null;flujo?.getTracks().forEach(x=>x.stop());nodo?.disconnect();ctx?.close();rec?.remove();gra?.remove();flujo=nodo=ctx=rec=gra=null;if(t)dice(t)}
let abriendo=false;
$('vm').onclick=async()=>{if(activo)return para('Micrófono apagado.');if(abriendo)return;const R=window.SpeechRecognition||window.webkitSpeechRecognition,l=leer('voz-lista')=='1';
 if(!l&&!(R&&(PUB||leer('voz-linea')=='1')))return PUB?dice(errMic('not-allowed')):panel();
 abriendo=true;try{if(l)await local();else linea();marca(true);$('vt').value='';dice('Le escucho.');if(l)RELOJ()}catch(e){if(/paquete|motor|HTTP/i.test(e.message)){pone('voz-lista',null);modelo=null}para(errMic((e.name||'')+' '+(e.message||e)))}abriendo=false};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activo)para('Micrófono apagado.')});
const EJ=[['Consultar',['Qué tengo hoy','Cuál es la próxima audiencia','Qué plazos están por vencer','Quién me debe','Cuánto debe Marta Lagos']],['Moverse',['Abrir agenda','Abrir el caso de Carlos Mejía','Ver bitácora','Buscar transportes','Volver']],['Registrar, con un caso abierto',['Anotar que hablé con la testigo','Agregar audiencia preliminar el 15 de enero a las nueve','Calcular plazo de diez días hábiles para contestar la demanda','Registrar abono de dos mil quinientos lempiras','Agregar prueba recibos de pago']],['En un formulario',['Cliente Ana López','Fecha mañana','Guardar','Cancelar']]];
function panel(){if(activo)para('');casa();const l=leer('voz-lista')=='1',R=window.SpeechRecognition||window.webkitSpeechRecognition;
 A.D.innerHTML=`<h2 id="dt">Manejar la app con la voz</h2>${PUB?'<p style="margin:10px 0">En esta vista de prueba puede escribir las órdenes. El micrófono sin Internet funciona en la versión instalable.</p>':`<div class="big" style="margin:14px 0"><h3>${l?'Paquete de voz instalado':'Paquete de voz en español'}</h3><p>${l?'La voz funciona sin Internet y el audio no sale del teléfono.':'Descárguelo una vez, de preferencia con wifi. Pesa 34 MB y ocupa más al instalarse.'}</p><div class="bar" id="pb" hidden><i style="width:0"></i></div><p id="pt" role="status" class="m"></p><button class="b" id="pd" type="button">${l?'Descargar de nuevo':'Descargar paquete de voz'}</button></div>${R&&!l?`<label class="c"><input type="checkbox" id="pl" ${leer('voz-linea')=='1'?'checked':''}><span>Usar mientras tanto la voz del navegador<br><small>Necesita Internet y puede enviar el audio al fabricante del navegador.</small></span></label>`:''}`}<label class="c"><input type="checkbox" id="pa" ${alta?'checked':''}><span>Leer las respuestas en voz alta<br><small>Dice nombres de clientes. Úselo solo en privado.</small></span></label>${EJ.map(([t,a])=>`<h3 style="margin-top:16px">${t}</h3><ul>${a.map(x=>`<li style="padding:7px 0">${x}</li>`).join('')}</ul>`).join('')}<button class="g" data-a="cerrar" style="margin-top:12px">Cerrar</button>`;
 A.D.showModal();$('pa').onchange=e=>{alta=e.target.checked;pone('voz-alta',alta?'1':'0')};if($('pl'))$('pl').onchange=e=>pone('voz-linea',e.target.checked?'1':'0');
 if($('pd'))$('pd').onclick=async()=>{const b=$('pd'),q=$('pb'),t=$('pt');b.disabled=true;q.hidden=false;try{await descarga((f,x)=>{q.firstChild.style.width=f*100+'%';t.textContent=x||`Descargados ${Math.round(f*34)} de 34 MB`});t.textContent='Listo. Cierre esta ventana y toque el micrófono.';b.hidden=true}catch(e){t.textContent=/HTTP|fetch|network/i.test(e.message)?'No se pudo instalar la voz. Revise su Internet e intente otra vez.':e.message+'.';b.disabled=false}}}
$('va').onclick=()=>{if(!A.D.open)panel();else dice('Diga el nombre del campo y el dato. Después diga «guardar» o «cancelar».')};
window.VOZ={orden,ejecuta,cifras,fecha,hora};
if(!PUB&&'serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
}
