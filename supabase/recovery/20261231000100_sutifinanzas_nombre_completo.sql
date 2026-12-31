-- Vuelta atrás de 20261231000100_sutifinanzas_nombre_completo. Va ANTES de la de 20261228000600.
-- La foto que lee la copia al libro vuelve a su definición exacta (la copia sheet_snapshot_seguimiento que guardó la
-- migración) y la copia se quita: el libro vuelve a recibir el nombre corto del perfil en las siguientes copias. Las
-- celdas ya escritas en el libro se quedan como están hasta que esa requisición se vuelva a copiar. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $restore$ declare src text;n text:='sutifinanzas_private.sheet_snapshot_seguimiento(';
begin
 if to_regprocedure('sutifinanzas_private.sheet_snapshot_seguimiento(uuid)') is null then raise exception 'SF_NOMBRE_COMPLETO_NOT_APPLIED'; end if;
 src:=pg_get_functiondef('sutifinanzas_private.sheet_snapshot_seguimiento(uuid)'::regprocedure);
 if left(src,length('CREATE OR REPLACE FUNCTION '||n))<>'CREATE OR REPLACE FUNCTION '||n then raise exception 'SF_NOMBRE_COMPLETO_RESTORE_FAILED'; end if;
 execute 'CREATE OR REPLACE FUNCTION public.sutifinanzas_sheet_snapshot('||substr(src,length('CREATE OR REPLACE FUNCTION '||n)+1);
end $restore$;
drop function sutifinanzas_private.sheet_snapshot_seguimiento(uuid);
commit;
