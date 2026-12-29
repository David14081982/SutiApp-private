-- H-SUTIFINANZAS-VER-COMO · «Ver Requisiciones como» (plan aprobado por el propietario el 2026-12-29).
--  · Sólo la cuenta del propietario, reconocida por su correo (nunca por el nombre), puede ver y operar la sección de
--    Requisiciones como otra persona dada de alta. El correo no va en el código: se guarda en la base al publicar
--    (view_as_settings). Cualquier otra cuenta que lo intente recibe SF_VIEW_AS_DENIED y nada cambia.
--  · Con una requisición real actúa de verdad en nombre de esa persona: sus permisos, su firma guardada, los avisos a
--    las personas reales y la copia al libro. El historial guarda que lo hizo la cuenta del propietario (ya lo hace:
--    events.actor_auth_user_id) y ahora también que fue desde «Ver como» (view_as_actions).
--  · «Es de prueba» (sólo en «Ver como», al crear el borrador): folio PRUEBA-AAAA-N; sólo el propietario la ve; no va al
--    libro ni a las partidas sugeridas (ya excluían is_test); sus avisos sólo le llegan a él.
--  · Firma obligatoria la primera vez: quien aún no tiene firma guardada, la guarda al firmar; cambiarla sigue igual.
--  · No cambia permisos de nadie ni toca SutiApp. El Admin sigue con la cuenta real (admin_member usa real_member).
--  · Las 7 funciones que cambian se guardan antes como copia exacta (command_avisos, me_control, can_see_base,
--    state_seguimiento, notify_base, signature_for_base, enabled_base) y las nuevas sólo agregan lo de arriba alrededor.
-- Requiere la etapa 6 del rediseño (20261228000700). Vuelta atrás: supabase/recovery/20261229000100_sutifinanzas_ver_como.sql.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regclass('sutifinanzas_private.view_as_settings') is not null or to_regprocedure('sutifinanzas_private.command_avisos(text,jsonb)') is not null then
  raise exception 'SF_VIEW_AS_ALREADY_APPLIED';
 end if;
 if to_regprocedure('sutifinanzas_private.command_seguimiento(text,jsonb)') is null or to_regprocedure('sutifinanzas_private.real_member()') is null then
  raise exception 'SF_VIEW_AS_AVISOS_NOT_APPLIED';
 end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'cd8da78e353de59fa36e605ef61c3337'
  or md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure))<>'40498aa13d337676b40256946c4fbfa4'
  or md5(pg_get_functiondef('sutifinanzas_private.can_see(uuid,uuid)'::regprocedure))<>'61720eadc0889547be08e0eec6ef5f33'
  or md5(pg_get_functiondef('sutifinanzas_private.state(uuid)'::regprocedure))<>'c730e5d344d962e5d6b3d25d92ff91d2'
  or md5(pg_get_functiondef('sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)'::regprocedure))<>'5c048246c19e09f91b796a7b3f8359be'
  or md5(pg_get_functiondef('sutifinanzas_private.signature_for(uuid,jsonb)'::regprocedure))<>'863d585bfeae7652f0fdd7ebb9693ed1'
  or md5(pg_get_functiondef('sutifinanzas_private.enabled()'::regprocedure))<>'1fb7a6295617614a3e60c180dcf813c5' then
  raise exception 'SF_VIEW_AS_BASELINE_CHANGED';
 end if;
end $guard$;

-- Copias exactas de lo instalado (sólo cambia el nombre). La vuelta atrás las regresa tal cual.
do $copy$ declare x record;src text;pre text;
begin
 for x in select * from (values
  ('public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_avisos('),
  ('sutifinanzas_private.me()','sutifinanzas_private.me(','sutifinanzas_private.me_control('),
  ('sutifinanzas_private.can_see(uuid,uuid)','sutifinanzas_private.can_see(','sutifinanzas_private.can_see_base('),
  ('sutifinanzas_private.state(uuid)','sutifinanzas_private.state(','sutifinanzas_private.state_seguimiento('),
  ('sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)','sutifinanzas_private.notify(','sutifinanzas_private.notify_base('),
  ('sutifinanzas_private.signature_for(uuid,jsonb)','sutifinanzas_private.signature_for(','sutifinanzas_private.signature_for_base('),
  ('sutifinanzas_private.enabled()','sutifinanzas_private.enabled(','sutifinanzas_private.enabled_base(')) v(f,o,n)
 loop
  src:=pg_get_functiondef(x.f::regprocedure);pre:='CREATE OR REPLACE FUNCTION '||x.o;
  if left(src,length(pre))<>pre then raise exception 'SF_VIEW_AS_COPY_FAILED:%',x.f;end if;
  execute 'CREATE FUNCTION '||x.n||substr(src,length(pre)+1);
 end loop;
end $copy$;
revoke all on function sutifinanzas_private.command_avisos(text,jsonb),sutifinanzas_private.me_control(),
 sutifinanzas_private.can_see_base(uuid,uuid),sutifinanzas_private.state_seguimiento(uuid),
 sutifinanzas_private.notify_base(text,uuid,uuid,uuid[],jsonb,uuid),sutifinanzas_private.signature_for_base(uuid,jsonb),
 sutifinanzas_private.enabled_base() from public,anon,authenticated;

-- Quién puede usar «Ver como» y los botones de acceso directo (correos y, si se quiere, el texto de cada botón; los
-- llena la publicación, no el código). Sin texto, el botón lleva el nombre de la ficha de esa persona.
create table sutifinanzas_private.view_as_settings(
 singleton boolean primary key default true check(singleton),
 owner_email text check(owner_email is null or (owner_email=lower(btrim(owner_email)) and owner_email like '%_@_%')),
 shortcut_emails text[] not null default '{}' check(cardinality(shortcut_emails)<=4),
 shortcut_labels text[] not null default '{}' check(cardinality(shortcut_labels)<=4),
 updated_at timestamptz not null default now());
insert into sutifinanzas_private.view_as_settings(singleton) values(true);
-- El modo activo de cada sesión (se quita al salir; otra sesión no lo hereda).
create table sutifinanzas_private.view_as_sessions(
 auth_user_id uuid not null references auth.users(id),
 session_id text not null check(length(session_id) between 1 and 200),
 target_member_id uuid not null references sutifinanzas_private.members(id),
 started_at timestamptz not null default now(),
 primary key(auth_user_id,session_id));
-- Requisiciones de prueba hechas desde «Ver como»: sólo el propietario las ve.
create table sutifinanzas_private.owner_tests(
 requisition_id uuid primary key references sutifinanzas_private.requisitions(id),
 auth_user_id uuid not null references auth.users(id),
 target_member_id uuid not null references sutifinanzas_private.members(id),
 created_at timestamptz not null default now());
-- Bitácora: entrar, salir y cada llamada que escribió en el historial desde «Ver como».
create table sutifinanzas_private.view_as_actions(
 id bigint generated always as identity primary key,
 auth_user_id uuid not null references auth.users(id),
 session_id text not null,
 target_member_id uuid references sutifinanzas_private.members(id),
 action text not null,
 requisition_id uuid references sutifinanzas_private.requisitions(id),
 is_test boolean not null default false,
 created_at timestamptz not null default now());
create index sutifinanzas_view_as_actions_at on sutifinanzas_private.view_as_actions(auth_user_id,created_at);
do $rls$ declare t text;
begin
 foreach t in array array['view_as_settings','view_as_sessions','owner_tests','view_as_actions'] loop
  execute format('alter table sutifinanzas_private.%I enable row level security',t);
  execute format('alter table sutifinanzas_private.%I force row level security',t);
  execute format('revoke all on sutifinanzas_private.%I from public,anon,authenticated',t);
 end loop;
end $rls$;

-- ¿La cuenta real de esta sesión es la del propietario? Por su correo, sin importar mayúsculas ni espacios.
create function sutifinanzas_private.view_as_owner() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select lower(btrim(u.email))=s.owner_email from auth.users u cross join sutifinanzas_private.view_as_settings s
  where u.id=auth.uid() and s.singleton and s.owner_email is not null),false);
$$;
-- La ficha del propietario en el módulo (a ella llegan los avisos de sus requisiciones de prueba).
create function sutifinanzas_private.view_as_owner_member() returns uuid language sql stable security definer set search_path='' as $$
 select m.id from sutifinanzas_private.view_as_settings s join auth.users u on lower(btrim(u.email))=s.owner_email
  join public.affiliates a on a.auth_user_id=u.id and not a.is_archived
  join sutifinanzas_private.members m on m.affiliate_id=a.id and m.active
 where s.singleton order by m.id limit 1;
$$;
create function sutifinanzas_private.view_as_session() returns text language sql stable security definer set search_path='' as $$
 select nullif(btrim(coalesce(auth.jwt()->>'session_id','')),'');
$$;
-- La persona como la que se ve, sólo si el modo está activo en esta sesión, la cuenta es la del propietario, no hay
-- Tomar control y la persona sigue dada de alta y activa.
create function sutifinanzas_private.view_as_target() returns uuid language sql stable security definer set search_path='' as $$
 select v.target_member_id from sutifinanzas_private.view_as_sessions v
  join sutifinanzas_private.members m on m.id=v.target_member_id and m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id)
 where v.auth_user_id=auth.uid() and v.session_id=sutifinanzas_private.view_as_session()
  and sutifinanzas_private.view_as_owner()
  and not exists(select 1 from admin_support_private.context())
  and m.id is distinct from sutifinanzas_private.real_member();
$$;
create function sutifinanzas_private.owner_test(p_req uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from sutifinanzas_private.owner_tests t where t.requisition_id=p_req);
$$;

-- La persona efectiva: con «Ver como» activo, la elegida; si no, igual que hoy (Tomar control o la propia).
create or replace function sutifinanzas_private.me() returns uuid language plpgsql stable security definer set search_path='' as $$
declare v uuid;
begin
 if auth.uid() is not null and exists(select 1 from sutifinanzas_private.view_as_sessions s where s.auth_user_id=auth.uid()) then
  v:=sutifinanzas_private.view_as_target();
  if v is not null then return v;end if;
 end if;
 return sutifinanzas_private.me_control();
end $$;

-- Una requisición de prueba del propietario no existe para nadie más.
create or replace function sutifinanzas_private.can_see(p_req uuid,p_member uuid) returns boolean language sql stable security definer set search_path='' as $$
 select sutifinanzas_private.can_see_base(p_req,p_member)
  and (not sutifinanzas_private.owner_test(p_req) or sutifinanzas_private.view_as_owner());
$$;
create or replace function sutifinanzas_private.state(p_id uuid) returns text language sql stable security definer set search_path='' as $$
 select case when sutifinanzas_private.owner_test(p_id) and not sutifinanzas_private.view_as_owner() then 'hidden'
  else sutifinanzas_private.state_seguimiento(p_id) end;
$$;

-- Avisos de una requisición de prueba del propietario: sólo a él, uno por aviso.
create or replace function sutifinanzas_private.notify(p_key text,p_req uuid,p_concept uuid,p_recipients uuid[],p_vars jsonb,p_actor uuid) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 if p_req is not null and sutifinanzas_private.owner_test(p_req) then
  o:=sutifinanzas_private.view_as_owner_member();
  perform sutifinanzas_private.notify_base(p_key,p_req,p_concept,
   case when o is not null and cardinality(coalesce(p_recipients,'{}'::uuid[]))>0 then array[o] else '{}'::uuid[] end,p_vars,p_actor);
  return;
 end if;
 perform sutifinanzas_private.notify_base(p_key,p_req,p_concept,p_recipients,p_vars,p_actor);
end $$;

-- Firma obligatoria la primera vez: si la persona aún no tiene firma guardada, la que dibuja queda guardada.
create or replace function sutifinanzas_private.signature_for(p_member uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if coalesce(p_data->>'signature','')<>'saved' and exists(select 1 from sutifinanzas_private.members x where x.id=p_member and x.signature_id is null) then
  return sutifinanzas_private.signature_for_base(p_member,coalesce(p_data,'{}'::jsonb)||'{"save_signature":true}'::jsonb);
 end if;
 return sutifinanzas_private.signature_for_base(p_member,p_data);
end $$;

-- Mientras el propietario envía una requisición de prueba, el módulo se lee apagado: así el envío usa el folio de
-- prueba de siempre. La marca la pone sólo la entrada y vive lo que dura esa llamada.
create or replace function sutifinanzas_private.enabled() returns boolean language sql stable security definer set search_path='' as $$
 select sutifinanzas_private.enabled_base()
  and not (coalesce(current_setting('sutifinanzas.owner_test',true),'')='on' and sutifinanzas_private.view_as_owner());
$$;

-- Lo que ve el propietario en Inicio: a quién está viendo y los accesos directos (nombre de cada persona).
create function sutifinanzas_private.view_as_info() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid;
begin
 if not sutifinanzas_private.view_as_owner() or exists(select 1 from admin_support_private.context())
  or sutifinanzas_private.real_member() is null or sutifinanzas_private.view_as_session() is null then return null;end if;
 t:=sutifinanzas_private.view_as_target();
 return jsonb_build_object(
  'target',case when t is null then null else jsonb_build_object('id',t,'name',sutifinanzas_private.member_name(t)) end,
  'shortcuts',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',coalesce(nullif(btrim(s.shortcut_labels[e.o::integer]),''),sutifinanzas_private.member_name(m.id))) order by e.o)
   from sutifinanzas_private.view_as_settings s cross join lateral unnest(s.shortcut_emails) with ordinality e(email,o)
   join auth.users u on lower(btrim(u.email))=e.email
   join public.affiliates a on a.auth_user_id=u.id and not a.is_archived
   join sutifinanzas_private.members m on m.affiliate_id=a.id and m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id)
   where s.singleton and m.id is distinct from sutifinanzas_private.real_member()),'[]'::jsonb));
end $$;

-- Entrar, salir y la lista de personas. Sólo el propietario, con sesión propia y sin Tomar control.
create function sutifinanzas_private.view_as_command(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);v_session text:=sutifinanzas_private.view_as_session();v_me uuid;v_target uuid;
begin
 v_me:=sutifinanzas_private.real_member();
 if auth.uid() is null or not sutifinanzas_private.view_as_owner() or exists(select 1 from admin_support_private.context())
  or v_session is null or v_me is null then
  raise exception 'SF_VIEW_AS_DENIED' using errcode='42501';
 end if;
 if p_action='VIEW_AS_PEOPLE' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',sutifinanzas_private.member_name(m.id),
    'full_name',(select nullif(btrim(a.full_name),'') from public.affiliates a where a.id=m.affiliate_id),
    'secretariat',(select s.name from sutifinanzas_private.secretariats s where s.id=m.secretariat_id))
    order by (select upper(btrim(a.full_name)) from public.affiliates a where a.id=m.affiliate_id),sutifinanzas_private.member_name(m.id),m.id)
   from sutifinanzas_private.members m where m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id) and m.id<>v_me),'[]'::jsonb);
 elsif p_action='VIEW_AS_START' then
  v_target:=sutifinanzas_private.uid(d,'member_id');
  if v_target=v_me or not exists(select 1 from sutifinanzas_private.members m where m.id=v_target and m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id)) then
   raise exception 'SF_NOT_FOUND' using errcode='P0002';
  end if;
  delete from sutifinanzas_private.view_as_sessions where auth_user_id=auth.uid() and session_id<>v_session;
  insert into sutifinanzas_private.view_as_sessions(auth_user_id,session_id,target_member_id) values(auth.uid(),v_session,v_target)
   on conflict(auth_user_id,session_id) do update set target_member_id=excluded.target_member_id,started_at=now();
  insert into sutifinanzas_private.view_as_actions(auth_user_id,session_id,target_member_id,action) values(auth.uid(),v_session,v_target,'VIEW_AS_START');
 elsif p_action='VIEW_AS_END' then
  delete from sutifinanzas_private.view_as_sessions where auth_user_id=auth.uid() and session_id=v_session returning target_member_id into v_target;
  if v_target is not null then
   insert into sutifinanzas_private.view_as_actions(auth_user_id,session_id,target_member_id,action) values(auth.uid(),v_session,v_target,'VIEW_AS_END');
  end if;
 else
  raise exception 'SF_ACTION_INVALID' using errcode='22023';
 end if;
 return public.sutifinanzas_command('HOME','{}'::jsonb);
end $$;

-- Para cualquier otra persona, lo que sale de la entrada sin las requisiciones de prueba del propietario: listas, «Te
-- falta hacer» y los números de Finanzas que no pasan por can_see/state (mismas condiciones que la base y la etapa 5).
create function sutifinanzas_private.view_as_hide(p_action text,p_result jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb:=p_result;m uuid;v_n integer;v_n2 integer;
begin
 if not exists(select 1 from sutifinanzas_private.owner_tests) then return r;end if;
 if p_action='LIST' and jsonb_typeof(r)='array' then
  return coalesce((select jsonb_agg(x.v order by x.o) from jsonb_array_elements(r) with ordinality x(v,o)
   where not exists(select 1 from sutifinanzas_private.owner_tests t
    where t.requisition_id::text=coalesce(x.v->>'requisition_id',x.v#>>'{requisition,id}',x.v->>'id'))),'[]'::jsonb);
 end if;
 if p_action<>'HOME' or jsonb_typeof(r)<>'object' then return r;end if;
 if jsonb_typeof(r->'todo')='array' then
  r:=jsonb_set(r,'{todo}',coalesce((select jsonb_agg(x.v order by x.o) from jsonb_array_elements(r->'todo') with ordinality x(v,o)
   where not exists(select 1 from sutifinanzas_private.owner_tests t where t.requisition_id::text=x.v->>'id')),'[]'::jsonb));
 end if;
 m:=sutifinanzas_private.me();
 if m is null or jsonb_typeof(r->'counts')<>'object' then return r;end if;
 if sutifinanzas_private.has(m,'review') then
  if r->'counts' ? 'to_classify' then
   select count(*) into v_n from sutifinanzas_private.requisitions q join sutifinanzas_private.owner_tests t on t.requisition_id=q.id
    where q.status='submitted' and q.followup_done_at is null and exists(select 1 from sutifinanzas_private.concepts k where k.requisition_id=q.id and k.status='approved');
   r:=jsonb_set(r,'{counts,to_classify}',to_jsonb(greatest(0,(r#>>'{counts,to_classify}')::integer-v_n)));
  end if;
  if r->'counts' ? 'refunds' or r->'counts' ? 'returns' then
   select count(*) filter(where l.kind='refund' and (l.pending>0 or l.waiting is not null)),count(*) filter(where l.kind='return' and l.pending>0) into v_n,v_n2
   from sutifinanzas_private.requisitions q join sutifinanzas_private.owner_tests t on t.requisition_id=q.id
    cross join lateral sutifinanzas_private.settle_lines(q.id) l where q.status='submitted';
   if r->'counts' ? 'refunds' then r:=jsonb_set(r,'{counts,refunds}',to_jsonb(greatest(0,(r#>>'{counts,refunds}')::integer-v_n)));end if;
   if r->'counts' ? 'returns' then r:=jsonb_set(r,'{counts,returns}',to_jsonb(greatest(0,(r#>>'{counts,returns}')::integer-v_n2)));end if;
  end if;
 end if;
 if sutifinanzas_private.has(m,'receipts') and r->'counts' ? 'receipts' then
  select count(*) into v_n from sutifinanzas_private.receipts k join sutifinanzas_private.requisitions q on q.id=k.requisition_id
   join sutifinanzas_private.owner_tests t on t.requisition_id=q.id join sutifinanzas_private.concepts c9 on c9.id=k.concept_id
   where k.status='in_review' and q.status='submitted' and c9.status='approved';
  r:=jsonb_set(r,'{counts,receipts}',to_jsonb(greatest(0,(r#>>'{counts,receipts}')::integer-v_n)));
 end if;
 return r;
end $$;

-- Historial: cada cambio hecho desde «Ver como» dice quién lo hizo de verdad y si fue de prueba (lo ven todos los que
-- ven la requisición).
create function sutifinanzas_private.view_as_annotate(p_result jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 select case when jsonb_typeof(p_result)<>'array' then p_result else coalesce((select jsonb_agg(
   case when a.id is null then x.v else x.v||jsonb_build_object('via',jsonb_build_object('name',
    (select sutifinanzas_private.member_name(mm.id) from public.affiliates af join sutifinanzas_private.members mm on mm.affiliate_id=af.id
     where af.auth_user_id=a.auth_user_id order by mm.active desc,mm.id limit 1),'test',a.is_test)) end order by x.o)
  from jsonb_array_elements(p_result) with ordinality x(v,o)
  left join sutifinanzas_private.events e on e.id::text=x.v->>'id'
  left join lateral (select va.id,va.auth_user_id,va.is_test from sutifinanzas_private.view_as_actions va
   where va.auth_user_id=e.actor_auth_user_id and va.created_at=e.created_at and va.action not like 'VIEW_AS_%' order by va.id limit 1) a on true),'[]'::jsonb) end;
$$;

-- Punto de entrada: igual que la etapa 6 y, alrededor, «Ver como», «Es de prueba» y lo que nadie más debe ver.
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);result jsonb;v_owner boolean:=false;v_target uuid;v_req uuid;v_mark boolean;v_info jsonb;
begin
 perform set_config('sutifinanzas.owner_test','',true);
 if p_action in('VIEW_AS_PEOPLE','VIEW_AS_START','VIEW_AS_END') then return sutifinanzas_private.view_as_command(p_action,d);end if;
 if auth.uid() is not null then v_owner:=sutifinanzas_private.view_as_owner();end if;
 if v_owner then v_target:=sutifinanzas_private.view_as_target();end if;

 -- «Es de prueba» sólo existe en «Ver como» y al guardar un borrador; para cualquier otra llamada no se toma en cuenta.
 if d ? 'is_test' then
  if v_target is not null and p_action='SAVE_DRAFT' and jsonb_typeof(d->'is_test')='boolean' then v_mark:=(d->>'is_test')::boolean;end if;
  d:=d-'is_test';
 end if;
 if p_action='SUBMIT' and v_target is not null and coalesce(d->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and sutifinanzas_private.owner_test((d->>'id')::uuid) then
  perform set_config('sutifinanzas.owner_test','on',true);
 end if;

 -- El comando de la etapa 6, sin cambios.
 result:=sutifinanzas_private.command_avisos(p_action,d);
 perform set_config('sutifinanzas.owner_test','',true);

 -- La marca «Es de prueba» de un borrador propio de la persona elegida (sólo mientras es borrador).
 if v_mark is not null and jsonb_typeof(result)='object' and coalesce(result->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
  v_req:=(result->>'id')::uuid;
  if exists(select 1 from sutifinanzas_private.requisitions q where q.id=v_req and q.status='draft' and q.member_id=v_target) then
   if v_mark then
    insert into sutifinanzas_private.owner_tests(requisition_id,auth_user_id,target_member_id) values(v_req,auth.uid(),v_target) on conflict do nothing;
   else
    delete from sutifinanzas_private.owner_tests where requisition_id=v_req;
   end if;
   update sutifinanzas_private.requisitions set is_test=v_mark where id=v_req and is_test is distinct from v_mark;
   if result ? 'is_test' then result:=jsonb_set(result,'{is_test}',to_jsonb(v_mark));end if;
  end if;
 end if;

 -- Lo que esta llamada escribió en el historial desde «Ver como» queda en la bitácora.
 if v_target is not null and exists(select 1 from sutifinanzas_private.events e where e.actor_auth_user_id=auth.uid() and e.created_at=now()) then
  select e.requisition_id into v_req from sutifinanzas_private.events e
   where e.actor_auth_user_id=auth.uid() and e.created_at=now() and e.requisition_id is not null order by e.id limit 1;
  insert into sutifinanzas_private.view_as_actions(auth_user_id,session_id,target_member_id,action,requisition_id,is_test)
   values(auth.uid(),coalesce(sutifinanzas_private.view_as_session(),''),v_target,left(p_action,60),v_req,coalesce(sutifinanzas_private.owner_test(v_req),false));
 end if;

 if p_action='HISTORY' then result:=sutifinanzas_private.view_as_annotate(result);end if;
 if not v_owner then return sutifinanzas_private.view_as_hide(p_action,result);end if;
 if p_action='HOME' and jsonb_typeof(result)='object' then
  v_info:=sutifinanzas_private.view_as_info();
  if v_info is not null then result:=result||jsonb_build_object('view_as',v_info);end if;
 end if;
 return result;
end $$;

revoke all on function sutifinanzas_private.view_as_owner(),sutifinanzas_private.view_as_owner_member(),sutifinanzas_private.view_as_session(),
 sutifinanzas_private.view_as_target(),sutifinanzas_private.owner_test(uuid),sutifinanzas_private.view_as_info(),
 sutifinanzas_private.view_as_command(text,jsonb),sutifinanzas_private.view_as_hide(text,jsonb),sutifinanzas_private.view_as_annotate(jsonb)
 from public,anon,authenticated;
commit;
