-- Vuelta atrás de 20261228000700_sutifinanzas_rediseno_avisos. Va ANTES de la de 20261228000600.
-- La entrada vuelve a su definición exacta de la etapa 5 (la copia command_seguimiento que guardó la migración), se
-- quita el recordatorio diario programado y las funciones nuevas. La tabla de recordatorios enviados se queda con sus
-- datos; sin las funciones nuevas nadie la lee. Las plantillas nuevas se quitan si ningún aviso las usó; si ya se
-- enviaron avisos con ellas se quedan (los avisos las citan). Los avisos ya enviados se conservan. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_seguimiento(text,jsonb)') is null then raise exception 'SF_REDISENO_AVISOS_NOT_APPLIED'; end if;
end $guard$;
do $restore$ declare src text;
begin
 src:=pg_get_functiondef('sutifinanzas_private.command_seguimiento(text,jsonb)'::regprocedure);
 if left(src,length('CREATE OR REPLACE FUNCTION sutifinanzas_private.command_seguimiento('))<>'CREATE OR REPLACE FUNCTION sutifinanzas_private.command_seguimiento(' then
  raise exception 'SF_REDISENO_AVISOS_RESTORE_FAILED';
 end if;
 execute 'CREATE OR REPLACE FUNCTION public.sutifinanzas_command('||substr(src,length('CREATE OR REPLACE FUNCTION sutifinanzas_private.command_seguimiento(')+1);
end $restore$;
select cron.unschedule(j.jobid) from cron.job j where j.jobname='sutifinanzas-deadline-reminders';
drop function sutifinanzas_private.command_seguimiento(text,jsonb);
drop function sutifinanzas_private.deadline_reminders();
drop function sutifinanzas_private.finance_only();
drop function sutifinanzas_private.render_notice(text,uuid,jsonb);
delete from sutifinanzas_private.templates t where t.key in('new_requisition_finance','authorized_reason','receipt_accepted','added_expense_finance','deadline_tomorrow','deadline_today')
 and not exists(select 1 from sutifinanzas_private.notices n where n.template_key=t.key);
commit;
