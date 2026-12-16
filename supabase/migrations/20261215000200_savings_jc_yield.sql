begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- H-SAVINGS-JC-YIELD-001 · Columna «Rendimientos» del Reporte JC.
-- Owner request 2026-12-15: the report keeps working when a semester's yield is credited.
-- One read-only column per semester since July 2026 («Rendimientos jul–dic 2026», …): the
-- semester's YIELD_CREDIT movements, or «Pendiente» until the period credits or excludes the
-- person. Saldo (HOY) = Saldo inicial + fechas + Rendimientos − Retiros + Ajustes, to the cent.
-- Only savings_jc_private.report(uuid) changes, by exact replacement over the reviewed live
-- definition. No table, movement, balance, writer or permission changes.

create table savings_jc_private.yield_column_backup(
 signature text primary key,
 md5 text not null,
 definition text not null,
 captured_at timestamptz not null default clock_timestamp()
);
alter table savings_jc_private.yield_column_backup enable row level security;
alter table savings_jc_private.yield_column_backup force row level security;
revoke all on savings_jc_private.yield_column_backup from public,anon,authenticated,service_role;

do $$
declare
 sig constant text:='savings_jc_private.report(uuid)';
 expected constant text:='1780db9e8e4d7347dad71bec132270cf';
 d text;
 p text[];
 n integer;
begin
 if to_regprocedure(sig) is null then raise exception 'H_JC_YIELD_MISSING:%',sig;end if;
 d:=pg_get_functiondef(to_regprocedure(sig));
 if md5(d)<>expected then raise exception 'H_JC_YIELD_DRIFT:%',sig;end if;
 insert into savings_jc_private.yield_column_backup(signature,md5,definition) values(sig,expected,d);
 foreach p slice 1 in array array[
  -- 1. Credited semester yield is its own kind, tied to its period (PERIOD_YIELD:<period>:<person>).
  [$p$  case when t.direction='CREDIT' then t.amount else -t.amount end signed,
   case
    when t.transaction_type='REGULARIZATION' then 'OPENING'$p$,
   $p$  case when t.direction='CREDIT' then t.amount else -t.amount end signed,
   yp.period_year y_year,yp.semester y_sem,
   case
    when t.transaction_type='YIELD_CREDIT' and t.component='YIELD' and t.direction='CREDIT' and yp.id is not null then 'YIELD'
    when t.transaction_type='REGULARIZATION' then 'OPENING'$p$],
  [$p$  from public.savings_transactions t join part on part.id=t.participant_id
$p$,
   $p$  from public.savings_transactions t join part on part.id=t.participant_id
  left join public.savings_yield_periods yp on t.transaction_type='YIELD_CREDIT'
   and starts_with(t.idempotency_key,'PERIOD_YIELD:') and yp.id::text=split_part(t.idempotency_key,':',2)
$p$],
  -- 2. One column per semester from July 2026 to today, plus any semester with credited yield.
  [$p$ ), people as ($p$,
   $p$ ), yield_cols as materialized (
  select distinct period_year,semester from (
   select extract(year from g)::integer period_year,case when extract(month from g)<=6 then 1 else 2 end semester
   from generate_series(date '2026-07-01'::timestamp,today::timestamp,interval '6 months') g
   union all select y_year,y_sem from tx where kind='YIELD') z
 ), yield_sums as materialized (
  select participant_id,y_year period_year,y_sem semester,sum(signed) amount from tx where kind='YIELD' group by 1,2,3
 ), yield_cells as materialized (
  -- A semester is closed for a person once its period credited or excluded them; until then «Pendiente».
  select part.id participant_id,c.period_year,c.semester,coalesce(s.amount,0) amount
  from part cross join yield_cols c
  left join yield_sums s on s.participant_id=part.id and s.period_year=c.period_year and s.semester=c.semester
  where s.participant_id is not null or exists(
   select 1 from public.savings_yield_allocations a join public.savings_yield_periods yp on yp.id=a.yield_period_id
   where a.participant_id=part.id and yp.period_year=c.period_year and yp.semester=c.semester
    and yp.productive_enabled and a.status in ('CREDITED','EXCLUDED'))
 ), people as ($p$],
  [$p$   coalesce((select sum(signed) from tx where tx.participant_id=part.id and kind='ADJUSTMENT'),0) ajustes,$p$,
   $p$   coalesce((select sum(signed) from tx where tx.participant_id=part.id and kind='ADJUSTMENT'),0) ajustes,
   coalesce((select sum(signed) from tx where tx.participant_id=part.id and kind='YIELD'),0) rendimientos,
   (select coalesce(jsonb_object_agg(y.period_year||'-S'||y.semester,y.amount),'{}'::jsonb) from yield_cells y where y.participant_id=part.id) rend_periodos,$p$],
  -- 3. Payload: the semester columns and, per person, the total and the closed semesters.
  [$p$  'dates',(select coalesce(jsonb_agg(on_date order by on_date),'[]'::jsonb) from report_dates),$p$,
   $p$  'dates',(select coalesce(jsonb_agg(on_date order by on_date),'[]'::jsonb) from report_dates),
  'yields',(select coalesce(jsonb_agg(jsonb_build_object('key',period_year||'-S'||semester,
     'label',case semester when 1 then 'ene–jun ' else 'jul–dic ' end||period_year) order by period_year,semester),'[]'::jsonb) from yield_cols),$p$],
  [$p$'ajustes',ajustes,'celdas',celdas,$p$,
   $p$'ajustes',ajustes,'celdas',celdas,'rendimientos',rendimientos,'rend_periodos',rend_periodos,$p$],
  -- 4. The balance identity includes the yield.
  [$p$inicial+celdas_total-retiros+ajustes<>saldo$p$,
   $p$inicial+celdas_total+rendimientos-retiros+ajustes<>saldo$p$]
 ] loop
  n:=(length(d)-length(replace(d,p[1],'')))/length(p[1]);
  if n<>1 then raise exception 'H_JC_YIELD_PATCH:%:%',n,left(p[1],60);end if;
  d:=replace(d,p[1],p[2]);
 end loop;
 execute d;
 if md5(pg_get_functiondef(to_regprocedure(sig)))=expected then raise exception 'H_JC_YIELD_NOT_APPLIED';end if;
 -- The whole report must still build and reconcile before the release commits.
 perform savings_jc_private.report(null);
end $$;

notify pgrst,'reload schema';
commit;
