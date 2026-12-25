-- Abogados por voz 1.0: cuentas, documentos sincronizados y casos compartidos
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create table public.perfiles(
 id uuid primary key references auth.users(id) on delete cascade,
 nombre text not null check(length(btrim(nombre)) between 1 and 80),
 correo text not null unique check(correo=lower(correo)),
 activo boolean not null default false,
 admin boolean not null default false,
 creado timestamptz not null default now());

create sequence privado.version;
create table public.docs(
 clave text primary key,
 tipo text not null check(tipo in('caso','dinero','foto','ajustes')),
 caso uuid,
 dueno uuid not null references public.perfiles(id) on delete cascade,
 autor uuid,
 datos jsonb not null default '{}' check(jsonb_typeof(datos)='object' and length(datos::text)<400000),
 borrado boolean not null default false,
 v bigint not null default 0,
 cambiado timestamptz not null default now(),
 constraint clave_valida check(case tipo when 'ajustes' then caso is null and clave='ajustes:'||dueno
  when 'foto' then caso is not null and clave ~ '^foto:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  else caso is not null and clave=tipo||':'||caso end));
create index docs_caso on public.docs(caso);
create index docs_dueno_v on public.docs(dueno,v);

create table public.compartidos(
 caso uuid not null,
 usuario uuid not null references public.perfiles(id) on delete cascade,
 dueno uuid not null references public.perfiles(id) on delete cascade,
 nombre text not null, correo text not null, dueno_nombre text not null,
 creado timestamptz not null default now(),
 primary key(caso,usuario));
create index compartidos_usuario on public.compartidos(usuario);
create index compartidos_dueno on public.compartidos(dueno);

create function privado.activo() returns boolean language sql stable security definer set search_path='' as
 $$select exists(select 1 from public.perfiles where id=(select auth.uid()) and activo)$$;
create function privado.es_admin() returns boolean language sql stable security definer set search_path='' as
 $$select exists(select 1 from public.perfiles where id=(select auth.uid()) and activo and admin)$$;
create function privado.dueno_de(p uuid) returns uuid language sql stable security definer set search_path='' as
 $$select dueno from public.docs where clave='caso:'||p$$;
create function privado.puede(p uuid) returns boolean language sql stable security definer set search_path='' as
 $$select privado.activo() and (exists(select 1 from public.docs where clave='caso:'||p and dueno=(select auth.uid())) or exists(select 1 from public.compartidos where caso=p and usuario=(select auth.uid())))$$;
create function privado.puede_carpeta(p text) returns boolean language sql stable security definer set search_path='' as
 $$select case when p ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then privado.puede(p::uuid) else false end$$;

-- El candado hace que las versiones salgan en orden: quien consulta «lo nuevo» no se salta nada
create function privado.sella() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(7101);
 if tg_op='UPDATE' then
  if new.clave<>old.clave or new.tipo<>old.tipo or new.caso is distinct from old.caso or new.dueno<>old.dueno then raise exception 'dato fijo'; end if;
  if old.tipo='caso' and new.borrado<>old.borrado and auth.uid() is distinct from old.dueno then raise exception 'solo el dueño puede eliminar el caso' using errcode='42501'; end if;
 end if;
 new.v:=nextval('privado.version');new.autor:=auth.uid();new.cambiado:=now();return new;
end$$;
create trigger sella before insert or update on public.docs for each row execute function privado.sella();

-- Al compartir o quitar, el caso y sus fotos cuentan como novedad
create function privado.avisa() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.docs set cambiado=now() where caso=coalesce(new.caso,old.caso) and tipo in('caso','foto');return null;end$$;
create trigger avisa after insert or delete on public.compartidos for each row execute function privado.avisa();

create function public.compartir(p_caso uuid,p_correo text) returns boolean language plpgsql security definer set search_path='' as $$
declare u public.perfiles;yo public.perfiles;
begin
 select * into yo from public.perfiles where id=auth.uid() and activo;
 if yo.id is null or privado.dueno_de(p_caso) is distinct from yo.id then raise exception 'sin permiso' using errcode='42501'; end if;
 select * into u from public.perfiles where correo=lower(btrim(p_correo)) and activo and id<>yo.id;
 if u.id is null then return false; end if;
 insert into public.compartidos(caso,usuario,dueno,nombre,correo,dueno_nombre) values(p_caso,u.id,yo.id,u.nombre,u.correo,yo.nombre) on conflict do nothing;
 return true;
end$$;

revoke execute on all functions in schema privado from public;
grant execute on function privado.activo(),privado.es_admin(),privado.dueno_de(uuid),privado.puede(uuid),privado.puede_carpeta(text) to authenticated;
revoke execute on function public.compartir(uuid,text) from public,anon;
grant execute on function public.compartir(uuid,text) to authenticated;

alter table public.perfiles enable row level security;
alter table public.docs enable row level security;
alter table public.compartidos enable row level security;
revoke all on public.perfiles,public.docs,public.compartidos from anon,authenticated;
grant select on public.perfiles to authenticated;
grant update(activo) on public.perfiles to authenticated;
grant select on public.docs to authenticated;
grant insert(clave,tipo,caso,dueno,datos,borrado) on public.docs to authenticated;
grant update(datos,borrado) on public.docs to authenticated;
grant select,delete on public.compartidos to authenticated;
grant all on public.perfiles,public.docs,public.compartidos to service_role;

create policy ver on public.perfiles for select to authenticated using(id=(select auth.uid()) or (select privado.es_admin()));
create policy activar on public.perfiles for update to authenticated using((select privado.es_admin()) and id<>(select auth.uid())) with check((select privado.es_admin()) and id<>(select auth.uid()));
create policy ver on public.docs for select to authenticated using((select privado.activo()) and (dueno=(select auth.uid()) or (tipo in('caso','foto') and caso in(select c.caso from public.compartidos c where c.usuario=(select auth.uid())))));
create policy crear on public.docs for insert to authenticated with check((select privado.activo()) and case tipo when 'foto' then privado.puede(caso) and dueno=privado.dueno_de(caso) when 'dinero' then dueno=(select auth.uid()) and dueno=privado.dueno_de(caso) else dueno=(select auth.uid()) end);
create policy cambiar on public.docs for update to authenticated using((select privado.activo()) and (dueno=(select auth.uid()) or (tipo in('caso','foto') and caso in(select c.caso from public.compartidos c where c.usuario=(select auth.uid()))))) with check((select privado.activo()));
create policy ver on public.compartidos for select to authenticated using(usuario=(select auth.uid()) or dueno=(select auth.uid()));
create policy quitar on public.compartidos for delete to authenticated using((select privado.activo()) and (dueno=(select auth.uid()) or usuario=(select auth.uid())));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('fotos','fotos',false,4194304,array['image/jpeg']) on conflict do nothing;
create policy fotos_ver on storage.objects for select to authenticated using(bucket_id='fotos' and privado.puede_carpeta((storage.foldername(name))[1]));
create policy fotos_subir on storage.objects for insert to authenticated with check(bucket_id='fotos' and privado.puede_carpeta((storage.foldername(name))[1]));
create policy fotos_cambiar on storage.objects for update to authenticated using(bucket_id='fotos' and privado.puede_carpeta((storage.foldername(name))[1])) with check(bucket_id='fotos' and privado.puede_carpeta((storage.foldername(name))[1]));
create policy fotos_quitar on storage.objects for delete to authenticated using(bucket_id='fotos' and privado.puede_carpeta((storage.foldername(name))[1]));
