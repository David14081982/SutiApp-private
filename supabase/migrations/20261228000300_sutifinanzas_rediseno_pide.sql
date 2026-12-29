-- H-SUTIFINANZAS-REDISENO · Etapa 2 · Quien pide (decisiones del propietario, 2026-12-28):
--  · 1 y N1B: cada requisición lleva su monto programado; lo captura quien pide. Los conceptos pueden sumar más:
--    se puede enviar y quien autoriza lo ve (etapa 3).
--  · 11 y N8A: cada concepto lleva su documento o la casilla «Aún no tengo cotización». N9A: el gasto que no
--    estaba no la pide (su comprobante es su documento).
--  · 19: cada archivo del concepto lleva su tipo (Cotización, Factura, Ticket o nota, Otro documento).
--  · 18: IVA 16 %, otro porcentaje (entero, de 1 a 99) o Sin IVA. Única regla de tablas existentes que cambia,
--    en 2 tablas del módulo (aprobado por el propietario).
--  · 15B: con un comprobante aceptado, ese concepto ya no se toca: no se pide cambio y un cambio pendiente sólo se
--    puede rechazar. A una requisición cerrada ya no se le agregan gastos.
-- Sólo objetos del módulo SUTIFINANZAS; no toca SutiApp. Las 4 funciones de hoy se conservan sin cambios con
-- el nombre *_base (copia exacta de lo instalado) y las nuevas agregan las reglas alrededor.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_base(text,jsonb)') is not null then raise exception 'SF_REDISENO_PIDE_ALREADY_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'705e48289bcac8131f02d6c372dba9b3'
  or md5(pg_get_functiondef('sutifinanzas_private.summary_json(uuid,uuid)'::regprocedure))<>'bffbd9473e4344d0328ab309c4b111d2'
  or md5(pg_get_functiondef('sutifinanzas_private.concept_json(uuid,uuid)'::regprocedure))<>'19ed6cd30707cb9ea0d0b3206f9f5586'
  or md5(pg_get_functiondef('sutifinanzas_private.files_json(text,uuid)'::regprocedure))<>'cb49d9dcff197ec5f578e23c1e7ab6e3'
  or (select pg_get_constraintdef(oid) from pg_constraint where conrelid='sutifinanzas_private.concepts'::regclass and conname='concepts_vat_rate_check')
   is distinct from 'CHECK ((vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16])))'
  or (select pg_get_constraintdef(oid) from pg_constraint where conrelid='sutifinanzas_private.change_requests'::regclass and conname='change_requests_new_vat_rate_check')
   is distinct from 'CHECK (((new_vat_rate IS NULL) OR (new_vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16]))))' then
  raise exception 'SF_REDISENO_PIDE_BASELINE_CHANGED';
 end if;
end $guard$;

-- Copia exacta de las 4 funciones instaladas (sólo cambia el nombre). La vuelta atrás las regresa tal cual.
do $copy$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_base('],
  ['sutifinanzas_private.summary_json(uuid,uuid)','sutifinanzas_private.summary_json(','sutifinanzas_private.summary_base('],
  ['sutifinanzas_private.concept_json(uuid,uuid)','sutifinanzas_private.concept_json(','sutifinanzas_private.concept_base('],
  ['sutifinanzas_private.files_json(text,uuid)','sutifinanzas_private.files_json(','sutifinanzas_private.files_base(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_PIDE_COPY_FAILED'; end if;
  execute 'CREATE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $copy$;
revoke all on function sutifinanzas_private.command_base(text,jsonb) from public,anon,authenticated;
revoke all on function sutifinanzas_private.summary_base(uuid,uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.concept_base(uuid,uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.files_base(text,uuid) from public,anon,authenticated;

-- Datos nuevos, en tablas nuevas del módulo (no se agregan columnas a las tablas de hoy).
create table if not exists sutifinanzas_private.requisition_plans(
 requisition_id uuid primary key references sutifinanzas_private.requisitions(id),
 planned_total numeric(14,2) not null check(planned_total>0 and planned_total<=100000000),
 updated_by uuid references sutifinanzas_private.members(id),
 updated_at timestamptz not null default now());
create table if not exists sutifinanzas_private.concept_docs(
 concept_id uuid primary key references sutifinanzas_private.concepts(id),
 no_quote boolean not null default false,
 updated_at timestamptz not null default now());
create table if not exists sutifinanzas_private.file_doc_types(
 file_id uuid primary key references sutifinanzas_private.files(id),
 doc_type text not null check(doc_type in('cotizacion','factura','ticket','otro')),
 created_at timestamptz not null default now());
do $$declare t text;begin
 foreach t in array array['requisition_plans','concept_docs','file_doc_types'] loop
  execute format('alter table sutifinanzas_private.%I enable row level security',t);
  execute format('alter table sutifinanzas_private.%I force row level security',t);
  execute format('revoke all on sutifinanzas_private.%I from public,anon,authenticated',t);
 end loop;
end $$;

-- IVA: cualquier porcentaje entero de 0 a 99 (la columna ya guarda 2 decimales: 0.16 = 16 %).
alter table sutifinanzas_private.concepts drop constraint concepts_vat_rate_check;
alter table sutifinanzas_private.concepts add constraint concepts_vat_rate_check check(vat_rate>=0 and vat_rate<1);
alter table sutifinanzas_private.change_requests drop constraint change_requests_new_vat_rate_check;
alter table sutifinanzas_private.change_requests add constraint change_requests_new_vat_rate_check check(new_vat_rate is null or (new_vat_rate>=0 and new_vat_rate<1));

-- Archivos: cada uno dice qué documento es. Los que ya existían como cotización siguen siendo cotización.
create or replace function sutifinanzas_private.files_json(p_where text,p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(e.v||jsonb_build_object('doc_type',coalesce(t.doc_type,case when e.v->>'kind'='quote' then 'cotizacion' end)) order by e.n),'[]'::jsonb)
 from jsonb_array_elements(sutifinanzas_private.files_base(p_where,p_id)) with ordinality e(v,n)
 left join sutifinanzas_private.file_doc_types t on t.file_id=(e.v->>'id')::uuid;
$$;

-- Concepto: además, si quien pide marcó «Aún no tengo cotización».
create or replace function sutifinanzas_private.concept_json(p_concept uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select sutifinanzas_private.concept_base(p_concept,p_viewer)
  ||jsonb_build_object('no_quote',coalesce((select k.no_quote from sutifinanzas_private.concept_docs k where k.concept_id=p_concept),false));
$$;

-- Resumen: además, lo programado, lo comprobado (en revisión o aceptado) y cuántos conceptos van sin cotización.
-- «Falta cotización» ya no cuenta los que marcaron la casilla ni los gastos agregados (su comprobante es su documento).
create or replace function sutifinanzas_private.summary_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select s.b||jsonb_build_object(
  'planned_total',(select p.planned_total from sutifinanzas_private.requisition_plans p where p.requisition_id=p_req),
  'proved_total',coalesce((select sum(k.total) from sutifinanzas_private.receipts k join sutifinanzas_private.concepts c on c.id=k.concept_id
    where k.requisition_id=p_req and c.status='approved' and k.status in('in_review','accepted')),0),
  'counts',(s.b->'counts')||(select jsonb_build_object(
    'missing_quote',count(*) filter(where not q.has_doc and not q.no_quote),
    'no_quote',count(*) filter(where not q.has_doc and q.no_quote))
   from (select exists(select 1 from sutifinanzas_private.files f where f.concept_id=c.id and f.kind='quote' and f.status='ready') has_doc,
     coalesce((select k.no_quote from sutifinanzas_private.concept_docs k where k.concept_id=c.id),false) no_quote
    from sutifinanzas_private.concepts c where c.requisition_id=p_req and c.status='pending' and not c.added_after_approval) q))
 from (select sutifinanzas_private.summary_base(p_req,p_viewer) b) s;
$$;

-- Punto de entrada: las reglas nuevas alrededor del comando de hoy (que no cambia).
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);m uuid;r sutifinanzas_private.requisitions;result jsonb;
 v_req uuid;v_concept uuid;v_new uuid;v_text text;v_num numeric;v_old numeric;v_bool boolean;
begin
 if auth.uid() is not null and p_action not like 'ADMIN_%' then m:=sutifinanzas_private.me();end if;

 -- 1) Formato de los datos nuevos, antes de tocar nada.
 if p_action='SAVE_DRAFT' and nullif(btrim(coalesce(d->>'planned_total','')),'') is not null then
  v_text:=btrim(d->>'planned_total');
  if v_text !~ '^[0-9]{1,9}(\.[0-9]{1,2})?$' or v_text::numeric<=0 or v_text::numeric>100000000 then raise exception 'SF_NUMBER_INVALID:planned_total' using errcode='22023';end if;
 end if;
 if p_action in('SAVE_CONCEPT','REQUEST_CHANGE') and btrim(coalesce(d->>'vat_rate','')) ~ '^[0-9]{1,12}(\.[0-9]{1,3})?$' then
  v_num:=btrim(d->>'vat_rate')::numeric;
  if v_num>=1 or v_num<>round(v_num,2) then raise exception 'SF_VAT_INVALID' using errcode='22023';end if;
 end if;
 if p_action='SAVE_CONCEPT' then
  if d ? 'no_quote' and jsonb_typeof(d->'no_quote') not in('boolean','null') then raise exception 'SF_NUMBER_INVALID:no_quote' using errcode='22023';end if;
  if d ? 'doc_types' and jsonb_typeof(d->'doc_types')<>'object' then raise exception 'SF_DOC_TYPE_INVALID' using errcode='22023';end if;
  if jsonb_typeof(d->'doc_types')='object' and exists(select 1 from jsonb_each_text(d->'doc_types') e
   where e.value not in('cotizacion','factura','ticket','otro') or e.key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then raise exception 'SF_DOC_TYPE_INVALID' using errcode='22023';end if;
 end if;

 -- 2) Reglas nuevas que dependen de lo guardado (sólo si la persona puede ver la requisición; si no, responde el comando de hoy).
 if m is not null and p_action='REQUEST_CHANGE' then
  select c.id,c.requisition_id into v_concept,v_req from sutifinanzas_private.concepts c where c.id=sutifinanzas_private.uid(d,'concept_id',false);
  if v_req is not null and sutifinanzas_private.can_see(v_req,m)
   and exists(select 1 from sutifinanzas_private.receipts k where k.concept_id=v_concept and k.status='accepted') then raise exception 'SF_CONCEPT_PROVED' using errcode='42501';end if;
 elsif m is not null and p_action='DECIDE_CHANGE' and d->>'decision'='approve' then
  select x.concept_id,x.requisition_id into v_concept,v_req from sutifinanzas_private.change_requests x where x.id=sutifinanzas_private.uid(d,'change_id',false) and x.status='pending';
  if v_req is not null and sutifinanzas_private.can_see(v_req,m)
   and exists(select 1 from sutifinanzas_private.receipts k where k.concept_id=v_concept and k.status='accepted') then raise exception 'SF_CONCEPT_PROVED' using errcode='42501';end if;
 elsif m is not null and p_action='ADD_EXPENSE' then
  select * into r from sutifinanzas_private.requisitions where id=sutifinanzas_private.uid(d,'requisition_id',false);
  if r.id is not null and r.member_id=m and r.status='submitted' and (r.followup_done_at is not null or sutifinanzas_private.state(r.id)='closed') then
   raise exception 'SF_REQUISITION_CLOSED' using errcode='42501';end if;
 elsif m is not null and p_action='SUBMIT' then
  select * into r from sutifinanzas_private.requisitions where id=sutifinanzas_private.uid(d,'id',false);
  if r.id is not null and r.member_id=m and r.status='draft' then
   if not exists(select 1 from sutifinanzas_private.requisition_plans p where p.requisition_id=r.id) then raise exception 'SF_FIELD_REQUIRED:planned_total' using errcode='22023';end if;
   if exists(select 1 from sutifinanzas_private.concepts c where c.requisition_id=r.id and c.status='pending'
    and not exists(select 1 from sutifinanzas_private.files f where f.concept_id=c.id and f.kind='quote' and f.status='ready')
    and not coalesce((select k.no_quote from sutifinanzas_private.concept_docs k where k.concept_id=c.id),false)) then raise exception 'SF_QUOTE_REQUIRED' using errcode='22023';end if;
  end if;
 end if;

 -- 3) El comando de hoy, sin cambios.
 result:=sutifinanzas_private.command_base(p_action,d);
 if m is null or jsonb_typeof(result)<>'object' or result ? 'replayed' then return result;end if;

 -- 4) Lo que se guarda además.
 if p_action='SAVE_DRAFT' and d ? 'planned_total' then
  v_req:=(result->>'id')::uuid;
  select * into r from sutifinanzas_private.requisitions where id=v_req;
  v_text:=nullif(btrim(coalesce(d->>'planned_total','')),'');
  if v_text is null then
   -- En borrador se puede dejar para después; ya enviada, no se puede quitar.
   if r.status='submitted' then raise exception 'SF_FIELD_REQUIRED:planned_total' using errcode='22023';end if;
  else
   select p.planned_total into v_old from sutifinanzas_private.requisition_plans p where p.requisition_id=v_req;
   if v_old is distinct from v_text::numeric then
    insert into sutifinanzas_private.requisition_plans(requisition_id,planned_total,updated_by) values(v_req,v_text::numeric,m)
     on conflict(requisition_id) do update set planned_total=excluded.planned_total,updated_by=excluded.updated_by,updated_at=now();
    if r.status='submitted' then
     perform sutifinanzas_private.event(v_req,null,m,'PLANNED_CHANGED','change',jsonb_build_object('planned_total',v_old),jsonb_build_object('planned_total',v_text::numeric),'');
    end if;
   end if;
  end if;
  return sutifinanzas_private.detail_json(v_req,m);

 elsif p_action='SAVE_CONCEPT' then
  v_req:=(result->>'id')::uuid;
  v_concept:=sutifinanzas_private.uid(d,'concept_id',false);
  if v_concept is null then
   select c.id into v_concept from sutifinanzas_private.concepts c where c.requisition_id=v_req order by c.position desc,c.created_at desc limit 1;
  end if;
  if jsonb_typeof(d->'doc_types')='object' then
   insert into sutifinanzas_private.file_doc_types(file_id,doc_type)
    select f.id,e.value from jsonb_each_text(d->'doc_types') e join sutifinanzas_private.files f on f.id=e.key::uuid
    where f.concept_id=v_concept and f.kind='quote' and f.status='ready' and f.uploaded_by=m
   on conflict(file_id) do update set doc_type=excluded.doc_type;
  end if;
  -- La casilla sólo vale mientras el concepto no tenga documento.
  v_bool:=coalesce((d->>'no_quote')::boolean,false)
   and not exists(select 1 from sutifinanzas_private.files f where f.concept_id=v_concept and f.kind='quote' and f.status='ready');
  if d ? 'no_quote' or exists(select 1 from sutifinanzas_private.concept_docs k where k.concept_id=v_concept) then
   insert into sutifinanzas_private.concept_docs(concept_id,no_quote) values(v_concept,v_bool)
    on conflict(concept_id) do update set no_quote=excluded.no_quote,updated_at=now() where sutifinanzas_private.concept_docs.no_quote is distinct from excluded.no_quote;
  end if;
  -- Ya enviada (al corregir), cada concepto nuevo o corregido necesita su documento o la casilla.
  if (select status from sutifinanzas_private.requisitions where id=v_req)='submitted' and not v_bool
   and not exists(select 1 from sutifinanzas_private.files f where f.concept_id=v_concept and f.kind='quote' and f.status='ready') then
   raise exception 'SF_QUOTE_REQUIRED' using errcode='22023';end if;
  return sutifinanzas_private.detail_json(v_req,m);

 elsif p_action='DUPLICATE' then
  v_new:=(result->>'id')::uuid;v_req:=sutifinanzas_private.uid(d,'id');
  insert into sutifinanzas_private.requisition_plans(requisition_id,planned_total,updated_by)
   select v_new,p.planned_total,m from sutifinanzas_private.requisition_plans p where p.requisition_id=v_req;
  insert into sutifinanzas_private.concept_docs(concept_id,no_quote)
   select nc.id,k.no_quote from sutifinanzas_private.concepts oc join sutifinanzas_private.concept_docs k on k.concept_id=oc.id
   join sutifinanzas_private.concepts nc on nc.requisition_id=v_new and nc.position=oc.position
   where oc.requisition_id=v_req and oc.status<>'removed';
  insert into sutifinanzas_private.file_doc_types(file_id,doc_type)
   select nf.id,t.doc_type from sutifinanzas_private.files ofl join sutifinanzas_private.file_doc_types t on t.file_id=ofl.id
   join sutifinanzas_private.files nf on nf.requisition_id=v_new and nf.path=ofl.path and nf.kind='quote'
   where ofl.requisition_id=v_req and ofl.kind='quote' and ofl.status='ready'
   on conflict(file_id) do nothing;
  return sutifinanzas_private.detail_json(v_new,m);
 end if;
 return result;
end $$;
commit;
