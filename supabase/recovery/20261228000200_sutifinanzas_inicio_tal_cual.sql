-- Vuelta atrás de 20261228000200_sutifinanzas_inicio_tal_cual: devuelve public.sutifinanzas_home_card a la definición
-- exacta de 20261228000100 (apagado el interruptor, quien administra la vuelve a ver al atender a otra persona con
-- Tomar control). El interruptor, su valor y su historial no se tocan. Los permisos de ejecución se conservan.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('public.sutifinanzas_home_card()') is null then raise exception 'SF_HOME_CARD_BASE_MISSING'; end if;
end $guard$;
create or replace function public.sutifinanzas_home_card() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m uuid;v_shown boolean;
begin
 if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
 v_shown:=coalesce((select shown from sutifinanzas_private.home_card where singleton),true);
 m:=sutifinanzas_private.me();
 return jsonb_build_object('shown',v_shown,'visible',m is not null and (v_shown or sutifinanzas_private.has(m,'manage')
  or (exists(select 1 from admin_support_private.context()) and sutifinanzas_private.has(sutifinanzas_private.real_member(),'manage'))));
end $$;
commit;
