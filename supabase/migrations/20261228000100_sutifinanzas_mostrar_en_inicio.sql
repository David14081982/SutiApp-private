-- H-SUTIFINANZAS-REQUISICIONES-001 · Interruptor «Mostrar en Inicio» (orden del propietario, 2026-12-28:
-- «AGREGA SÓLO EL INTERRUPTOR «Mostrar en Inicio» en Admin › SUTIFINANZAS › Permisos»).
-- Sirve para probar sin que todas las personas vean la tarjeta. Apagado, la tarjeta de Inicio sólo aparece a quien
-- administra SUTIFINANZAS y, cuando alguien con «administrar» usa Tomar control, a la persona atendida. Nada más
-- cambia: requisiciones, permisos, avisos, enlaces y la copia al libro siguen igual (folios y copia los sigue
-- decidiendo el interruptor «Requisiciones»). Queda encendido al aplicar: todo se ve igual que hoy.
-- Sólo crea objetos nuevos: no altera tablas, funciones, triggers, políticas ni buckets existentes.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regclass('sutifinanzas_private.settings') is null or to_regprocedure('sutifinanzas_private.real_member()') is null
  or to_regprocedure('sutifinanzas_private.admin_screen(text)') is null or to_regprocedure('sutifinanzas_private.admin_member()') is null then
  raise exception 'SF_HOME_CARD_BASE_MISSING';
 end if;
 if to_regclass('sutifinanzas_private.home_card') is not null or to_regprocedure('public.sutifinanzas_home_card()') is not null
  or to_regprocedure('public.sutifinanzas_set_home_card(boolean)') is not null then
  raise exception 'SF_HOME_CARD_ALREADY_APPLIED';
 end if;
end $guard$;

-- Una sola fila: si la tarjeta se muestra en Inicio.
create table sutifinanzas_private.home_card(
 singleton boolean primary key default true check(singleton),
 shown boolean not null default true,
 version integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id));
alter table sutifinanzas_private.home_card enable row level security;
alter table sutifinanzas_private.home_card force row level security;
revoke all on sutifinanzas_private.home_card from public,anon,authenticated;
insert into sutifinanzas_private.home_card(singleton) values(true);

-- Para la tarjeta de Inicio: si el interruptor está encendido («shown») y si esta persona la ve («visible»).
-- Quien no es del módulo nunca la ve (igual que hoy).
create function public.sutifinanzas_home_card() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m uuid;v_shown boolean;
begin
 if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
 v_shown:=coalesce((select shown from sutifinanzas_private.home_card where singleton),true);
 m:=sutifinanzas_private.me();
 return jsonb_build_object('shown',v_shown,'visible',m is not null and (v_shown or sutifinanzas_private.has(m,'manage')
  or (exists(select 1 from admin_support_private.context()) and sutifinanzas_private.has(sutifinanzas_private.real_member(),'manage'))));
end $$;

-- Admin › SUTIFINANZAS › Permisos: lo cambia sólo quien administra SUTIFINANZAS (mismas reglas que «Requisiciones»).
create function public.sutifinanzas_set_home_card(p_shown boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid;v_before boolean;
begin
 if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
 if not sutifinanzas_private.admin_screen('sutifinanzas_permisos') then raise exception 'SF_ADMIN_DENIED' using errcode='42501';end if;
 me:=sutifinanzas_private.admin_member();
 if not sutifinanzas_private.has(me,'manage') then raise exception 'SF_MANAGE_DENIED' using errcode='42501';end if;
 if p_shown is null then raise exception 'SF_FIELD_REQUIRED:shown' using errcode='22023';end if;
 select shown into v_before from sutifinanzas_private.home_card where singleton for update;
 update sutifinanzas_private.home_card set shown=p_shown,version=version+1,updated_at=now(),updated_by=auth.uid() where singleton;
 perform sutifinanzas_private.event(null,null,me,case when p_shown then 'HOME_CARD_SHOWN' else 'HOME_CARD_HIDDEN' end,'admin',
  jsonb_build_object('shown',v_before),jsonb_build_object('shown',p_shown),'');
 return jsonb_build_object('shown',p_shown);
end $$;

revoke all on function public.sutifinanzas_home_card(),public.sutifinanzas_set_home_card(boolean) from public,anon;
grant execute on function public.sutifinanzas_home_card(),public.sutifinanzas_set_home_card(boolean) to authenticated;
commit;
