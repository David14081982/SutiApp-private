-- H-SAVINGS-JC-INFORME-001 · Hoja «Informe Ahorro» del Excel del Reporte JC (owner decisions 2026-12-17).
-- Additive only: two private tables for the owner's file «Para informe Ahorro» (columns C–M, values up to
-- 01-07-2026, loaded once by scripts/release-savings-jc-informe.js from a private copy, never from git) and
-- one reader for the Edge savings-jc-report. No existing function, table, row, balance or grant changes.
-- Recovery: supabase/recovery/20261217000100_savings_jc_informe.sql.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

do $$ begin
 if to_regnamespace('savings_jc_private') is null then raise exception 'H_JC_INFORME_SCHEMA_MISSING';end if;
 if to_regclass('savings_jc_private.informe_history_set') is not null or to_regclass('savings_jc_private.informe_history_rows') is not null
  or to_regprocedure('public.get_admin_savings_jc_informe()') is not null then raise exception 'H_JC_INFORME_ALREADY_INSTALLED';end if;
end $$;

-- One history set: the column titles of the file (C–M) and where it came from.
create table savings_jc_private.informe_history_set(
 id smallint primary key default 1 check(id=1),
 headers jsonb not null check(jsonb_typeof(headers)='object'
  and headers ?& array['C','D','E','F','G','H','I','J','K','L','M']
  and (headers-array['C','D','E','F','G','H','I','J','K','L','M'])='{}'::jsonb),
 source_name text not null check(length(btrim(source_name)) between 1 and 200),
 source_sha256 text not null check(source_sha256 ~ '^[0-9a-f]{64}$'),
 row_count integer not null check(row_count between 1 and 20000),
 loaded_by uuid not null references auth.users(id),
 loaded_at timestamptz not null default clock_timestamp()
);
-- One row per Folio of the file. cells: the file's values C–M (blank cells are absent; M is required).
-- included_refs: withdrawals of the Reporte JC (ref) that the file already counts in column L, so the
-- «Informe Ahorro» does not subtract them again.
create table savings_jc_private.informe_history_rows(
 folio text primary key check(folio ~ '^[0-9]{1,10}$'),
 source_row integer not null unique check(source_row>=2),
 cells jsonb not null check(jsonb_typeof(cells)='object' and jsonb_typeof(cells->'M')='number'
  and (cells-array['C','D','E','F','G','H','I','J','K','L','M'])='{}'::jsonb),
 included_refs text[] not null default '{}'
);
alter table savings_jc_private.informe_history_set enable row level security;
alter table savings_jc_private.informe_history_set force row level security;
alter table savings_jc_private.informe_history_rows enable row level security;
alter table savings_jc_private.informe_history_rows force row level security;
revoke all on savings_jc_private.informe_history_set from public,anon,authenticated,service_role;
revoke all on savings_jc_private.informe_history_rows from public,anon,authenticated,service_role;

-- Reader for the Excel (same permission as the Reporte JC Excel). «ajustes» lists every movement that
-- savings_jc_private.report classifies as kind 'ADJUSTMENT' (ADJUSTMENT/REVERSAL without a discount date,
-- except captured «Saldo inicial» and captured withdrawals), with its date, so each one lands in its
-- period. The Edge checks that, per saver, they add up to the report's Ajustes.
create function public.get_admin_savings_jc_informe()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.has_admin_permission('savings.reports') then
  raise exception 'SAVINGS_REPORT_DENIED' using errcode='42501';
 end if;
 select jsonb_build_object(
  'history',(select jsonb_build_object('headers',s.headers,'source_name',s.source_name,'row_count',s.row_count,'loaded_at',s.loaded_at)
    from savings_jc_private.informe_history_set s),
  -- included: the stored refs resolved to what the Excel sees of each withdrawal (origen, fecha, monto); the
  -- public report carries no refs. A ref that no longer exists resolves to nothing (nothing is skipped).
  'rows',coalesce((select jsonb_agg(jsonb_build_object('folio',r.folio,'cells',r.cells,'included',
    case when cardinality(r.included_refs)=0 then '[]'::jsonb else coalesce((
     select jsonb_agg(jsonb_build_object('origen',v->'origen','fecha',v->'fecha','monto',v->'monto') order by v->>'fecha')
     from public.savings_participants p cross join lateral jsonb_array_elements(savings_jc_private.report(p.id)->'withdrawals') v
     where p.legacy_folio=r.folio and p.data_classification='CANONICAL' and v->>'aplica'='COLUMN' and v->>'ref'=any(r.included_refs)),'[]'::jsonb) end)
    order by r.source_row)
    from savings_jc_private.informe_history_rows r),'[]'::jsonb),
  'ajustes',coalesce((select jsonb_agg(jsonb_build_object('folio',a.folio,'fecha',a.fecha,'monto',a.monto) order by a.folio,a.fecha) from (
    select p.legacy_folio folio,coalesce(t.effective_date,(t.created_at at time zone 'America/Hermosillo')::date) fecha,
     sum(case when t.direction='CREDIT' then t.amount else -t.amount end) monto
    from public.savings_transactions t
    join public.savings_participants p on p.id=t.participant_id and p.data_classification='CANONICAL'
    where t.transaction_type in ('ADJUSTMENT','REVERSAL') and t.contribution_date is null
     and not (t.transaction_type='ADJUSTMENT' and (starts_with(t.idempotency_key,'SAVINGS_JC_OPENING:') or starts_with(t.idempotency_key,'SAVINGS_JC_WITHDRAWAL:')))
    group by 1,2 having sum(case when t.direction='CREDIT' then t.amount else -t.amount end)<>0) a),'[]'::jsonb)
 ) into result;
 return result;
end $$;
revoke all on function public.get_admin_savings_jc_informe() from public,anon,authenticated,service_role;
grant execute on function public.get_admin_savings_jc_informe() to authenticated;

notify pgrst,'reload schema';
commit;
