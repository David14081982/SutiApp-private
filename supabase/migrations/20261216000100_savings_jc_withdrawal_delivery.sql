begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 · La ventana «Retiros» del Reporte JC es la base de control.
-- Owner decisions 2026-12-16 (points 1–7 of the proposal; point 8 not done):
--  * Saving or editing a withdrawal there means it was DELIVERED: no permission window, no request,
--    no approval and no loan block. An app request already APPROVED is delivered from the window.
--  * Each withdrawal keeps «¿Seguirá ahorrando?» (required with «Completo»; «Parcial» and
--    «Extraordinario» always keep saving) and, for «Extraordinario», a written reason.
--  * «Completo» + «No» dated from 2026-07-05 ends the saving from the next day (TERMINATED, the same
--    effect as settling a total withdrawal in the app). Later corrections never reactivate it.
--  * Withdrawals registered in the report are listed in «Historial de retiros» and count as paid
--    withdrawals in the Flujo de efectivo (not as adjustments).
-- Changed functions are replaced over their reviewed live definitions (md5 guard, private backup);
-- new columns are nullable and only written by the new capture. No existing row is changed.

create table savings_jc_private.withdrawal_delivery_backup(
 signature text primary key,
 md5 text not null,
 definition text not null,
 captured_at timestamptz not null default clock_timestamp()
);
alter table savings_jc_private.withdrawal_delivery_backup enable row level security;
alter table savings_jc_private.withdrawal_delivery_backup force row level security;
revoke all on savings_jc_private.withdrawal_delivery_backup from public,anon,authenticated,service_role;

do $$
declare
 x text[];
begin
 foreach x slice 1 in array array[
  ['savings_jc_private.report(uuid)','ca498f614858459388677136b3b7ec33'],
  ['public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid)','5644afe27ac6f26a6ce50731fdfb9190'],
  ['public.get_admin_savings_withdrawal_history(text,text,integer,integer)','7877e0eec6fb979bed788ec1eb404ca6'],
  ['public.get_admin_reports_jc_cash_flow(date)','c62e10f905af84e0db2efa076b53eff8']
 ] loop
  if to_regprocedure(x[1]) is null then raise exception 'H_JC_DELIVERY_MISSING:%',x[1];end if;
  if md5(pg_get_functiondef(to_regprocedure(x[1])))<>x[2] then raise exception 'H_JC_DELIVERY_DRIFT:%',x[1];end if;
  insert into savings_jc_private.withdrawal_delivery_backup(signature,md5,definition)
  values(x[1],x[2],pg_get_functiondef(to_regprocedure(x[1])));
 end loop;
 if to_regprocedure('public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,boolean,text,uuid)') is not null
  or to_regprocedure('savings_jc_private.terminate_after_withdrawal(uuid)') is not null
  or to_regprocedure('public.get_admin_savings_jc_loan_context(uuid)') is not null then
  raise exception 'H_JC_DELIVERY_ALREADY_INSTALLED';
 end if;
end $$;

-- 1. What the person in charge captured with each version of a withdrawal.
alter table public.savings_jc_withdrawal_entries
 add column continue_saving boolean,
 add column reason text,
 add column terminated_enrollment_id uuid references public.savings_enrollments(id) on delete restrict,
 add column terminated_on date,
 add constraint savings_jc_withdrawal_entries_reason_check check (reason is null or length(btrim(reason)) between 3 and 1000),
 add constraint savings_jc_withdrawal_entries_termination_check check ((terminated_enrollment_id is null)=(terminated_on is null));

-- 2. «Completo» + «No»: the person stops saving from the next day, as when the app settles a total withdrawal.
create function savings_jc_private.terminate_after_withdrawal(p_participant uuid,out o_enrollment uuid,out o_on date)
 language plpgsql security definer set search_path to '' as $fn$
declare en public.savings_enrollments%rowtype; d date:=public.savings_operation_today()+1;
begin
 select * into en from public.savings_enrollments e
 where e.participant_id=p_participant and e.data_classification='CANONICAL'
  and e.status in ('ACTIVE','TERMINATION_PENDING','TERMINATED')
  and (e.terminated_at is null or (e.terminated_at at time zone 'America/Hermosillo')::date>d)
 order by e.sequence_number desc limit 1 for update;
 if en.id is null then return;end if;
 update public.savings_enrollments set status='TERMINATED',continue_saving=false,
  terminated_at=d::timestamp at time zone 'America/Hermosillo' where id=en.id;
 o_enrollment:=en.id;o_on:=d;
end $fn$;
revoke all on function savings_jc_private.terminate_after_withdrawal(uuid) from public,anon,authenticated,service_role;

-- 3. The capture. Same rules as the reviewed version plus delivery, «¿Seguirá ahorrando?» and reason.
create function public.save_admin_savings_jc_withdrawal(p_participant_id uuid,p_ref text,p_date date,p_amount numeric,p_category text,
 p_continue_saving boolean,p_reason text,p_client_action_id uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $fn$
declare
 actor uuid:=savings_jc_private.actor(); today date:=public.savings_operation_today();
 -- First column of the report (owner decision 2026-11-27): older withdrawals are data only.
 start_on constant date:=date '2026-07-05';
 p public.savings_participants%rowtype; c public.savings_balance_certifications%rowtype;
 latest public.savings_jc_withdrawal_entries%rowtype; done public.savings_jc_withdrawal_entries%rowtype;
 q public.savings_requests%rowtype; settled public.savings_requests%rowtype; r public.savings_review_records%rowtype;
 v_key text; v_origin text; base numeric; posted numeric; delta numeric; d jsonb; shown jsonb;
 entry_id uuid:=extensions.gen_random_uuid(); tx_id uuid; paid_id uuid;
 deliver boolean:=false; v_continue boolean; shown_continue boolean; was_closing boolean:=false;
 v_reason text:=nullif(btrim(coalesce(p_reason,'')),''); term_id uuid; term_on date;
begin
 if p_client_action_id is null then raise exception 'SAVINGS_JC_INVALID' using errcode='22023';end if;
 select * into done from public.savings_jc_withdrawal_entries where client_action_id=p_client_action_id;
 if found then
  if done.participant_id is distinct from p_participant_id or done.amount is distinct from p_amount or done.withdrawal_on is distinct from p_date
   or (p_ref is not null and done.entry_key<>p_ref) then raise exception 'SAVINGS_IDEMPOTENCY_CONFLICT';end if;
  return savings_jc_private.person_result(p_participant_id)||jsonb_build_object('ref',done.entry_key,'baja',done.terminated_on);
 end if;
 if p_participant_id is null or p_amount is null or p_amount<0 or p_amount>999999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
 if p_date is null or p_date<date '2000-01-01' or p_date>today then raise exception 'SAVINGS_JC_DATE_INVALID' using errcode='22023';end if;
 if p_category is not null and length(p_category)>60 then raise exception 'SAVINGS_JC_CATEGORY_INVALID' using errcode='22023';end if;
 if length(v_reason)>1000 then raise exception 'SAVINGS_JC_REASON_INVALID' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('savings-config',0));
 select * into p from public.savings_participants where id=p_participant_id and data_classification='CANONICAL';
 if not found then raise exception 'SAVINGS_JC_PARTICIPANT_INVALID' using errcode='22023';end if;
 select * into c from public.savings_balance_certifications where participant_id=p.id;
 if p_ref is null then
  if p_amount=0 then return savings_jc_private.person_result(p.id);end if;
  v_origin:='ADMIN';v_key:='ADMIN:'||extensions.gen_random_uuid();base:=0;
 elsif p_ref ~ '^IMPORT:[0-9a-f-]{36}$' then
  v_origin:='IMPORT';v_key:=p_ref;
  select * into r from public.savings_review_records where id=split_part(p_ref,':',2)::uuid and source_sheet='Solicitud de retiro';
  d:=r.source_data||coalesce(r.proposed_data,'{}'::jsonb);
  if r.id is null or d->>'A' is distinct from p.legacy_folio then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
  base:=public.savings_panel_number(d->'G');
  if base is null then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
 elsif p_ref ~ '^APP:[0-9a-f-]{36}$' then
  v_origin:='APP';v_key:=p_ref;
  select * into q from public.savings_requests where id=split_part(p_ref,':',2)::uuid and participant_id=p.id;
  if q.id is null or q.request_type not in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL') then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
  if q.status='APPROVED' then
   -- Approved in the app and delivered now: saving it here is the delivery (no window, no loan block).
   if p_amount<=0 then raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
   if p_date<(q.submitted_at at time zone 'America/Hermosillo')::date then raise exception 'SAVINGS_JC_DATE_INVALID' using errcode='22023';end if;
   deliver:=true;base:=p_amount;
  elsif q.status<>'SETTLED' then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='22023';
  else
   select coalesce(sum(case direction when 'DEBIT' then amount else -amount end),0) into base from public.savings_transactions t
   where t.participant_id=p.id and t.transaction_type='WITHDRAWAL'
    and split_part(t.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT') and split_part(t.idempotency_key,':',2)=q.id::text;
   if base<=0 then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='22023';end if;
  end if;
 elsif p_ref ~ '^ADMIN:[0-9a-f-]{36}$' then
  v_origin:='ADMIN';v_key:=p_ref;base:=0;
 else raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';
 end if;
 select * into latest from public.savings_jc_withdrawal_entries where savings_jc_withdrawal_entries.entry_key=v_key order by version_number desc limit 1;
 if latest.id is not null and latest.participant_id<>p.id then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
 if v_origin='ADMIN' and p_ref is not null and latest.id is null then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
 if p_ref is not null then
  select w into shown from jsonb_array_elements(savings_jc_private.report(p.id)->'withdrawals') w where w->>'ref'=p_ref;
  if shown is null then raise exception 'SAVINGS_JC_WITHDRAWAL_NOT_FOUND' using errcode='22023';end if;
  if (shown->>'editable')::boolean is not true then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='22023';end if;
  -- The type keeps its recorded text unless one of the report's types is chosen.
  if p_category is not null and p_category not in ('Completo','Parcial','Extraordinario') and p_category is distinct from shown->>'categoria' then
   raise exception 'SAVINGS_JC_CATEGORY_INVALID' using errcode='22023';end if;
  shown_continue:=case translate(upper(btrim(coalesce(shown->>'continua',''))),'Í','I') when 'SI' then true when 'NO' then false end;
  -- Already delivered as «Completo» + «No»: the end of the saving was decided before, never twice.
  was_closing:=not deliver and shown->>'categoria'='Completo' and shown_continue is false and (shown->>'monto')::numeric>0;
 elsif p_category is not null and p_category not in ('Completo','Parcial','Extraordinario') then
  raise exception 'SAVINGS_JC_CATEGORY_INVALID' using errcode='22023';
 end if;
 -- «¿Seguirá ahorrando?»: required with «Completo»; «Parcial» and «Extraordinario» keep saving.
 v_continue:=case when p_category in ('Parcial','Extraordinario') then true else coalesce(p_continue_saving,shown_continue) end;
 if p_amount>0 and p_category='Completo' and v_continue is null then raise exception 'SAVINGS_JC_CONTINUE_REQUIRED' using errcode='22023';end if;
 -- «Extraordinario» needs a written reason; other types keep none.
 if p_category is distinct from 'Extraordinario' then v_reason:=null;
 else v_reason:=coalesce(v_reason,nullif(btrim(coalesce(shown->>'motivo','')),''));
 end if;
 if p_amount>0 and p_category='Extraordinario' and (v_reason is null or length(v_reason)<3) then
  raise exception 'SAVINGS_JC_REASON_REQUIRED' using errcode='22023';end if;
 if v_reason is not null and length(v_reason)<3 then v_reason:=null;end if;
 if p_ref is not null and not deliver and (shown->>'monto')::numeric=p_amount and (shown->>'fecha')::date=p_date
  and shown->>'categoria' is not distinct from p_category
  and (p_category in ('Parcial','Extraordinario') or v_continue is not distinct from shown_continue)
  and v_reason is not distinct from nullif(btrim(coalesce(shown->>'motivo','')),'') then
  return savings_jc_private.person_result(p.id)||jsonb_build_object('ref',v_key);
 end if;
 if deliver then
  insert into public.savings_transactions(participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,idempotency_key,data_classification,created_by_auth_user_id)
  values(p.id,q.enrollment_id,'WITHDRAWAL','CAPITAL','DEBIT',p_amount,
   case when c.id is not null and p_date<=c.cutoff_on then c.cutoff_on else p_date end,
   'SAVINGS_RUNTIME_PAYMENT:'||q.id||':CAPITAL','CANONICAL',actor)
  returning id into paid_id;
  update public.savings_requests set status='SETTLED',
   settled_at=case when p_date=today then clock_timestamp() else (p_date+time '12:00') at time zone 'America/Hermosillo' end,
   requested_capital_amount=p_amount,requested_yield_amount=0,continue_saving=coalesce(v_continue,continue_saving),
   metadata=metadata||jsonb_build_object('settlement_source','SAVINGS_JC_REPORT','settlement_entry_id',entry_id)
  where id=q.id and status='APPROVED' returning * into settled;
  if settled.id is null then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='40001';end if;
  insert into public.savings_audit_events(actor_real_auth_user_id,usuario_contexto_affiliate_id,participant_id,resource,action,target_id,before_data,after_data,reason,client_action_id)
  values(actor,p.affiliate_id,p.id,'savings_runtime','SETTLE',q.id::text,to_jsonb(q),
   jsonb_build_object('command',jsonb_build_object('kind','SETTLE','source','SAVINGS_JC_REPORT','capital',p_amount,'yield',0,'date',p_date),'result',to_jsonb(settled)),
   'Entregado desde el Reporte JC',md5('SAVINGS_JC_SETTLE:'||p_client_action_id)::uuid);
 end if;
 -- Movements already written for this withdrawal (positive = withdrawn).
 select coalesce(sum(case t.direction when 'DEBIT' then t.amount else -t.amount end),0) into posted
 from public.savings_jc_withdrawal_entries v join public.savings_transactions t on t.idempotency_key='SAVINGS_JC_WITHDRAWAL:'||v.id
 where v.entry_key=v_key;
 delta:=(p_amount-base)-posted;
 if delta<>0 then
  insert into public.savings_transactions(participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,contribution_date,idempotency_key,data_classification,created_by_auth_user_id)
  values(p.id,null,'ADJUSTMENT','CAPITAL',case when delta>0 then 'DEBIT' else 'CREDIT' end,abs(delta),
   case when c.id is not null and p_date<=c.cutoff_on then c.cutoff_on else p_date end,null,'SAVINGS_JC_WITHDRAWAL:'||entry_id,'CANONICAL',actor)
  returning id into tx_id;
 end if;
 if p_amount>0 and p_category='Completo' and v_continue is false and p_date>=start_on and not was_closing then
  select t.o_enrollment,t.o_on into term_id,term_on from savings_jc_private.terminate_after_withdrawal(p.id) t;
 end if;
 insert into public.savings_jc_withdrawal_entries(id,entry_key,origin,participant_id,version_number,withdrawal_on,amount,category,base_amount,previous,
  transaction_id,actor_auth_user_id,client_action_id,continue_saving,reason,terminated_enrollment_id,terminated_on)
 values(entry_id,v_key,v_origin,p.id,coalesce(latest.version_number,0)+1,p_date,p_amount,p_category,base,coalesce(shown,'{}'::jsonb)-array['pid','editable'],
  tx_id,actor,p_client_action_id,v_continue,v_reason,term_id,term_on);
 perform savings_jc_private.audit(actor,p.id,'JC_WITHDRAWAL',v_key,coalesce(shown,'{}'::jsonb)-array['pid','editable'],
  jsonb_build_object('ref',v_key,'fecha',p_date,'monto',p_amount,'categoria',p_category,'continua',v_continue,'motivo',v_reason,
   'entregado',deliver,'payment_transaction_id',paid_id,'baja',term_on,'enrollment_id',term_id,'entry_id',entry_id,'transaction_id',tx_id),p_client_action_id);
 return savings_jc_private.person_result(p.id)||jsonb_build_object('ref',v_key,'baja',term_on,'entregado',deliver);
end $fn$;
revoke all on function public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,boolean,text,uuid) from public,anon,service_role;
grant execute on function public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,boolean,text,uuid) to authenticated;

-- The previous signature stays for pages still open on the previous version (keeps the recorded answers).
create or replace function public.save_admin_savings_jc_withdrawal(p_participant_id uuid,p_ref text,p_date date,p_amount numeric,p_category text,p_client_action_id uuid)
 returns jsonb language sql security definer set search_path to '' as $fn$
 select public.save_admin_savings_jc_withdrawal(p_participant_id,p_ref,p_date,p_amount,p_category,null::boolean,null::text,p_client_action_id);
$fn$;

-- 4. Report: «¿Seguirá ahorrando?», reason and end of saving per withdrawal; approved app requests can be delivered.
do $$
declare
 sig constant text:='savings_jc_private.report(uuid)';
 d text:=pg_get_functiondef(to_regprocedure('savings_jc_private.report(uuid)'));
 p text[];
 n integer;
begin
 foreach p slice 1 in array array[
  [$p$   (select min(x.created_at) from public.savings_jc_withdrawal_entries x where x.entry_key=e.entry_key) first_at
$p$,
   $p$   (select min(x.created_at) from public.savings_jc_withdrawal_entries x where x.entry_key=e.entry_key) first_at,
   (select max(x.terminated_on) from public.savings_jc_withdrawal_entries x where x.entry_key=e.entry_key) baja_on
$p$],
  [$p$   q.requested_amount,q.submitted_at,q.settled_at,p.folio,p.current_process,p.nombre,$p$,
   $p$   q.requested_amount,q.reason,q.submitted_at,q.settled_at,p.folio,p.current_process,p.nombre,$p$],
  [$p$   nullif(btrim(coalesce(i.d->>'F','')),'') continua,$p$,
   $p$   case when e.continue_saving then 'SI' when e.continue_saving is false then 'NO' else nullif(btrim(coalesce(i.d->>'F','')),'') end continua,$p$],
  [$p$   coalesce(i.amount,0) opening_part,'IMPORT:'||i.record_id ref,i.participant_id is not null editable
$p$,
   $p$   coalesce(i.amount,0) opening_part,'IMPORT:'||i.record_id ref,i.participant_id is not null editable,
   e.reason motivo,e.baja_on baja
$p$],
  [$p$   case when r.continue_saving then 'SI' when r.continue_saving is false then 'NO' end,$p$,
   $p$   case when e.continue_saving then 'SI' when e.continue_saving is false then 'NO'
    when r.continue_saving then 'SI' when r.continue_saving is false then 'NO' end,$p$],
  [$p$   0::numeric,'APP:'||r.id,r.status='SETTLED' and coalesce(r.paid,0)>0
  from runtime r$p$,
   $p$   0::numeric,'APP:'||r.id,(r.status='SETTLED' and coalesce(r.paid,0)>0) or r.status='APPROVED',
   coalesce(e.reason,case when r.request_type='EXTRAORDINARY_WITHDRAWAL' or r.withdrawal_kind='EXTRAORDINARY' then nullif(btrim(r.reason),'') end),e.baja_on
  from runtime r$p$],
  [$p$   p.nombre,e.withdrawal_on,e.category,null,e.amount,'Completado',$p$,
   $p$   p.nombre,e.withdrawal_on,e.category,case when e.continue_saving then 'SI' when e.continue_saving is false then 'NO' end,e.amount,'Completado',$p$],
  [$p$   0::numeric,e.entry_key,true
$p$,
   $p$   0::numeric,e.entry_key,true,e.reason,e.baja_on
$p$],
  [$p$     'ref',ref,'pid',participant_id,'editable',editable)$p$,
   $p$     'ref',ref,'pid',participant_id,'editable',editable,'motivo',motivo,'baja',baja)$p$]
 ] loop
  n:=(length(d)-length(replace(d,p[1],'')))/length(p[1]);
  if n<>1 then raise exception 'H_JC_DELIVERY_PATCH:report:%:%',n,left(p[1],60);end if;
  d:=replace(d,p[1],p[2]);
 end loop;
 execute d;
end $$;

-- 5. «Historial de retiros»: withdrawals registered in the report are delivered withdrawals.
do $$
declare
 d text:=pg_get_functiondef(to_regprocedure('public.get_admin_savings_withdrawal_history(text,text,integer,integer)'));
 p text[];
 n integer;
begin
 foreach p slice 1 in array array[
  [$p$  select r.id,r.participant_id,r.folio,p.legacy_folio saver_folio,$p$,
   $p$  select r.id,'APP'::text origin,r.participant_id,r.folio,p.legacy_folio saver_folio,$p$],
  [$p$   r.continue_saving,r.submitted_at,r.reviewed_at,$p$,
   $p$   coalesce(jc.continue_saving,r.continue_saving) continue_saving,r.submitted_at,r.reviewed_at,$p$],
  [$p$   and r.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL')
 ), filtered as materialized ($p$,
   $p$   and r.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL')
  union all
  -- H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001: registered in the Reporte JC = delivered (no request, no documents).
  select split_part(e.entry_key,':',2)::uuid,'JC',e.participant_id,null,p.legacy_folio,
   public.savings_affiliate_display_name(p.id),case when e.category='Extraordinario' then 'EXTRAORDINARY_WITHDRAWAL' else 'WITHDRAW' end,
   'SETTLED',e.amount,e.amount,0::numeric,e.amount,e.continue_saving,e.first_at,null,
   (e.withdrawal_on+time '12:00') at time zone 'America/Hermosillo'
  from (select distinct on (x.entry_key) x.*,min(x.created_at) over (partition by x.entry_key) first_at
   from public.savings_jc_withdrawal_entries x where x.origin='ADMIN' order by x.entry_key,x.version_number desc) e
  join public.savings_participants p on p.id=e.participant_id
  where p.data_classification='CANONICAL' and e.amount>0
 ), filtered as materialized ($p$]
 ] loop
  n:=(length(d)-length(replace(d,p[1],'')))/length(p[1]);
  if n<>1 then raise exception 'H_JC_DELIVERY_PATCH:history:%:%',n,left(p[1],60);end if;
  d:=replace(d,p[1],p[2]);
 end loop;
 execute d;
end $$;

-- 6. Flujo de efectivo: amounts written by the withdrawal window are paid withdrawals, by their type.
do $$
declare
 d text:=pg_get_functiondef(to_regprocedure('public.get_admin_reports_jc_cash_flow(date)'));
 p text[];
 n integer;
begin
 foreach p slice 1 in array array[
  [$p$  select t.*,q.withdrawal_kind from public.savings_transactions t join persons p on p.id=t.participant_id
  left join public.savings_requests q on q.data_classification='CANONICAL' and q.status='SETTLED'
   and t.idempotency_key='SAVINGS_RUNTIME_PAYMENT:'||q.id||':'||t.component
$p$,
   $p$  select t.*,coalesce(q.withdrawal_kind,case jc.category when 'Completo' then 'TOTAL' when 'Parcial' then 'PARTIAL'
    when 'Extraordinario' then 'EXTRAORDINARY' end) withdrawal_kind,jc.id is not null jc_withdrawal
  from public.savings_transactions t join persons p on p.id=t.participant_id
  left join public.savings_requests q on q.data_classification='CANONICAL' and q.status='SETTLED'
   and t.idempotency_key='SAVINGS_RUNTIME_PAYMENT:'||q.id||':'||t.component
  -- H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001: written by the Reporte JC withdrawal window.
  left join public.savings_jc_withdrawal_entries jc on jc.transaction_id=t.id and t.transaction_type='ADJUSTMENT'
$p$],
  [$p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' then
     case t.withdrawal_kind$p$,
   $p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' or t.jc_withdrawal then
     case t.withdrawal_kind$p$],
  [$p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' then t.amount
    when t.direction='CREDIT' then t.amount else -t.amount end,$p$,
   $p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' then t.amount
    when t.jc_withdrawal then case when t.direction='DEBIT' then t.amount else -t.amount end
    when t.direction='CREDIT' then t.amount else -t.amount end,$p$],
  [$p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' then t.component end$p$,
   $p$   case when t.transaction_type='WITHDRAWAL' and t.direction='DEBIT' or t.jc_withdrawal then t.component end$p$]
 ] loop
  n:=(length(d)-length(replace(d,p[1],'')))/length(p[1]);
  if n<>1 then raise exception 'H_JC_DELIVERY_PATCH:cash_flow:%:%',n,left(p[1],60);end if;
  d:=replace(d,p[1],p[2]);
 end loop;
 execute d;
end $$;

-- 7. Who to look up in HISTORIAL P V2 for the overdue-loan warning (read only; the Edge never blocks).
create function public.get_admin_savings_jc_loan_context(p_participant_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to '' as $fn$
declare actor uuid:=savings_jc_private.actor(); p public.savings_participants%rowtype; folios text[];
begin
 select * into p from public.savings_participants where id=p_participant_id and data_classification='CANONICAL';
 if p.id is null then raise exception 'SAVINGS_JC_PARTICIPANT_INVALID' using errcode='22023';end if;
 folios:=array(select distinct f from unnest(array[p.legacy_folio,(select numero_control from public.affiliates where id=p.affiliate_id)]) f
  where nullif(btrim(f),'') is not null order by f);
 return jsonb_build_object('actor',actor,'participant_id',p.id,'folios',to_jsonb(folios));
end $fn$;
revoke all on function public.get_admin_savings_jc_loan_context(uuid) from public,anon,service_role;
grant execute on function public.get_admin_savings_jc_loan_context(uuid) to authenticated;

do $$
begin
 -- Every replaced definition really changed, and the whole report still builds and reconciles.
 if exists(select 1 from savings_jc_private.withdrawal_delivery_backup b
  where md5(pg_get_functiondef(to_regprocedure(b.signature)))=b.md5) then raise exception 'H_JC_DELIVERY_NOT_APPLIED';end if;
 perform savings_jc_private.report(null);
end $$;

notify pgrst,'reload schema';
commit;
