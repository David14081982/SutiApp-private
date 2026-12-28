-- Recuperación de 20261227000300_sutifinanzas_tomar_control: vuelve a las definiciones exactas de la
-- migración 20261227000100 (Tomar control no muestra el módulo) y quita real_member(). No toca datos.
begin;
set local lock_timeout='2s';
create or replace function sutifinanzas_private.me() returns uuid language plpgsql stable security definer set search_path='' as $$
declare aff uuid;mid uuid;
begin
 if auth.uid() is null or exists(select 1 from admin_support_private.context()) then return null;end if;
 aff:=public.get_effective_affiliate_id();
 if aff is null or not sutifinanzas_private.eligible_affiliate(aff) then return null;end if;
 select id into mid from sutifinanzas_private.members where affiliate_id=aff and active;
 if mid is null then return null;end if;
 if not sutifinanzas_private.enabled() and not sutifinanzas_private.has(mid,'manage') then return null;end if;
 return mid;
end $$;
create or replace function sutifinanzas_private.admin_screen(p_module text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select 1 from admin_support_private.context())
  and p_module in('sutifinanzas_usuarios','sutifinanzas_permisos','sutifinanzas_notificaciones','sutifinanzas_secretarias','sutifinanzas_claves')
  and admin_support_private.module_visible(auth.uid(),p_module) and public.admin_module_boundary(array[p_module],'read');
$$;
create or replace function sutifinanzas_private.admin_member() returns uuid language sql stable security definer set search_path='' as $$
 select m.id from sutifinanzas_private.members m join public.affiliates a on a.id=m.affiliate_id
 where a.auth_user_id=auth.uid() and m.active and sutifinanzas_private.eligible_affiliate(a.id) limit 1;
$$;
drop function sutifinanzas_private.real_member();
commit;
