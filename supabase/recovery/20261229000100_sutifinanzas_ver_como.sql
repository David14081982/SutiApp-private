-- Vuelta atrás de 20261229000100_sutifinanzas_ver_como. Va ANTES de la de 20261228000700.
-- Las 7 funciones vuelven a su definición exacta (las copias que guardó la migración) y se quitan las funciones nuevas.
-- Las tablas nuevas se quedan con sus datos (bitácora de «Ver como», requisiciones de prueba hechas desde ahí y la
-- configuración); sin las funciones nuevas nadie las lee. Ojo: las requisiciones de prueba ya hechas siguen siendo de
-- prueba (folio PRUEBA, fuera del libro), pero dejan de estar ocultas para quien las podría ver. Las firmas guardadas
-- se quedan. Los permisos de nadie cambian. No toca SutiApp.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_avisos(text,jsonb)') is null then raise exception 'SF_VIEW_AS_NOT_APPLIED'; end if;
end $guard$;
do $restore$ declare x record;src text;pre text;
begin
 for x in select * from (values
  ('sutifinanzas_private.command_avisos(text,jsonb)','sutifinanzas_private.command_avisos(','public.sutifinanzas_command('),
  ('sutifinanzas_private.me_control()','sutifinanzas_private.me_control(','sutifinanzas_private.me('),
  ('sutifinanzas_private.can_see_base(uuid,uuid)','sutifinanzas_private.can_see_base(','sutifinanzas_private.can_see('),
  ('sutifinanzas_private.state_seguimiento(uuid)','sutifinanzas_private.state_seguimiento(','sutifinanzas_private.state('),
  ('sutifinanzas_private.notify_base(text,uuid,uuid,uuid[],jsonb,uuid)','sutifinanzas_private.notify_base(','sutifinanzas_private.notify('),
  ('sutifinanzas_private.signature_for_base(uuid,jsonb)','sutifinanzas_private.signature_for_base(','sutifinanzas_private.signature_for('),
  ('sutifinanzas_private.enabled_base()','sutifinanzas_private.enabled_base(','sutifinanzas_private.enabled(')) v(f,o,n)
 loop
  src:=pg_get_functiondef(x.f::regprocedure);pre:='CREATE OR REPLACE FUNCTION '||x.o;
  if left(src,length(pre))<>pre then raise exception 'SF_VIEW_AS_RESTORE_FAILED:%',x.f;end if;
  execute 'CREATE OR REPLACE FUNCTION '||x.n||substr(src,length(pre)+1);
 end loop;
end $restore$;
drop function sutifinanzas_private.view_as_command(text,jsonb);
drop function sutifinanzas_private.view_as_hide(text,jsonb);
drop function sutifinanzas_private.view_as_annotate(jsonb);
drop function sutifinanzas_private.view_as_info();
drop function sutifinanzas_private.view_as_target();
drop function sutifinanzas_private.view_as_session();
drop function sutifinanzas_private.view_as_owner_member();
drop function sutifinanzas_private.view_as_owner();
drop function sutifinanzas_private.owner_test(uuid);
drop function sutifinanzas_private.command_avisos(text,jsonb);
drop function sutifinanzas_private.me_control();
drop function sutifinanzas_private.can_see_base(uuid,uuid);
drop function sutifinanzas_private.state_seguimiento(uuid);
drop function sutifinanzas_private.notify_base(text,uuid,uuid,uuid[],jsonb,uuid);
drop function sutifinanzas_private.signature_for_base(uuid,jsonb);
drop function sutifinanzas_private.enabled_base();
commit;
