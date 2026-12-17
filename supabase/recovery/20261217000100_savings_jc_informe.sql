-- Recovery of H-SAVINGS-JC-INFORME-001: removes the «Informe Ahorro» reader and its private history tables.
-- The Edge savings-jc-report keeps working: without the reader (PGRST202) it builds the previous four sheets.
-- The loaded history can be loaded again from the owner's private file. No other object or row is touched.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
drop function if exists public.get_admin_savings_jc_informe();
drop table if exists savings_jc_private.informe_history_rows;
drop table if exists savings_jc_private.informe_history_set;
notify pgrst,'reload schema';
commit;
