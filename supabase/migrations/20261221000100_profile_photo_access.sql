-- La foto de perfil VIGENTE vuelve a abrirse directamente (dueño o administrador con assets.read).
-- Todo lo demas sigue protegido por phase3_document_access_boundary (20261109000100).
begin;
set local lock_timeout='5s';
do $guard$ begin
 if (select md5(replace(prosrc,E'\r','')) from pg_proc where oid='document_access_private.protected_object(text,text)'::regprocedure)<>'adb4d6ed8c1644b7cbda9c6697ed45c8' then
  raise exception 'PROTECTED_OBJECT_BASELINE_CHANGED';
 end if;
end $guard$;
create or replace function document_access_private.protected_object(p_bucket text,p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select p_bucket='private-assets' and exists(
  select 1 from public.private_assets a where a.storage_bucket=p_bucket and a.storage_path=p_path and (
   exists(select 1 from public.affiliate_documents d left join public.affiliate_files f on f.id=d.affiliate_file_id where coalesce(d.private_asset_id,f.private_asset_id)=a.id)
   or exists(select 1 from public.request_documents d where d.private_asset_id=a.id)
   or exists(select 1 from document_evidence_private.savings_documents d where d.private_asset_id=a.id)
   or exists(select 1 from document_evidence_private.exceptions e where e.known_asset_id=a.id)
   or exists(select 1 from public.program_request_deletions d where d.snapshot::text like '%'||a.id::text||'%')
  )
  -- Unica excepcion: la foto de perfil vigente de su propio dueño.
  and not exists(select 1 from public.affiliate_files f where f.private_asset_id=a.id and f.affiliate_id=a.owner_affiliate_id
   and f.file_key='profile_photo' and f.is_current_profile_photo and f.classification='PRIVATE' and f.file_type='image'
   and f.status='READY' and f.expediente_classification='CURRENT_DOCUMENT' and a.status='READY'));
$$;
commit;
