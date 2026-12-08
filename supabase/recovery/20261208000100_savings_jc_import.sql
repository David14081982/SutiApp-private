begin;
set local lock_timeout='2s';
set local statement_timeout='60s';
-- Recovery for H-SAVINGS-JC-IMPORT-001: withdraws «Importar». It only drops the two
-- functions the migration added. Amounts already imported stay: they are ordinary grid
-- captures (append-only captures, movements and audit events) and keep reconciling
-- exactly like a manual edit of the cell.
drop function if exists public.apply_admin_savings_jc_import(jsonb);
drop function if exists public.lookup_admin_savings_jc_folios(text[]);
commit;
