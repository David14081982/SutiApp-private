-- Recovery for 20261217000200_finance_service_suspension.sql (H-FINANCE-SERVICE-SUSPENSION-001).
-- Normal way to reopen the services: Admin › Finanzas · Solicitudes › «Suspensión temporal de
-- servicios» › turn the switch off. Use this file only to remove the feature itself.
-- Revert the frontend first (the app calls get_self_finance_suspension before opening a service).
-- It removes the triggers and the RPCs. The private schema stays: the notice text, the exceptions
-- and the event history remain as evidence. Drop it only after backing it up.
begin;
set local lock_timeout='3s';
drop trigger if exists zz_finance_service_suspension on public.program_requests;
drop trigger if exists zz_finance_service_suspension on farma_private.requests;
drop function if exists public.get_self_finance_suspension();
drop function if exists public.get_admin_finance_suspension();
drop function if exists public.set_admin_finance_suspension_active(integer,boolean);
drop function if exists public.save_admin_finance_suspension_notice(integer,text,text,date,text,text);
drop function if exists public.search_admin_finance_suspension_affiliates(text);
drop function if exists public.grant_admin_finance_suspension_exception(uuid);
drop function if exists public.revoke_admin_finance_suspension_exception(uuid);
drop function if exists finance_suspension_private.enforce_program_request();
drop function if exists finance_suspension_private.enforce_farma_request();
-- Optional, after a verified backup of settings/exceptions/events:
-- drop schema finance_suspension_private cascade;
notify pgrst,'reload schema';
commit;
