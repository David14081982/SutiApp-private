-- Vuelta atrás de 20261228000500_sutifinanzas_rediseno_revisa. Va ANTES de la de 20261228000400.
-- La entrada, el detalle y el resumen vuelven a su definición exacta de la etapa 3 (las copias command_autoriza /
-- detail_autoriza / summary_pide que guardó la migración) y se quitan las copias y la función de fechas. Las 2 tablas
-- nuevas (fechas límite y correcciones) se quedan con sus datos; sin las funciones nuevas nadie las lee. Las plantillas
-- nuevas se quitan si ningún aviso las usó; si ya se enviaron avisos con ellas se quedan (los avisos las citan). El
-- historial conserva lo ya escrito. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_revisa(text,jsonb)') is not null then raise exception 'SF_REDISENO_SEGUIMIENTO_STILL_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_autoriza(text,jsonb)') is null or to_regprocedure('sutifinanzas_private.detail_autoriza(uuid,uuid)') is null
  or to_regprocedure('sutifinanzas_private.summary_pide(uuid,uuid)') is null then
  raise exception 'SF_REDISENO_REVISA_NOT_APPLIED';
 end if;
end $guard$;
do $restore$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['sutifinanzas_private.command_autoriza(text,jsonb)','sutifinanzas_private.command_autoriza(','public.sutifinanzas_command('],
  ['sutifinanzas_private.detail_autoriza(uuid,uuid)','sutifinanzas_private.detail_autoriza(','sutifinanzas_private.detail_json('],
  ['sutifinanzas_private.summary_pide(uuid,uuid)','sutifinanzas_private.summary_pide(','sutifinanzas_private.summary_json(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_REVISA_RESTORE_FAILED'; end if;
  execute 'CREATE OR REPLACE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $restore$;
drop function sutifinanzas_private.command_autoriza(text,jsonb);
drop function sutifinanzas_private.detail_autoriza(uuid,uuid);
drop function sutifinanzas_private.summary_pide(uuid,uuid);
drop function sutifinanzas_private.date_es(date);
delete from sutifinanzas_private.templates t where t.key in('finance_reviewed','correction_requested','deadline_set','deadline_changed')
 and not exists(select 1 from sutifinanzas_private.notices n where n.template_key=t.key);
commit;
