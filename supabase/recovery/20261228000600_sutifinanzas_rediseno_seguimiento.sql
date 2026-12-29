-- Vuelta atrás de 20261228000600_sutifinanzas_rediseno_seguimiento. Va ANTES de la de 20261228000500.
-- La entrada, el detalle, el resumen, el estado y la foto del libro vuelven a su definición exacta de la etapa 4 (las
-- copias command_revisa / detail_revisa / summary_revisa / state_base / sheet_snapshot_base que guardó la migración) y
-- se quitan las copias y las funciones nuevas. Las 3 tablas nuevas (reembolsos y reintegros, sus archivos y las
-- requisiciones que ya estaban cerradas) se quedan con sus datos; sin las funciones nuevas nadie las lee. Las plantillas
-- nuevas se quitan si ningún aviso las usó; si ya se enviaron avisos con ellas se quedan (los avisos las citan). El
-- historial conserva lo ya escrito. No toca SutiApp. Si la etapa 6 (20261228000700) sigue puesta, primero va su vuelta atrás.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_seguimiento(text,jsonb)') is not null then raise exception 'SF_REDISENO_AVISOS_STILL_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_revisa(text,jsonb)') is null or to_regprocedure('sutifinanzas_private.detail_revisa(uuid,uuid)') is null
  or to_regprocedure('sutifinanzas_private.summary_revisa(uuid,uuid)') is null or to_regprocedure('sutifinanzas_private.state_base(uuid)') is null
  or to_regprocedure('sutifinanzas_private.sheet_snapshot_base(uuid)') is null then
  raise exception 'SF_REDISENO_SEGUIMIENTO_NOT_APPLIED';
 end if;
end $guard$;
do $restore$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['sutifinanzas_private.command_revisa(text,jsonb)','sutifinanzas_private.command_revisa(','public.sutifinanzas_command('],
  ['sutifinanzas_private.detail_revisa(uuid,uuid)','sutifinanzas_private.detail_revisa(','sutifinanzas_private.detail_json('],
  ['sutifinanzas_private.summary_revisa(uuid,uuid)','sutifinanzas_private.summary_revisa(','sutifinanzas_private.summary_json('],
  ['sutifinanzas_private.state_base(uuid)','sutifinanzas_private.state_base(','sutifinanzas_private.state('],
  ['sutifinanzas_private.sheet_snapshot_base(uuid)','sutifinanzas_private.sheet_snapshot_base(','public.sutifinanzas_sheet_snapshot(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_SEGUIMIENTO_RESTORE_FAILED'; end if;
  execute 'CREATE OR REPLACE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $restore$;
drop function sutifinanzas_private.command_revisa(text,jsonb);
drop function sutifinanzas_private.detail_revisa(uuid,uuid);
drop function sutifinanzas_private.summary_revisa(uuid,uuid);
drop function sutifinanzas_private.state_base(uuid);
drop function sutifinanzas_private.sheet_snapshot_base(uuid);
drop function sutifinanzas_private.reopen_followup(uuid,uuid);
drop function sutifinanzas_private.followup_json(uuid);
drop function sutifinanzas_private.refund_receipt_json(uuid,text);
drop function sutifinanzas_private.final_value(uuid);
drop function sutifinanzas_private.final_value_sum(uuid);
drop function sutifinanzas_private.settle_lines(uuid);
drop function sutifinanzas_private.method_es(text);
delete from sutifinanzas_private.templates t where t.key in('refund_registered','return_registered')
 and not exists(select 1 from sutifinanzas_private.notices n where n.template_key=t.key);
commit;
