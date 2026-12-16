begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- Recovery of H-SAVINGS-JC-YIELD-001: restores the exact previous savings_jc_private.report(uuid).
-- Data is never touched. Warning: once a semester's yield is credited, the previous definition
-- refuses the report again (SAVINGS_JC_UNSUPPORTED_MOVEMENT): revert only before crediting, or
-- together with a fix.
do $$
declare
 sig constant text:='savings_jc_private.report(uuid)';
 d text;
 m text;
begin
 select definition,md5 into d,m from savings_jc_private.yield_column_backup where signature=sig;
 if d is null then raise exception 'H_JC_YIELD_BACKUP_MISSING';end if;
 execute d;
 if md5(pg_get_functiondef(to_regprocedure(sig)))<>m then raise exception 'H_JC_YIELD_RECOVERY_DRIFT';end if;
end $$;
drop table savings_jc_private.yield_column_backup;
notify pgrst,'reload schema';
commit;
