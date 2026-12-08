begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- H-SAVINGS-JC-IMPORT-001 · «Importar» del Reporte JC.
-- Adds two functions and changes nothing existing. Every imported amount is written by
-- the very writers the grid uses when a cell is edited (save_admin_savings_jc_opening /
-- save_admin_savings_jc_cell): same captures, same ledger movements, same invisible audit
-- events, so every view agrees exactly as with a manual edit. Only amounts that differ
-- from the current value are written. Each amount carries its own client action id, so a
-- retried batch never writes twice. The certification snapshot, existing movements and
-- the imported evidence are never edited or deleted.

do $$
begin
 if to_regprocedure('public.save_admin_savings_jc_cell(uuid,date,numeric,uuid)') is null
  or to_regprocedure('public.save_admin_savings_jc_opening(uuid,numeric,uuid)') is null
  or to_regprocedure('savings_jc_private.report(uuid)') is null
  or to_regprocedure('savings_jc_private.actor()') is null
  or to_regprocedure('savings_jc_private.capture_effect()') is null
  or to_regclass('public.savings_jc_captures') is null then
  raise exception 'H_JC_IMPORT_DEPENDENCY_MISSING';
 end if;
 if to_regprocedure('public.lookup_admin_savings_jc_folios(text[])') is not null
  or to_regprocedure('public.apply_admin_savings_jc_import(jsonb)') is not null then
  raise exception 'H_JC_IMPORT_ALREADY_PRESENT';
 end if;
end $$;

-- 1. Folios of the file that are not in the savings program: who they are in Afiliados.
-- numero_control is the business identifier. An exact match wins; otherwise a numeric
-- match covers a folio whose leading zeros Excel dropped (0123 → 123).
create function public.lookup_admin_savings_jc_folios(p_folios text[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform savings_jc_private.actor();
 if p_folios is null or cardinality(p_folios)>5000 then raise exception 'SAVINGS_JC_IMPORT_INVALID' using errcode='22023';end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object('folio',f.folio,
    'estado',case when m.n=0 then 'NOT_FOUND' when m.n>1 then 'AMBIGUOUS'
     when exists(select 1 from public.savings_participants p where p.legacy_folio=m.numero_control and p.data_classification='CANONICAL') then 'ENROLLED'
     else 'NOT_ENROLLED' end,
    'nombre',case when m.n=1 then nullif(btrim(m.full_name),'') end) order by f.ord)
  from (select distinct on (btrim(x)) btrim(x) folio,o ord from unnest(p_folios) with ordinality u(x,o)
        where nullif(btrim(x),'') is not null order by btrim(x),o) f
  cross join lateral (
   select count(*) n,max(a.numero_control) numero_control,max(a.full_name) full_name
   from public.affiliates a
   where not coalesce(a.is_archived,false)
    and (a.numero_control=f.folio
     or (f.folio ~ '^[0-9]{1,18}$' and a.numero_control ~ '^[0-9]{1,18}$' and a.numero_control::numeric=f.folio::numeric
      and not exists(select 1 from public.affiliates e where not coalesce(e.is_archived,false) and e.numero_control=f.folio)))) m
 ),'[]'::jsonb);
end $$;

-- 2. Apply one batch of the file. p_changes: [{pid, col: 'inicial' | 'YYYY-MM-DD', amount, key}].
-- The browser sends small batches (each call must finish within the 8 s API limit). Each
-- amount is checked again here against the current value under the savings lock and
-- written with the grid's own writer inside its own subtransaction: an amount the server
-- refuses is reported and the rest of the batch still applies. The checks before the write
-- use no exception blocks, so a batch opens at most one subtransaction per amount (≤ 200;
-- 20 in practice, below PostgreSQL's 64 cached subtransactions).
create function public.apply_admin_savings_jc_import(p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uuid_re constant text:='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
 start_on constant date:=date '2026-07-05';
 today date:=public.savings_operation_today();
 open_dates text[];
 ch record; done public.savings_jc_captures%rowtype;
 pid uuid; col text; amt numeric; k uuid; d date; cur numeric; cal text;
 cache jsonb:='{}'::jsonb; person jsonb; seen text[]:='{}'; st text; code text; out jsonb:='[]'::jsonb;
begin
 perform savings_jc_private.actor();
 if p_changes is null or jsonb_typeof(p_changes)<>'array' or jsonb_array_length(p_changes) not between 1 and 200 then
  raise exception 'SAVINGS_JC_IMPORT_INVALID' using errcode='22023';end if;
 -- Same lock as the writers (re-entrant): the comparison and the write see the same values.
 perform pg_advisory_xact_lock(hashtextextended('savings-config',0));
 -- Every real day from 05-07-2026 to today, as text: a date column is valid only if it is one of them.
 select coalesce(array_agg(to_char(g,'YYYY-MM-DD')),'{}') into open_dates from generate_series(start_on::timestamp,today::timestamp,interval '1 day') g;
 for ch in select e.value v,e.ordinality-1 i from jsonb_array_elements(p_changes) with ordinality e(value,ordinality) loop
  st:=null;code:=null;pid:=null;col:=null;amt:=null;k:=null;d:=null;cur:=null;
  if jsonb_typeof(ch.v)<>'object' or coalesce(ch.v->>'pid','')!~uuid_re or coalesce(ch.v->>'key','')!~uuid_re
   or jsonb_typeof(ch.v->'col') is distinct from 'string' then st:='ERROR';code:='SAVINGS_JC_IMPORT_INVALID';
  else pid:=(ch.v->>'pid')::uuid;k:=(ch.v->>'key')::uuid;col:=ch.v->>'col';
  end if;
  if st is null then
   if jsonb_typeof(ch.v->'amount') is distinct from 'number' then st:='ERROR';code:='SAVINGS_JC_AMOUNT_INVALID';
   else amt:=(ch.v->>'amount')::numeric;
    if amt<0 or amt>999999999999.99 or amt<>round(amt,2) then st:='ERROR';code:='SAVINGS_JC_AMOUNT_INVALID';end if;
   end if;
  end if;
  if st is null and col<>'inicial' then
   if col=any(open_dates) then d:=col::date;else st:='ERROR';code:='SAVINGS_JC_DATE_INVALID';end if;
  end if;
  if st is null and (pid::text||'|'||col)=any(seen) then st:='ERROR';code:='SAVINGS_JC_IMPORT_DUPLICATE';end if;
  if st is null then seen:=seen||(pid::text||'|'||col);end if;
  -- A retried batch: this amount was already written with this key.
  if st is null then
   select * into done from public.savings_jc_captures c where c.client_action_id=k;
   if found then
    st:=case when done.participant_id=pid and done.amount=amt
      and (case when col='inicial' then done.kind='OPENING' else done.kind='DATE' and done.contribution_date=d end) then 'APPLIED' else 'ERROR' end;
    if st='ERROR' then code:='SAVINGS_IDEMPOTENCY_CONFLICT';end if;
   end if;
  end if;
  -- The person as the report shows them now (once per person and batch). Only canonical
  -- participants are reported; anyone else is refused before the report is asked.
  if st is null then
   person:=cache->(pid::text);
   if person is null then
    if exists(select 1 from public.savings_participants p where p.id=pid and p.data_classification='CANONICAL') then
     person:=coalesce(savings_jc_private.report(pid)->'people'->0,'null'::jsonb);
    else person:='null'::jsonb;
    end if;
    cache:=cache||jsonb_build_object(pid::text,person);
   end if;
   if person='null'::jsonb then st:='ERROR';code:='SAVINGS_JC_PARTICIPANT_INVALID';end if;
  end if;
  if st is null then
   cur:=case when col='inicial' then coalesce((person->>'inicial')::numeric,0) else coalesce((person->'celdas'->>col)::numeric,0) end;
   if cur=amt then st:='UNCHANGED';end if;
  end if;
  -- The grid's rule: a date outside the person's payroll calendar is closed unless it already holds an amount.
  if st is null and col<>'inicial' then
   cal:=case person->>'proceso' when '1' then 'PROCESS_1' when '3' then 'PROCESS_3' when 'JUB' then 'JUB' end;
   if cal is not null and cur=0 and public.savings_next_contribution_date(d,cal)<>d then st:='ERROR';code:='SAVINGS_JC_IMPORT_PROCESS_DATE';end if;
  end if;
  if st is null then
   begin
    if col='inicial' then perform public.save_admin_savings_jc_opening(pid,amt,k);
    else perform public.save_admin_savings_jc_cell(pid,d,amt,k);end if;
    st:='APPLIED';
   exception when others then st:='ERROR';code:=left(sqlerrm,120);
   end;
  end if;
  out:=out||jsonb_build_object('i',ch.i,'status',st,'code',code);
 end loop;
 return jsonb_build_object('results',out,'capture_effect',savings_jc_private.capture_effect());
end $$;

do $$
declare f text;
begin
 foreach f in array array['public.lookup_admin_savings_jc_folios(text[])','public.apply_admin_savings_jc_import(jsonb)'] loop
  execute 'revoke all on function '||f||' from public,anon,authenticated,service_role';
  execute 'grant execute on function '||f||' to authenticated';
 end loop;
end $$;
commit;
