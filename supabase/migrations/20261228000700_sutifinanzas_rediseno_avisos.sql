-- H-SUTIFINANZAS-REDISENO · Etapa 6 · Avisos nuevos y recordatorio diario (plan aprobado 2026-12-28, tabla «Avisos»):
--  · Se envía una requisición → también Finanzas (hasta hoy sólo quien autoriza).
--  · Se autoriza → el aviso a Finanzas lleva el motivo si se autorizó aunque pasa de lo programado.
--  · Finanzas acepta un comprobante → quien pidió (devolverlo ya avisaba).
--  · Gasto que no estaba → también Finanzas (hasta hoy sólo quien autoriza).
--  · Fecha límite (N10): un recordatorio un día antes y otro el día que vence, a las 8:00 de Hermosillo, sólo si aún le
--    falta subir o corregir algún comprobante. Cada recordatorio se manda una sola vez por fecha; si la fecha cambia,
--    vuelven a tocar con la nueva.
-- Todos llegan en la app y por push a quien activó las notificaciones (el módulo ya los entrega) y se pueden editar en
-- Admin › Notificaciones como los demás. Sólo objetos del módulo SUTIFINANZAS; no toca SutiApp. Requiere la etapa 5
-- (20261228000600). La entrada de hoy se conserva sin cambios con el nombre command_seguimiento (copia exacta de lo
-- instalado) y la nueva agrega los avisos alrededor.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_seguimiento(text,jsonb)') is not null then raise exception 'SF_REDISENO_AVISOS_ALREADY_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_revisa(text,jsonb)') is null then raise exception 'SF_REDISENO_SEGUIMIENTO_NOT_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'ea5a3000b4246e19b0494f5e0fc4b8f6'
  or md5(pg_get_functiondef('sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)'::regprocedure))<>'5c048246c19e09f91b796a7b3f8359be' then
  raise exception 'SF_REDISENO_AVISOS_BASELINE_CHANGED';
 end if;
 if exists(select 1 from sutifinanzas_private.templates where key in('new_requisition_finance','authorized_reason','receipt_accepted','added_expense_finance','deadline_tomorrow','deadline_today')) then
  raise exception 'SF_REDISENO_AVISOS_TEMPLATES_EXIST';
 end if;
 if exists(select 1 from cron.job where jobname='sutifinanzas-deadline-reminders') then raise exception 'SF_REDISENO_AVISOS_JOB_EXISTS'; end if;
end $guard$;

-- Copia exacta de la entrada instalada (sólo cambia el nombre). La vuelta atrás la regresa tal cual.
do $copy$ declare src text;
begin
 src:=pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure);
 if left(src,length('CREATE OR REPLACE FUNCTION public.sutifinanzas_command('))<>'CREATE OR REPLACE FUNCTION public.sutifinanzas_command(' then
  raise exception 'SF_REDISENO_AVISOS_COPY_FAILED';
 end if;
 execute 'CREATE FUNCTION sutifinanzas_private.command_seguimiento('||substr(src,length('CREATE OR REPLACE FUNCTION public.sutifinanzas_command(')+1);
end $copy$;
revoke all on function sutifinanzas_private.command_seguimiento(text,jsonb) from public,anon,authenticated;

-- Recordatorios de fecha límite ya enviados: uno por requisición, fecha y tipo (tabla nueva del módulo).
create table if not exists sutifinanzas_private.deadline_reminders(
 requisition_id uuid not null references sutifinanzas_private.requisitions(id),
 due_on date not null,
 kind text not null check(kind in('tomorrow','today')),
 sent_at timestamptz not null default now(),
 primary key(requisition_id,due_on,kind));
alter table sutifinanzas_private.deadline_reminders enable row level security;
alter table sutifinanzas_private.deadline_reminders force row level security;
revoke all on sutifinanzas_private.deadline_reminders from public,anon,authenticated;

-- Avisos nuevos (Admin › Notificaciones los muestra y deja editarlos como los demás).
insert into sutifinanzas_private.templates(key,audience,sort,title,body,default_title,default_body)
 select k,a,o,t,b,t,b from (values
 ('new_requisition_finance','Quien revisa requisiciones',26,'Nueva requisición · {folio}','{nombre} envió {requisicion} por {monto}. Ya la puedes revisar.'),
 ('authorized_reason','Quien revisa requisiciones',27,'Autorizada aunque pasa de lo programado · {folio}','{folio} · {requisicion} de {nombre}. Motivo: {motivo}'),
 ('receipt_accepted','Quien pidió',28,'Aceptaron tu comprobante · {folio}','{nombre} aceptó tu comprobante de «{concepto}».'),
 ('added_expense_finance','Quien revisa requisiciones',29,'Gasto agregado · {folio}','{nombre} agregó «{concepto}» a {folio} por {monto}. Espera la autorización.'),
 ('deadline_tomorrow','Quien pidió',30,'Mañana vence tu fecha límite · {folio}','Tienes hasta mañana, {texto}, para subir los comprobantes de {requisicion}.'),
 ('deadline_today','Quien pidió',31,'Hoy vence tu fecha límite · {folio}','Hoy, {texto}, es el último día para subir los comprobantes de {requisicion}.')
 ) v(k,a,o,t,b);

-- El texto de un aviso con las mismas reglas que notify (para cambiar uno que se acaba de crear).
create function sutifinanzas_private.render_notice(p_key text,p_req uuid,p_vars jsonb,out o_title text,out o_body text) language plpgsql stable security definer set search_path='' as $$
declare t sutifinanzas_private.templates;k text;val text;test boolean;
begin
 select * into t from sutifinanzas_private.templates where key=p_key;
 if t.key is null then raise exception 'SF_TEMPLATE_MISSING';end if;
 select is_test into test from sutifinanzas_private.requisitions where id=p_req;
 o_title:=t.title;o_body:=t.body;
 for k,val in select key,coalesce(value,'') from jsonb_each_text(coalesce(p_vars,'{}'::jsonb)) loop
  o_title:=replace(o_title,'{'||k||'}',val);o_body:=replace(o_body,'{'||k||'}',val);
 end loop;
 if coalesce(test,false) then o_title:='[Prueba] '||o_title;end if;
 o_title:=left(regexp_replace(o_title,'\s+',' ','g'),100);o_body:=left(regexp_replace(o_body,'\s+',' ','g'),240);
end $$;
revoke all on function sutifinanzas_private.render_notice(text,uuid,jsonb) from public,anon,authenticated;

-- Quienes revisan requisiciones (Finanzas) que no autorizan: a quien autoriza ya le llega su propio aviso.
create function sutifinanzas_private.finance_only() returns uuid[] language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(x),'{}') from unnest(sutifinanzas_private.holders('review')) x where not x=any(sutifinanzas_private.holders('authorize'));
$$;
revoke all on function sutifinanzas_private.finance_only() from public,anon,authenticated;

-- Recordatorio diario (N10): a quien pidió, un día antes y el día que vence su fecha límite, si aún le falta subir o
-- corregir algún comprobante de lo autorizado. Devuelve cuántos mandó.
create function sutifinanzas_private.deadline_reminders() returns integer language plpgsql security definer set search_path='' as $$
declare x record;n integer:=0;v_today date:=sutifinanzas_private.today();
begin
 for x in select q.id,q.member_id,p.due_on,case when p.due_on=v_today then 'today' else 'tomorrow' end kind
  from sutifinanzas_private.proof_deadlines p join sutifinanzas_private.requisitions q on q.id=p.requisition_id
  where p.due_on in(v_today,v_today+1) and q.status='submitted' and q.followup_done_at is null and q.member_id is not null
   and exists(select 1 from sutifinanzas_private.concepts c where c.requisition_id=q.id and c.status='approved'
    and sutifinanzas_private.proof_state(c.id) in('missing','returned'))
 loop
  insert into sutifinanzas_private.deadline_reminders(requisition_id,due_on,kind) values(x.id,x.due_on,x.kind) on conflict do nothing;
  if found then
   perform sutifinanzas_private.notify('deadline_'||x.kind,x.id,null,array[x.member_id],
    sutifinanzas_private.vars(x.id,null,null,jsonb_build_object('texto',sutifinanzas_private.date_es(x.due_on))),null);
   n:=n+1;
  end if;
 end loop;
 return n;
end $$;
revoke all on function sutifinanzas_private.deadline_reminders() from public,anon,authenticated;

-- Punto de entrada: igual que la etapa 5 y, después, los avisos nuevos.
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);m uuid;result jsonb;v_req uuid;v_receipt uuid;rc sutifinanzas_private.receipts;n record;v_reason text;v_t text;v_b text;
begin
 if p_action='REVIEW_RECEIPT' then v_receipt:=sutifinanzas_private.uid(d,'receipt_id',false);end if;

 -- El comando de la etapa 5, sin cambios.
 result:=sutifinanzas_private.command_seguimiento(p_action,d);
 if jsonb_typeof(result)='object' and result ? 'concepts' and result->>'id' ~ '^[0-9a-f-]{36}$' then v_req:=(result->>'id')::uuid;end if;
 if v_req is null then return result;end if;

 -- Se envió: también a Finanzas.
 if p_action='SUBMIT' and exists(select 1 from sutifinanzas_private.events e where e.requisition_id=v_req and e.action='SUBMITTED' and e.created_at=now()) then
  m:=sutifinanzas_private.me();
  perform sutifinanzas_private.notify('new_requisition_finance',v_req,null,sutifinanzas_private.finance_only(),sutifinanzas_private.vars(v_req,null,m),m);
 end if;

 -- Gasto que no estaba: también a Finanzas.
 if p_action='ADD_EXPENSE' then
  m:=sutifinanzas_private.me();
  for n in select e.concept_id from sutifinanzas_private.events e where e.requisition_id=v_req and e.action='EXPENSE_ADDED' and e.created_at=now() loop
   perform sutifinanzas_private.notify('added_expense_finance',v_req,n.concept_id,sutifinanzas_private.finance_only(),sutifinanzas_private.vars(v_req,n.concept_id,m),m);
  end loop;
 end if;

 -- Finanzas aceptó un comprobante: a quien pidió.
 if p_action='REVIEW_RECEIPT' and v_receipt is not null then
  m:=sutifinanzas_private.me();
  select * into rc from sutifinanzas_private.receipts where id=v_receipt;
  if rc.status='accepted' and rc.reviewed_at=now() and rc.reviewed_by=m then
   perform sutifinanzas_private.notify('receipt_accepted',v_req,rc.concept_id,array[(select q.member_id from sutifinanzas_private.requisitions q where q.id=v_req)],
    sutifinanzas_private.vars(v_req,rc.concept_id,m),m);
  end if;
 end if;

 -- Se autorizó aunque pasa de lo programado: el aviso a Finanzas que se acaba de crear lleva el motivo (los que se dieron
 -- desde el aviso anterior de esa requisición; uno viejo no se repite).
 if p_action in('DECIDE_CONCEPT','DECIDE_REQUISITION','REMOVE_CONCEPT')
  and exists(select 1 from sutifinanzas_private.notices x where x.requisition_id=v_req and x.template_key='ready_to_classify' and x.created_at=now()) then
  select string_agg(btrim(a.reason),' · ' order by a.created_at) into v_reason from sutifinanzas_private.approval_reasons a
   where a.requisition_id=v_req and a.created_at>coalesce((select max(x.created_at) from sutifinanzas_private.notices x
    where x.requisition_id=v_req and x.template_key in('ready_to_classify','authorized_reason') and x.created_at<now()),'-infinity'::timestamptz);
  if v_reason is not null then
   select o_title,o_body into v_t,v_b from sutifinanzas_private.render_notice('authorized_reason',v_req,
    sutifinanzas_private.vars(v_req,null,(select q.member_id from sutifinanzas_private.requisitions q where q.id=v_req),jsonb_build_object('motivo',v_reason)));
   update sutifinanzas_private.notices set template_key='authorized_reason',title=v_t,body=v_b
    where requisition_id=v_req and template_key='ready_to_classify' and created_at=now();
  end if;
 end if;
 return result;
end $$;

-- Cada día a las 8:00 de Hermosillo (15:00 UTC; Sonora no cambia de horario).
select cron.schedule('sutifinanzas-deadline-reminders','0 15 * * *','select sutifinanzas_private.deadline_reminders()');
commit;
