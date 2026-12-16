begin;
set local lock_timeout='2s';
set local statement_timeout='120s';
-- Recovery of H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001: restores the exact previous definitions of the report,
-- the withdrawal capture (6 arguments), «Historial de retiros» and the Flujo de efectivo, and removes the
-- new capture, the end-of-saving helper and the loan-warning context.
-- Data is never touched: withdrawals already delivered, movements, request settlements and ends of saving
-- stay as they were recorded (they are real events). The four new columns of savings_jc_withdrawal_entries
-- stay too, with what was captured; the previous functions simply do not read them.
do $$
declare
 b record;
begin
 if (select count(*) from savings_jc_private.withdrawal_delivery_backup)<>4 then raise exception 'H_JC_DELIVERY_BACKUP_MISSING';end if;
 drop function public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,boolean,text,uuid);
 drop function public.get_admin_savings_jc_loan_context(uuid);
 drop function savings_jc_private.terminate_after_withdrawal(uuid);
 -- CREATE OR REPLACE keeps each function's grants (the 6-argument capture goes back from SQL to plpgsql).
 for b in select * from savings_jc_private.withdrawal_delivery_backup loop
  execute b.definition;
  if md5(pg_get_functiondef(to_regprocedure(b.signature)))<>b.md5 then raise exception 'H_JC_DELIVERY_RECOVERY_DRIFT:%',b.signature;end if;
 end loop;
end $$;
drop table savings_jc_private.withdrawal_delivery_backup;
notify pgrst,'reload schema';
commit;
