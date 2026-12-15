begin;
set local lock_timeout='3s';
set local statement_timeout='120s';
-- H-SAVINGS-SAVER-REMOVAL-001 · «Eliminar de Ahorro» (owner decision 2026-12-15).
-- Removes ONE person from the savings program together with their balance: their savings
-- account, every movement, request, plan, receipt, beneficiary, capture and audit row, and
-- their rows of the imported Google savings sheets, so they leave Ahorro, the Reporte JC and
-- every total. The person stays in Afiliados with their SutiApp account and may «Unirme» again.
-- Owner decisions: anyone with access to Admin › Ahorro (savings.read); a hidden private backup
-- (savings_registration_removal_archive, the archive of the 2026-09-21 removal, already read by
-- the historical reports for completeness only); blocked while the person has an active loan.
-- The append-only guards keep rejecting every UPDATE and every DELETE, except a DELETE inside the
-- one transaction that performs an authorized removal (transaction-local marker).

-- 0. Drift guard, private schema and backups ------------------------------------
do $guard$
declare f record;
begin
 if current_user<>'postgres' then raise exception 'H_SAVER_REMOVAL_OWNER_REQUIRED';end if;
 if to_regnamespace('savings_removal_private') is not null
  or to_regprocedure('public.get_admin_savings_removal_context(uuid)') is not null
  or to_regprocedure('public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)') is not null then
  raise exception 'H_SAVER_REMOVAL_ALREADY_INSTALLED';end if;
 if to_regclass('public.savings_registration_removal_archive') is null
  or to_regprocedure('public.savings_participant_balance(uuid)') is null
  or to_regprocedure('public.get_effective_affiliate_id()') is null
  or to_regprocedure('public.has_admin_permission(text)') is null then raise exception 'H_SAVER_REMOVAL_DEPENDENCY_MISSING';end if;
 -- The four history guards, exactly as reviewed.
 for f in select * from (values
  ('public.reject_savings_history_mutation()','dba0110aca964829443d7521ace08e05'),
  ('public.savings_review_immutable()','3f2dcd7d91983d7d7326604b20a96c41'),
  ('public.savings_review_normalization_immutable()','31678c92d4070cc979cbc52418e6f536'),
  ('savings_refunds_private.immutable()','ff93c1b461b9674b12be398b3619f9f8')) v(sig,expected) loop
  if to_regprocedure(f.sig) is null then raise exception 'H_SAVER_REMOVAL_MISSING:%',f.sig;end if;
  if md5(pg_get_functiondef(to_regprocedure(f.sig)))<>f.expected then raise exception 'H_SAVER_REMOVAL_DRIFT:%',f.sig;end if;
 end loop;
end $guard$;

create schema savings_removal_private authorization postgres;
revoke all on schema savings_removal_private from public,anon,authenticated,service_role;
create table savings_removal_private.function_backup(
 signature text primary key,
 md5 text not null,
 definition text not null,
 acl text,
 captured_at timestamptz not null default clock_timestamp()
);
alter table savings_removal_private.function_backup enable row level security;
alter table savings_removal_private.function_backup force row level security;
revoke all on savings_removal_private.function_backup from public,anon,authenticated,service_role;
insert into savings_removal_private.function_backup(signature,md5,definition,acl)
select f,md5(pg_get_functiondef(to_regprocedure(f))),pg_get_functiondef(to_regprocedure(f)),(select proacl::text from pg_proc where oid=to_regprocedure(f))
from unnest(array['public.reject_savings_history_mutation()','public.savings_review_immutable()',
 'public.savings_review_normalization_immutable()','savings_refunds_private.immutable()']) f;

-- 1. History guards: unchanged, except a DELETE inside an authorized removal -----
-- The marker is transaction-local (set_config(...,true)) and names the current transaction,
-- so it can never outlive the removal or leak into another transaction. Only definer functions
-- owned by postgres delete these rows; API roles have no DELETE privilege on any of them.
create or replace function public.reject_savings_history_mutation()
 returns trigger language plpgsql security definer set search_path='' as $function$
begin
 if tg_op='DELETE' and coalesce(current_setting('savings_removal.txid',true),'')=txid_current()::text then return old;end if;
 raise exception 'SAVINGS_APPEND_ONLY_HISTORY' using errcode='55000';
end $function$;

create or replace function public.savings_review_immutable()
 returns trigger language plpgsql set search_path='' as $function$
begin
 if tg_op='DELETE' and coalesce(current_setting('savings_removal.txid',true),'')=txid_current()::text then return old;end if;
 if tg_table_name in ('savings_review_batches','savings_review_events') or tg_op='DELETE' then raise exception 'SAVINGS_REVIEW_HISTORY_IMMUTABLE'; end if;
 if (to_jsonb(new)-array['proposed_data','status','version','updated_at']) is distinct from
    (to_jsonb(old)-array['proposed_data','status','version','updated_at']) then raise exception 'SAVINGS_REVIEW_SOURCE_IMMUTABLE'; end if;
 return new;
end $function$;

create or replace function public.savings_review_normalization_immutable()
 returns trigger language plpgsql set search_path='' as $function$
begin
 if tg_op='DELETE' and coalesce(current_setting('savings_removal.txid',true),'')=txid_current()::text then return old;end if;
 raise exception 'SAVINGS_REVIEW_NORMALIZATION_HISTORY_IMMUTABLE';
end $function$;

create or replace function savings_refunds_private.immutable()
 returns trigger language plpgsql set search_path='' as $function$
begin
 if tg_op='DELETE' and coalesce(current_setting('savings_removal.txid',true),'')=txid_current()::text then return old;end if;
 raise exception 'SAVINGS_REFUND_HISTORY_IMMUTABLE' using errcode='42501';
end $function$;

-- 2. What a removal takes, children before parents --------------------------------
-- $1 participant · $2 enrollments · $3 requests · $4 plans · $5 transactions · $6 receipts
-- $7 beneficiary versions · $8 imported sheet rows · $9 source observations · $10 action
-- availability · $11 refund cases · $12 refund deductions · $13 period attribution events · $14 Folio.
-- Archive keys are the table names used by the 2026-09-21 archive (schema-qualified when private).
create table savings_removal_private.steps(
 position integer primary key,
 archive_key text not null,
 target regclass not null,
 condition text not null
);
alter table savings_removal_private.steps enable row level security;
alter table savings_removal_private.steps force row level security;
revoke all on savings_removal_private.steps from public,anon,authenticated,service_role;
insert into savings_removal_private.steps values
 (1,'savings_source_acceptances','public.savings_source_acceptances','x.observation_id=any($9)'),
 (2,'savings_source_observations','public.savings_source_observations','x.id=any($9)'),
 (3,'savings_review_events','public.savings_review_events','x.record_id=any($8)'),
 (4,'savings_review_import_normalizations','public.savings_review_import_normalizations','x.record_id=any($8)'),
 (5,'savings_withdrawal_openings','public.savings_withdrawal_openings','x.availability_id=any($10)'),
 (6,'savings_action_availability','public.savings_action_availability','x.id=any($10)'),
 (7,'savings_request_approvals','public.savings_request_approvals','x.request_id=any($3)'),
 (8,'savings_automatic_private.instructions','savings_automatic_private.instructions','x.enrollment_id=any($2) or x.plan_id=any($4)'),
 (9,'savings_date_authorizations','public.savings_date_authorizations','x.participant_id=$1 or x.enrollment_id=any($2) or x.plan_id=any($4)'),
 (10,'savings_jc_captures','public.savings_jc_captures','x.participant_id=$1 or x.enrollment_id=any($2) or x.transaction_id=any($5) or x.override_id=any($6)'),
 (11,'savings_jc_withdrawal_entries','public.savings_jc_withdrawal_entries','x.participant_id=$1 or x.transaction_id=any($5)'),
 (12,'savings_jc_review_events','public.savings_jc_review_events','x.participant_id=$1'),
 (13,'savings_period_private.attribution_slices','savings_period_private.attribution_slices','x.event_id=any($13)'),
 (14,'savings_period_private.attribution_events','savings_period_private.attribution_events','x.id=any($13)'),
 (15,'savings_refunds_private.payroll_evidence_versions','savings_refunds_private.payroll_evidence_versions','x.case_id=any($11) or x.deduction_id=any($12)'),
 (16,'savings_refunds_private.payments','savings_refunds_private.payments','x.case_id=any($11)'),
 (17,'savings_refunds_private.events','savings_refunds_private.events','x.case_id=any($11)'),
 (18,'savings_refunds_private.deductions','savings_refunds_private.deductions','x.id=any($12)'),
 (19,'savings_refunds_private.cases','savings_refunds_private.cases','x.id=any($11)'),
 (20,'savings_refunds_private.termination_versions','savings_refunds_private.termination_versions','x.enrollment_id=any($2) or x.source_record_id=any($8)'),
 (21,'savings_holds','public.savings_holds','x.participant_id=$1 or x.enrollment_id=any($2)'),
 (22,'savings_yield_allocations','public.savings_yield_allocations','x.participant_id=$1'),
 (23,'savings_automatic_private.attempts','savings_automatic_private.attempts','x.participant_id=$1 or x.enrollment_id=any($2)'),
 (24,'savings_balance_certifications','public.savings_balance_certifications','x.participant_id=$1 or x.enrollment_id=any($2) or x.record_id=any($8)'),
 (25,'savings_transactions','public.savings_transactions','x.id=any($5)'),
 (26,'savings_contribution_overrides','public.savings_contribution_overrides','x.id=any($6)'),
 (27,'savings_contribution_plans','public.savings_contribution_plans','x.id=any($4)'),
 (28,'savings_requests','public.savings_requests','x.id=any($3)'),
 (29,'savings_beneficiary_authorizations','public.savings_beneficiary_authorizations','x.participant_id=$1 or x.version_id=any($7) or x.expected_version_id=any($7)'),
 (30,'savings_beneficiary_import_rows','public.savings_beneficiary_import_rows','x.participant_id=$1 or x.version_id=any($7) or x.numero_control=$14'),
 (31,'savings_beneficiaries','public.savings_beneficiaries','x.version_id=any($7)'),
 (32,'savings_beneficiary_versions','public.savings_beneficiary_versions','x.id=any($7)'),
 (33,'savings_process_change_events','public.savings_process_change_events','x.participant_id=$1'),
 (34,'savings_legacy_evidence','public.savings_legacy_evidence','x.participant_id=$1 or x.legacy_folio=$14'),
 (35,'savings_audit_events','public.savings_audit_events','x.participant_id=$1'),
 (36,'savings_enrollments','public.savings_enrollments','x.id=any($2)'),
 (37,'savings_review_records','public.savings_review_records','x.id=any($8)'),
 (38,'savings_participants','public.savings_participants','x.id=$1');

-- 3. The removal itself (private: only the service writer below calls it) ---------
create function savings_removal_private.remove(p_participant uuid,p_actor uuid,p_observation jsonb)
 returns jsonb language plpgsql set search_path='' as $function$
declare
 p public.savings_participants%rowtype; s record; part jsonb; snap jsonb:='{}'::jsonb; rows_total integer:=0;
 v_enr uuid[]; v_req uuid[]; v_plan uuid[]; v_tx uuid[]; v_ovr uuid[]; v_ver uuid[]; v_rec uuid[]; v_obs uuid[];
 v_avail uuid[]; v_case uuid[]; v_ded uuid[]; v_evt uuid[]; bal jsonb; contexts jsonb; archive uuid:=gen_random_uuid();
begin
 perform pg_advisory_xact_lock(hashtextextended('savings-removal:'||p_participant,0));
 select * into p from public.savings_participants where id=p_participant for update;
 if p.id is null then raise exception 'SAVINGS_REMOVAL_NOT_FOUND';end if;
 -- The imported sheet rows are found by Folio: it must name this person and nobody else.
 if nullif(btrim(p.legacy_folio),'') is null or (select count(*) from public.savings_participants where legacy_folio=p.legacy_folio)<>1 then
  raise exception 'SAVINGS_REMOVAL_IDENTITY_AMBIGUOUS';end if;
 select to_jsonb(b) into bal from public.savings_participant_balance(p.id) b;
 v_enr:=array(select id from public.savings_enrollments where participant_id=p.id);
 v_req:=array(select id from public.savings_requests where participant_id=p.id or enrollment_id=any(v_enr));
 v_plan:=array(select id from public.savings_contribution_plans where enrollment_id=any(v_enr) or source_request_id=any(v_req));
 v_tx:=array(select id from public.savings_transactions where participant_id=p.id or enrollment_id=any(v_enr));
 v_ovr:=array(select id from public.savings_contribution_overrides where enrollment_id=any(v_enr));
 v_ver:=array(select id from public.savings_beneficiary_versions where participant_id=p.id);
 -- Rows of the imported Google sheets of this Folio (column A), plus any row their
 -- certification points to. A row whose Folio is under correction belongs to nobody yet:
 -- the removal stops instead of guessing.
 v_rec:=array(select r.id from public.savings_review_records r where r.source_folio=p.legacy_folio
  or (r.source_data||coalesce(r.proposed_data,'{}'::jsonb))->>'A'=p.legacy_folio
  union select c.record_id from public.savings_balance_certifications c where c.record_id is not null and (c.participant_id=p.id or c.enrollment_id=any(v_enr)));
 if exists(select 1 from public.savings_review_records r where r.id=any(v_rec) and (r.source_folio is distinct from p.legacy_folio
  or (r.source_data||coalesce(r.proposed_data,'{}'::jsonb))->>'A' is distinct from p.legacy_folio)) then
  raise exception 'SAVINGS_REMOVAL_IDENTITY_AMBIGUOUS';end if;
 v_obs:=array(select id from public.savings_source_observations where record_id=any(v_rec));
 v_avail:=array(select id from public.savings_action_availability where participant_id=p.id);
 v_case:=array(select id from savings_refunds_private.cases where participant_id=p.id);
 v_ded:=array(select id from savings_refunds_private.deductions where participant_id=p.id or case_id=any(v_case) or adjustment_id=any(v_tx));
 v_evt:=array(select id from savings_period_private.attribution_events where participant_id=p.id or transaction_id=any(v_tx));
 -- Deleting a savings request archives its document context (existing trigger); its state
 -- before the removal is kept so a recovery can put it back exactly.
 select coalesce(jsonb_agg(to_jsonb(c) order by c.id),'[]'::jsonb) into contexts from document_evidence_private.contexts c where c.id=any(v_req);
 perform set_config('savings_removal.txid',txid_current()::text,true);
 for s in select * from savings_removal_private.steps order by position loop
  execute format('with d as (delete from %s x where %s returning x.*) select coalesce(jsonb_agg(to_jsonb(d)),''[]''::jsonb) from d',s.target,s.condition)
   into part using p.id,v_enr,v_req,v_plan,v_tx,v_ovr,v_ver,v_rec,v_obs,v_avail,v_case,v_ded,v_evt,p.legacy_folio;
  snap:=snap||jsonb_build_object(s.archive_key,coalesce(snap->s.archive_key,'[]'::jsonb)||part);
  rows_total:=rows_total+jsonb_array_length(part);
 end loop;
 perform set_config('savings_removal.txid','',true);
 if exists(select 1 from public.savings_participants where id=p.id) then raise exception 'SAVINGS_REMOVAL_INCOMPLETE';end if;
 insert into public.savings_registration_removal_archive(id,actor_real_auth_user_id,reason,record_count,snapshots)
 values(archive,p_actor,'Eliminación de ahorrador desde Admin › Ahorro (H-SAVINGS-SAVER-REMOVAL-001). Folio '||p.legacy_folio||'.',1,
  snap||jsonb_build_object('_removal',jsonb_build_object('participant_id',p.id,'folio',p.legacy_folio,'balance',bal,
   'document_contexts',contexts,'loan_observation',p_observation,'removed_at',clock_timestamp(),'rows',rows_total)));
 return jsonb_build_object('removed',true,'participant_id',p.id,'folio',p.legacy_folio,'archive_id',archive,'rows',rows_total,
  'balance',coalesce((bal->>'total')::numeric,0));
end $function$;
revoke all on function savings_removal_private.remove(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- 4. Recovery of one removal (private, run by hand with direct database access) ----
-- Puts every archived row back with its original id, parents first, then the document
-- contexts as they were. Insert triggers of these tables would re-create document evidence
-- or re-audit; they are switched off for the duration of the transaction only.
create function savings_removal_private.restore(p_archive uuid)
 returns jsonb language plpgsql set search_path='' as $function$
declare a public.savings_registration_removal_archive%rowtype; s record; cols text; n integer:=0; part jsonb; t record; trg text[]:='{}';
begin
 select * into a from public.savings_registration_removal_archive where id=p_archive;
 if a.id is null or a.snapshots->'_removal' is null then raise exception 'SAVINGS_RESTORE_UNKNOWN_ARCHIVE';end if;
 if exists(select 1 from public.savings_participants where id=(a.snapshots->'_removal'->>'participant_id')::uuid
  or legacy_folio=a.snapshots->'_removal'->>'folio') then raise exception 'SAVINGS_RESTORE_CONFLICT';end if;
 for t in select g.tgrelid::regclass rel,g.tgname from pg_trigger g join savings_removal_private.steps st on st.target=g.tgrelid
  where not g.tgisinternal and g.tgenabled<>'D' union select g.tgrelid::regclass,g.tgname from pg_trigger g
  where g.tgrelid='document_evidence_private.contexts'::regclass and not g.tgisinternal and g.tgenabled<>'D' loop
  execute format('alter table %s disable trigger %I',t.rel,t.tgname);trg:=trg||(t.rel::text||'|'||t.tgname);
 end loop;
 for s in select * from savings_removal_private.steps order by position desc loop
  part:=coalesce(a.snapshots->s.archive_key,'[]'::jsonb);
  if jsonb_array_length(part)=0 then continue;end if;
  select string_agg(quote_ident(attname),',' order by attnum) into cols from pg_attribute
   where attrelid=s.target and attnum>0 and not attisdropped and attgenerated='';
  execute format('insert into %s (%s) overriding system value select %s from jsonb_populate_recordset(null::%s,$1)',s.target,cols,cols,s.target) using part;
  n:=n+jsonb_array_length(part);
 end loop;
 update document_evidence_private.contexts c set state=o->>'state',archived_at=(o->>'archived_at')::timestamptz
 from jsonb_array_elements(coalesce(a.snapshots->'_removal'->'document_contexts','[]'::jsonb)) o where c.id=(o->>'id')::uuid;
 foreach cols in array trg loop execute format('alter table %s enable trigger %I',split_part(cols,'|',1),split_part(cols,'|',2));end loop;
 if n<>(a.snapshots->'_removal'->>'rows')::integer then raise exception 'SAVINGS_RESTORE_INCOMPLETE';end if;
 return jsonb_build_object('restored',true,'archive_id',a.id,'rows',n);
end $function$;
revoke all on function savings_removal_private.restore(uuid) from public,anon,authenticated,service_role;

-- 5. Context for the Edge function (who asks, which Folio(s) to check for loans) ----
create function public.get_admin_savings_removal_context(p_participant_id uuid)
 returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare p public.savings_participants%rowtype; folios text[];
begin
 if auth.uid() is null or not public.has_admin_permission('savings.read') then raise exception 'SAVINGS_READ_DENIED' using errcode='42501';end if;
 select * into p from public.savings_participants where id=p_participant_id;
 if p.id is null then raise exception 'SAVINGS_REMOVAL_NOT_FOUND';end if;
 folios:=array(select distinct f from unnest(array[p.legacy_folio,(select numero_control from public.affiliates where id=p.affiliate_id)]) f
  where nullif(btrim(f),'') is not null order by f);
 if cardinality(folios)=0 then raise exception 'SAVINGS_REMOVAL_IDENTITY_AMBIGUOUS';end if;
 return jsonb_build_object('actor',auth.uid(),'session',auth.jwt()->>'session_id','effective_affiliate',public.get_effective_affiliate_id(),
  'participant_id',p.id,'folios',to_jsonb(folios));
end $function$;
revoke all on function public.get_admin_savings_removal_context(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_admin_savings_removal_context(uuid) to authenticated;

-- 6. Service writer: only the Edge function, after reading the loans live ----------
create function public.service_savings_saver_removal(p_actor uuid,p_session uuid,p_effective_affiliate uuid,p_participant_id uuid,p_observation jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $function$
declare ctx jsonb; original_claims text; result jsonb; observed timestamptz;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'SAVINGS_SERVICE_REQUIRED' using errcode='42501';end if;
 if p_actor is null or p_session is null or p_participant_id is null
  or not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor and (not_after is null or not_after>now())) then
  raise exception 'SAVINGS_CONTEXT_CHANGED' using errcode='42501';end if;
 original_claims:=current_setting('request.jwt.claims',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'session_id',p_session,'role','authenticated')::text,true);
 if public.get_effective_affiliate_id() is distinct from p_effective_affiliate then raise exception 'SAVINGS_CONTEXT_CHANGED' using errcode='42501';end if;
 ctx:=public.get_admin_savings_removal_context(p_participant_id);
 -- The loan reading must be about exactly this person's Folio(s), recent and complete.
 begin observed:=(p_observation->>'observed_at')::timestamptz;exception when others then observed:=null;end;
 if jsonb_typeof(p_observation) is distinct from 'object' or jsonb_typeof(p_observation->'loans') is distinct from 'array'
  or observed is null or observed<now()-interval '5 minutes' or observed>now()+interval '1 minute'
  or (select coalesce(jsonb_agg(f order by f),'[]'::jsonb) from jsonb_array_elements_text(coalesce(p_observation->'folios','[]'::jsonb)) f) is distinct from ctx->'folios'
  or exists(select 1 from jsonb_array_elements(p_observation->'loans') l where not (ctx->'folios') ? (l->>'folio')
   or coalesce(l->>'status','') not in ('LIQUIDADO','PAGO DE MAS','LIQUIDADO O PAGO DE MAS','AL CORRIENTE','SALDO ATRASADO')) then
  raise exception 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE';end if;
 if exists(select 1 from jsonb_array_elements(p_observation->'loans') l where l->>'status' in ('AL CORRIENTE','SALDO ATRASADO')) then
  raise exception 'SAVINGS_REMOVAL_ACTIVE_LOAN';end if;
 result:=savings_removal_private.remove(p_participant_id,p_actor,p_observation);
 perform set_config('request.jwt.claims',coalesce(original_claims,''),true);
 return result;
end $function$;
revoke all on function public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb) to service_role;

notify pgrst,'reload schema';
commit;
