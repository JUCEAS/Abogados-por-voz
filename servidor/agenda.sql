-- Abogados por voz 1.2: avisos de la agenda
create table public.avisos_log(id uuid primary key default gen_random_uuid(),usuario uuid not null references public.perfiles(id) on delete cascade,clase text not null,fecha date not null,enterado boolean not null default false,creado timestamptz not null default now(),unique(usuario,clase,fecha));
alter table public.avisos_log enable row level security;
revoke all on public.avisos_log from anon,authenticated;grant all on public.avisos_log to service_role;
-- Lo pendiente de cada abogado con avisos activados: solo tipo, fecha, hora e importancia. Sin nombres ni textos
create function public.agenda_pendientes() returns table(usuario uuid,n text,m text,ev jsonb) language sql stable security definer set search_path='' as $$
 with u as(select distinct s.usuario id from public.push_subs s join public.perfiles p on p.id=s.usuario and p.activo),
 e as(
  select u.id,x.e from u join public.docs d on d.tipo='caso' and not d.borrado and coalesce(d.datos->>'eta','')<>'Cerrado' and (d.dueno=u.id or d.caso in(select c.caso from public.compartidos c where c.usuario=u.id))
   cross join lateral jsonb_array_elements(case when jsonb_typeof(d.datos->'ev')='array' then d.datos->'ev' else '[]' end) x(e)
  union all
  select u.id,x.e from u join public.docs d on d.clave='ajustes:'||u.id cross join lateral jsonb_array_elements(case when jsonb_typeof(d.datos->'pen')='array' then d.datos->'pen' else '[]' end) x(e))
 select u.id,a.datos->'avi'->>'n',a.datos->'avi'->>'m',coalesce((select jsonb_agg(jsonb_build_object('t',e.e->>'tipo','f',e.e->>'f','h',coalesce(e.e->>'h',''),'i',coalesce(e.e->>'imp','0') in('1','true'))) from e where e.id=u.id and jsonb_typeof(e.e)='object' and coalesce(e.e->>'ok','0') not in('1','true') and e.e->>'f' between (privado.hoy()-7)::text and (privado.hoy()+3)::text),'[]')
 from u left join public.docs a on a.clave='ajustes:'||u.id$$;
revoke execute on function public.agenda_pendientes() from public,anon,authenticated;grant execute on function public.agenda_pendientes() to service_role;
