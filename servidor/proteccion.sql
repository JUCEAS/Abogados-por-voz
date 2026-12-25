-- Abogados por voz 1.3: historial, límites, invitaciones, verificación en dos pasos y registro de lo que hace el administrador

-- Verificación en dos pasos: quien la activó necesita la sesión confirmada con el código
create function privado.confirmada() returns boolean language sql stable security definer set search_path='' as
 $$select coalesce(auth.jwt()->>'aal','')='aal2' or not exists(select 1 from auth.mfa_factors where user_id=(select auth.uid()) and status::text='verified')$$;
create or replace function privado.activo() returns boolean language sql stable security definer set search_path='' as
 $$select exists(select 1 from public.perfiles where id=(select auth.uid()) and activo) and privado.confirmada()$$;
create or replace function privado.es_admin() returns boolean language sql stable security definer set search_path='' as
 $$select exists(select 1 from public.perfiles where id=(select auth.uid()) and activo and admin) and privado.confirmada()$$;

-- Historial: cómo estaba cada dato antes de cambiarlo. Se guarda 30 días
create table public.docs_hist(id bigint generated always as identity primary key,clave text not null,tipo text not null,caso uuid,dueno uuid not null references public.perfiles(id) on delete cascade,datos jsonb not null,tam int not null,
 autor uuid,autor_nombre text not null default '',quien uuid,quien_nombre text not null default '',guardado timestamptz not null default now(),de timestamptz not null);
create index docs_hist_clave on public.docs_hist(clave,guardado);
create index docs_hist_dueno on public.docs_hist(dueno) include(tam);
create index docs_hist_caso on public.docs_hist(caso);
alter table public.docs_hist enable row level security;
revoke all on public.docs_hist from anon,authenticated;grant all on public.docs_hist to service_role;

-- Límites de espacio por abogado. Se cambian aquí, no desde la app
create table public.limites(id int primary key default 1 check(id=1),docs int not null default 6000,datos_mb int not null default 25,hist_mb int not null default 40,fotos int not null default 600,fotos_mb int not null default 250);
insert into public.limites(id) values(1);
alter table public.limites enable row level security;revoke all on public.limites from anon,authenticated;grant all on public.limites to service_role;
alter table public.docs add tam int not null default 0;
drop index public.docs_dueno_v;create index docs_dueno_v on public.docs(dueno,v) include(tam);

create or replace function privado.sella() returns trigger language plpgsql security definer set search_path='' as $$
declare l public.limites;n bigint;s bigint;yo uuid:=auth.uid();cambia boolean;
begin
 perform pg_advisory_xact_lock(7101);
 new.tam:=octet_length(new.datos::text);
 if tg_op='UPDATE' then
  if new.clave<>old.clave or new.tipo<>old.tipo or new.caso is distinct from old.caso or new.dueno<>old.dueno then raise exception 'dato fijo'; end if;
  if old.tipo='caso' and new.borrado<>old.borrado and yo is distinct from old.dueno then raise exception 'solo el dueño puede eliminar el caso' using errcode='42501'; end if;
 end if;
 cambia:=tg_op='INSERT' or new.datos is distinct from old.datos or new.borrado<>old.borrado;
 if yo is not null and cambia then
  select * into l from public.limites;
  if tg_op='INSERT' or new.tam>old.tam then
   select count(*),coalesce(sum(tam),0) into n,s from public.docs where dueno=new.dueno;
   if (tg_op='INSERT' and n>=l.docs) or s+new.tam-(case when tg_op='UPDATE' then old.tam else 0 end)>l.datos_mb*1048576::bigint then raise exception 'cupo lleno' using errcode='PT413'; end if;
  end if;
  -- Antes del cambio queda copia, salvo que la misma persona ya tenga una de hace menos de 10 minutos y no esté quitando mucho
  if tg_op='UPDATE' and old.tipo<>'ajustes' and not old.borrado and old.datos<>'{}' then
   if new.borrado or new.tam*2<old.tam or old.autor is distinct from yo or not exists(select 1 from public.docs_hist where clave=old.clave and quien=yo and guardado>now()-interval '10 minutes') then
    select coalesce(sum(tam),0) into s from public.docs_hist where dueno=old.dueno;
    if s+old.tam>l.hist_mb*1048576::bigint then
     if yo<>old.dueno then raise exception 'cupo lleno' using errcode='PT413'; end if;
    elsif (select coalesce(sum(tam),0) from public.docs_hist where clave=old.clave and guardado>now()-interval '1 day')<5242880 then
     insert into public.docs_hist(clave,tipo,caso,dueno,datos,tam,autor,autor_nombre,quien,quien_nombre,de) values(old.clave,old.tipo,old.caso,old.dueno,old.datos,old.tam,old.autor,coalesce((select nombre from public.perfiles where id=old.autor),''),yo,coalesce((select nombre from public.perfiles where id=yo),''),old.cambiado);
    elsif yo<>old.dueno then raise exception 'demasiados cambios' using errcode='PT413';
    end if;
   end if;
  end if;
 end if;
 new.v:=nextval('privado.version');new.autor:=case when cambia then yo else old.autor end;new.cambiado:=case when cambia then now() else old.cambiado end;return new;
end$$;
update public.docs set tam=octet_length(datos::text);
-- «avisa» solo renueva la versión, para que el caso cuente como novedad
-- (sella conserva el autor y la fecha del último cambio real)

create function privado.mio(p uuid) returns boolean language sql stable security definer set search_path='' as
 $$select exists(select 1 from public.docs where clave='caso:'||p and dueno=(select auth.uid()))$$;
-- Versiones anteriores de un caso: solo para su dueño
create function public.historial(p_caso uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not privado.activo() or not privado.mio(p_caso) then raise exception 'sin permiso' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from(
  select h.id,h.tipo,h.clave,h.de,h.guardado,h.autor_nombre autor,h.quien_nombre quien,
   case when h.tipo='foto' then jsonb_build_object('libro',h.datos->'libro','folio',h.datos->'folio','n',h.datos->'n') else jsonb_build_object('nombre',h.datos->'nombre',
    'notas',case when jsonb_typeof(h.datos->'bit')='array' then jsonb_array_length(h.datos->'bit') else 0 end,'fechas',case when jsonb_typeof(h.datos->'ev')='array' then jsonb_array_length(h.datos->'ev') else 0 end,
    'pruebas',case when jsonb_typeof(h.datos->'pru')='array' then jsonb_array_length(h.datos->'pru') else 0 end,'abonos',case when jsonb_typeof(h.datos->'ab')='array' then jsonb_array_length(h.datos->'ab') else 0 end,'pact',h.datos->'pact') end r,
   (h.tipo='foto' and coalesce((select d.borrado or d.datos->>'arch' is distinct from h.datos->>'arch' or d.datos='{}' from public.docs d where d.clave=h.clave),false)) falta
  from public.docs_hist h where h.caso=p_caso and h.guardado>now()-interval '30 days' order by h.guardado desc,h.id desc limit 300)x),'[]');
end$$;
create function public.recuperar(p_id bigint) returns boolean language plpgsql security definer set search_path='' as $$
declare h public.docs_hist;
begin
 select * into h from public.docs_hist where id=p_id;
 if h.id is null or h.dueno is distinct from auth.uid() or not privado.escribe() then raise exception 'sin permiso' using errcode='42501';end if;
 update public.docs set datos=h.datos,borrado=false where clave=h.clave;return found;
end$$;
create function public.eliminados() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not privado.activo() then raise exception 'sin permiso' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('caso',d.caso,'cuando',d.cambiado,'nombre',h.datos->>'nombre','exp',h.datos->>'exp') order by d.cambiado desc)
  from public.docs d cross join lateral(select datos from public.docs_hist z where z.clave=d.clave and z.guardado>now()-interval '30 days' order by z.guardado desc,z.id desc limit 1)h where d.dueno=(select auth.uid()) and d.tipo='caso' and d.borrado),'[]');
end$$;
-- Devuelve el caso, sus honorarios y las fotos que se borraron con él
create function public.recuperar_caso(p_caso uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare c public.docs;r record;
begin
 select * into c from public.docs where clave='caso:'||p_caso;
 if c.clave is null or c.dueno is distinct from auth.uid() or not c.borrado or not privado.escribe() then raise exception 'sin permiso' using errcode='42501';end if;
 for r in select d.clave,h.datos from public.docs d cross join lateral(select datos from public.docs_hist z where z.clave=d.clave and z.guardado>now()-interval '30 days' order by z.guardado desc,z.id desc limit 1)h
  where d.caso=p_caso and d.borrado and d.cambiado>=c.cambiado-interval '5 minutes' order by d.tipo loop
  update public.docs set datos=r.datos,borrado=false where clave=r.clave;
 end loop;
 update public.docs set cambiado=cambiado where caso=p_caso and tipo='foto' and not borrado;
 return exists(select 1 from public.docs where clave=c.clave and not borrado);
end$$;

-- Fotos: nadie las borra ni las reemplaza desde la app. El servidor limpia las que ya no se usan a los 30 días
drop policy fotos_quitar on storage.objects;drop policy fotos_cambiar on storage.objects;drop policy fotos_subir on storage.objects;
create function privado.cabe_foto(p text) returns boolean language sql stable security definer set search_path='' as $$
 select case when p ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-z-]{10,80}\.jpg$' then privado.puede(split_part(p,'/',1)::uuid) and (
  select count(*)<max(l.fotos) and coalesce(sum(case when o.metadata->>'size' ~ '^[0-9]{1,12}$' then (o.metadata->>'size')::bigint else 0 end),0)<max(l.fotos_mb)*1048576::bigint
  from public.limites l left join (storage.objects o join public.docs d on d.clave='caso:'||split_part(o.name,'/',1) and d.dueno=privado.dueno_de(split_part(p,'/',1)::uuid)) on o.bucket_id='fotos') else false end$$;
create policy fotos_subir on storage.objects for insert to authenticated with check(bucket_id='fotos' and (select privado.escribe()) and privado.cabe_foto(name));
create function public.fotos_sobrantes() returns table(nombre text) language sql stable security definer set search_path='' as $$
 select o.name from storage.objects o where o.bucket_id='fotos' and o.created_at<now()-interval '31 days'
  and not exists(select 1 from public.docs d where d.tipo='foto' and not d.borrado and d.caso::text=split_part(o.name,'/',1) and d.datos->>'arch'=split_part(o.name,'/',2))
  and not exists(select 1 from public.docs_hist h where h.tipo='foto' and h.guardado>now()-interval '31 days' and h.caso::text=split_part(o.name,'/',1) and h.datos->>'arch'=split_part(o.name,'/',2)) limit 200$$;
revoke execute on function public.fotos_sobrantes() from public,anon,authenticated;grant execute on function public.fotos_sobrantes() to service_role;

-- Comprobantes: a lo sumo 15 por mes
create function privado.cabe_comprobante() returns boolean language sql stable security definer set search_path='' as
 $$select count(*)<15 from storage.objects where bucket_id='comprobantes' and split_part(name,'/',1)=(select auth.uid())::text and created_at>now()-interval '30 days'$$;
drop policy comp_subir on storage.objects;
create policy comp_subir on storage.objects for insert to authenticated with check(bucket_id='comprobantes' and (select privado.activo()) and (storage.foldername(name))[1]=(select auth.uid())::text and (select privado.cabe_comprobante()));

-- Compartir es invitar: la respuesta es igual exista o no la cuenta, y el colega acepta o rechaza
create table public.invitaciones(id uuid primary key default gen_random_uuid(),caso uuid not null,dueno uuid not null references public.perfiles(id) on delete cascade,correo text not null check(length(correo)<=200),estado text not null default 'pendiente' check(estado in('pendiente','rechazada')),creado timestamptz not null default now(),unique(caso,correo));
create index invitaciones_correo on public.invitaciones(correo);create index invitaciones_dueno on public.invitaciones(dueno);
alter table public.invitaciones enable row level security;revoke all on public.invitaciones from anon,authenticated;grant all on public.invitaciones to service_role;
grant select,delete on public.invitaciones to authenticated;
create policy ver on public.invitaciones for select to authenticated using((select privado.activo()) and dueno=(select auth.uid()));
create policy quitar on public.invitaciones for delete to authenticated using((select privado.activo()) and dueno=(select auth.uid()) and estado='pendiente');
create table privado.invita_log(dueno uuid not null,creado timestamptz not null default now());create index on privado.invita_log(dueno,creado);
create or replace function public.compartir(p_caso uuid,p_correo text) returns boolean language plpgsql security definer set search_path='' as $$
declare yo public.perfiles;c text:=lower(btrim(p_correo));
begin
 select * into yo from public.perfiles where id=auth.uid() and activo;
 if yo.id is null or not privado.escribe() or privado.dueno_de(p_caso) is distinct from yo.id then raise exception 'sin permiso' using errcode='42501'; end if;
 if c is null or c !~ '^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$' or length(c)>200 or c=yo.correo then raise exception 'correo no válido' using errcode='22023';end if;
 if exists(select 1 from public.compartidos where caso=p_caso and correo=c) then return true;end if;
 delete from privado.invita_log where creado<now()-interval '1 day';
 if (select count(*) from privado.invita_log where dueno=yo.id)>=20 then raise exception 'demasiadas invitaciones' using errcode='PT429';end if;
 insert into privado.invita_log(dueno) values(yo.id);
 insert into public.invitaciones(caso,dueno,correo) values(p_caso,yo.id,c) on conflict do nothing;
 return true;
end$$;
create function public.mis_invitaciones() returns jsonb language sql stable security definer set search_path='' as $$
 select case when privado.activo() then coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'de',d.nombre,'correo',d.correo,'caso',left(coalesce(k.datos->>'nombre',''),80)) order by i.creado) from public.perfiles p join public.invitaciones i on i.correo=p.correo and i.estado='pendiente' join public.perfiles d on d.id=i.dueno and d.activo join public.docs k on k.clave='caso:'||i.caso and not k.borrado where p.id=(select auth.uid())),'[]') else '[]' end$$;
create function public.responder(p_id uuid,p_ok boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare yo public.perfiles;i public.invitaciones;
begin
 select * into yo from public.perfiles where id=auth.uid();
 if not privado.activo() then raise exception 'sin permiso' using errcode='42501';end if;
 select * into i from public.invitaciones where id=p_id and correo=yo.correo and estado='pendiente' for update;
 if i.id is null then raise exception 'La invitación ya no existe.' using errcode='22023';end if;
 if not p_ok then update public.invitaciones set estado='rechazada' where id=i.id;return true;end if;
 delete from public.invitaciones where id=i.id;
 if privado.dueno_de(i.caso) is distinct from i.dueno then return false;end if;
 insert into public.compartidos(caso,usuario,dueno,nombre,correo,dueno_nombre) select i.caso,yo.id,i.dueno,yo.nombre,yo.correo,nombre from public.perfiles where id=i.dueno on conflict do nothing;return true;
end$$;

-- Lo que hace el administrador queda anotado. Desde la app nadie lo puede borrar
create table public.bitacora_admin(id bigint generated always as identity primary key,admin uuid,admin_nombre text not null default '',usuario uuid,usuario_nombre text not null default '',accion text not null,creado timestamptz not null default now());
create index bitacora_admin_usuario on public.bitacora_admin(usuario,creado);
alter table public.bitacora_admin enable row level security;revoke all on public.bitacora_admin from anon,authenticated;grant all on public.bitacora_admin to service_role;
grant select on public.bitacora_admin to authenticated;
create policy ver on public.bitacora_admin for select to authenticated using((select privado.es_admin()) or (usuario=(select auth.uid()) and (select privado.activo())));
create function privado.anota(a uuid,u uuid,t text) returns void language sql security definer set search_path='' as
 $$insert into public.bitacora_admin(admin,admin_nombre,usuario,usuario_nombre,accion) values(a,coalesce((select nombre from public.perfiles where id=a),''),u,coalesce((select nombre from public.perfiles where id=u),''),left(t,300))$$;
create function privado.perfil_anota() returns trigger language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();
begin
 if new.admin<>old.admin then perform privado.anota(a,new.id,case when new.admin then 'Le dio permiso de administrador' else 'Le quitó el permiso de administrador' end);end if;
 if new.activo<>old.activo then perform privado.anota(a,new.id,case when not new.activo then 'Suspendió la cuenta' when old.aprobado is null then 'Aceptó la solicitud' else 'Reactivó la cuenta' end);end if;
 if new.vence is distinct from old.vence and old.aprobado is not null then perform privado.anota(a,new.id,'Cambió el vencimiento a '||coalesce(to_char(new.vence,'DD/MM/YYYY'),'sin fecha'));end if;return null;
end$$;
create trigger perfil_anota after update on public.perfiles for each row execute function privado.perfil_anota();
create function privado.config_anota() returns trigger language plpgsql security definer set search_path='' as $$
begin if new is distinct from old then perform privado.anota(auth.uid(),null,'Cambió precio y cobro'||case when new.cuentas<>old.cuentas then ', con cuentas bancarias nuevas' else '' end);end if;return null;end$$;
create trigger config_anota after update on public.config for each row execute function privado.config_anota();
create function public.anota_admin(p_admin uuid,p_usuario uuid,p_accion text) returns void language sql security definer set search_path='' as $$select privado.anota(p_admin,p_usuario,p_accion)$$;
revoke execute on function public.anota_admin(uuid,uuid,text) from public,anon,authenticated;grant execute on function public.anota_admin(uuid,uuid,text) to service_role;

-- Freno a solicitudes falsas: intentos por conexión, sin guardar la dirección
create table privado.intentos(quien text not null,creado timestamptz not null default now());create index on privado.intentos(quien,creado);
create function public.frena(p_quien text) returns text language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(7102);delete from privado.intentos where creado<now()-interval '1 day';
 if (select count(*) from privado.intentos where quien=p_quien and creado>now()-interval '1 hour')>=5 or (select count(*) from privado.intentos where quien=p_quien)>=12 then return 'uno';end if;
 if (select count(*) from privado.intentos where creado>now()-interval '1 hour')>=60 then return 'todos';end if;
 insert into privado.intentos(quien) values(p_quien);return 'pasa';
end$$;
revoke execute on function public.frena(text) from public,anon,authenticated;grant execute on function public.frena(text) to service_role;
-- Un solo aviso de solicitud cada 10 minutos
create or replace function privado.perfil_avisa() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='INSERT' then if (select count(*) from public.perfiles where aprobado is null and creado>now()-interval '10 minutes')<=1 then perform privado.avisar('solicitud',new.id);end if;elsif old.aprobado is null and new.aprobado is not null then perform privado.avisar('aprobada',new.id);end if;return null;end$$;

create or replace function public.mi_estado() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.perfiles;c public.config;r jsonb;
begin
 select * into p from public.perfiles where id=auth.uid();if p.id is null then return null;end if;
 if not privado.confirmada() then return jsonb_build_object('id',p.id,'activo',p.activo,'aprobado',p.aprobado is not null,'nombre',p.nombre,'falta_codigo',true);end if;
 select * into c from public.config;
 r:=jsonb_build_object('id',p.id,'nombre',p.nombre,'correo',p.correo,'activo',p.activo,'admin',p.admin and p.activo,'aprobado',p.aprobado is not null,'llave',(select v from public.secretos where k='vapid_publica'));
 if p.activo then r:=r||jsonb_build_object('prueba',p.prueba,'vence',p.vence,'limite',privado.limite(p.id)::text,'precio',c.precio,'gracia',c.gracia,'cuentas',c.cuentas,'whatsapp',c.whatsapp,'invitaciones',public.mis_invitaciones(),
  'clave_admin',(select max(creado) from public.bitacora_admin where usuario=p.id and accion='Puso una contraseña nueva' and creado>now()-interval '30 days'),
  'pagos',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,meses,monto,estado,nota,creado,hasta from public.pagos where usuario=p.id order by creado desc limit 12)x),'[]'));end if;
 if p.activo and p.admin then r:=r||jsonb_build_object('dias_prueba',c.dias_prueba,'solicitudes',(select count(*) from public.perfiles where aprobado is null),'comprobantes',(select count(*) from public.pagos where estado='pendiente'),'doble',exists(select 1 from auth.mfa_factors where user_id=p.id and status::text='verified'));end if;
 return r;
end$$;
-- Registrar un teléfono para avisos también pide la sesión confirmada
create or replace function public.suscribir(p_endpoint text,p_p256dh text,p_auth text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not privado.confirmada() or not exists(select 1 from public.perfiles where id=auth.uid()) then raise exception 'sin permiso' using errcode='42501';end if;
 if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then raise exception 'servicio de avisos desconocido' using errcode='22023';end if;
 delete from public.push_subs where usuario=auth.uid() and endpoint not in(select endpoint from public.push_subs where usuario=auth.uid() order by creado desc limit 9);
 insert into public.push_subs(endpoint,usuario,p256dh,auth) values(p_endpoint,auth.uid(),p_p256dh,p_auth) on conflict(endpoint) do update set usuario=excluded.usuario,p256dh=excluded.p256dh,auth=excluded.auth,creado=now();
end$$;
drop policy ver on public.compartidos;create policy ver on public.compartidos for select to authenticated using((select privado.activo()) and (usuario=(select auth.uid()) or dueno=(select auth.uid())));
revoke execute on all functions in schema privado from public;
grant execute on function privado.confirmada(),privado.cabe_foto(text),privado.cabe_comprobante() to authenticated;
revoke execute on function public.historial(uuid),public.recuperar(bigint),public.eliminados(),public.recuperar_caso(uuid),public.mis_invitaciones(),public.responder(uuid,boolean) from public,anon;
grant execute on function public.historial(uuid),public.recuperar(bigint),public.eliminados(),public.recuperar_caso(uuid),public.mis_invitaciones(),public.responder(uuid,boolean) to authenticated;
