begin;
set local lock_timeout='3s';
set local statement_timeout='120s';
-- Recovery for H-SAVINGS-SAVER-REMOVAL-001 (withdraws «Eliminar de Ahorro»).
-- 1. Restores the four history guards byte for byte from the backup the migration captured
--    (CREATE OR REPLACE keeps owner and grants): every DELETE is rejected again.
-- 2. Withdraws the Edge context reader, the service writer and the removal itself.
-- It never deletes or edits data. Removals already made stay removed; their archive rows stay
-- in savings_registration_removal_archive and savings_removal_private.restore(archive_id) is
-- kept so any of them can still be put back by hand.
do $$
declare b record; n integer:=0;
begin
 for b in select * from savings_removal_private.function_backup order by signature loop
  execute b.definition;
  if md5(pg_get_functiondef(to_regprocedure(b.signature)))<>b.md5 then raise exception 'H_SAVER_REMOVAL_RECOVERY_MISMATCH:%',b.signature;end if;
  n:=n+1;
 end loop;
 if n<>4 then raise exception 'H_SAVER_REMOVAL_RECOVERY_INCOMPLETE:%',n;end if;
end $$;
drop function public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb);
drop function public.get_admin_savings_removal_context(uuid);
drop function savings_removal_private.remove(uuid,uuid,jsonb);
notify pgrst,'reload schema';
commit;
