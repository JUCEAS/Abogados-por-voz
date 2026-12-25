-- Abogados por voz 1.1: solicitudes, membresía mensual, comprobantes y avisos al teléfono
alter table public.perfiles add whatsapp text check(whatsapp ~ '^[0-9]{8,15}$'),add colegiado text check(length(colegiado)<=30),add aprobado timestamptz,add vence date,add prueba boolean not null default false;
update public.perfiles set aprobado=now() where activo;

create table public.config(id int primary key default 1 check(id=1),precio numeric(10,2) not null default 500 check(precio between 1 and 100000),dias_prueba int not null default 15 check(dias_prueba between 0 and 365),gracia int not null default 3 check(gracia between 0 and 60),cuentas text not null default '' check(length(cuentas)<=1500),whatsapp text not null default '' check(whatsapp ~ '^[0-9]{0,15}$'));
insert into public.config(id) values(1);
create table public.secretos(k text primary key,v text not null);
insert into public.secretos values('avisos',replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''));

create table public.pagos(
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null references public.perfiles(id) on delete cascade,
 meses int not null check(meses between 1 and 12),
 monto numeric(10,2) not null,
 archivo text,
 estado text not null default 'pendiente' check(estado in('pendiente','aprobado','rechazado')),
 nota text not null default '' check(length(nota)<=300),
 creado timestamptz not null default now(),revisado timestamptz,hasta date);
create unique index pagos_uno_pendiente on public.pagos(usuario) where estado='pendiente';
create index pagos_usuario on public.pagos(usuario,creado);
create table public.push_subs(endpoint text primary key check(length(endpoint)<1000),usuario uuid not null references public.perfiles(id) on delete cascade,p256dh text not null check(length(p256dh)<200),auth text not null check(length(auth)<100),creado timestamptz not null default now());
create index push_subs_usuario on public.push_subs(usuario);

create function privado.hoy() returns date language sql stable set search_path='' as $$select (now() at time zone 'America/Tegucigalpa')::date$$;
-- Último día en que puede trabajar: vencimiento más gracia, o unos días más mientras se revisa su comprobante
create function privado.limite(u uuid) returns date language sql stable security definer set search_path='' as $$
 select case when p.admin or p.vence is null then 'infinity'::date else greatest(p.vence+c.gracia,(select (g.creado at time zone 'America/Tegucigalpa')::date+c.gracia from public.pagos g where g.usuario=u and g.estado='pendiente' and not exists(select 1 from public.pagos z where z.usuario=u and z.estado='rechazado' and (z.creado at time zone 'America/Tegucigalpa')::date>=p.vence-10))) end
 from public.perfiles p,public.config c where p.id=u$$;
create function privado.escribe() returns boolean language sql stable security definer set search_path='' as $$select privado.activo() and privado.hoy()<=privado.limite((select auth.uid()))$$;

-- Vencida la membresía se puede ver todo, pero no cambiar
drop policy crear on public.docs;drop policy cambiar on public.docs;drop policy fotos_subir on storage.objects;drop policy fotos_cambiar on storage.objects;drop policy fotos_quitar on storage.objects;
create policy crear on public.docs for insert to authenticated with check((select privado.escribe()) and case tipo when 'foto' then privado.puede(caso) and dueno=privado.dueno_de(caso) when 'dinero' then dueno=(select auth.uid()) and dueno=privado.dueno_de(caso) else dueno=(select auth.uid()) end);
create policy cambiar on public.docs for update to authenticated using((select privado.escribe()) and (dueno=(select auth.uid()) or (tipo in('caso','foto') and caso in(select c.caso from public.compartidos c where c.usuario=(select auth.uid()))))) with check((select privado.escribe()));
create policy fotos_subir on storage.objects for insert to authenticated with check(bucket_id='fotos' and (select privado.escribe()) and privado.puede_carpeta((storage.foldername(name))[1]));
create policy fotos_cambiar on storage.objects for update to authenticated using(bucket_id='fotos' and (select privado.escribe()) and privado.puede_carpeta((storage.foldername(name))[1])) with check(bucket_id='fotos' and (select privado.escribe()) and privado.puede_carpeta((storage.foldername(name))[1]));
create policy fotos_quitar on storage.objects for delete to authenticated using(bucket_id='fotos' and (select privado.escribe()) and privado.puede_carpeta((storage.foldername(name))[1]));
create or replace function public.compartir(p_caso uuid,p_correo text) returns boolean language plpgsql security definer set search_path='' as $$
declare u public.perfiles;yo public.perfiles;
begin
 select * into yo from public.perfiles where id=auth.uid() and activo;
 if yo.id is null or not privado.escribe() or privado.dueno_de(p_caso) is distinct from yo.id then raise exception 'sin permiso' using errcode='42501'; end if;
 select * into u from public.perfiles where correo=lower(btrim(p_correo)) and activo and id<>yo.id;
 if u.id is null then return false; end if;
 insert into public.compartidos(caso,usuario,dueno,nombre,correo,dueno_nombre) values(p_caso,u.id,yo.id,u.nombre,u.correo,yo.nombre) on conflict do nothing;
 return true;
end$$;

-- Comprobantes: carpeta de cada abogado; solo él y el administrador los ven
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('comprobantes','comprobantes',false,4194304,array['image/jpeg']) on conflict do nothing;
create policy comp_ver on storage.objects for select to authenticated using(bucket_id='comprobantes' and ((select privado.es_admin()) or ((select privado.activo()) and (storage.foldername(name))[1]=(select auth.uid())::text)));
create policy comp_subir on storage.objects for insert to authenticated with check(bucket_id='comprobantes' and (select privado.activo()) and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Avisos: la base llama a la función «avisos», que manda la notificación
create function privado.avisar(t text,i uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform net.http_post(url:='https://bfgturxnyeqmieaefykg.supabase.co/functions/v1/avisos',body:=jsonb_build_object('tipo',t,'id',i),headers:=jsonb_build_object('Content-Type','application/json','x-secreto',(select v from public.secretos where k='avisos')),timeout_milliseconds:=20000);
exception when others then raise warning 'aviso no enviado';end$$;

-- La primera aprobación empieza la prueba gratis
create function privado.al_aprobar() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.activo and old.aprobado is null then new.aprobado:=now();new.prueba:=true;new.vence:=privado.hoy()+(select dias_prueba from public.config);end if;return new;end$$;
create trigger al_aprobar before update on public.perfiles for each row execute function privado.al_aprobar();
create function privado.perfil_avisa() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='INSERT' then perform privado.avisar('solicitud',new.id);elsif old.aprobado is null and new.aprobado is not null then perform privado.avisar('aprobada',new.id);end if;return null;end$$;
create trigger perfil_avisa after insert or update on public.perfiles for each row execute function privado.perfil_avisa();
create function privado.pago_avisa() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='INSERT' then if new.estado='pendiente' then perform privado.avisar('pago',new.id);end if;elsif new.estado<>old.estado then perform privado.avisar('revisado',new.id);end if;return null;end$$;
create trigger pago_avisa after insert or update on public.pagos for each row execute function privado.pago_avisa();

create function public.mi_estado() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.perfiles;c public.config;r jsonb;
begin
 select * into p from public.perfiles where id=auth.uid();if p.id is null then return null;end if;
 select * into c from public.config;
 r:=jsonb_build_object('id',p.id,'nombre',p.nombre,'correo',p.correo,'activo',p.activo,'admin',p.admin and p.activo,'aprobado',p.aprobado is not null,'llave',(select v from public.secretos where k='vapid_publica'));
 if p.activo then r:=r||jsonb_build_object('prueba',p.prueba,'vence',p.vence,'limite',privado.limite(p.id)::text,'precio',c.precio,'gracia',c.gracia,'cuentas',c.cuentas,'whatsapp',c.whatsapp,
  'pagos',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,meses,monto,estado,nota,creado,hasta from public.pagos where usuario=p.id order by creado desc limit 12)x),'[]'));end if;
 if p.activo and p.admin then r:=r||jsonb_build_object('dias_prueba',c.dias_prueba,'solicitudes',(select count(*) from public.perfiles where aprobado is null),'comprobantes',(select count(*) from public.pagos where estado='pendiente'));end if;
 return r;
end$$;
create function public.pagar(p_meses int,p_archivo text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;u uuid:=auth.uid();
begin
 if not privado.activo() or p_archivo is null or p_archivo !~ ('^'||u||'/[\w-]+\.jpg$') then raise exception 'sin permiso' using errcode='42501';end if;
 if not exists(select 1 from storage.objects where bucket_id='comprobantes' and name=p_archivo) then raise exception 'falta la foto' using errcode='22023';end if;
 insert into public.pagos(usuario,meses,monto,archivo) select u,p_meses,precio*p_meses,p_archivo from public.config returning id into i;return i;
end$$;
create function privado.suma_meses(u uuid,m int) returns date language sql stable security definer set search_path='' as
 $$select ((case when vence is null or vence+(select gracia from public.config)<privado.hoy() then privado.hoy() else vence end)+make_interval(months=>m))::date from public.perfiles where id=u$$;
create function public.revisar_pago(p_id uuid,p_ok boolean,p_nota text default '') returns date language plpgsql security definer set search_path='' as $$
declare g public.pagos;h date;
begin
 if not privado.es_admin() then raise exception 'sin permiso' using errcode='42501';end if;
 select * into g from public.pagos where id=p_id and estado='pendiente' for update;if g.id is null then raise exception 'ya revisado' using errcode='22023';end if;
 if p_ok then h:=privado.suma_meses(g.usuario,g.meses);update public.perfiles set vence=h,prueba=false where id=g.usuario;end if;
 update public.pagos set estado=case when p_ok then 'aprobado' else 'rechazado' end,revisado=now(),hasta=h,nota=left(coalesce(p_nota,''),300) where id=p_id;return h;
end$$;
create function public.registrar_pago(p_usuario uuid,p_meses int,p_nota text default '') returns date language plpgsql security definer set search_path='' as $$
declare h date;
begin
 if not privado.es_admin() then raise exception 'sin permiso' using errcode='42501';end if;
 if exists(select 1 from public.pagos where usuario=p_usuario and estado='pendiente') then raise exception 'tiene un comprobante por revisar' using errcode='22023';end if;
 perform 1 from public.perfiles where id=p_usuario and aprobado is not null for update;if not found then raise exception 'sin cuenta' using errcode='22023';end if;
 h:=privado.suma_meses(p_usuario,p_meses);update public.perfiles set vence=h,prueba=false where id=p_usuario;
 insert into public.pagos(usuario,meses,monto,estado,revisado,hasta,nota) select p_usuario,p_meses,precio*p_meses,'aprobado',now(),h,left(coalesce(p_nota,''),300) from public.config;return h;
end$$;
create function public.suscribir(p_endpoint text,p_p256dh text,p_auth text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.perfiles where id=auth.uid()) then raise exception 'sin permiso' using errcode='42501';end if;
 if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then raise exception 'servicio de avisos desconocido' using errcode='22023';end if;
 delete from public.push_subs where usuario=auth.uid() and endpoint not in(select endpoint from public.push_subs where usuario=auth.uid() order by creado desc limit 9);
 insert into public.push_subs(endpoint,usuario,p256dh,auth) values(p_endpoint,auth.uid(),p_p256dh,p_auth) on conflict(endpoint) do update set usuario=excluded.usuario,p256dh=excluded.p256dh,auth=excluded.auth,creado=now();
end$$;

alter table public.config enable row level security;alter table public.secretos enable row level security;alter table public.pagos enable row level security;alter table public.push_subs enable row level security;
revoke all on public.config,public.secretos,public.pagos,public.push_subs from anon,authenticated;
grant all on public.config,public.secretos,public.pagos,public.push_subs to service_role;
grant select,update(precio,dias_prueba,gracia,cuentas,whatsapp) on public.config to authenticated;
grant select on public.pagos to authenticated;grant select,delete on public.push_subs to authenticated;grant update(vence) on public.perfiles to authenticated;
create policy ver on public.config for select to authenticated using((select privado.es_admin()));
create policy cambiar on public.config for update to authenticated using((select privado.es_admin())) with check((select privado.es_admin()));
create policy ver on public.pagos for select to authenticated using(usuario=(select auth.uid()) or (select privado.es_admin()));
create policy ver on public.push_subs for select to authenticated using(usuario=(select auth.uid()));
create policy quitar on public.push_subs for delete to authenticated using(usuario=(select auth.uid()));
revoke execute on all functions in schema privado from public;
grant execute on function privado.escribe() to authenticated;
revoke execute on function public.mi_estado(),public.pagar(int,text),public.revisar_pago(uuid,boolean,text),public.registrar_pago(uuid,int,text),public.suscribir(text,text,text) from public,anon;
grant execute on function public.mi_estado(),public.pagar(int,text),public.revisar_pago(uuid,boolean,text),public.registrar_pago(uuid,int,text),public.suscribir(text,text,text) to authenticated;
