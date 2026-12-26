// Mi día, próxima fecha de cada caso y calendario
{const A=window.APP,$=i=>document.getElementById(i),E=A.E,PEND='Sin caso, es un pendiente mío';
const vivos=()=>A.evs().filter(e=>e.c.eta!='Cerrado'),orden=(a,b)=>(a.ok?1:0)-(b.ok?1:0)||(a.h||'99').localeCompare(b.h||'99');
const h12=s=>`${+s.slice(0,2)%12||12}:${s.slice(3,5)} ${+s.slice(0,2)<12?'a. m.':'p. m.'}`,avi=()=>({n:'18:00',m:'06:00',...A.S.avi});
// Renglón de una audiencia, con lo que hace falta para prepararse
const fila=e=>{const li=A.evLi(e,e.c);if(e.tipo!='Audiencia'||e.ok)return li;const f=e.c.pru.filter(p=>!p.ok);return li.replace(/<\/li>$/,`<div style="grid-column:2/-1;display:grid;gap:6px"><p class="m">${E(e.c.juz)||'Sin juzgado'}${f.length?`<br><b>Falta conseguir:</b> ${E(f.slice(0,4).map(p=>p.t).join(', '))}${f.length>4?'…':''}`:''}</p><div>${A.wa(e.c,e)}</div></div></li>`)};
const lista=l=>`<ul>${l.map(fila).join('')}</ul>`;
const vista=()=>{const h=A.hoy(),m=A.add(h,1),l=vivos(),at=l.filter(e=>!e.ok&&e.f<h),ho=l.filter(e=>e.f==h).sort(orden),ma=l.filter(e=>!e.ok&&e.f==m).sort(orden),pr=l.filter(e=>!e.ok&&e.f>m&&A.dif(e.f)<=7),x=l.find(e=>!e.ok&&e.tipo=='Audiencia'&&A.dif(e.f)>7),he=ho.filter(e=>e.ok).length;
 return`${at.length?`<section><h2>Atrasado</h2>${lista(at)}</section>`:''}
 <section><div class="r sp" style="margin-bottom:8px"><h2>Hoy</h2>${ho.length?`<span class="m">${he} de ${ho.length} hechos</span>`:''}</div>${ho.length?lista(ho):'<p class="m">No tiene nada para hoy.</p>'}<button class="g" data-a="agPen" style="margin-top:8px">Agregar pendiente</button></section>
 <section class="big"><h2>Mañana, ${A.F(m,{weekday:'long',day:'numeric',month:'long'})}</h2>${ma.length?lista(ma):'<p>No tiene nada para mañana.</p>'}</section>
 ${pr.length?`<section><h2>Próximos 7 días</h2>${lista(pr)}</section>`:''}${x?`<section><h2>Próxima audiencia</h2><ul>${A.evLi(x,x.c)}</ul></section>`:''}`};

// Fechas que salen solas en el calendario, sin casilla ni aviso
const autos=()=>A.S.casos.filter(c=>c.eta!='Cerrado').flatMap(c=>[c.ini&&{f:c.ini,t:'Inicio del proceso',c,tab:'Datos'},!c.ajeno&&c.pago&&c.pact>A.ab(c)&&{f:c.pago,t:'Próximo pago del cliente',c,tab:'Dinero'}].filter(Boolean));
const auLi=x=>`<li><button class="go" data-a="caso" data-id="${x.c.id}" data-tab="${x.tab}"><h3>${E(x.t)}</h3><span class="m">${E(x.c.nombre)}<br>${A.F(x.f)}</span></button></li>`;

// Si no se sabe la próxima fecha, queda una revisión a los 15 días, corrida al primer día hábil
const revision=()=>{let f=A.add(A.hoy(),15);while(!A.habil(f))f=A.add(f,1);return f},autoEv=()=>({id:A.nid(),tipo:'Seguimiento',t:'Revisar el caso',f:revision(),auto:1});
const inp=(id,t,o='')=>`<label for="${id}">${t}<input id="${id}" ${o}></label>`,DEF={Audiencia:'Audiencia',Seguimiento:'Dar seguimiento',Pendiente:'Pendiente',Plazo:'Plazo'};
// Un solo formulario para fecha nueva: con caso fijo, escogiendo el caso o sin caso
function forma({c,f='',tipo='Audiencia',titulo='Agregar fecha',nota='',luego}={}){const l=A.S.casos.filter(x=>x.eta!='Cerrado');
 A.abre(titulo,nota+(c?'':`<label for="ca">Caso<select id="ca"><option value="0">${PEND}</option>${l.map(x=>`<option value="${x.id}">${E(x.nombre)}${x.exp?', exp. '+E(x.exp):''}</option>`).join('')}</select></label>`)+`<label for="tf" id="tfl">Tipo<select id="tf">${['Audiencia','Plazo','Seguimiento'].map(t=>`<option ${t==tipo?'selected':''}>${t}</option>`).join('')}</select></label><div class="two">${inp('fe','Fecha',`type="date" required value="${f}"`)+inp('ho','Hora','type="time"')}</div>`+inp('tx','Qué hay que hacer','maxlength="120"')+'<label class="c" id="cil"><input type="checkbox" id="ci">Importante: repetir el aviso</label><label class="c" id="cfl"><input type="checkbox" id="cf">Revisé la ley y confirmo esta fecha</label>','Guardar',()=>{
  const ca=c?c.id:+$('ca').value,t=ca?$('tf').value:'Pendiente',b={tipo:t,t:$('tx').value.trim()||DEF[t],f:$('fe').value,h:$('ho').value,...($('ci').checked&&t!='Audiencia'?{imp:1}:{})};
  A.cambia(t=='Pendiente'?'Pendiente agregado':`${t} para el ${A.F(b.f,{weekday:'long',day:'numeric',month:'long'})}`,()=>{const k=A.C(ca);if(luego)k.ev=k.ev.filter(e=>!e.auto||e.ok);k.ev.push({id:A.nid(),...b})})});
 const mira=()=>{const p=!c&&$('ca').value=='0',t=p?'Pendiente':$('tf').value;$('tfl').hidden=p;$('ho').required=t=='Audiencia';$('cil').hidden=t=='Audiencia';$('cfl').hidden=t!='Plazo';$('cf').required=t=='Plazo';$('tx').required=p;$('tx').placeholder=p?'Comprar timbres':t=='Audiencia'?'Audiencia preliminar':t=='Plazo'?'Contestar la demanda':'Llamar al juzgado'};
 for(const i of['ca','tf'])if($(i))$(i).addEventListener('change',mira);mira()}
// Después de crear un caso o de cumplir una audiencia
function proxima(id,cumplida){const c=A.C(id);if(!c||A.D.open||c.eta=='Cerrado')return;const o=c.ev.filter(e=>!e.ok&&!e.auto).sort((a,b)=>a.f.localeCompare(b.f))[0],r=c.ev.find(e=>e.auto&&!e.ok);
 forma({c,titulo:'¿Cuál es la próxima fecha?',luego:1,nota:`<p><b>${E(c.nombre)}</b>${cumplida?'. Audiencia cumplida.':''}</p><p class="m">${o?`Ya tiene: ${E(o.t)}, ${A.F(o.f)}.`:r?`Si todavía no la sabe, queda una revisión para el ${A.F(r.f,{weekday:'long',day:'numeric',month:'long'})}.`:''}</p>`});const b=A.D.querySelector('[data-a=cerrar]');if(b)b.textContent='Todavía no sé'}

// Alarma en el calendario del teléfono, sin nombres del caso
function ics(e){const z=n=>String(n).padStart(2,'0'),u=d=>d.getUTCFullYear()+z(d.getUTCMonth()+1)+z(d.getUTCDate())+'T'+z(d.getUTCHours())+z(d.getUTCMinutes())+'00Z',t=e.tipo=='Pendiente'?'Pendiente de trabajo':e.tipo+' de un caso',d=e.h?new Date(e.f+'T'+e.h+':00-06:00'):null,al=x=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+t,'TRIGGER:'+x,'END:VALARM'];
 return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mi Bufete Digital//ES','BEGIN:VEVENT','UID:'+e.id+'@abogados-por-voz','DTSTAMP:'+u(new Date),d?'DTSTART:'+u(d):'DTSTART;VALUE=DATE:'+e.f.replace(/-/g,''),d?'DTEND:'+u(new Date(+d+36e5)):'DTEND;VALUE=DATE:'+A.add(e.f,1).replace(/-/g,''),'SUMMARY:'+t,...al(d?'-P1D':'-PT6H'),...(d?al('-PT2H'):[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n')}

const HN=['16:00','17:00','18:00','19:00','20:00','21:00'],HM=['05:00','05:30','06:00','06:30','07:00','08:00'];
Object.assign(A.A,{
agPen(){forma({f:A.hoy(),titulo:'Agregar pendiente'})},agDia(d){forma({f:d.v||A.hoy()})},
agIcs(d){const e=A.C(d.id).ev.find(q=>q.id==d.e),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics(e)],{type:'text/calendar'}));a.download='aviso.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);A.say('Abra el archivo «aviso.ics» para guardarlo en su calendario.')},
agHoras(){const v=avi(),s=(id,t,l,x)=>`<label for="${id}">${t}<select id="${id}">${[...new Set([...l,x])].sort().map(h=>`<option value="${h}" ${h==x?'selected':''}>${h12(h)}</option>`).join('')}</select></label>`;A.abre('Horas de los avisos',s('hn','La noche anterior',HN,v.n)+s('hm','La mañana del mismo día',HM,v.m)+'<p class="m">Si hay una audiencia o algo importante y no toca «Enterado», el de la noche se repite 2 horas después.</p>','Guardar',()=>{const n={n:$('hn').value,m:$('hm').value};A.cambia('Horas guardadas',()=>A.S.avi=n)})}});
window.MIDIA={vista,autos,auLi,proxima,autoEv,forma,h12,avi,ics};A.draw()}
