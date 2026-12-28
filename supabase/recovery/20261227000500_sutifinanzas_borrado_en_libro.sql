-- Vuelta atrás de 20261227000500_sutifinanzas_borrado_en_libro: quita el trigger y su función y devuelve la foto
-- a la definición exacta de 20261227000100 (sólo requisiciones enviadas). No toca datos: los avisos ya dejados en
-- el buzón se conservan (con la foto anterior, los de requisiciones eliminadas se cierran sin escribir).
begin;
set local lock_timeout='2s';
drop trigger if exists sutifinanzas_requisition_sheet_delete on sutifinanzas_private.requisitions;
drop function if exists sutifinanzas_private.queue_sheet_on_delete();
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
 from sutifinanzas_private.requisitions r where r.id=p_requisition and r.status='submitted' and not r.is_test and r.source='native';
$$;
commit;
