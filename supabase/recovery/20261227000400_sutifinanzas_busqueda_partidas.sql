-- Vuelta atrás de 20261227000400_sutifinanzas_busqueda_partidas: quita sólo lo que esa migración creó.
-- El historial cargado se borra con su tabla (se vuelve a cargar leyendo el libro «Finanzas»).
-- La búsqueda vuelve a comparar sólo con el nombre y la clave de la partida (lo hace el navegador).
begin;
set local lock_timeout='2s';
drop function if exists public.sutifinanzas_find_items(text);
drop function if exists sutifinanzas_private.load_glide_hints(jsonb);
drop table if exists sutifinanzas_private.item_hints;
drop function if exists sutifinanzas_private.norm_words(text);
commit;
