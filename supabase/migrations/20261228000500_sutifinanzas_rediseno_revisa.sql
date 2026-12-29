-- H-SUTIFINANZAS-REDISENO · Etapa 4 · Finanzas: revisión previa y fecha límite (decisiones del propietario, 2026-12-28):
--  · 4 y 6A: Finanzas revisa la requisición antes de que se autorice, sin autorizarla. Puede marcarla revisada (aviso a
--    quien autoriza) o pedir corrección: la requisición pasa a «Requiere información» y quien autoriza la puede
--    autorizar de todos modos.
--  · 7 y N10: Finanzas pone la fecha límite para comprobar cuando la requisición entra a su seguimiento y la puede
--    cambiar; quien pidió recibe un aviso cada vez. Vencida sólo se marca; no bloquea nada. Sin fecha: «Sin fecha límite».
--    (Los recordatorios un día antes y el día que vence van en la etapa 6.)
--  · Decisión del 2026-12-28: si quien pidió corrige la requisición después de que Finanzas la marcó revisada, la marca
--    se quita y la requisición vuelve a «Por revisar» (queda en el historial).
-- Sólo objetos del módulo SUTIFINANZAS; no toca SutiApp. Requiere la etapa 3 (20261228000400). La entrada, el detalle y
-- el resumen de hoy se conservan sin cambios con el nombre command_autoriza / detail_autoriza / summary_pide (copia
-- exacta de lo instalado) y los nuevos agregan lo de esta etapa alrededor.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_autoriza(text,jsonb)') is not null then raise exception 'SF_REDISENO_REVISA_ALREADY_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_pide(text,jsonb)') is null then raise exception 'SF_REDISENO_AUTORIZA_NOT_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'bca70a0e5e52f3ab94369bb4a0caf1f5'
  or md5(pg_get_functiondef('sutifinanzas_private.detail_json(uuid,uuid)'::regprocedure))<>'fa4788d42baa21dbddd250f373e05910'
  or md5(pg_get_functiondef('sutifinanzas_private.summary_json(uuid,uuid)'::regprocedure))<>'c68a35c51a5a4a6c827287a67649347e' then
  raise exception 'SF_REDISENO_REVISA_BASELINE_CHANGED';
 end if;
 if exists(select 1 from sutifinanzas_private.templates where key in('finance_reviewed','correction_requested','deadline_set','deadline_changed')) then
  raise exception 'SF_REDISENO_REVISA_TEMPLATES_EXIST';
 end if;
end $guard$;

-- Copia exacta de las 3 funciones instaladas (sólo cambia el nombre). La vuelta atrás las regresa tal cual.
do $copy$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_autoriza('],
  ['sutifinanzas_private.detail_json(uuid,uuid)','sutifinanzas_private.detail_json(','sutifinanzas_private.detail_autoriza('],
  ['sutifinanzas_private.summary_json(uuid,uuid)','sutifinanzas_private.summary_json(','sutifinanzas_private.summary_pide(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_REVISA_COPY_FAILED'; end if;
  execute 'CREATE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $copy$;
revoke all on function sutifinanzas_private.command_autoriza(text,jsonb) from public,anon,authenticated;
revoke all on function sutifinanzas_private.detail_autoriza(uuid,uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.summary_pide(uuid,uuid) from public,anon,authenticated;

-- Datos nuevos, en tablas nuevas del módulo (no se agregan columnas a las tablas de hoy).
-- Fecha límite para comprobar: una por requisición; el historial guarda cada cambio.
create table if not exists sutifinanzas_private.proof_deadlines(
 requisition_id uuid primary key references sutifinanzas_private.requisitions(id),
 due_on date not null,
 member_id uuid not null references sutifinanzas_private.members(id),
 set_at timestamptz not null default now(),
 first_set_at timestamptz not null default now());
-- Qué preguntas de «Requiere información» son una corrección que pidió Finanzas (para decirlo así a quien pidió).
create table if not exists sutifinanzas_private.correction_requests(
 message_id uuid primary key references sutifinanzas_private.messages(id),
 requisition_id uuid not null references sutifinanzas_private.requisitions(id),
 member_id uuid not null references sutifinanzas_private.members(id),
 created_at timestamptz not null default now());
create index if not exists sutifinanzas_correction_requisition on sutifinanzas_private.correction_requests(requisition_id,created_at);
do $$declare t text;begin
 foreach t in array array['proof_deadlines','correction_requests'] loop
  execute format('alter table sutifinanzas_private.%I enable row level security',t);
  execute format('alter table sutifinanzas_private.%I force row level security',t);
  execute format('revoke all on sutifinanzas_private.%I from public,anon,authenticated',t);
 end loop;
end $$;

-- Avisos nuevos (Admin › Notificaciones los muestra y deja editarlos como los demás). La fecha va en {texto}, porque
-- los avisos sólo admiten {folio}, {requisicion}, {concepto}, {nombre}, {monto}, {motivo} y {texto}.
insert into sutifinanzas_private.templates(key,audience,sort,title,body,default_title,default_body)
 select k,a,o,t,b,t,b from (values
 ('finance_reviewed','Quien autoriza',20,'Requisición revisada por Finanzas','{nombre} revisó {folio} · {requisicion} por {monto}.'),
 ('correction_requested','Quien pidió',21,'{nombre} te pide corregir {folio}','{texto}'),
 ('deadline_set','Quien pidió',22,'Fecha límite para comprobar · {folio}','Sube los comprobantes de {requisicion} a más tardar el {texto}.'),
 ('deadline_changed','Quien pidió',23,'Cambió tu fecha límite · {folio}','Ahora tienes hasta el {texto} para subir los comprobantes de {requisicion}.')
 ) v(k,a,o,t,b);

-- «28 de diciembre de 2026», para los avisos.
create function sutifinanzas_private.date_es(p_day date) returns text language sql immutable set search_path='' as $$
 select extract(day from p_day)::integer||' de '||(array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from p_day)::integer]
  ||' de '||extract(year from p_day)::integer;
$$;
revoke all on function sutifinanzas_private.date_es(date) from public,anon,authenticated;

-- Detalle: además, la fecha límite, si la pregunta abierta es una corrección de Finanzas y qué puede hacer Finanzas aquí.
create or replace function sutifinanzas_private.detail_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select s.b||jsonb_build_object(
  'proof_deadline',(select jsonb_build_object('due_on',k.due_on,'days_left',k.due_on-sutifinanzas_private.today(),
     'by',sutifinanzas_private.person_json(k.member_id),'at',k.set_at) from sutifinanzas_private.proof_deadlines k where k.requisition_id=p_req),
  'last_question',case when jsonb_typeof(s.b->'last_question')='object' then (s.b->'last_question')||jsonb_build_object('correction',exists(
     select 1 from sutifinanzas_private.correction_requests x join sutifinanzas_private.messages q on q.id=x.message_id
     where x.requisition_id=p_req and q.id=(select m.id from sutifinanzas_private.messages m where m.requisition_id=p_req and m.kind='question' order by m.created_at desc limit 1)))
    else s.b->'last_question' end,
  'can',(s.b->'can')||jsonb_build_object(
   'finance_review',r.status='submitted' and sutifinanzas_private.has(p_viewer,'review')
     and exists(select 1 from sutifinanzas_private.concepts c where c.requisition_id=p_req and c.status='pending'),
   'set_deadline',r.status='submitted' and sutifinanzas_private.has(p_viewer,'review')
     and exists(select 1 from sutifinanzas_private.concepts c where c.requisition_id=p_req and c.status='approved')))
 from (select sutifinanzas_private.detail_autoriza(p_req,p_viewer) b) s join sutifinanzas_private.requisitions r on r.id=p_req;
$$;

-- Resumen (listas): además, la fecha límite, si Finanzas ya la revisó, si Finanzas pidió corrección y quién autorizó con motivo.
create or replace function sutifinanzas_private.summary_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select s.b||jsonb_build_object(
  'proof_due_on',k.due_on,'proof_days_left',k.due_on-sutifinanzas_private.today(),
  'finance_reviewed',exists(select 1 from sutifinanzas_private.finance_reviews f where f.requisition_id=p_req),
  'correction_open',r.info_open and exists(select 1 from sutifinanzas_private.correction_requests x where x.message_id=(
     select m.id from sutifinanzas_private.messages m where m.requisition_id=p_req and m.kind='question' order by m.created_at desc limit 1)),
  'over_reason_by',(select sutifinanzas_private.member_name(a.member_id) from sutifinanzas_private.approval_reasons a where a.requisition_id=p_req order by a.created_at desc limit 1))
 from (select sutifinanzas_private.summary_pide(p_req,p_viewer) b) s join sutifinanzas_private.requisitions r on r.id=p_req
  left join sutifinanzas_private.proof_deadlines k on k.requisition_id=p_req;
$$;

-- Punto de entrada: las 3 acciones nuevas de Finanzas; en Inicio, cuántas faltan por revisar; y la marca de revisada se
-- quita cuando quien pidió corrige. Todo lo demás responde el comando de la etapa 3, sin cambios.
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);m uuid;r sutifinanzas_private.requisitions;result jsonb;
 v_action uuid;v_client uuid;v_msg uuid;v_text text;v_due date;v_old date;v_req uuid;
begin
 if p_action in('FINANCE_REVIEW','FINANCE_CORRECTION','SET_DEADLINE') then
  if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
  m:=sutifinanzas_private.me();
  if m is null then raise exception 'SF_ACCESS_DENIED' using errcode='42501';end if;
  if not sutifinanzas_private.has(m,'review') then raise exception 'SF_REVIEW_DENIED' using errcode='42501';end if;
  -- Idempotencia, igual que el comando de hoy: un mismo action_id nunca se aplica dos veces.
  v_action:=sutifinanzas_private.uid(d,'action_id',false);
  if v_action is not null then
   insert into sutifinanzas_private.applied(action_id,member_id,action) values(v_action,m,p_action) on conflict do nothing;
   if not found then return jsonb_build_object('replayed',true,'id',(select target from sutifinanzas_private.applied where action_id=v_action));end if;
  end if;
  r:=sutifinanzas_private.load_req(sutifinanzas_private.uid(d,'id'),m);
  if v_action is not null then update sutifinanzas_private.applied set target=r.id where action_id=v_action;end if;

  -- Revisión previa: sólo mientras algo espera la decisión de quien autoriza.
  if p_action in('FINANCE_REVIEW','FINANCE_CORRECTION') then
   if r.status<>'submitted' or not exists(select 1 from sutifinanzas_private.concepts where requisition_id=r.id and status='pending') then
    raise exception 'SF_ALREADY_DECIDED' using errcode='40001';
   end if;
   if p_action='FINANCE_REVIEW' then
    insert into sutifinanzas_private.finance_reviews(requisition_id,member_id) values(r.id,m) on conflict do nothing;
    if found then
     perform sutifinanzas_private.event(r.id,null,m,'FINANCE_REVIEWED','decision',null,null,'');
     perform sutifinanzas_private.notify('finance_reviewed',r.id,null,sutifinanzas_private.holders('authorize'),sutifinanzas_private.vars(r.id,null,m),m);
    end if;
    return sutifinanzas_private.detail_json(r.id,m);
   end if;
   -- Pedir corrección (6A): pasa a «Requiere información»; quien autoriza puede autorizarla de todos modos.
   v_client:=sutifinanzas_private.uid(d,'client_id',false);
   if v_client is not null and exists(select 1 from sutifinanzas_private.messages where client_id=v_client) then return sutifinanzas_private.detail_json(r.id,m);end if;
   v_text:=sutifinanzas_private.txt(d,'text',2000,true);
   insert into sutifinanzas_private.messages(requisition_id,author_member_id,kind,body,client_id) values(r.id,m,'question',v_text,v_client) returning id into v_msg;
   insert into sutifinanzas_private.correction_requests(message_id,requisition_id,member_id) values(v_msg,r.id,m);
   update sutifinanzas_private.requisitions set info_open=true,version=version+1,updated_at=now() where id=r.id;
   perform sutifinanzas_private.event(r.id,null,m,'CORRECTION_REQUESTED','decision',null,null,v_text);
   perform sutifinanzas_private.notify('correction_requested',r.id,null,array[r.member_id],sutifinanzas_private.vars(r.id,null,m,jsonb_build_object('texto',v_text)),m);
   return sutifinanzas_private.detail_json(r.id,m);
  end if;

  -- Fecha límite para comprobar (N10): en cuanto hay algo autorizado; se puede cambiar. Vencida no bloquea nada.
  if r.status<>'submitted' or not exists(select 1 from sutifinanzas_private.concepts where requisition_id=r.id and status='approved') then
   raise exception 'SF_DEADLINE_DENIED' using errcode='42501';
  end if;
  v_due:=sutifinanzas_private.day(d,'due_on',true);
  if v_due<date '2000-01-01' or v_due>date '2100-12-31' then raise exception 'SF_DATE_INVALID:due_on' using errcode='22023';end if;
  select due_on into v_old from sutifinanzas_private.proof_deadlines where requisition_id=r.id for update;
  if v_old is not distinct from v_due then return sutifinanzas_private.detail_json(r.id,m);end if;
  insert into sutifinanzas_private.proof_deadlines(requisition_id,due_on,member_id) values(r.id,v_due,m)
   on conflict(requisition_id) do update set due_on=excluded.due_on,member_id=excluded.member_id,set_at=now();
  perform sutifinanzas_private.event(r.id,null,m,case when v_old is null then 'DEADLINE_SET' else 'DEADLINE_CHANGED' end,'change',
   case when v_old is not null then jsonb_build_object('due_on',v_old) end,jsonb_build_object('due_on',v_due),'');
  perform sutifinanzas_private.notify(case when v_old is null then 'deadline_set' else 'deadline_changed' end,r.id,null,array[r.member_id],
   sutifinanzas_private.vars(r.id,null,m,jsonb_build_object('texto',sutifinanzas_private.date_es(v_due))),m);
  return sutifinanzas_private.detail_json(r.id,m);
 end if;

 -- El comando de la etapa 3, sin cambios.
 result:=sutifinanzas_private.command_autoriza(p_action,d);

 -- Quien pidió corrigió (datos, lo programado o conceptos) una requisición que Finanzas ya había marcado revisada:
 -- la marca se quita y vuelve a «Por revisar». Sólo cuenta lo que se registró en esta misma operación.
 if auth.uid() is not null and p_action not like 'ADMIN_%' and jsonb_typeof(result)='object' and result ? 'concepts' and result->>'id' is not null then
  m:=sutifinanzas_private.me();v_req:=(result->>'id')::uuid;
  if m is not null and exists(select 1 from sutifinanzas_private.finance_reviews f join sutifinanzas_private.requisitions q on q.id=f.requisition_id
     where f.requisition_id=v_req and q.member_id=m and q.status='submitted')
   and exists(select 1 from sutifinanzas_private.events e where e.requisition_id=v_req and e.created_at=now() and e.actor_member_id=m
     and e.action in('CORRECTED','CONCEPT_ADDED','CONCEPT_CORRECTED','CONCEPT_REMOVED','PLANNED_CHANGED')) then
   delete from sutifinanzas_private.finance_reviews where requisition_id=v_req;
   perform sutifinanzas_private.event(v_req,null,m,'FINANCE_REVIEW_CLEARED','decision',null,null,'');
   if result ? 'finance_review' then result:=jsonb_set(result,'{finance_review}','null'::jsonb);end if;
  end if;
 end if;

 -- Inicio: cuántas faltan por revisar (para Finanzas) y, en «Te falta hacer», la fecha límite si ya la puso Finanzas.
 if p_action='HOME' and jsonb_typeof(result)='object' and jsonb_typeof(result->'counts')='object' then
  m:=sutifinanzas_private.me();
  if m is not null then
   if sutifinanzas_private.has(m,'review') then
    result:=jsonb_set(result,'{counts,to_review}',to_jsonb((select count(*) from sutifinanzas_private.requisitions q
     where q.status='submitted' and sutifinanzas_private.state(q.id) in('review','info') and sutifinanzas_private.can_see(q.id,m)
      and not exists(select 1 from sutifinanzas_private.finance_reviews f where f.requisition_id=q.id))));
   end if;
   if jsonb_typeof(result->'todo')='array' then
    result:=jsonb_set(result,'{todo}',coalesce((select jsonb_agg(case when x.t->>'type'='receipt' and x.t->>'title'='Sube tu comprobante' and k.due_on is not null
       then jsonb_set(x.t,'{detail}',to_jsonb(q.name||', antes del '||to_char(k.due_on,'DD/MM/YYYY'))) else x.t end order by x.o)
     from jsonb_array_elements(result->'todo') with ordinality x(t,o)
      left join sutifinanzas_private.requisitions q on q.id::text=x.t->>'id'
      left join sutifinanzas_private.proof_deadlines k on k.requisition_id=q.id),'[]'::jsonb));
   end if;
  end if;
 end if;
 return result;
end $$;
commit;
