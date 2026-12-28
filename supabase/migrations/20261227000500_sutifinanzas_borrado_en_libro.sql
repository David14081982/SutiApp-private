-- H-SUTIFINANZAS-REQUISICIONES-001 · Eliminar una requisición también la quita del libro (orden del propietario,
-- 2026-12-27: «cuando se elimina una requisición, se debe eliminar solo la fila … no se tocan las columnas … SÍ
-- hazlo y aplícalo en producción»).
-- Antes, eliminar o recuperar una requisición enviada no avisaba a la copia al libro y la foto que lee la copia
-- sólo existía para requisiciones enviadas: sus filas se habrían quedado en el libro.
-- Ahora, al pasar de enviada a eliminada (o al recuperarla), se deja un aviso en el buzón de la copia, y la foto
-- también existe para una requisición enviada que después se eliminó (con estado «deleted»); con eso la función
-- borra (o vuelve a poner) las filas de esa requisición en «Requisición» y en «Gasto por secretaría».
-- Sólo requisiciones reales (no de prueba) creadas en SutiApp; las de Glide nunca se tocan.
-- Crea una función y un trigger propios del módulo y reemplaza una función propia del módulo (la foto), protegida
-- por la huella exacta de la definición instalada. No cambia tablas, columnas, permisos ni datos.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regclass('sutifinanzas_private.sheet_outbox') is null or to_regclass('sutifinanzas_private.requisitions') is null then
  raise exception 'SF_SHEET_DELETE_BASE_MISSING';
 end if;
 if to_regprocedure('sutifinanzas_private.queue_sheet_on_delete()') is not null
  or exists(select 1 from pg_trigger where tgname='sutifinanzas_requisition_sheet_delete') then
  raise exception 'SF_SHEET_DELETE_ALREADY_APPLIED';
 end if;
 if md5(pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure))<>'de296d44936d2cb1cf2c0db761c0ad00' then
  raise exception 'SF_SHEET_DELETE_BASELINE_CHANGED';
 end if;
end $guard$;

-- La foto que lee la copia: igual que antes, más las requisiciones enviadas que después se eliminaron.
create or replace function public.sutifinanzas_sheet_snapshot(p_requisition uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',r.id,'folio',r.folio,'folio_number',r.folio_number,'folio_year',r.folio_year,'name',r.name,'requester_name',r.requester_name,
  'submitted_at',r.submitted_at at time zone 'America/Hermosillo','needed_on',r.needed_on,'locality',r.locality,'justification',r.justification,'beneficiaries',r.beneficiaries,
  'secretariat',jsonb_build_object('id',r.secretariat_id,'clave',r.secretariat_clave,'name',r.secretariat_name),
  'requester_secretariat',jsonb_build_object('id',r.requester_secretariat_id,'clave',r.requester_secretariat_clave,'name',r.requester_secretariat_name),
  'budget_item',jsonb_build_object('id',r.budget_item_id,'clave',r.budget_item_clave,'name',r.budget_item_name),
  'state',sutifinanzas_private.state(r.id),
  'concepts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'description',c.description,'provider',c.provider,'quantity',c.quantity,'unit',c.unit,'unit_price',c.unit_price,
    'subtotal',c.subtotal,'vat',c.vat,'total',c.total,'status',c.status,'decided_at',c.decided_at at time zone 'America/Hermosillo','classification',c.classification,
    'accepted_total',(select sum(x.total) from sutifinanzas_private.receipts x where x.concept_id=c.id and x.status='accepted'),
    'receipt',(select jsonb_build_object('kind',x.kind,'folio',x.folio,'paid_on',x.paid_on,'payment',x.payment,'refund',x.refund) from sutifinanzas_private.receipts x where x.concept_id=c.id and x.status='accepted' order by x.reviewed_at desc limit 1))
    order by c.position) from sutifinanzas_private.concepts c where c.requisition_id=r.id),'[]'))
 from sutifinanzas_private.requisitions r where r.id=p_requisition and r.folio is not null and not r.is_test and r.source='native'
  and (r.status='submitted' or (r.status='deleted' and r.deleted_from='submitted'));
$$;

create function sutifinanzas_private.queue_sheet_on_delete() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.is_test and new.source='native' and new.folio is not null then
  insert into sutifinanzas_private.sheet_outbox(requisition_id,reason)
  values(new.id,case when new.status='deleted' then 'deleted' else 'restored' end);
 end if;
 return null;
end $$;
revoke all on function sutifinanzas_private.queue_sheet_on_delete() from public,anon,authenticated;

create trigger sutifinanzas_requisition_sheet_delete after update of status on sutifinanzas_private.requisitions for each row
 when ((old.status='submitted' and new.status='deleted') or (old.status='deleted' and new.status='submitted'))
 execute function sutifinanzas_private.queue_sheet_on_delete();
commit;
