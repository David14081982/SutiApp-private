begin;
set local lock_timeout='2s';
set local statement_timeout='60s';
-- Additive read projection. Existing balances, report, writers and historical rows are untouched.
create function public.get_admin_savings_jc_amount_report()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; history jsonb;
begin
 if auth.uid() is null or not public.has_admin_permission('savings.reports') then
  raise exception 'SAVINGS_REPORT_DENIED' using errcode='42501';
 end if;
 result:=public.get_admin_savings_jc_report();
 with accepted as materialized (
  select c.participant_id,p.legacy_folio,
   coalesce((select a.after_data->'source_snapshot' from public.savings_audit_events a
    where a.participant_id=c.participant_id and a.action='ADJUST_CONFIRMED_BALANCE'
     and jsonb_typeof(a.after_data->'source_snapshot')='object' order by a.id desc limit 1),c.source_snapshot) snapshot
  from public.savings_balance_certifications c
  join public.savings_participants p on p.id=c.participant_id and p.data_classification='CANONICAL'
 ), accepted_records as materialized (
  select a.legacy_folio,j->>'id' record_id,(j->'source')||coalesce(j->'proposal','{}'::jsonb) d
  from accepted a cross join lateral jsonb_array_elements(coalesce(a.snapshot->'related','[]'::jsonb)) j
 ), imported as materialized (
  select r.id,r.source_sheet,r.source_row,r.source_folio,coalesce(a.d,r.source_data) d,
   case when a.record_id is null then 'Registro histórico importado' else 'Registro histórico confirmado' end provenance
  from public.savings_review_records r
  left join accepted_records a on a.record_id=r.id::text and a.legacy_folio=r.source_folio
  where r.source_sheet in ('Solicitud de Ahorro','Solicitud Cambio ahorro')
 ), plans as materialized (
  select pl.*,p.legacy_folio, e.status enrollment_status,e.terminated_at,
   lag(pl.amount) over(partition by pl.enrollment_id order by pl.effective_from,pl.id) previous_amount,
   row_number() over(partition by pl.enrollment_id order by pl.effective_from,pl.id) ordinal,
   exists(select 1 from public.savings_balance_certifications c where c.enrollment_id=e.id) certified
  from public.savings_contribution_plans pl
  join public.savings_enrollments e on e.id=pl.enrollment_id and e.data_classification='CANONICAL'
  join public.savings_participants p on p.id=e.participant_id and p.data_classification='CANONICAL'
  where pl.data_classification='CANONICAL'
 ), rows as materialized (
  select 'historical:'||i.id::text id,i.source_folio folio,
   public.savings_panel_date(i.d->>case when i.source_sheet='Solicitud de Ahorro' then 'C' else 'B' end) fecha,
   case when i.source_sheet='Solicitud Cambio ahorro' then public.savings_panel_number(i.d->'C') end actual,
   public.savings_panel_number(i.d->case when i.source_sheet='Solicitud de Ahorro' then 'E' else 'D' end) nuevo,
   case when i.source_sheet='Solicitud de Ahorro' then 'Alta inicial' else nullif(i.d->>'E','') end realizado,
   i.source_sheet||' · fila '||i.source_row||'. '||i.provenance||'. '||
    case when i.source_sheet='Solicitud de Ahorro'
     then 'Fecha: inicio del descuento registrado. No consta monto anterior. Estado original: '||coalesce(i.d->>'G','Sin dato')
     else 'Fecha y confirmación del cambio conservadas del registro original.' end||
    ' Fecha original: '||coalesce(i.d->>case when i.source_sheet='Solicitud de Ahorro' then 'C' else 'B' end,'Sin dato')||
    '. Monto nuevo original: '||coalesce(i.d->>case when i.source_sheet='Solicitud de Ahorro' then 'E' else 'D' end,'Sin dato') origen,
   i.source_folio='' or i.d->>'A' is distinct from i.source_folio invalid
  from imported i
  union all
  select 'plan:'||pl.id::text,pl.legacy_folio,pl.effective_from,pl.previous_amount,pl.amount,
   case when pl.ordinal=1 and pl.certified then 'Plan registrado'
    when pl.effective_from>(result->>'today')::date then 'Programado'
    when pl.ordinal=1 then 'Alta inicial' else 'TRUE' end,
   'SutiApp · plan de aportaciones. Inicio de vigencia: '||pl.effective_from||
    '. Fin de vigencia registrado: '||coalesce(pl.effective_to::text,'Sin fecha final')||
    '. Estado de inscripción: '||pl.enrollment_status||'. '||
    case when pl.ordinal=1 and pl.certified
     then 'Continuidad del monto al incorporarse a SutiApp; esta fecha NO representa un cambio de monto ni el inicio histórico del ahorro.'
     when pl.ordinal=1 then 'Alta inicial registrada en SutiApp; no se infiere un monto anterior.'
     else 'Monto anterior tomado del plan previo de esta misma inscripción.' end,
   pl.legacy_folio is null or pl.legacy_folio=''
  from plans pl
 ), covered as (
  select * from rows
  union all
  select 'missing:'||(p->>'folio'),p->>'folio',null::date,null::numeric,null::numeric,'Sin registro',
   'Persona incluida en Ahorro sin registro de alta, cambio de monto o plan disponible. No se infieren valores.',false
  from jsonb_array_elements(result->'people') p where not exists(select 1 from rows r where r.folio=p->>'folio')
 )
 select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',id,'folio',folio,'fecha',fecha,
   'actual',actual,'nuevo',nuevo,'realizado',realizado,'origen',origen) order by folio,fecha nulls last,id),'[]'::jsonb),
  'invalid',coalesce(bool_or(invalid),false),'duplicate',count(*)<>count(distinct id)) into history from covered;
 if (history->>'invalid')::boolean or (history->>'duplicate')::boolean then
  raise exception 'SAVINGS_JC_AMOUNT_HISTORY_INVALID';
 end if;
 return result||jsonb_build_object('amount_history',history->'rows');
end $$;
revoke all on function public.get_admin_savings_jc_amount_report() from public,anon,authenticated,service_role;
grant execute on function public.get_admin_savings_jc_amount_report() to authenticated;
comment on function public.get_admin_savings_jc_amount_report() is
 'Reporte JC plus full contribution amount history. savings.reports only; original/accepted historical records and canonical plans. No financial writes or changes to existing report arithmetic.';
notify pgrst,'reload schema';
commit;
