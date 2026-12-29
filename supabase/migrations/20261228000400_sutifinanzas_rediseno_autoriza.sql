-- H-SUTIFINANZAS-REDISENO · Etapa 3 · Quien autoriza (decisiones del propietario, 2026-12-28):
--  · N1B: si al autorizar lo autorizado pasa de lo programado de la requisición, se autoriza sólo con un motivo.
--    El motivo queda en el historial y Finanzas lo ve en el seguimiento.
--  · Aviso «Finanzas aún no la revisa»: el detalle dice si Finanzas ya la marcó revisada (la marca la pone Finanzas
--    en la etapa 4; aquí sólo se crea dónde guardarla y se muestra).
-- Sólo objetos del módulo SUTIFINANZAS; no toca SutiApp. Requiere la etapa 2 (20261228000300). La entrada de hoy y
-- el detalle de hoy se conservan sin cambios con el nombre command_pide / detail_base (copia exacta de lo instalado)
-- y las nuevas agregan la regla alrededor.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_pide(text,jsonb)') is not null then raise exception 'SF_REDISENO_AUTORIZA_ALREADY_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_base(text,jsonb)') is null then raise exception 'SF_REDISENO_PIDE_NOT_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'793a2e5e8cf2d13145853279db48c994'
  or md5(pg_get_functiondef('sutifinanzas_private.detail_json(uuid,uuid)'::regprocedure))<>'33398fde8e306b1b4a30a1b6102aaae3' then
  raise exception 'SF_REDISENO_AUTORIZA_BASELINE_CHANGED';
 end if;
end $guard$;

-- Copia exacta de las 2 funciones instaladas (sólo cambia el nombre). La vuelta atrás las regresa tal cual.
do $copy$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_pide('],
  ['sutifinanzas_private.detail_json(uuid,uuid)','sutifinanzas_private.detail_json(','sutifinanzas_private.detail_base(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_AUTORIZA_COPY_FAILED'; end if;
  execute 'CREATE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $copy$;
revoke all on function sutifinanzas_private.command_pide(text,jsonb) from public,anon,authenticated;
revoke all on function sutifinanzas_private.detail_base(uuid,uuid) from public,anon,authenticated;

-- Datos nuevos, en tablas nuevas del módulo (no se agregan columnas a las tablas de hoy).
create table if not exists sutifinanzas_private.approval_reasons(
 id uuid primary key default gen_random_uuid(),
 requisition_id uuid not null references sutifinanzas_private.requisitions(id),
 concept_id uuid references sutifinanzas_private.concepts(id),
 member_id uuid not null references sutifinanzas_private.members(id),
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 planned_total numeric(14,2) not null,
 approved_after numeric(14,2) not null,
 created_at timestamptz not null default now());
create index if not exists sutifinanzas_approval_reason_requisition on sutifinanzas_private.approval_reasons(requisition_id,created_at);
create table if not exists sutifinanzas_private.finance_reviews(
 requisition_id uuid primary key references sutifinanzas_private.requisitions(id),
 member_id uuid not null references sutifinanzas_private.members(id),
 reviewed_at timestamptz not null default now());
do $$declare t text;begin
 foreach t in array array['approval_reasons','finance_reviews'] loop
  execute format('alter table sutifinanzas_private.%I enable row level security',t);
  execute format('alter table sutifinanzas_private.%I force row level security',t);
  execute format('revoke all on sutifinanzas_private.%I from public,anon,authenticated',t);
 end loop;
end $$;

-- Detalle: además, los motivos con que se autorizó por encima de lo programado y si Finanzas ya la revisó.
create or replace function sutifinanzas_private.detail_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select sutifinanzas_private.detail_base(p_req,p_viewer)||jsonb_build_object(
  'approval_reasons',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'concept_id',a.concept_id,
     'concept',(select c.description from sutifinanzas_private.concepts c where c.id=a.concept_id),'reason',a.reason,
     'planned_total',a.planned_total,'approved_after',a.approved_after,'over',a.approved_after-a.planned_total,
     'by',sutifinanzas_private.person_json(a.member_id),'created_at',a.created_at) order by a.created_at)
    from sutifinanzas_private.approval_reasons a where a.requisition_id=p_req),'[]'::jsonb),
  'finance_review',(select jsonb_build_object('by',sutifinanzas_private.person_json(f.member_id),'at',f.reviewed_at)
    from sutifinanzas_private.finance_reviews f where f.requisition_id=p_req),
  'finance_reviewers',(select coalesce(jsonb_agg(sutifinanzas_private.person_json(x) order by sutifinanzas_private.member_name(x)),'[]'::jsonb)
    from unnest(sutifinanzas_private.holders('review')) x));
$$;

-- Punto de entrada: la regla nueva alrededor del comando de la etapa 2 (que no cambia).
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);m uuid;c sutifinanzas_private.concepts;result jsonb;
 v_req uuid;v_concept uuid;v_planned numeric;v_after numeric;v_n integer;v_reason text;
begin
 if auth.uid() is not null and p_action not like 'ADMIN_%' then m:=sutifinanzas_private.me();end if;

 -- 1) Autorizar: si lo autorizado pasaría de lo programado, hace falta el motivo (sólo para quien puede autorizar
 --    y ver la requisición; en cualquier otro caso responde el comando de hoy).
 if m is not null and p_action in('DECIDE_REQUISITION','DECIDE_CONCEPT') and d->>'decision'='approve' and sutifinanzas_private.has(m,'authorize') then
  if p_action='DECIDE_CONCEPT' then
   select * into c from sutifinanzas_private.concepts where id=sutifinanzas_private.uid(d,'concept_id',false);
   v_req:=c.requisition_id;v_concept:=c.id;
  else v_req:=sutifinanzas_private.uid(d,'id',false);
  end if;
  if v_req is not null and sutifinanzas_private.can_see(v_req,m) then
   perform 1 from sutifinanzas_private.requisitions where id=v_req and status='submitted' for update;
   if found then
    select p.planned_total into v_planned from sutifinanzas_private.requisition_plans p where p.requisition_id=v_req;
    select coalesce(sum(x.total) filter(where x.status='approved'),0)+coalesce(sum(x.total) filter(where x.status='pending' and (p_action='DECIDE_REQUISITION' or x.id=v_concept)),0),
     count(*) filter(where x.status='pending' and (p_action='DECIDE_REQUISITION' or x.id=v_concept))
     into v_after,v_n from sutifinanzas_private.concepts x where x.requisition_id=v_req;
    if v_planned is not null and v_n>0 and v_after>v_planned then
     v_reason:=sutifinanzas_private.txt(d,'reason',1000,false);
     if v_reason is null then raise exception 'SF_REASON_REQUIRED' using errcode='22023';end if;
    end if;
   end if;
  end if;
 end if;

 -- 2) El comando de la etapa 2, sin cambios.
 result:=sutifinanzas_private.command_pide(p_action,d);

 -- 3) Lo que se guarda además: el motivo, en su tabla y en el historial.
 if v_reason is not null and jsonb_typeof(result)='object' and not result ? 'replayed' then
  insert into sutifinanzas_private.approval_reasons(requisition_id,concept_id,member_id,reason,planned_total,approved_after)
   values(v_req,case when p_action='DECIDE_CONCEPT' then v_concept end,m,v_reason,v_planned,v_after);
  perform sutifinanzas_private.event(v_req,case when p_action='DECIDE_CONCEPT' then v_concept end,m,'OVER_PLANNED_APPROVED','decision',
   jsonb_build_object('planned_total',v_planned),jsonb_build_object('approved_total',v_after,'over',v_after-v_planned),v_reason);
  return sutifinanzas_private.detail_json(v_req,m);
 end if;
 return result;
end $$;
commit;
