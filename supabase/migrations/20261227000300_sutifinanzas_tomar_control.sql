-- H-SUTIFINANZAS-REQUISICIONES-001 · Tomar control (orden del propietario, 2026-12-27): «quiero que al
-- tomar el control se pueda ver, y se pueda firmar y autorizar … así mismo ver las pantallas a las que tiene
-- acceso … no me bloquees nada, debo de poder verlo tal cuál».
-- Con una sesión válida de Tomar control (la de SutiApp: ligada a la sesión, con motivo y caducidad), el módulo
-- trata a quien opera como la persona atendida: misma tarjeta, mismas requisiciones; captura, firma y autoriza
-- como ella. En el Admin se ve lo que ambos pueden ver (regla vigente H-ADMIN-ASSISTED-CONTEXT-003) y se actúa
-- con los permisos de SUTIFINANZAS de la persona atendida. El historial ya guarda la cuenta real
-- (events.actor_auth_user_id) junto a la persona atendida; la sesión y su motivo quedan en impersonation_sessions.
-- Con el módulo apagado, quien opera con «administrar» también ve la tarjeta de la persona atendida, para probar.
-- Sin Tomar control nada cambia. Sólo reemplaza tres funciones propias del módulo y agrega una; no toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure))<>'f7dacb2b623a6102f8b3fee5fae0ddf7'
  or md5(pg_get_functiondef('sutifinanzas_private.admin_screen(text)'::regprocedure))<>'c6390e3dfeea3f76b4c665b15f59cfb3'
  or md5(pg_get_functiondef('sutifinanzas_private.admin_member()'::regprocedure))<>'3110f9742600351b23f7dfd8682d0df6' then
  raise exception 'SF_TAKE_CONTROL_BASELINE_CHANGED';
 end if;
 if to_regprocedure('sutifinanzas_private.real_member()') is not null then raise exception 'SF_TAKE_CONTROL_ALREADY_APPLIED'; end if;
end $guard$;

-- La persona real de la sesión (quien opera), sin importar a quién atiende.
create function sutifinanzas_private.real_member() returns uuid language sql stable security definer set search_path='' as $$
 select m.id from sutifinanzas_private.members m join public.affiliates a on a.id=m.affiliate_id
 where a.auth_user_id=auth.uid() and m.active and sutifinanzas_private.eligible_affiliate(a.id) limit 1;
$$;

-- La persona efectiva: la atendida durante Tomar control (get_effective_affiliate_id), si no, la propia.
create or replace function sutifinanzas_private.me() returns uuid language plpgsql stable security definer set search_path='' as $$
declare aff uuid;mid uuid;
begin
 if auth.uid() is null then return null;end if;
 aff:=public.get_effective_affiliate_id();
 if aff is null or not sutifinanzas_private.eligible_affiliate(aff) then return null;end if;
 select id into mid from sutifinanzas_private.members where affiliate_id=aff and active;
 if mid is null then return null;end if;
 if not sutifinanzas_private.enabled() and not sutifinanzas_private.has(mid,'manage')
  and not (exists(select 1 from admin_support_private.context()) and coalesce(sutifinanzas_private.has(sutifinanzas_private.real_member(),'manage'),false)) then return null;end if;
 return mid;
end $$;

-- Admin: durante Tomar control, sólo lo que ambos pueden ver (quien opera y la persona atendida).
create or replace function sutifinanzas_private.admin_screen(p_module text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null
  and p_module in('sutifinanzas_usuarios','sutifinanzas_permisos','sutifinanzas_notificaciones','sutifinanzas_secretarias','sutifinanzas_claves')
  and admin_support_private.module_visible(auth.uid(),p_module)
  and (not exists(select 1 from admin_support_private.context())
   or admin_support_private.module_visible((select subject_auth_user_id from admin_support_private.context()),p_module))
  and public.admin_module_boundary(array[p_module],'read'),false);
$$;

-- Admin: durante Tomar control se actúa con los permisos de SUTIFINANZAS de la persona atendida.
create or replace function sutifinanzas_private.admin_member() returns uuid language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from admin_support_private.context()) then
  (select m.id from sutifinanzas_private.members m where m.affiliate_id=(select affiliate_id from admin_support_private.context())
    and m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id) limit 1)
 else sutifinanzas_private.real_member() end;
$$;

revoke all on function sutifinanzas_private.real_member() from public,anon,authenticated;
commit;
