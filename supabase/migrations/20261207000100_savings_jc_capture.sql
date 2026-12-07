begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- H-SAVINGS-JC-EDITABLE-001 · Reporte JC editable.
-- The captured value is the definitive value of each cell. Every capture is a NEW
-- row (append-only) plus, when the amount changes, a NEW ledger movement and an
-- invisible audit event. The certification snapshot, existing movements and the
-- imported evidence are never edited or deleted.

-- 0. Private schema, live backups and drift guard -----------------------------
create schema savings_jc_private;
revoke all on schema savings_jc_private from public,anon,authenticated,service_role;

create table savings_jc_private.function_backup(
 signature text primary key,
 md5 text not null,
 definition text not null,
 acl text,
 captured_at timestamptz not null default clock_timestamp()
);
alter table savings_jc_private.function_backup enable row level security;
alter table savings_jc_private.function_backup force row level security;
revoke all on savings_jc_private.function_backup from public,anon,authenticated,service_role;

-- Stops the release if production drifted from the reviewed definitions.
do $$
declare f record;
begin
 for f in select * from (values
  ('public.get_admin_savings_jc_report()','9c7b89f8ed6c9929d8699e1394b279af'),
  ('public.savings_workspace_history(uuid)','0c0119d1ffaec313aff4ad1aa1427279'),
  ('public.savings_workspace_receipts(uuid)','c97fd6e9832d898ac963d81516758d44'),
  ('public.get_admin_savings_account(uuid,date)','c06b601682f9486cf0fca385d39489de'),
  ('public.get_admin_savings_withdrawal_history(text,text,integer,integer)','dca55accf3a419447dfa8a022b4558d0'),
  ('public.get_admin_savings_reconciliation(date)','0821f8dd4a40fd6578095a70b53c09a8'),
  ('public.get_admin_savings_rh_report(text,integer,integer,integer)','f0f9552c483bf24f421f40793a68f781'),
  ('public.get_admin_savings_period_report(date,date)','d929011807a6b2ad75949e601865925f'),
  ('public.get_admin_savings_dashboard(uuid)','70ff5265417984b960fa8cae88e79624'),
  ('savings_period_private.projection_before(uuid)','2a9dedcc4dfb517d2d14530298e7dfa6'),
  ('savings_period_private.resolve_origin(uuid,date,uuid[])','89fb9161a57223e8a8c4652aff624357'),
  ('savings_period_private.composition(uuid,date)','52e9f396117a5a4c6826eff24a490383'),
  ('savings_read_private.self_version(uuid,jsonb,date)','8e65333705be2eb9686380f3bbb679ec'),
  ('savings_automatic_private.apply_receipt(uuid,uuid,date,numeric,integer,text,uuid,jsonb)','53fd949392218e2ca3e34132d5c30c85')
 ) v(sig,expected) loop
  if to_regprocedure(f.sig) is null then raise exception 'H_JC_EDITABLE_MISSING:%',f.sig;end if;
  if md5(pg_get_functiondef(to_regprocedure(f.sig)))<>f.expected then raise exception 'H_JC_EDITABLE_DRIFT:%',f.sig;end if;
  insert into savings_jc_private.function_backup(signature,md5,definition,acl)
  select f.sig,f.expected,pg_get_functiondef(p.oid),p.proacl::text from pg_proc p where p.oid=to_regprocedure(f.sig);
 end loop;
end $$;

-- Exact, single-occurrence text replacement over the reviewed live definition.
-- Some live bodies use CRLF line endings: the replacement keeps the body's own style.
create function savings_jc_private.patch(p_signature text,p_from text,p_to text)
returns void language plpgsql set search_path='' as $$
declare d text:=pg_get_functiondef(to_regprocedure(p_signature)); n integer; f text:=p_from; t text:=p_to;
begin
 n:=(length(d)-length(replace(d,f,'')))/greatest(length(f),1);
 if n=0 and position(E'\r\n' in d)>0 then
  f:=replace(p_from,E'\n',E'\r\n');t:=replace(p_to,E'\n',E'\r\n');
  n:=(length(d)-length(replace(d,f,'')))/greatest(length(f),1);
 end if;
 if n<>1 then raise exception 'H_JC_EDITABLE_PATCH:%:%',p_signature,n;end if;
 execute replace(d,f,t);
end $$;
revoke all on function savings_jc_private.patch(text,text,text) from public,anon,authenticated,service_role;

-- 1. Capture tables (append-only, no client access) ---------------------------
create table public.savings_jc_captures(
 id uuid primary key default extensions.gen_random_uuid(),
 participant_id uuid not null references public.savings_participants(id) on delete restrict,
 kind text not null check(kind in ('DATE','OPENING')),
 contribution_date date,
 route text check(route in ('CERTIFIED','RECEIPT')),
 enrollment_id uuid references public.savings_enrollments(id) on delete restrict,
 amount numeric(14,2) not null check(amount>=0),
 previous_amount numeric(14,2),
 override_id uuid references public.savings_contribution_overrides(id) on delete restrict,
 transaction_id uuid references public.savings_transactions(id) on delete restrict,
 version_number integer not null check(version_number>0),
 actor_auth_user_id uuid not null references auth.users(id) on delete restrict,
 client_action_id uuid not null unique,
 created_at timestamptz not null default clock_timestamp(),
 constraint savings_jc_capture_shape check(
  (kind='DATE' and contribution_date is not null and route is not null)
  or (kind='OPENING' and contribution_date is null and route is null and override_id is null)),
 constraint savings_jc_capture_receipt check(route is distinct from 'RECEIPT' or (override_id is not null and enrollment_id is not null))
);
create unique index savings_jc_captures_version_idx on public.savings_jc_captures(participant_id,kind,coalesce(contribution_date,date '0001-01-01'),version_number);
create index savings_jc_captures_override_idx on public.savings_jc_captures(override_id) where override_id is not null;

create table public.savings_jc_withdrawal_entries(
 id uuid primary key default extensions.gen_random_uuid(),
 entry_key text not null check(entry_key ~ '^(IMPORT|APP|ADMIN):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
 origin text not null check(origin in ('IMPORT','APP','ADMIN')),
 participant_id uuid not null references public.savings_participants(id) on delete restrict,
 version_number integer not null check(version_number>0),
 withdrawal_on date not null,
 amount numeric(14,2) not null check(amount>=0),
 category text check(length(category)<=60),
 -- Part of the withdrawal already outside this record: IMPORT original (inside the
 -- certified opening), APP delivered by its own movements, ADMIN zero.
 base_amount numeric(14,2) not null,
 previous jsonb not null default '{}'::jsonb,
 transaction_id uuid references public.savings_transactions(id) on delete restrict,
 actor_auth_user_id uuid not null references auth.users(id) on delete restrict,
 client_action_id uuid not null unique,
 created_at timestamptz not null default clock_timestamp(),
 unique(entry_key,version_number),
 check(split_part(entry_key,':',1)=origin)
);
create index savings_jc_withdrawal_entries_participant_idx on public.savings_jc_withdrawal_entries(participant_id);

create table public.savings_jc_review_events(
 id uuid primary key default extensions.gen_random_uuid(),
 participant_id uuid not null references public.savings_participants(id) on delete restrict,
 reviewed boolean not null,
 actor_auth_user_id uuid not null references auth.users(id) on delete restrict,
 client_action_id uuid not null unique,
 created_at timestamptz not null default clock_timestamp()
);
create index savings_jc_review_events_participant_idx on public.savings_jc_review_events(participant_id,created_at desc);

do $$
declare t text;
begin
 foreach t in array array['savings_jc_captures','savings_jc_withdrawal_entries','savings_jc_review_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger %I before delete or update on public.%I for each row execute function public.reject_savings_history_mutation()',t||'_append_only',t);
 end loop;
end $$;

-- 2. Report core (one source for the grid, the Excel and every writer) ---------
create function savings_jc_private.report(p_participant uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 -- Owner decision 2026-11-27: columns start with the first discount after the June 2026 close.
 start_on constant date:=date '2026-07-05';
 today date:=(now() at time zone 'America/Hermosillo')::date;
 result jsonb;
begin
 with part as materialized (
  select p.id,p.legacy_folio folio,p.current_process,public.savings_affiliate_display_name(p.id) nombre,
   a.financial_employee_category_code categoria
  from public.savings_participants p
  left join public.affiliates a on a.id=p.affiliate_id and a.numero_control=p.legacy_folio and not coalesce(a.is_archived,false)
  where p.data_classification='CANONICAL' and (p_participant is null or p.id=p_participant)
 ), cert as materialized (
  select c.participant_id,c.cutoff_on,c.record_id,
   c.source_snapshot->'source'||coalesce(c.source_snapshot->'proposal','{}'::jsonb) approved
  from public.savings_balance_certifications c join part on part.id=c.participant_id
 ), hist as materialized (
  -- Dated discounts recorded before the certification cutoff (already inside the certified opening).
  select c.participant_id,left(f->>'label',10)::date on_date,
   coalesce(public.savings_panel_number(c.approved->(f->>'key')),0) amount
  from cert c join public.savings_review_records r on r.id=c.record_id
  cross join lateral jsonb_array_elements(r.field_defs) f
  where f->>'label' ~ '^\d{4}-\d{2}-\d{2}' and f->>'label' like '%Descuento registrado%'
   and left(f->>'label',10)::date between start_on and c.cutoff_on
 ), tx as materialized (
  select t.participant_id,t.transaction_type,t.contribution_date,t.idempotency_key,
   case when t.direction='CREDIT' then t.amount else -t.amount end signed,
   case
    when t.transaction_type='REGULARIZATION' then 'OPENING'
    when t.transaction_type='WITHDRAWAL' then 'WITHDRAWAL'
    -- Captured «Saldo inicial» and captured withdrawals have their own columns.
    when t.transaction_type='ADJUSTMENT' and t.contribution_date is null and starts_with(t.idempotency_key,'SAVINGS_JC_OPENING:') then 'OPENING_ADJ'
    when t.transaction_type='ADJUSTMENT' and t.contribution_date is null and starts_with(t.idempotency_key,'SAVINGS_JC_WITHDRAWAL:') then 'JC_WITHDRAWAL'
    when t.transaction_type in ('CONTRIBUTION','ADJUSTMENT','REVERSAL') and t.contribution_date>=start_on then 'DATED'
    when t.transaction_type in ('ADJUSTMENT','REVERSAL') and t.contribution_date is null then 'ADJUSTMENT'
    else 'UNSUPPORTED' end kind
  from public.savings_transactions t join part on part.id=t.participant_id
 ), cells as materialized (
  -- A captured date is history + its capture movements = the captured value.
  select participant_id,on_date,sum(amount) amount from (
   select participant_id,on_date,amount from hist
   union all select participant_id,contribution_date,signed from tx where kind='DATED') z
  group by 1,2
 ), report_dates as (
  select d::date on_date from generate_series(start_on::timestamp,today::timestamp,interval '1 day') g(d)
  where public.savings_next_contribution_date(d::date,'PROCESS_1')=d::date
   or public.savings_next_contribution_date(d::date,'JUB')=d::date
  union select on_date from cells
 ), imported as materialized (
  select r.id record_id,r.source_row,x.d,p.id participant_id,p.current_process,c.cutoff_on,
   public.savings_panel_date(x.d->>'D') on_date,public.savings_panel_number(x.d->'G') amount
  from public.savings_review_records r
  cross join lateral (select r.source_data||coalesce(r.proposed_data,'{}'::jsonb) d) x
  left join public.savings_participants p on p.legacy_folio=x.d->>'A' and p.data_classification='CANONICAL'
  left join cert c on c.participant_id=p.id
  where r.source_sheet='Solicitud de retiro' and (p_participant is null or p.id=p_participant)
 ), entries as materialized (
  select distinct on (e.entry_key) e.*,
   (select min(x.created_at) from public.savings_jc_withdrawal_entries x where x.entry_key=e.entry_key) first_at
  from public.savings_jc_withdrawal_entries e
  where p_participant is null or e.participant_id=p_participant
  order by e.entry_key,e.version_number desc
 ), runtime as materialized (
  select q.id,q.participant_id,q.request_type,q.withdrawal_kind,q.continue_saving,q.status,q.metadata,
   q.requested_amount,q.submitted_at,q.settled_at,p.folio,p.current_process,p.nombre,
   (select -sum(t.signed) from tx t where t.kind='WITHDRAWAL' and t.participant_id=q.participant_id
     and split_part(t.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT')
     and split_part(t.idempotency_key,':',2)=q.id::text) paid
  from public.savings_requests q join part p on p.id=q.participant_id
  where q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL') and q.status not in ('REJECTED','CANCELLED')
 ), withdrawal_rows as materialized (
  -- opening_part: amount already inside the certified opening. A captured amount of
  -- zero hides the row everywhere (aplica HIDDEN) but keeps its opening part.
  select 'IMPORT' origen,i.source_row::bigint ord,i.participant_id,i.d->>'A' folio,
   case when upper(btrim(coalesce(i.d->>'B',''))) in ('1','3','JUB') then upper(btrim(i.d->>'B'))
    else coalesce(case i.current_process when 'PROCESS_1' then '1' when 'PROCESS_3' then '3' when 'JUB' then 'JUB' end,nullif(btrim(i.d->>'B'),'')) end proceso,
   coalesce(case when i.participant_id is not null then public.savings_affiliate_display_name(i.participant_id) end,
    (select case when count(*)=1 then max(a.full_name) end from public.affiliates a where a.numero_control=i.d->>'A' and not coalesce(a.is_archived,false)),
    'Identidad por revisar') nombre,
   case when e.id is not null then e.withdrawal_on else i.on_date end fecha,
   case when e.id is not null then e.category else nullif(btrim(coalesce(i.d->>'E','')),'') end categoria,
   nullif(btrim(coalesce(i.d->>'F','')),'') continua,
   case when e.id is not null then e.amount else i.amount end monto,nullif(btrim(coalesce(i.d->>'H','')),'') estado,
   case when e.id is not null and e.amount=0 then 'HIDDEN'
    when e.id is not null then case when e.withdrawal_on<start_on then 'INITIAL' else 'COLUMN' end
    when i.on_date is null or i.amount is null then 'INVALID'
    when i.on_date<start_on then 'INITIAL'
    when i.cutoff_on is not null and i.on_date<=i.cutoff_on then 'COLUMN'
    else 'INVALID' end aplica,
   coalesce(i.amount,0) opening_part,'IMPORT:'||i.record_id ref,i.participant_id is not null editable
  from imported i left join entries e on e.entry_key='IMPORT:'||i.record_id
  union all
  select 'APP',extract(epoch from r.submitted_at)::bigint,r.participant_id,r.folio,
   case coalesce(r.metadata->>'process',r.current_process) when 'PROCESS_1' then '1' when 'PROCESS_3' then '3' when 'JUB' then 'JUB' end,
   r.nombre,
   case when e.id is not null then e.withdrawal_on else (coalesce(r.settled_at,r.submitted_at) at time zone 'America/Hermosillo')::date end,
   case when e.id is not null then e.category
    when r.withdrawal_kind='TOTAL' then 'Completo' when r.withdrawal_kind='PARTIAL' then 'Parcial'
    when r.withdrawal_kind='EXTRAORDINARY' or r.request_type='EXTRAORDINARY_WITHDRAWAL' then 'Extraordinario' end,
   case when r.continue_saving then 'SI' when r.continue_saving is false then 'NO' end,
   case when e.id is not null then e.amount when r.status='SETTLED' then r.paid else r.requested_amount end,
   case r.status when 'SETTLED' then 'Completado' when 'APPROVED' then 'Aprobado, sin entregar'
    when 'UNDER_REVIEW' then 'En revisión, sin entregar' else 'Solicitado, sin entregar' end,
   case when e.id is not null and e.amount=0 then 'HIDDEN'
    when e.id is not null then case when e.withdrawal_on<start_on then 'INITIAL' else 'COLUMN' end
    when r.status<>'SETTLED' then 'PENDING' when coalesce(r.paid,0)<=0 then 'INVALID' else 'COLUMN' end,
   0::numeric,'APP:'||r.id,r.status='SETTLED' and coalesce(r.paid,0)>0
  from runtime r left join entries e on e.entry_key='APP:'||r.id
  union all
  -- Withdrawals registered from the report: not a request, no documents.
  select 'ADMIN',extract(epoch from e.first_at)::bigint,e.participant_id,p.folio,
   case p.current_process when 'PROCESS_1' then '1' when 'PROCESS_3' then '3' when 'JUB' then 'JUB' end,
   p.nombre,e.withdrawal_on,e.category,null,e.amount,'Completado',
   case when e.amount=0 then 'HIDDEN' when e.withdrawal_on<start_on then 'INITIAL' else 'COLUMN' end,
   0::numeric,e.entry_key,true
  from entries e join part p on p.id=e.participant_id where e.origin='ADMIN'
 ), people as (
  select part.*,
   coalesce((select sum(signed) from tx where tx.participant_id=part.id),0) saldo,
   coalesce((select sum(signed) from tx where tx.participant_id=part.id and kind in ('OPENING','OPENING_ADJ')),0)
    -coalesce((select sum(amount) from hist where hist.participant_id=part.id),0)
    +coalesce((select sum(case when w.aplica in ('COLUMN','HIDDEN') then w.opening_part
       when w.aplica='INITIAL' then w.opening_part-w.monto else 0 end)
      from withdrawal_rows w where w.participant_id=part.id),0) inicial,
   coalesce((select sum(amount) from cells where cells.participant_id=part.id),0) celdas_total,
   coalesce((select sum(monto) from withdrawal_rows w where w.participant_id=part.id and w.aplica='COLUMN'),0) retiros,
   coalesce((select sum(signed) from tx where tx.participant_id=part.id and kind='ADJUSTMENT'),0) ajustes,
   (select coalesce(jsonb_object_agg(on_date::text,amount),'{}'::jsonb) from cells where cells.participant_id=part.id and amount<>0) celdas,
   coalesce((select v.reviewed from public.savings_jc_review_events v where v.participant_id=part.id order by v.created_at desc,v.id desc limit 1),false) reviewed
  from part
 )
 select jsonb_build_object(
  'today',today,'start_on',start_on,'generated_at',now(),
  'dates',(select coalesce(jsonb_agg(on_date order by on_date),'[]'::jsonb) from report_dates),
  'people',(select coalesce(jsonb_agg(jsonb_build_object('folio',folio,'nombre',nombre,
     'proceso',case current_process when 'PROCESS_1' then '1' when 'PROCESS_3' then '3' when 'JUB' then 'JUB' else current_process end,
     'categoria',categoria,'saldo',saldo,'inicial',inicial,'retiros',retiros,'ajustes',ajustes,'celdas',celdas,
     'pid',id,'reviewed',reviewed)),'[]'::jsonb) from people),
  'withdrawals',(select coalesce(jsonb_agg(jsonb_build_object('origen',origen,'folio',folio,'proceso',proceso,'nombre',nombre,
     'fecha',fecha,'categoria',categoria,'continua',continua,'monto',monto,'estado',estado,'aplica',aplica,
     'ref',ref,'pid',participant_id,'editable',editable)
     order by fecha,origen desc,ord),'[]'::jsonb) from withdrawal_rows where aplica<>'HIDDEN'),
  'unsupported',exists(select 1 from tx where kind='UNSUPPORTED'),
  'withdrawal_invalid',exists(select 1 from withdrawal_rows where aplica='INVALID'),
  'mismatch',exists(select 1 from people where inicial+celdas_total-retiros+ajustes<>saldo)
 ) into result;
 if (result->>'unsupported')::boolean then raise exception 'SAVINGS_JC_UNSUPPORTED_MOVEMENT';end if;
 if (result->>'withdrawal_invalid')::boolean then raise exception 'SAVINGS_JC_WITHDRAWAL_INVALID';end if;
 if (result->>'mismatch')::boolean then raise exception 'SAVINGS_JC_RECONCILIATION_FAILED';end if;
 return result-'unsupported'-'withdrawal_invalid'-'mismatch';
end $$;
revoke all on function savings_jc_private.report(uuid) from public,anon,authenticated,service_role;

-- Public report: same payload and permission as before (grid-only keys removed).
create or replace function public.get_admin_savings_jc_report()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.has_admin_permission('savings.reports') then
  raise exception 'SAVINGS_REPORT_DENIED' using errcode='42501';
 end if;
 result:=savings_jc_private.report(null);
 return result||jsonb_build_object(
  'people',(select coalesce(jsonb_agg(p-array['pid','reviewed'] order by o),'[]'::jsonb) from jsonb_array_elements(result->'people') with ordinality x(p,o)),
  'withdrawals',(select coalesce(jsonb_agg(w-array['ref','pid','editable'] order by o),'[]'::jsonb) from jsonb_array_elements(result->'withdrawals') with ordinality x(w,o)));
end $$;

-- 3. Helpers for the editable grid --------------------------------------------
create function savings_jc_private.actor()
returns uuid language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.has_admin_permission('savings.approve') or not public.has_admin_permission('savings.write') then
  raise exception 'SAVINGS_JC_EDIT_DENIED' using errcode='42501';
 end if;
 return auth.uid();
end $$;

create function savings_jc_private.capture_effect()
returns numeric language sql stable security definer set search_path='' as $$
 select coalesce(sum(case t.direction when 'CREDIT' then t.amount else -t.amount end),0)
 from public.savings_transactions t join public.savings_participants p on p.id=t.participant_id and p.data_classification='CANONICAL'
 where starts_with(t.idempotency_key,'SAVINGS_JC_');
$$;

create function savings_jc_private.person_result(p_participant uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('person',r->'people'->0,
  'withdrawals',coalesce((select jsonb_agg(w) from jsonb_array_elements(r->'withdrawals') w where w->>'pid'=p_participant::text),'[]'::jsonb),
  'capture_effect',savings_jc_private.capture_effect(),'today',r->'today')
 from (select savings_jc_private.report(p_participant) r) x;
$$;

create function savings_jc_private.audit(p_actor uuid,p_participant uuid,p_action text,p_target text,p_before jsonb,p_after jsonb,p_key uuid)
returns void language sql security definer set search_path='' as $$
 insert into public.savings_audit_events(actor_real_auth_user_id,usuario_contexto_affiliate_id,participant_id,resource,action,target_id,before_data,after_data,reason,client_action_id)
 select p_actor,p.affiliate_id,p.id,'savings_jc_report',p_action,p_target,p_before,p_after,'',p_key
 from public.savings_participants p where p.id=p_participant;
$$;

do $$
declare f text;
begin
 foreach f in array array['savings_jc_private.actor()','savings_jc_private.capture_effect()','savings_jc_private.person_result(uuid)',
  'savings_jc_private.audit(uuid,uuid,text,text,jsonb,jsonb,uuid)'] loop
  execute 'revoke all on function '||f||' from public,anon,authenticated,service_role';
 end loop;
end $$;

-- 4. Public grid read ----------------------------------------------------------
create function public.get_admin_savings_jc_grid()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.has_admin_permission('savings.reports') then
  raise exception 'SAVINGS_REPORT_DENIED' using errcode='42501';
 end if;
 result:=savings_jc_private.report(null);
 return result||jsonb_build_object(
  'can_edit',public.has_admin_permission('savings.approve') and public.has_admin_permission('savings.write'),
  -- Which payroll calendar each column belongs to (gray, non-editable cells otherwise).
  'date_rules',(select coalesce(jsonb_object_agg(d,jsonb_build_object(
     'PROCESS_1',public.savings_next_contribution_date(d::date,'PROCESS_1')=d::date,
     'PROCESS_3',public.savings_next_contribution_date(d::date,'PROCESS_3')=d::date,
     'JUB',public.savings_next_contribution_date(d::date,'JUB')=d::date)),'{}'::jsonb)
    from jsonb_array_elements_text(result->'dates') d),
  'capture_effect',savings_jc_private.capture_effect());
end $$;

-- 5. Writers -------------------------------------------------------------------
-- Date cell. Up to the certification cutoff the value lives inside the certified
-- opening: the difference is a dated adjustment (effective on the cutoff). After it,
-- the value is a confirmed receipt (new receipt version + difference movement),
-- exactly like an applied discount, so receipts, reconciliation, Atención and the
-- automatic application keep agreeing with it.
create function public.save_admin_savings_jc_cell(p_participant_id uuid,p_date date,p_amount numeric,p_client_action_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 start_on constant date:=date '2026-07-05';
 actor uuid:=savings_jc_private.actor(); today date:=public.savings_operation_today();
 p public.savings_participants%rowtype; c public.savings_balance_certifications%rowtype;
 en public.savings_enrollments%rowtype; ov public.savings_contribution_overrides%rowtype;
 prior public.savings_jc_captures%rowtype; done public.savings_jc_captures%rowtype;
 current_report jsonb; cell numeric; posted numeric; delta numeric; new_actual numeric; expected numeric;
 route text; capture_id uuid:=extensions.gen_random_uuid(); tx_id uuid; override_id uuid;
begin
 if p_client_action_id is null then raise exception 'SAVINGS_JC_INVALID' using errcode='22023';end if;
 select * into done from public.savings_jc_captures where client_action_id=p_client_action_id;
 if found then
  if done.participant_id is distinct from p_participant_id or done.contribution_date is distinct from p_date or done.amount is distinct from p_amount
   then raise exception 'SAVINGS_IDEMPOTENCY_CONFLICT';end if;
  return savings_jc_private.person_result(p_participant_id);
 end if;
 if p_participant_id is null or p_amount is null or p_amount<0 or p_amount>999999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
 if p_date is null or p_date<start_on or p_date>today then raise exception 'SAVINGS_JC_DATE_INVALID' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('savings-config',0));
 select * into p from public.savings_participants where id=p_participant_id and data_classification='CANONICAL';
 if not found then raise exception 'SAVINGS_JC_PARTICIPANT_INVALID' using errcode='22023';end if;
 if not (public.savings_next_contribution_date(p_date,'PROCESS_1')=p_date or public.savings_next_contribution_date(p_date,'JUB')=p_date
  or exists(select 1 from public.savings_transactions t where t.participant_id=p.id and t.contribution_date=p_date)) then
  raise exception 'SAVINGS_JC_DATE_INVALID' using errcode='22023';end if;
 current_report:=savings_jc_private.report(p.id);
 cell:=coalesce((current_report->'people'->0->'celdas'->>p_date::text)::numeric,0);
 delta:=p_amount-cell;
 select * into c from public.savings_balance_certifications where participant_id=p.id;
 select * into prior from public.savings_jc_captures where participant_id=p.id and kind='DATE' and contribution_date=p_date order by version_number desc limit 1;
 route:=case when c.id is not null and p_date<=c.cutoff_on then 'CERTIFIED' else 'RECEIPT' end;
 if route='CERTIFIED' then
  if delta=0 and prior.id is not null and prior.amount=p_amount then return savings_jc_private.person_result(p.id);end if;
  if delta<>0 then
   insert into public.savings_transactions(participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,contribution_date,idempotency_key,data_classification,created_by_auth_user_id)
   values(p.id,c.enrollment_id,'ADJUSTMENT','CAPITAL',case when delta>0 then 'CREDIT' else 'DEBIT' end,abs(delta),c.cutoff_on,p_date,'SAVINGS_JC_CERTIFIED:'||capture_id,'CANONICAL',actor)
   returning id into tx_id;
  end if;
 else
  -- The enrollment whose calendar contains the date; otherwise the one already holding it; otherwise the latest.
  select e.* into en from public.savings_enrollments e where e.participant_id=p.id and e.data_classification='CANONICAL'
  order by exists(select 1 from public.generate_savings_schedule(e.id,p_date,p_date)) desc,
   exists(select 1 from public.savings_contribution_overrides o where o.enrollment_id=e.id and o.contribution_date=p_date) desc,
   exists(select 1 from public.savings_transactions t where t.enrollment_id=e.id and t.contribution_date=p_date) desc,
   e.sequence_number desc limit 1;
  if en.id is null then raise exception 'SAVINGS_JC_ENROLLMENT_REQUIRED' using errcode='22023';end if;
  select * into ov from public.savings_contribution_overrides where enrollment_id=en.id and contribution_date=p_date order by version_number desc limit 1;
  select coalesce(sum(case direction when 'CREDIT' then amount else -amount end),0) into posted
  from public.savings_transactions where enrollment_id=en.id and contribution_date=p_date and component='CAPITAL' and data_classification='CANONICAL';
  new_actual:=posted+delta;
  if new_actual<0 then raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
  if delta=0 and ov.id is not null and ov.actual_amount=new_actual then return savings_jc_private.person_result(p.id);end if;
  select s.expected_amount into expected from public.generate_savings_schedule(en.id,p_date,p_date) s;
  expected:=coalesce(expected,ov.expected_amount,new_actual);
  insert into public.savings_contribution_overrides(enrollment_id,contribution_date,expected_amount,actual_amount,version_number,reason,editor_auth_user_id,client_action_id,entry_source)
  values(en.id,p_date,expected,new_actual,coalesce(ov.version_number,0)+1,'Descuento confirmado',actor,p_client_action_id,'MANUAL')
  returning id into override_id;
  if delta<>0 then
   insert into public.savings_transactions(participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,contribution_date,expected_amount,actual_amount,difference_amount,idempotency_key,data_classification,created_by_auth_user_id)
   values(p.id,en.id,case when delta>0 and not exists(select 1 from public.savings_transactions anchor where anchor.enrollment_id=en.id and anchor.contribution_date=p_date
     and anchor.transaction_type='CONTRIBUTION' and anchor.component='CAPITAL' and anchor.data_classification='CANONICAL') then 'CONTRIBUTION' else 'ADJUSTMENT' end,
    'CAPITAL',case when delta>0 then 'CREDIT' else 'DEBIT' end,abs(delta),p_date,p_date,expected,new_actual,new_actual-expected,'SAVINGS_JC_RECEIPT:'||capture_id,'CANONICAL',actor)
   returning id into tx_id;
  end if;
  update public.savings_enrollments set first_actual_contribution_date=case when c.enrollment_id=en.id then public.savings_panel_date(c.command->>'first_date') else
   (select min(o.contribution_date) from (select distinct on (contribution_date) contribution_date,actual_amount from public.savings_contribution_overrides where enrollment_id=en.id order by contribution_date,version_number desc)o where o.actual_amount>0) end
  where id=en.id;
 end if;
 insert into public.savings_jc_captures(id,participant_id,kind,contribution_date,route,enrollment_id,amount,previous_amount,override_id,transaction_id,version_number,actor_auth_user_id,client_action_id)
 values(capture_id,p.id,'DATE',p_date,route,case when route='RECEIPT' then en.id else c.enrollment_id end,p_amount,cell,override_id,tx_id,coalesce(prior.version_number,0)+1,actor,p_client_action_id);
 perform savings_jc_private.audit(actor,p.id,'JC_CAPTURE_DATE',p.id||':'||p_date,jsonb_build_object('amount',cell),
  jsonb_build_object('amount',p_amount,'date',p_date,'route',route,'capture_id',capture_id,'transaction_id',tx_id,'override_id',override_id),p_client_action_id);
 return savings_jc_private.person_result(p.id);
end $$;

-- «Saldo inicial»: the difference is a capital adjustment the report keeps in that column.
create function public.save_admin_savings_jc_opening(p_participant_id uuid,p_amount numeric,p_client_action_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=savings_jc_private.actor();
 p public.savings_participants%rowtype; c public.savings_balance_certifications%rowtype;
 prior public.savings_jc_captures%rowtype; done public.savings_jc_captures%rowtype;
 opening numeric; delta numeric; capture_id uuid:=extensions.gen_random_uuid(); tx_id uuid;
begin
 if p_client_action_id is null then raise exception 'SAVINGS_JC_INVALID' using errcode='22023';end if;
 select * into done from public.savings_jc_captures where client_action_id=p_client_action_id;
 if found then
  if done.participant_id is distinct from p_participant_id or done.kind<>'OPENING' or done.amount is distinct from p_amount then raise exception 'SAVINGS_IDEMPOTENCY_CONFLICT';end if;
  return savings_jc_private.person_result(p_participant_id);
 end if;
 if p_participant_id is null or p_amount is null or p_amount<0 or p_amount>999999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('savings-config',0));
 select * into p from public.savings_participants where id=p_participant_id and data_classification='CANONICAL';
 if not found then raise exception 'SAVINGS_JC_PARTICIPANT_INVALID' using errcode='22023';end if;
 opening:=(savings_jc_private.report(p.id)->'people'->0->>'inicial')::numeric;
 delta:=p_amount-opening;
 if delta=0 then return savings_jc_private.person_result(p.id);end if;
 select * into c from public.savings_balance_certifications where participant_id=p.id;
 select * into prior from public.savings_jc_captures where participant_id=p.id and kind='OPENING' order by version_number desc limit 1;
 insert into public.savings_transactions(participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,contribution_date,idempotency_key,data_classification,created_by_auth_user_id)
 values(p.id,null,'ADJUSTMENT','CAPITAL',case when delta>0 then 'CREDIT' else 'DEBIT' end,abs(delta),coalesce(c.cutoff_on,date '2026-07-04'),null,'SAVINGS_JC_OPENING:'||capture_id,'CANONICAL',actor)
 returning id into tx_id;
 insert into public.savings_jc_captures(id,participant_id,kind,amount,previous_amount,transaction_id,version_number,actor_auth_user_id,client_action_id)
 values(capture_id,p.id,'OPENING',p_amount,opening,tx_id,coalesce(prior.version_number,0)+1,actor,p_client_action_id);
 perform savings_jc_private.audit(actor,p.id,'JC_CAPTURE_OPENING',p.id::text,jsonb_build_object('amount',opening),
  jsonb_build_object('amount',p_amount,'capture_id',capture_id,'transaction_id',tx_id),p_client_action_id);
 return savings_jc_private.person_result(p.id);
end $$;

-- Withdrawal row of the «Retiro» sheet. p_ref: IMPORT:<record> | APP:<request> | ADMIN:<id>; null adds a new one.
create function public.save_admin_savings_jc_withdrawal(p_participant_id uuid,p_ref text,p_date date,p_amount numeric,p_category text,p_client_action_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=savings_jc_private.actor(); today date:=public.savings_operation_today();
 p public.savings_participants%rowtype; c public.savings_balance_certifications%rowtype;
 latest public.savings_jc_withdrawal_entries%rowtype; done public.savings_jc_withdrawal_entries%rowtype;
 q public.savings_requests%rowtype; r public.savings_review_records%rowtype;
 v_key text; v_origin text; base numeric; posted numeric; delta numeric; d jsonb; shown jsonb;
 entry_id uuid:=extensions.gen_random_uuid(); tx_id uuid;
begin
 if p_client_action_id is null then raise exception 'SAVINGS_JC_INVALID' using errcode='22023';end if;
 select * into done from public.savings_jc_withdrawal_entries where client_action_id=p_client_action_id;
 if found then
  if done.participant_id is distinct from p_participant_id or done.amount is distinct from p_amount or done.withdrawal_on is distinct from p_date
   or (p_ref is not null and done.entry_key<>p_ref) then raise exception 'SAVINGS_IDEMPOTENCY_CONFLICT';end if;
  return savings_jc_private.person_result(p_participant_id);
 end if;
 if p_participant_id is null or p_amount is null or p_amount<0 or p_amount>999999999999.99 or p_amount<>round(p_amount,2) then
  raise exception 'SAVINGS_JC_AMOUNT_INVALID' using errcode='22023';end if;
 if p_date is null or p_date<date '2000-01-01' or p_date>today then raise exception 'SAVINGS_JC_DATE_INVALID' using errcode='22023';end if;
 if p_category is not null and length(p_category)>60 then raise exception 'SAVINGS_JC_CATEGORY_INVALID' using errcode='22023';end if;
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
  -- Withdrawals not yet delivered are read-only.
  if q.status<>'SETTLED' then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='22023';end if;
  select coalesce(sum(case direction when 'DEBIT' then amount else -amount end),0) into base from public.savings_transactions t
  where t.participant_id=p.id and t.transaction_type='WITHDRAWAL'
   and split_part(t.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT') and split_part(t.idempotency_key,':',2)=q.id::text;
  if base<=0 then raise exception 'SAVINGS_JC_WITHDRAWAL_READONLY' using errcode='22023';end if;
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
  if (shown->>'monto')::numeric=p_amount and (shown->>'fecha')::date=p_date and shown->>'categoria' is not distinct from p_category then
   return savings_jc_private.person_result(p.id);end if;
 elsif p_category is not null and p_category not in ('Completo','Parcial','Extraordinario') then
  raise exception 'SAVINGS_JC_CATEGORY_INVALID' using errcode='22023';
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
 insert into public.savings_jc_withdrawal_entries(id,entry_key,origin,participant_id,version_number,withdrawal_on,amount,category,base_amount,previous,transaction_id,actor_auth_user_id,client_action_id)
 values(entry_id,v_key,v_origin,p.id,coalesce(latest.version_number,0)+1,p_date,p_amount,p_category,base,coalesce(shown,'{}'::jsonb)-array['pid','editable'],tx_id,actor,p_client_action_id);
 perform savings_jc_private.audit(actor,p.id,'JC_WITHDRAWAL',v_key,coalesce(shown,'{}'::jsonb)-array['pid','editable'],
  jsonb_build_object('ref',v_key,'fecha',p_date,'monto',p_amount,'categoria',p_category,'entry_id',entry_id,'transaction_id',tx_id),p_client_action_id);
 return savings_jc_private.person_result(p.id)||jsonb_build_object('ref',v_key);
end $$;

create function public.save_admin_savings_jc_reviewed(p_participant_id uuid,p_reviewed boolean,p_client_action_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=savings_jc_private.actor(); previous_state boolean;
begin
 if p_participant_id is null or p_reviewed is null or p_client_action_id is null then raise exception 'SAVINGS_JC_INVALID' using errcode='22023';end if;
 if exists(select 1 from public.savings_jc_review_events where client_action_id=p_client_action_id) then
  return jsonb_build_object('participant_id',p_participant_id,'reviewed',p_reviewed);end if;
 if not exists(select 1 from public.savings_participants where id=p_participant_id and data_classification='CANONICAL') then
  raise exception 'SAVINGS_JC_PARTICIPANT_INVALID' using errcode='22023';end if;
 select reviewed into previous_state from public.savings_jc_review_events where participant_id=p_participant_id order by created_at desc,id desc limit 1;
 if coalesce(previous_state,false)<>p_reviewed then
  insert into public.savings_jc_review_events(participant_id,reviewed,actor_auth_user_id,client_action_id) values(p_participant_id,p_reviewed,actor,p_client_action_id);
 end if;
 return jsonb_build_object('participant_id',p_participant_id,'reviewed',p_reviewed);
end $$;

do $$
declare f text;
begin
 foreach f in array array['public.get_admin_savings_jc_grid()','public.save_admin_savings_jc_cell(uuid,date,numeric,uuid)',
  'public.save_admin_savings_jc_opening(uuid,numeric,uuid)','public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid)',
  'public.save_admin_savings_jc_reviewed(uuid,boolean,uuid)'] loop
  execute 'revoke all on function '||f||' from public,anon,authenticated,service_role';
  execute 'grant execute on function '||f||' to authenticated';
 end loop;
end $$;

-- 6. Every view shows the captured value ---------------------------------------
-- 6.1 Automatic discounts keep applying while a balance is negative (only a
-- decrease still has to fit the available capital).
select savings_jc_private.patch('savings_automatic_private.apply_receipt(uuid,uuid,date,numeric,integer,text,uuid,jsonb)',
 $p$ if bal.capital+delta<bal.held_capital then raise exception 'SAVINGS_RECEIPT_EXCEEDS_AVAILABLE_CAPITAL';end if;$p$,
 $p$ if delta<0 and bal.capital+delta<bal.held_capital then raise exception 'SAVINGS_RECEIPT_EXCEEDS_AVAILABLE_CAPITAL';end if;$p$);

-- 6.2 Admin person history: a captured date is a received date, never «Corregida».
select savings_jc_private.patch('public.savings_workspace_history(uuid)',
 $p$   public.savings_panel_number(c.approved->(f->>'key')) value,
   (c.source_snapshot->'proposal') ? (f->>'key') and c.approved->(f->>'key') is distinct from c.source_snapshot->'source'->(f->>'key') corrected$p$,
 $p$   coalesce((select x.amount from public.savings_jc_captures x where x.participant_id=c.participant_id and x.kind='DATE' and x.route='CERTIFIED'
     and x.contribution_date=public.savings_panel_date(left(f->>'label',10)) order by x.version_number desc limit 1),
    public.savings_panel_number(c.approved->(f->>'key'))) value,
   not exists(select 1 from public.savings_jc_captures x where x.participant_id=c.participant_id and x.kind='DATE' and x.route='CERTIFIED'
     and x.contribution_date=public.savings_panel_date(left(f->>'label',10)))
   and (c.source_snapshot->'proposal') ? (f->>'key') and c.approved->(f->>'key') is distinct from c.source_snapshot->'source'->(f->>'key') corrected$p$);

select savings_jc_private.patch('public.savings_workspace_receipts(uuid)',
 $p$  select distinct on(o.enrollment_id,o.contribution_date) e.participant_id,o.enrollment_id,o.contribution_date,o.expected_amount,o.actual_amount,o.version_number
$p$,
 $p$  select distinct on(o.enrollment_id,o.contribution_date) e.participant_id,o.enrollment_id,o.contribution_date,o.expected_amount,o.actual_amount,o.version_number,o.id override_id
$p$);
select savings_jc_private.patch('public.savings_workspace_receipts(uuid)',
 $p$  coalesce(r.version_number>1,false) or coalesce(l.corrected,false),$p$,
 $p$  not exists(select 1 from public.savings_jc_captures x where x.override_id=r.override_id)
   and (coalesce(r.version_number>1,false) or coalesce(l.corrected,false)),$p$);

-- 6.3 The capture log is internal: hidden from the account and dashboard histories.
select savings_jc_private.patch('public.get_admin_savings_account(uuid,date)',
 $p$ from public.savings_audit_events a where a.participant_id=p.id;$p$,
 $p$ from public.savings_audit_events a where a.participant_id=p.id and a.resource<>'savings_jc_report';$p$);
select savings_jc_private.patch('public.get_admin_savings_dashboard(uuid)',
 $p$from public.savings_audit_events where p_participant_id is null or participant_id=p_participant_id order by created_at desc limit 500$p$,
 $p$from public.savings_audit_events where resource<>'savings_jc_report' and (p_participant_id is null or participant_id=p_participant_id) order by created_at desc limit 500$p$);

-- 6.4 Withdrawal history: captured amount and date of a delivered request; zero hides it.
select savings_jc_private.patch('public.get_admin_savings_withdrawal_history(text,text,integer,integer)',
 $p$   case when r.status='SETTLED' then r.requested_capital_amount end delivered_capital,$p$,
 $p$   case when r.status='SETTLED' then coalesce(jc.amount-coalesce(r.requested_yield_amount,0),r.requested_capital_amount) end delivered_capital,$p$);
select savings_jc_private.patch('public.get_admin_savings_withdrawal_history(text,text,integer,integer)',
 $p$   case when r.status='SETTLED' then r.requested_capital_amount+r.requested_yield_amount end delivered_amount,
   r.continue_saving,r.submitted_at,r.reviewed_at,r.settled_at
  from public.savings_requests r join public.savings_participants p on p.id=r.participant_id
  where r.data_classification='CANONICAL' and p.data_classification='CANONICAL'$p$,
 $p$   case when r.status='SETTLED' then coalesce(jc.amount,r.requested_capital_amount+r.requested_yield_amount) end delivered_amount,
   r.continue_saving,r.submitted_at,r.reviewed_at,
   case when jc.id is not null and jc.withdrawal_on<>(r.settled_at at time zone 'America/Hermosillo')::date
    then (jc.withdrawal_on+time '12:00') at time zone 'America/Hermosillo' else r.settled_at end settled_at
  from public.savings_requests r join public.savings_participants p on p.id=r.participant_id
  left join lateral(select x.* from public.savings_jc_withdrawal_entries x where x.entry_key='APP:'||r.id order by x.version_number desc limit 1) jc on r.status='SETTLED'
  where r.data_classification='CANONICAL' and p.data_classification='CANONICAL' and (jc.id is null or jc.amount>0)$p$);

-- 6.5 Reconciliation (certified history route) shows the captured amount.
select savings_jc_private.patch('public.get_admin_savings_reconciliation(date)',
 $p$   public.savings_panel_number((r.source_data||r.proposed_data)->field.key) recorded$p$,
 $p$   coalesce((select x.amount from public.savings_jc_captures x where x.participant_id=p.id and x.kind='DATE' and x.route='CERTIFIED'
     and x.contribution_date=p_date order by x.version_number desc limit 1),
    public.savings_panel_number((r.source_data||r.proposed_data)->field.key)) recorded$p$);

-- 6.6 Reporte RH: captured history and captured receipts replace the recorded/scheduled amount.
select savings_jc_private.patch('public.get_admin_savings_rh_report(text,integer,integer,integer)',
 $p$   public.savings_panel_number(c.approved->(f->>'key')) amount,$p$,
 $p$   coalesce((select x.amount from public.savings_jc_captures x where x.participant_id=c.participant_id and x.kind='DATE' and x.route='CERTIFIED'
     and x.contribution_date=left(f->>'label',10)::date order by x.version_number desc limit 1),
    public.savings_panel_number(c.approved->(f->>'key'))) amount,$p$);
select savings_jc_private.patch('public.get_admin_savings_rh_report(text,integer,integer,integer)',
 $p$  select e.participant_id,e.id enrollment_id,cp.process_snapshot process,d.date::date date,(effective.value->>'scheduled_amount')::numeric amount,$p$,
 $p$  select e.participant_id,e.id enrollment_id,cp.process_snapshot process,d.date::date date,coalesce(captured.amount,(effective.value->>'scheduled_amount')::numeric) amount,$p$);
select savings_jc_private.patch('public.get_admin_savings_rh_report(text,integer,integer,integer)',
 $p$   effective.value->>'scheduled_status'='PLAN_CHANGED' or (effective.value->>'scheduled_amount')::numeric is null or (effective.value->>'scheduled_amount')::numeric<0 invalid,$p$,
 $p$   captured.amount is null and (effective.value->>'scheduled_status'='PLAN_CHANGED' or (effective.value->>'scheduled_amount')::numeric is null or (effective.value->>'scheduled_amount')::numeric<0) invalid,$p$);
select savings_jc_private.patch('public.get_admin_savings_rh_report(text,integer,integer,integer)',
 $p$  cross join lateral(select savings_automatic_private.scheduled(e.id,d.date::date) value)effective
$p$,
 $p$  cross join lateral(select savings_automatic_private.scheduled(e.id,d.date::date) value)effective
  left join lateral(select o.actual_amount amount from (select * from public.savings_contribution_overrides o where o.enrollment_id=e.id
    and o.contribution_date=d.date::date order by o.version_number desc limit 1) o
   where exists(select 1 from public.savings_jc_captures x where x.override_id=o.id)) captured on true
$p$);

-- 6.7 Period report: certified-history and opening captures belong to the certified
-- opening (as their original values do); a captured delivered withdrawal replaces
-- the original delivery on its captured date.
select savings_jc_private.patch('public.get_admin_savings_period_report(date,date)',
 $p$ with tx as (select t.* from public.savings_transactions t where data_classification='CANONICAL' and effective_date between p_from and p_to),$p$,
 $p$ with jc as (select distinct on (x.entry_key) x.* from public.savings_jc_withdrawal_entries x order by x.entry_key,x.version_number desc),
 tx as (select t.* from public.savings_transactions t where data_classification='CANONICAL' and effective_date between p_from and p_to
  and not starts_with(t.idempotency_key,'SAVINGS_JC_CERTIFIED:') and not starts_with(t.idempotency_key,'SAVINGS_JC_OPENING:')
  and not starts_with(t.idempotency_key,'SAVINGS_JC_WITHDRAWAL:')
  and not (t.transaction_type='WITHDRAWAL' and t.component='CAPITAL' and split_part(t.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT')
   and exists(select 1 from jc where jc.entry_key='APP:'||split_part(t.idempotency_key,':',2)))),
 jw as (select jc.participant_id,count(*) n,sum(case when jc.origin='APP' then jc.amount-coalesce((select sum(w.amount) from public.savings_transactions w
    where w.participant_id=jc.participant_id and w.transaction_type='WITHDRAWAL' and w.component='YIELD' and w.direction='DEBIT'
     and split_part(w.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT') and split_part(w.idempotency_key,':',2)=split_part(jc.entry_key,':',2)),0)
   else jc.amount end) capital
  from jc left join public.savings_balance_certifications c on c.participant_id=jc.participant_id
  where jc.origin in ('APP','ADMIN') and jc.amount>0 and jc.withdrawal_on between p_from and p_to
   and (jc.origin='APP' or c.id is null or jc.withdrawal_on>c.cutoff_on)
  group by jc.participant_id),$p$);
select savings_jc_private.patch('public.get_admin_savings_period_report(date,date)',
 $p$ coalesce(sum(t.amount) filter(where t.transaction_type='WITHDRAWAL' and t.component='CAPITAL' and t.direction='DEBIT'),0) capital_delivered,$p$,
 $p$ coalesce(sum(t.amount) filter(where t.transaction_type='WITHDRAWAL' and t.component='CAPITAL' and t.direction='DEBIT'),0)
  +coalesce((select jw.capital from jw where jw.participant_id=p.id),0) capital_delivered,$p$);
select savings_jc_private.patch('public.get_admin_savings_period_report(date,date)',
 $p$ count(distinct t.id) movements$p$,
 $p$ count(distinct t.id)+coalesce((select jw.n from jw where jw.participant_id=p.id),0) movements$p$);

-- 6.8 Affiliate app: balance shown as-is (also when negative), captured amounts on
-- their dates and captured withdrawals, with no correction or adjustment rows.
select savings_jc_private.patch('savings_period_private.projection_before(uuid)',
 $p$ if (bal->>'capital')::numeric<0 or (bal->>'yield_amount')::numeric<0 then raise exception 'SAVINGS_NEGATIVE_COMPONENT';end if;
$p$,
 $p$ -- H-SAVINGS-JC-EDITABLE-001: a negative balance is shown as-is.
$p$);
select savings_jc_private.patch('savings_period_private.projection_before(uuid)',
 $p$  select left(f->>'label',10)::date as day,public.savings_panel_number(d->(f->>'key')) amount
  from jsonb_array_elements(coalesce(r.field_defs,'[]'))f where f->>'label' ~ '^\d{4}-\d{2}-\d{2}'
   and f->>'label' like '%Descuento registrado%' and left(f->>'label',10)::date>'2026-06-30'::date
   and public.savings_panel_number(d->(f->>'key')) is not null$p$,
 $p$  select h.day,coalesce(captured.amount,h.amount) amount from (
   select left(f->>'label',10)::date as day,public.savings_panel_number(d->(f->>'key')) amount
   from jsonb_array_elements(coalesce(r.field_defs,'[]'))f where f->>'label' ~ '^\d{4}-\d{2}-\d{2}'
    and f->>'label' like '%Descuento registrado%' and left(f->>'label',10)::date>'2026-06-30'::date
  ) h left join lateral(select x.amount from public.savings_jc_captures x where x.participant_id=p.id and x.kind='DATE' and x.route='CERTIFIED'
    and x.contribution_date=h.day order by x.version_number desc limit 1) captured on true
  where coalesce(captured.amount,h.amount) is not null$p$);
select savings_jc_private.patch('savings_period_private.projection_before(uuid)',
 $p$   public.savings_panel_number(d->(f->>'key')) amount,'HISTORICAL_RECORDED'::text source,
   case when f->>'key'='AR' then 'CONTRIBUTION_WITH_INCLUDED_YIELD' else 'CONTRIBUTION' end transaction_type
  from jsonb_array_elements(coalesce(r.field_defs,'[]'))f where f->>'label' ~ '^\d{4}-\d{2}-\d{2}'
   and f->>'label' like '%Descuento registrado%' and public.savings_panel_number(d->(f->>'key'))>0$p$,
 $p$   coalesce(captured.amount,public.savings_panel_number(d->(f->>'key'))) amount,'HISTORICAL_RECORDED'::text source,
   case when f->>'key'='AR' then 'CONTRIBUTION_WITH_INCLUDED_YIELD' else 'CONTRIBUTION' end transaction_type
  from jsonb_array_elements(coalesce(r.field_defs,'[]'))f
  left join lateral(select x.amount from public.savings_jc_captures x where x.participant_id=p.id and x.kind='DATE' and x.route='CERTIFIED'
    and x.contribution_date=case when f->>'label' ~ '^\d{4}-\d{2}-\d{2}' then left(f->>'label',10)::date end
    order by x.version_number desc limit 1) captured on true
  where f->>'label' ~ '^\d{4}-\d{2}-\d{2}'
   and f->>'label' like '%Descuento registrado%' and coalesce(captured.amount,public.savings_panel_number(d->(f->>'key')))>0$p$);
select savings_jc_private.patch('savings_period_private.projection_before(uuid)',
 $p$ with w as (
  select q.id::text id,public.savings_panel_date(v.d->>'D') effective_date,
   public.savings_panel_number(v.d->'G') amount,v.d->>'E' withdrawal_kind,
   v.d->>'F' continue_saving,v.d->>'H' status,'HISTORICAL_RECORDED'::text source
  from public.savings_review_records q join jsonb_array_elements(related) a on a->>'id'=q.id::text
  cross join lateral(select (a->'source')||(a->'proposal') d)v
  where q.source_sheet='Solicitud de retiro' and q.source_folio=p.legacy_folio and v.d->>'A'=p.legacy_folio
  union all
  select q.id::text,(q.settled_at at time zone 'America/Hermosillo')::date,q.requested_amount,q.withdrawal_kind,q.continue_saving::text,q.status,'CANONICAL'
  from public.savings_requests q where q.participant_id=p.id and q.data_classification='CANONICAL' and q.status='SETTLED'
   and q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL','TERMINATE')
 ) select$p$,
 $p$ with jc as (
  select distinct on (x.entry_key) x.* from public.savings_jc_withdrawal_entries x where x.participant_id=p.id order by x.entry_key,x.version_number desc
 ), w as (
  select q.id::text id,case when jc.id is not null then jc.withdrawal_on else public.savings_panel_date(v.d->>'D') end effective_date,
   case when jc.id is not null then jc.amount else public.savings_panel_number(v.d->'G') end amount,
   case when jc.id is not null then jc.category else v.d->>'E' end withdrawal_kind,
   v.d->>'F' continue_saving,v.d->>'H' status,'HISTORICAL_RECORDED'::text source
  from public.savings_review_records q join jsonb_array_elements(related) a on a->>'id'=q.id::text
  cross join lateral(select (a->'source')||(a->'proposal') d)v
  left join jc on jc.entry_key='IMPORT:'||q.id
  where q.source_sheet='Solicitud de retiro' and q.source_folio=p.legacy_folio and v.d->>'A'=p.legacy_folio
   and (jc.id is null or jc.amount>0)
  union all
  select q.id::text,case when jc.id is not null then jc.withdrawal_on else (q.settled_at at time zone 'America/Hermosillo')::date end,
   case when jc.id is not null then jc.amount else q.requested_amount end,
   case when jc.id is null then q.withdrawal_kind when jc.category='Completo' then 'TOTAL' when jc.category='Parcial' then 'PARTIAL'
    when jc.category='Extraordinario' then 'EXTRAORDINARY' else q.withdrawal_kind end,q.continue_saving::text,q.status,'CANONICAL'
  from public.savings_requests q left join jc on jc.entry_key='APP:'||q.id
  where q.participant_id=p.id and q.data_classification='CANONICAL' and q.status='SETTLED'
   and q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL','TERMINATE') and (jc.id is null or jc.amount>0)
  union all
  select jc.id::text,jc.withdrawal_on,jc.amount,jc.category,null::text,'Completado','HISTORICAL_RECORDED'::text from jc where jc.origin='ADMIN' and jc.amount>0
 ) select$p$);
select savings_jc_private.patch('savings_period_private.projection_before(uuid)',
 $p$  from public.savings_requests q where q.participant_id=p.id and q.data_classification='CANONICAL';$p$,
 $p$  from public.savings_requests q where q.participant_id=p.id and q.data_classification='CANONICAL'
   and not exists(select 1 from public.savings_jc_withdrawal_entries x where x.entry_key='APP:'||q.id and x.amount=0
    and x.version_number=(select max(y.version_number) from public.savings_jc_withdrawal_entries y where y.entry_key=x.entry_key));$p$);

-- Period balances: captures are recognized amounts (never «Ajustes»).
select savings_jc_private.patch('savings_period_private.composition(uuid,date)',
 $p$ if (bal->>'capital')::numeric<0 or (bal->>'yield_amount')::numeric<0 then raise exception 'SAVINGS_NEGATIVE_COMPONENT';end if;
$p$,
 $p$ -- H-SAVINGS-JC-EDITABLE-001: a negative balance is shown as-is.
$p$);
select savings_jc_private.patch('savings_period_private.composition(uuid,date)',
 $p$  sum(o.amount) filter(where o.direction='CREDIT' and o.economic_type<>'WITHDRAWAL') recognized,$p$,
 $p$  sum(case when o.economic_type='CAPTURED_CONTRIBUTION' then case o.direction when 'CREDIT' then o.amount else -o.amount end
   when o.direction='CREDIT' and o.economic_type<>'WITHDRAWAL' then o.amount end) recognized,$p$);
select savings_jc_private.patch('savings_period_private.composition(uuid,date)',
 $p$  sum(o.amount) filter(where o.direction='DEBIT' and o.economic_type<>'WITHDRAWAL') adjustments,$p$,
 $p$  sum(o.amount) filter(where o.direction='DEBIT' and o.economic_type not in ('WITHDRAWAL','CAPTURED_CONTRIBUTION')) adjustments,$p$);

-- Origins of capture movements: inside the certified opening → OPENING; a receipt
-- date → its semester; a delivered request → the same periods as its delivery.
select savings_jc_private.patch('savings_period_private.resolve_origin(uuid,date,uuid[])',
 $p$declare t public.savings_transactions%rowtype; original public.savings_transactions%rowtype;$p$,
 $p$declare t public.savings_transactions%rowtype; original public.savings_transactions%rowtype;
 jc public.savings_jc_withdrawal_entries%rowtype; cut date;$p$);
select savings_jc_private.patch('savings_period_private.resolve_origin(uuid,date,uuid[])',
 $p$ if t.transaction_type='REVERSAL' then
  select * into original$p$,
 $p$ if starts_with(t.idempotency_key,'SAVINGS_JC_RECEIPT:') then
  return query select extract(year from t.contribution_date)::integer::text||'-S'||case when extract(month from t.contribution_date)<=6 then '1' else '2' end,
   t.amount::numeric,'CAPTURED_CONTRIBUTION'::text;return;
 elsif starts_with(t.idempotency_key,'SAVINGS_JC_CERTIFIED:') or starts_with(t.idempotency_key,'SAVINGS_JC_OPENING:') then
  return query select 'OPENING'::text,t.amount::numeric,'CAPTURED_CONTRIBUTION'::text;return;
 elsif starts_with(t.idempotency_key,'SAVINGS_JC_WITHDRAWAL:') then
  select l.* into jc from public.savings_jc_withdrawal_entries v
  cross join lateral(select x.* from public.savings_jc_withdrawal_entries x where x.entry_key=v.entry_key order by x.version_number desc limit 1) l
  where v.id::text=split_part(t.idempotency_key,':',2);
  select c.cutoff_on into cut from public.savings_balance_certifications c where c.participant_id=t.participant_id;
  if jc.origin='APP' then
   return query with slices as (
    select s.origin_key k,sum(s.amount) amt from public.savings_transactions w
    join savings_period_private.attribution_events e on e.transaction_id=w.id
    join savings_period_private.attribution_slices s on s.event_id=e.id
    where w.participant_id=t.participant_id and w.transaction_type='WITHDRAWAL' and w.component=t.component and w.data_classification='CANONICAL'
     and split_part(w.idempotency_key,':',1) in ('SAVINGS_RUNTIME_PAYMENT','SAVINGS_SETTLEMENT') and split_part(w.idempotency_key,':',2)=split_part(jc.entry_key,':',2)
    group by s.origin_key having sum(s.amount)>0
   ), shares as (
    select sl.k,round(t.amount*sl.amt/sum(sl.amt) over(),2) part,row_number() over(order by sl.k desc) n,count(*) over() total_rows from slices sl
   ) select sh.k,case when sh.n=sh.total_rows then t.amount-coalesce(sum(sh.part) over(order by sh.k desc rows between unbounded preceding and 1 preceding),0) else sh.part end,'WITHDRAWAL'::text
   from shares sh;
   if not found then return query select 'UNALLOCATED_WITHDRAWAL'::text,t.amount::numeric,'WITHDRAWAL'::text;end if;
   return;
  elsif jc.origin='IMPORT' or (cut is not null and jc.withdrawal_on<=cut) then
   return query select 'OPENING'::text,t.amount::numeric,'CAPTURED_CONTRIBUTION'::text;return;
  else
   return query select extract(year from jc.withdrawal_on)::integer::text||'-S'||case when extract(month from jc.withdrawal_on)<=6 then '1' else '2' end,
    t.amount::numeric,'WITHDRAWAL'::text;return;
  end if;
 end if;
 if t.transaction_type='REVERSAL' then
  select * into original$p$);

-- 6.9 Affiliate read cache: fingerprints of the changed readers and the new tables.
do $$
declare
 projection text:=md5(pg_get_functiondef('savings_period_private.projection_before(uuid)'::regprocedure));
 composition text:=md5(pg_get_functiondef('savings_period_private.composition(uuid,date)'::regprocedure));
 origin text:=md5(pg_get_functiondef('savings_period_private.resolve_origin(uuid,date,uuid[])'::regprocedure));
begin
 perform savings_jc_private.patch('savings_read_private.self_version(uuid,jsonb,date)','"md5":"2a9dedcc4dfb517d2d14530298e7dfa6"','"md5":"'||projection||'"');
 perform savings_jc_private.patch('savings_read_private.self_version(uuid,jsonb,date)','"md5":"52e9f396117a5a4c6826eff24a490383"','"md5":"'||composition||'"');
 perform savings_jc_private.patch('savings_read_private.self_version(uuid,jsonb,date)','"md5":"89fb9161a57223e8a8c4652aff624357"','"md5":"'||origin||'"');
 perform savings_jc_private.patch('savings_read_private.self_version(uuid,jsonb,date)',$p$
 ) parts;$p$,$p$
 union all
 select 'jc_captures' k,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by to_jsonb(t)::text),'')) v from public.savings_jc_captures t where t.participant_id=any(participants)
 union all
 select 'jc_withdrawals' k,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by to_jsonb(t)::text),'')) v from public.savings_jc_withdrawal_entries t where t.participant_id=any(participants)
 ) parts;$p$);
end $$;

drop function savings_jc_private.patch(text,text,text);
notify pgrst,'reload schema';
commit;
