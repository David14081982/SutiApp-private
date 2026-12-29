-- Vuelta atrás de 20261228000300_sutifinanzas_rediseno_pide.
-- Las 4 funciones vuelven a su definición exacta de antes (la copia *_base que guardó la migración) y se quitan las
-- copias. Las reglas del IVA vuelven a 0, 8 y 16 % para lo que se capture desde ahora; si ya hay conceptos o cambios
-- con otro porcentaje, se conservan tal cual (la regla queda «sólo para lo nuevo») y nada se borra.
-- Las 3 tablas nuevas (monto programado, casilla «Aún no tengo cotización» y tipo de documento) se quedan con sus
-- datos; sin las funciones nuevas nadie las lee. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_base(text,jsonb)') is null or to_regprocedure('sutifinanzas_private.summary_base(uuid,uuid)') is null
  or to_regprocedure('sutifinanzas_private.concept_base(uuid,uuid)') is null or to_regprocedure('sutifinanzas_private.files_base(text,uuid)') is null then
  raise exception 'SF_REDISENO_PIDE_NOT_APPLIED';
 end if;
 -- La etapa 3 se quita antes (su vuelta atrás va primero).
 if to_regprocedure('sutifinanzas_private.command_pide(text,jsonb)') is not null then raise exception 'SF_REDISENO_AUTORIZA_STILL_APPLIED'; end if;
end $guard$;
do $restore$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['sutifinanzas_private.command_base(text,jsonb)','sutifinanzas_private.command_base(','public.sutifinanzas_command('],
  ['sutifinanzas_private.summary_base(uuid,uuid)','sutifinanzas_private.summary_base(','sutifinanzas_private.summary_json('],
  ['sutifinanzas_private.concept_base(uuid,uuid)','sutifinanzas_private.concept_base(','sutifinanzas_private.concept_json('],
  ['sutifinanzas_private.files_base(text,uuid)','sutifinanzas_private.files_base(','sutifinanzas_private.files_json(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_PIDE_RESTORE_FAILED'; end if;
  execute 'CREATE OR REPLACE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $restore$;
drop function sutifinanzas_private.command_base(text,jsonb);
drop function sutifinanzas_private.summary_base(uuid,uuid);
drop function sutifinanzas_private.concept_base(uuid,uuid);
drop function sutifinanzas_private.files_base(text,uuid);

alter table sutifinanzas_private.concepts drop constraint concepts_vat_rate_check;
alter table sutifinanzas_private.concepts add constraint concepts_vat_rate_check check((vat_rate = any (array[(0)::numeric, 0.08, 0.16]))) not valid;
alter table sutifinanzas_private.change_requests drop constraint change_requests_new_vat_rate_check;
alter table sutifinanzas_private.change_requests add constraint change_requests_new_vat_rate_check check(((new_vat_rate is null) or (new_vat_rate = any (array[(0)::numeric, 0.08, 0.16])))) not valid;
do $vat$ begin
 if not exists(select 1 from sutifinanzas_private.concepts where vat_rate not in(0,0.08,0.16)) then
  alter table sutifinanzas_private.concepts validate constraint concepts_vat_rate_check;
 end if;
 if not exists(select 1 from sutifinanzas_private.change_requests where new_vat_rate is not null and new_vat_rate not in(0,0.08,0.16)) then
  alter table sutifinanzas_private.change_requests validate constraint change_requests_new_vat_rate_check;
 end if;
end $vat$;
commit;
