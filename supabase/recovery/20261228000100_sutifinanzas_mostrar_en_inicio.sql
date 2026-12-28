-- Vuelta atrás de 20261228000100_sutifinanzas_mostrar_en_inicio: quita sólo lo que esa migración creó.
-- La tarjeta de Inicio vuelve a mostrarse como antes (el navegador la muestra si no puede leer el interruptor).
-- Los eventos HOME_CARD_SHOWN / HOME_CARD_HIDDEN se quedan en el historial (es inmutable).
begin;
set local lock_timeout='2s';
drop function if exists public.sutifinanzas_set_home_card(boolean);
drop function if exists public.sutifinanzas_home_card();
drop table if exists sutifinanzas_private.home_card;
commit;
