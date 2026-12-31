-- H-SUTIFINANZAS-FOLIO-NOMBRE · nombre completo en el libro (orden del propietario, 2026-12-31).
--  · En el libro «Finanzas», «Nombre» (hoja Requisición) y «CAPTURÓ» (hoja Gasto por secretaría) llevan el nombre
--    completo de la ficha de quien hizo la requisición, tal como está en la ficha (como en Glide traían el nombre
--    completo), y no el nombre corto del perfil de SutiApp.
--  · Sólo cambia lo que se copia al libro: la requisición guarda su nombre como hasta hoy y las pantallas de SutiApp
--    no cambian. Si la ficha no tiene nombre completo, se copia el de siempre.
--  · La foto que lee la copia (public.sutifinanzas_sheet_snapshot) se guarda antes como copia exacta
--    (sutifinanzas_private.sheet_snapshot_seguimiento) y la nueva la envuelve; mismos permisos y opciones.
--  · Sólo objetos del módulo SUTIFINANZAS; ninguna fila cambia. No toca SutiApp.
--  · Vuelta atrás: supabase/recovery/20261231000100_sutifinanzas_nombre_completo.sql. Va ANTES que la de la etapa 5
--    (20261228000600), que también reemplaza esta función.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.sheet_snapshot_seguimiento(uuid)') is not null then raise exception 'SF_NOMBRE_COMPLETO_ALREADY_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.sheet_snapshot_base(uuid)') is null then raise exception 'SF_REDISENO_SEGUIMIENTO_NOT_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure))<>'8fc1f8828f6fb5ef8e3eea301a6d5ed0' then
  raise exception 'SF_NOMBRE_COMPLETO_BASELINE_CHANGED';
 end if;
end $guard$;

-- Copia exacta de la foto instalada (sólo cambia el nombre). La vuelta atrás la regresa tal cual.
do $copy$ declare src text;o text:='public.sutifinanzas_sheet_snapshot(';
begin
 src:=pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure);
 if left(src,length('CREATE OR REPLACE FUNCTION '||o))<>'CREATE OR REPLACE FUNCTION '||o then raise exception 'SF_NOMBRE_COMPLETO_COPY_FAILED'; end if;
 execute 'CREATE FUNCTION sutifinanzas_private.sheet_snapshot_seguimiento('||substr(src,length('CREATE OR REPLACE FUNCTION '||o)+1);
end $copy$;
revoke all on function sutifinanzas_private.sheet_snapshot_seguimiento(uuid) from public,anon,authenticated;

-- Foto que lee la copia al libro: igual que hoy, con el nombre completo de la ficha de quien hizo la requisición.
create or replace function public.sutifinanzas_sheet_snapshot(p_requisition uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when s.b is null then null else s.b||jsonb_build_object('requester_name',coalesce(
   (select to_jsonb(btrim(a.full_name)) from sutifinanzas_private.requisitions r join sutifinanzas_private.members m on m.id=r.member_id
     join public.affiliates a on a.id=m.affiliate_id where r.id=p_requisition and btrim(coalesce(a.full_name,''))<>''),
   s.b->'requester_name')) end
 from (select sutifinanzas_private.sheet_snapshot_seguimiento(p_requisition) b) s;
$$;
commit;
