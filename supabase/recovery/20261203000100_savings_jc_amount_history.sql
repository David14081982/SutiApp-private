begin;
set local lock_timeout='2s';
set local statement_timeout='60s';
-- Restore the previous savings-jc-report Edge first. No CASCADE and no business-row writes.
drop function public.get_admin_savings_jc_amount_report();
notify pgrst,'reload schema';
commit;
