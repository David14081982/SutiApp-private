-- Restaura la regla exactamente como estaba antes del 21-dic-2026.
begin;
set local lock_timeout='5s';
CREATE OR REPLACE FUNCTION document_access_private.protected_object(p_bucket text, p_path text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_bucket='private-assets' and exists(
  select 1 from public.private_assets a where a.storage_bucket=p_bucket and a.storage_path=p_path and (
   exists(select 1 from public.affiliate_documents d left join public.affiliate_files f on f.id=d.affiliate_file_id where coalesce(d.private_asset_id,f.private_asset_id)=a.id)
   or exists(select 1 from public.request_documents d where d.private_asset_id=a.id)
   or exists(select 1 from document_evidence_private.savings_documents d where d.private_asset_id=a.id)
   or exists(select 1 from document_evidence_private.exceptions e where e.known_asset_id=a.id)
   or exists(select 1 from public.program_request_deletions d where d.snapshot::text like '%'||a.id::text||'%')
  ));
$function$;
delete from supabase_migrations.schema_migrations where version='20261221000100';
commit;
