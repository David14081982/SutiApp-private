-- Recovery for 20261217000300_finance_suspension_snow.sql (H-FINANCE-SERVICE-SUSPENSION-002).
-- Revert the frontend to v2026121701 first (it never reads `snow`). Restores the two readers of
-- 20261217000200 and removes the writer and the column. The events table keeps every past state.
begin;
set local lock_timeout='3s';
drop function if exists public.set_admin_finance_suspension_snow(integer,boolean);
create or replace function finance_suspension_private.notice() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',s.title,'message',s.message,'resume_on',s.resume_on,'closing',s.closing,'signature',s.signature)
 from finance_suspension_private.settings s where s.id
$$;
create or replace function finance_suspension_private.admin_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'settings',jsonb_build_object('active',s.active,'title',s.title,'message',s.message,'resume_on',s.resume_on,
   'closing',s.closing,'signature',s.signature,'version',s.version,'updated_at',s.updated_at),
  'can_write',finance_suspension_private.allowed('write'),
  'exceptions',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'affiliate_id',e.affiliate_id,
     'full_name',coalesce(nullif(btrim(a.full_name),''),nullif(btrim(a.display_name),''),'Afiliado'),
     'numero_control',coalesce(a.numero_control,e.numero_control),'granted_at',e.granted_at) order by e.granted_at desc,e.id)
   from finance_suspension_private.exceptions e join public.affiliates a on a.id=e.affiliate_id where e.revoked_at is null),'[]'::jsonb))
 from finance_suspension_private.settings s where s.id
$$;
revoke all on function finance_suspension_private.notice(),finance_suspension_private.admin_state() from public,anon,authenticated,service_role;
alter table finance_suspension_private.settings drop column if exists snow;
notify pgrst,'reload schema';
commit;
