begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
-- H-FINANCE-SERVICE-SUSPENSION-002 · «Copos de nieve» on/off for the Finanzas notice (owner request
-- 2026-12-17: «haz una opción en el panel que diga activar o desactivar copos de nieve, porque este
-- pop up puede tener otros avisos para otras ocasiones»). Additive: one column (default on), the two
-- readers gain a `snow` key and a new writer. Existing RPC signatures do not change, so the
-- frontend already published keeps working while this is installed.

do $guard$
begin
 if current_user<>'postgres' then raise exception 'H_FIN_SUSPENSION_SNOW_OWNER_REQUIRED';end if;
 if to_regclass('finance_suspension_private.settings') is null
  or to_regprocedure('finance_suspension_private.notice()') is null
  or to_regprocedure('finance_suspension_private.admin_state()') is null
  or to_regprocedure('finance_suspension_private.allowed(text)') is null then
  raise exception 'H_FIN_SUSPENSION_SNOW_DEPENDENCY_MISSING';end if;
 if exists(select 1 from information_schema.columns where table_schema='finance_suspension_private' and table_name='settings' and column_name='snow')
  or to_regprocedure('public.set_admin_finance_suspension_snow(integer,boolean)') is not null then
  raise exception 'H_FIN_SUSPENSION_SNOW_ALREADY_INSTALLED';end if;
end $guard$;

alter table finance_suspension_private.settings add column snow boolean not null default true;

create or replace function finance_suspension_private.notice() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',s.title,'message',s.message,'resume_on',s.resume_on,'closing',s.closing,'signature',s.signature,'snow',s.snow)
 from finance_suspension_private.settings s where s.id
$$;

create or replace function finance_suspension_private.admin_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'settings',jsonb_build_object('active',s.active,'title',s.title,'message',s.message,'resume_on',s.resume_on,
   'closing',s.closing,'signature',s.signature,'snow',s.snow,'version',s.version,'updated_at',s.updated_at),
  'can_write',finance_suspension_private.allowed('write'),
  'exceptions',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'affiliate_id',e.affiliate_id,
     'full_name',coalesce(nullif(btrim(a.full_name),''),nullif(btrim(a.display_name),''),'Afiliado'),
     'numero_control',coalesce(a.numero_control,e.numero_control),'granted_at',e.granted_at) order by e.granted_at desc,e.id)
   from finance_suspension_private.exceptions e join public.affiliates a on a.id=e.affiliate_id where e.revoked_at is null),'[]'::jsonb))
 from finance_suspension_private.settings s where s.id
$$;

create function public.set_admin_finance_suspension_snow(p_expected_version integer,p_snow boolean) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare old_row finance_suspension_private.settings; new_row finance_suspension_private.settings;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 if p_snow is null then raise exception 'FINANCE_SUSPENSION_INVALID' using errcode='22023';end if;
 select * into old_row from finance_suspension_private.settings where id for update;
 if old_row.version is distinct from p_expected_version then raise exception 'FINANCE_SUSPENSION_VERSION_CHANGED' using errcode='40001';end if;
 if old_row.snow=p_snow then return finance_suspension_private.admin_state();end if;
 update finance_suspension_private.settings set snow=p_snow,version=version+1,updated_at=clock_timestamp(),updated_by=auth.uid()
  where id returning * into new_row;
 insert into finance_suspension_private.events(actor_auth_user_id,action,before_state,after_state)
  values(auth.uid(),'EDIT_NOTICE',to_jsonb(old_row),to_jsonb(new_row));
 return finance_suspension_private.admin_state();
end $$;

revoke all on function finance_suspension_private.notice(),finance_suspension_private.admin_state() from public,anon,authenticated,service_role;
revoke all on function public.set_admin_finance_suspension_snow(integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_admin_finance_suspension_snow(integer,boolean) to authenticated;

notify pgrst,'reload schema';
commit;
