-- Vuelta atrás de 20261228000400_sutifinanzas_rediseno_autoriza. Va ANTES de la de 20261228000300.
-- La entrada y el detalle vuelven a su definición exacta de la etapa 2 (las copias command_pide / detail_base que
-- guardó la migración) y se quitan las copias. Las 2 tablas nuevas (motivos y revisión de Finanzas) se quedan con sus
-- datos; sin las funciones nuevas nadie las lee. El historial conserva los motivos ya escritos. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_pide(text,jsonb)') is null or to_regprocedure('sutifinanzas_private.detail_base(uuid,uuid)') is null then
  raise exception 'SF_REDISENO_AUTORIZA_NOT_APPLIED';
 end if;
 -- La etapa 4 se quita antes (su vuelta atrás va primero).
 if to_regprocedure('sutifinanzas_private.command_autoriza(text,jsonb)') is not null then raise exception 'SF_REDISENO_REVISA_STILL_APPLIED'; end if;
end $guard$;
do $restore$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['sutifinanzas_private.command_pide(text,jsonb)','sutifinanzas_private.command_pide(','public.sutifinanzas_command('],
  ['sutifinanzas_private.detail_base(uuid,uuid)','sutifinanzas_private.detail_base(','sutifinanzas_private.detail_json(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_AUTORIZA_RESTORE_FAILED'; end if;
  execute 'CREATE OR REPLACE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $restore$;
drop function sutifinanzas_private.command_pide(text,jsonb);
drop function sutifinanzas_private.detail_base(uuid,uuid);
commit;
