begin;
set local lock_timeout='2s';
-- Regreso operativo de H-SUTIFINANZAS-REQUISICIONES-001.
-- Apaga el módulo y la copia al libro; conserva TODAS las requisiciones, conceptos, comprobantes,
-- archivos, mensajes, firmas e historial (nada se borra). El bucket privado queda como está.
update sutifinanzas_private.settings set enabled=false,sheet_sync_enabled=false,version=version+1,updated_at=now() where singleton;
revoke execute on function public.sutifinanzas_command(text,jsonb),public.sutifinanzas_admin_command(text,jsonb) from authenticated;
revoke execute on function public.claim_sutifinanzas_push_batch(),public.finish_sutifinanzas_push(uuid,uuid,integer),
 public.claim_sutifinanzas_sheet_batch(),public.finish_sutifinanzas_sheet(uuid,uuid,boolean,text),public.finish_sutifinanzas_sheet_job(bigint,uuid,boolean,text) from service_role;
select cron.unschedule(jobid) from cron.job where jobname='sutifinanzas-web-push';
notify pgrst,'reload schema';
commit;
