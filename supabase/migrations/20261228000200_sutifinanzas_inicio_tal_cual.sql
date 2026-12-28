-- H-SUTIFINANZAS-REQUISICIONES-001 · «Mostrar en Inicio» con Tomar control = lo que ve la persona atendida
-- (orden del propietario, 2026-12-28: «Opción B»: con Tomar control se ve exactamente lo que ve la persona atendida).
-- Cambia sólo la función que creó 20261228000100 (public.sutifinanzas_home_card): se quita la excepción que mostraba la
-- tarjeta a quien administra cuando atendía a otra persona. Apagado el interruptor, la tarjeta la ve sólo quien administra
-- SUTIFINANZAS; con Tomar control se ve lo que ve la persona atendida (si ella administra, la ve; si no, no).
-- Encendido, nada cambia. El interruptor, quién lo cambia, el historial, las requisiciones, los avisos, los enlaces y la
-- copia al libro siguen igual. Los permisos de ejecución se conservan (create or replace).
begin;
set local lock_timeout='2s';
do $guard$ declare v text; begin
 if to_regclass('sutifinanzas_private.home_card') is null or to_regprocedure('public.sutifinanzas_home_card()') is null
  or to_regprocedure('sutifinanzas_private.me()') is null or to_regprocedure('sutifinanzas_private.has(uuid,text)') is null then
  raise exception 'SF_HOME_CARD_BASE_MISSING';
 end if;
 select prosrc into v from pg_proc where oid='public.sutifinanzas_home_card()'::regprocedure;
 if md5(v)<>'7b74f5a4826c190302b9e9cffe856e01' then
  if position('admin_support_private.context()' in v)=0 then raise exception 'SF_HOME_CARD_TAL_CUAL_ALREADY_APPLIED'; end if;
  raise exception 'SF_HOME_CARD_DEFINITION_CHANGED';
 end if;
end $guard$;

-- Para la tarjeta de Inicio: si el interruptor está encendido («shown») y si esta persona la ve («visible»).
-- Con Tomar control, «esta persona» es la atendida (identidad efectiva), igual que en el resto del módulo.
create or replace function public.sutifinanzas_home_card() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m uuid;v_shown boolean;
begin
 if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
 v_shown:=coalesce((select shown from sutifinanzas_private.home_card where singleton),true);
 m:=sutifinanzas_private.me();
 return jsonb_build_object('shown',v_shown,'visible',m is not null and (v_shown or sutifinanzas_private.has(m,'manage')));
end $$;
commit;
