begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- Recovery for H-SAVINGS-JC-EDITABLE-001.
-- 1. Restores the 14 reviewed definitions byte for byte from the backup the migration
--    captured (same owner and grants: CREATE OR REPLACE keeps them).
-- 2. Withdraws the editable grid and its writers.
-- It never deletes or edits data: captures, withdrawal entries, review marks, their
-- movements and audit events stay (append-only). With the previous definitions the
-- Excel keeps reconciling: captured «Saldo inicial» and withdrawal differences appear
-- under «Ajustes», captured dates stay in their cells. The restored affiliate reader
-- again refuses a negative balance (SAVINGS_NEGATIVE_COMPONENT).
do $$
declare b record; n integer:=0;
begin
 for b in select * from savings_jc_private.function_backup order by signature loop
  execute b.definition;
  if md5(pg_get_functiondef(to_regprocedure(b.signature)))<>b.md5 then raise exception 'H_JC_EDITABLE_RECOVERY_MISMATCH:%',b.signature;end if;
  n:=n+1;
 end loop;
 if n<>14 then raise exception 'H_JC_EDITABLE_RECOVERY_INCOMPLETE:%',n;end if;
end $$;
drop function public.get_admin_savings_jc_grid();
drop function public.save_admin_savings_jc_cell(uuid,date,numeric,uuid);
drop function public.save_admin_savings_jc_opening(uuid,numeric,uuid);
drop function public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid);
drop function public.save_admin_savings_jc_reviewed(uuid,boolean,uuid);
drop function savings_jc_private.person_result(uuid);
drop function savings_jc_private.report(uuid);
drop function savings_jc_private.capture_effect();
drop function savings_jc_private.actor();
drop function savings_jc_private.audit(uuid,uuid,text,text,jsonb,jsonb,uuid);
notify pgrst,'reload schema';
commit;
