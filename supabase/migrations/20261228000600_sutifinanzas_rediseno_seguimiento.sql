-- H-SUTIFINANZAS-REDISENO · Etapa 5 · Seguimiento: reembolsos, reintegros, cierre y copia al libro (decisiones del
-- propietario, 2026-12-28):
--  · N2: dos listas para Finanzas. Reembolsos: Finanzas le paga a quien gastó con su propio dinero. Reintegros: el
--    dinero regresa a Finanzas (un concepto autorizado que después se quitó, o se comprobó menos de lo autorizado: N3A).
--    Sólo Finanzas los registra: forma (transferencia, efectivo o cheque), destinatario (viene el nombre de quien pidió
--    y se puede cambiar), fecha y foto o PDF del comprobante. Quien pidió recibe un aviso.
--  · Regla 10: el reembolso se registra sólo con el comprobante aceptado y por lo aceptado.
--  · Regla 11 y «Cerrada» = seguimiento terminado: Finanzas lo termina cuando no falta ningún comprobante aceptado,
--    ninguna clasificación, ningún reembolso ni ningún reintegro (decisión del 2026-12-28). Un reintegro que no es
--    dinero que regrese se marca «No aplica». Finanzas puede corregir o borrar un registro hecho por error. El aviso
--    «Requisición cerrada» llega en ese momento; antes llegaba al aceptar el último comprobante. Las requisiciones que
--    ya estaban cerradas al aplicar esta etapa siguen cerradas.
--  · Libro: en las filas de SutiApp se llenan «Gran total Proyectado» (lo programado) y, en cada concepto con reembolso
--    registrado, «Reembolso» (la forma), «Destinatario» y «Fecha de transferencia».
--  · 2026-12-29: en pantalla los reintegros se llaman «Devoluciones» (en la base siguen siendo kind='return'), y se
--    calcula el «Valor final» (lo que de verdad usó el proyecto): se muestra desde la primera devolución y va al libro
--    en la columna nueva «Valor final» (desde la primera devolución o al terminar el seguimiento).
-- Sólo objetos del módulo SUTIFINANZAS; no toca SutiApp. Requiere la etapa 4 (20261228000500). La entrada, el detalle,
-- el resumen, el estado y la foto del libro de hoy se conservan sin cambios con el nombre command_revisa /
-- detail_revisa / summary_revisa / state_base / sheet_snapshot_base (copia exacta de lo instalado) y los nuevos agregan
-- lo de esta etapa alrededor.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regprocedure('sutifinanzas_private.command_revisa(text,jsonb)') is not null then raise exception 'SF_REDISENO_SEGUIMIENTO_ALREADY_APPLIED'; end if;
 if to_regprocedure('sutifinanzas_private.command_autoriza(text,jsonb)') is null then raise exception 'SF_REDISENO_REVISA_NOT_APPLIED'; end if;
 if md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure))<>'bfa8b7c5749c56a313241483d2ea1212'
  or md5(pg_get_functiondef('sutifinanzas_private.detail_json(uuid,uuid)'::regprocedure))<>'37572edc0473a8709b489d0f06606899'
  or md5(pg_get_functiondef('sutifinanzas_private.summary_json(uuid,uuid)'::regprocedure))<>'d929e3d48fc148c91530aeccf4d7a164'
  or md5(pg_get_functiondef('sutifinanzas_private.state(uuid)'::regprocedure))<>'9a7009c9e69e8c21398133e57852a0f2'
  or md5(pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure))<>'a126bba9677ccdbecb2e978c930630f8' then
  raise exception 'SF_REDISENO_SEGUIMIENTO_BASELINE_CHANGED';
 end if;
 if exists(select 1 from sutifinanzas_private.templates where key in('refund_registered','return_registered')) then
  raise exception 'SF_REDISENO_SEGUIMIENTO_TEMPLATES_EXIST';
 end if;
end $guard$;

-- Copia exacta de las 5 funciones instaladas (sólo cambia el nombre). La vuelta atrás las regresa tal cual.
do $copy$ declare pair text[];src text;
begin
 foreach pair slice 1 in array array[
  ['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_revisa('],
  ['sutifinanzas_private.detail_json(uuid,uuid)','sutifinanzas_private.detail_json(','sutifinanzas_private.detail_revisa('],
  ['sutifinanzas_private.summary_json(uuid,uuid)','sutifinanzas_private.summary_json(','sutifinanzas_private.summary_revisa('],
  ['sutifinanzas_private.state(uuid)','sutifinanzas_private.state(','sutifinanzas_private.state_base('],
  ['public.sutifinanzas_sheet_snapshot(uuid)','public.sutifinanzas_sheet_snapshot(','sutifinanzas_private.sheet_snapshot_base(']] loop
  src:=pg_get_functiondef(pair[1]::regprocedure);
  if left(src,length('CREATE OR REPLACE FUNCTION '||pair[2]))<>'CREATE OR REPLACE FUNCTION '||pair[2] then raise exception 'SF_REDISENO_SEGUIMIENTO_COPY_FAILED'; end if;
  execute 'CREATE FUNCTION '||pair[3]||substr(src,length('CREATE OR REPLACE FUNCTION '||pair[2])+1);
 end loop;
end $copy$;
revoke all on function sutifinanzas_private.command_revisa(text,jsonb) from public,anon,authenticated;
revoke all on function sutifinanzas_private.detail_revisa(uuid,uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.summary_revisa(uuid,uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.state_base(uuid) from public,anon,authenticated;
revoke all on function sutifinanzas_private.sheet_snapshot_base(uuid) from public,anon,authenticated;

-- Datos nuevos, en tablas nuevas del módulo (no se agregan columnas a las tablas de hoy).
-- Requisiciones que ya estaban cerradas (todos sus comprobantes aceptados) al aplicar esta etapa: siguen cerradas.
create table if not exists sutifinanzas_private.closed_before_followup(
 requisition_id uuid primary key references sutifinanzas_private.requisitions(id),
 recorded_at timestamptz not null default now());
insert into sutifinanzas_private.closed_before_followup(requisition_id)
 select q.id from sutifinanzas_private.requisitions q
 where q.status='submitted' and q.followup_done_at is null and sutifinanzas_private.state_base(q.id)='closed'
 on conflict do nothing;
-- Reembolsos (refund) y reintegros (return) que registró Finanzas. Cada uno queda también en el historial.
--  · «No aplica» (waived): un reintegro que no es dinero que regrese; no lleva forma, destinatario, fecha ni archivo.
--  · Finanzas puede corregir (updated_*) o borrar (removed_*) uno registrado por error; el borrado no se elimina: deja de
--    contar y queda en el historial.
create table if not exists sutifinanzas_private.settlements(
 id uuid primary key default gen_random_uuid(),
 requisition_id uuid not null references sutifinanzas_private.requisitions(id),
 concept_id uuid not null references sutifinanzas_private.concepts(id),
 kind text not null check(kind in('refund','return')),
 amount numeric(14,2) not null check(amount>0 and amount<=100000000),
 waived boolean not null default false,
 method text check(method in('transferencia','efectivo','cheque')),
 recipient text check(length(btrim(recipient)) between 1 and 160),
 paid_on date,
 note text check(length(note)<=1000),
 member_id uuid not null references sutifinanzas_private.members(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz,updated_by uuid references sutifinanzas_private.members(id),
 removed_at timestamptz,removed_by uuid references sutifinanzas_private.members(id),
 check(case when waived then kind='return' and method is null and recipient is null and paid_on is null
  else method is not null and recipient is not null and paid_on is not null end));
create index if not exists sutifinanzas_settlement_requisition on sutifinanzas_private.settlements(requisition_id,created_at);
create index if not exists sutifinanzas_settlement_concept on sutifinanzas_private.settlements(concept_id,kind);
-- La foto o el PDF de cada uno (archivos de tipo «adjunto» de la requisición; la tabla de archivos no cambia).
create table if not exists sutifinanzas_private.settlement_files(
 file_id uuid primary key references sutifinanzas_private.files(id),
 settlement_id uuid not null references sutifinanzas_private.settlements(id));
create index if not exists sutifinanzas_settlement_file on sutifinanzas_private.settlement_files(settlement_id);
do $$declare t text;begin
 foreach t in array array['closed_before_followup','settlements','settlement_files'] loop
  execute format('alter table sutifinanzas_private.%I enable row level security',t);
  execute format('alter table sutifinanzas_private.%I force row level security',t);
  execute format('revoke all on sutifinanzas_private.%I from public,anon,authenticated',t);
 end loop;
end $$;

-- Avisos nuevos (Admin › Notificaciones los muestra y deja editarlos como los demás). La forma y la fecha van en {texto}.
insert into sutifinanzas_private.templates(key,audience,sort,title,body,default_title,default_body)
 select k,a,o,t,b,t,b from (values
 ('refund_registered','Quien pidió',24,'Se registró tu reembolso · {folio}','{nombre} registró tu reembolso de {monto} por «{concepto}», {texto}.'),
 ('return_registered','Quien pidió',25,'Se registró una devolución · {folio}','{nombre} registró la devolución de {monto} de «{concepto}», {texto}.')
 ) v(k,a,o,t,b);

-- «en efectivo», «por transferencia», «con cheque», para los avisos.
create function sutifinanzas_private.method_es(p_method text) returns text language sql immutable set search_path='' as $$
 select case p_method when 'transferencia' then 'por transferencia' when 'efectivo' then 'en efectivo' when 'cheque' then 'con cheque' else '' end;
$$;
revoke all on function sutifinanzas_private.method_es(text) from public,anon,authenticated;

-- Estado: «Cerrada» ahora es seguimiento terminado. Con todos los comprobantes aceptados, mientras Finanzas no termina
-- el seguimiento, sigue en «Comprobante en revisión». Lo demás, igual que hoy.
create or replace function sutifinanzas_private.state(p_id uuid) returns text language sql stable security definer set search_path='' as $$
 select case when z.s='closed'
   and not exists(select 1 from sutifinanzas_private.requisitions q where q.id=p_id and q.followup_done_at is not null)
   and not exists(select 1 from sutifinanzas_private.closed_before_followup k where k.requisition_id=p_id) then 'receipt_review' else z.s end
 from (select sutifinanzas_private.state_base(p_id) s) z;
$$;

-- Lo que queda por reembolsar o reintegrar, por concepto:
--  · reembolso: comprobantes aceptados que la persona pagó con su dinero, menos lo ya reembolsado; «waiting» dice si su
--    comprobante todavía está en revisión o devuelto (aún no se puede registrar: regla 10).
--  · reintegro: lo autorizado menos lo comprobado (si no lo pagó con su dinero), o todo lo autorizado de un concepto que
--    se quitó después de autorizarse; menos lo ya reintegrado y lo marcado «No aplica» (waived).
-- Los registros borrados no cuentan.
create function sutifinanzas_private.settle_lines(p_req uuid)
 returns table(concept_id uuid,kind text,reason text,authorized numeric,proved numeric,due numeric,registered numeric,pending numeric,waiting text,waived numeric)
 language sql stable security definer set search_path='' as $$
 with c as (
  select c.id,c.status,c.total,sutifinanzas_private.proof_state(c.id) proof,
   coalesce((select sum(k.total) from sutifinanzas_private.receipts k where k.concept_id=c.id and k.status='accepted'),0) proved,
   coalesce((select sum(k.total) from sutifinanzas_private.receipts k where k.concept_id=c.id and k.status='accepted' and k.refund),0) refund_due,
   exists(select 1 from sutifinanzas_private.receipts k where k.concept_id=c.id and k.status='accepted') any_accepted,
   (select k.status from sutifinanzas_private.receipts k where k.concept_id=c.id and k.refund and k.status in('in_review','returned') order by k.updated_at desc limit 1) refund_waiting,
   exists(select 1 from sutifinanzas_private.change_requests x where x.concept_id=c.id and x.kind='remove' and x.status='approved') removed_after,
   coalesce((select sum(s.amount) from sutifinanzas_private.settlements s where s.concept_id=c.id and s.kind='refund' and s.removed_at is null),0) refunded,
   coalesce((select sum(s.amount) from sutifinanzas_private.settlements s where s.concept_id=c.id and s.kind='return' and s.removed_at is null and not s.waived),0) returned,
   coalesce((select sum(s.amount) from sutifinanzas_private.settlements s where s.concept_id=c.id and s.kind='return' and s.removed_at is null and s.waived),0) waived
  from sutifinanzas_private.concepts c where c.requisition_id=p_req)
 select c.id,'refund'::text,'paid_own'::text,c.total,c.proved,c.refund_due,c.refunded,greatest(c.refund_due-c.refunded,0),c.refund_waiting,0::numeric
  from c where c.status='approved' and (c.refund_due>0 or c.refund_waiting is not null)
 union all
 select c.id,'return'::text,'less'::text,c.total,c.proved,c.total-c.proved,c.returned,greatest(c.total-c.proved-c.returned-c.waived,0),null::text,c.waived
  from c where c.status='approved' and c.proof='accepted' and c.refund_due=0 and c.proved<c.total
 union all
 select c.id,'return'::text,'removed'::text,c.total,c.proved,c.total,c.returned,greatest(c.total-c.returned-c.waived,0),null::text,c.waived
  from c where c.status='removed' and c.removed_after and not c.any_accepted;
$$;
revoke all on function sutifinanzas_private.settle_lines(uuid) from public,anon,authenticated;

-- Valor final (decisión del 2026-12-29): lo que de verdad usó el proyecto. Cada concepto autorizado cuenta por lo
-- comprobado (comprobación aceptada) o, mientras no se compruebe, por lo autorizado; un concepto quitado, rechazado o
-- pendiente no cuenta (no se usó). Con todo comprobado, coincide con la suma de «Gran total Comprobado» de los
-- conceptos autorizados en el libro.
create function sutifinanzas_private.final_value_sum(p_req uuid) returns numeric language sql stable security definer set search_path='' as $$
 select coalesce((select sum(case when sutifinanzas_private.proof_state(c.id)='accepted' then
    coalesce((select sum(k.total) from sutifinanzas_private.receipts k where k.concept_id=c.id and k.status='accepted'),0) else c.total end)
  from sutifinanzas_private.concepts c where c.requisition_id=p_req and c.status='approved'),0);
$$;
revoke all on function sutifinanzas_private.final_value_sum(uuid) from public,anon,authenticated;
-- En la app se muestra desde la primera devolución (registrada o «No aplica»); antes, null.
create function sutifinanzas_private.final_value(p_req uuid) returns numeric language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from sutifinanzas_private.settlements s where s.requisition_id=p_req and s.kind='return' and s.removed_at is null)
  then sutifinanzas_private.final_value_sum(p_req) end;
$$;
revoke all on function sutifinanzas_private.final_value(uuid) from public,anon,authenticated;

-- El comprobante que respalda un reembolso (el aceptado, o el que aún espera si no hay aceptado).
create function sutifinanzas_private.refund_receipt_json(p_concept uuid,p_waiting text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',k.id,'status',k.status,'kind',k.kind,'folio',k.folio,'total',k.total,'paid_on',k.paid_on,'payment',k.payment,
  'created_at',k.created_at,'reviewed_at',k.reviewed_at,'return_reasons',to_jsonb(k.return_reasons),'return_note',k.return_note,
  'files',sutifinanzas_private.files_json('receipt_id',k.id))
 from sutifinanzas_private.receipts k where k.concept_id=p_concept and k.refund and k.status in('accepted','in_review','returned')
 order by (k.status=coalesce(p_waiting,'accepted')) desc,k.updated_at desc limit 1;
$$;
revoke all on function sutifinanzas_private.refund_receipt_json(uuid,text) from public,anon,authenticated;

-- Seguimiento de una requisición: reembolsos, reintegros, lo ya registrado y qué falta para terminar.
create function sutifinanzas_private.followup_json(p_req uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with l as (select * from sutifinanzas_private.settle_lines(p_req)),
 ap as (select c.classified_at,sutifinanzas_private.proof_state(c.id) proof from sutifinanzas_private.concepts c where c.requisition_id=p_req and c.status='approved')
 select jsonb_build_object(
  'refunds',coalesce((select jsonb_agg(jsonb_build_object('concept_id',l.concept_id,'description',c.description,'authorized',l.authorized,'proved',l.proved,
     'due',l.due,'registered',l.registered,'pending',l.pending,'waiting',l.waiting,'receipt',sutifinanzas_private.refund_receipt_json(l.concept_id,l.waiting))
     order by c.position,c.created_at) from l join sutifinanzas_private.concepts c on c.id=l.concept_id where l.kind='refund'),'[]'::jsonb),
  'returns',coalesce((select jsonb_agg(jsonb_build_object('concept_id',l.concept_id,'description',c.description,'reason',l.reason,'authorized',l.authorized,
     'proved',l.proved,'due',l.due,'registered',l.registered,'waived',l.waived,'pending',l.pending) order by c.position,c.created_at)
     from l join sutifinanzas_private.concepts c on c.id=l.concept_id where l.kind='return'),'[]'::jsonb),
  'settlements',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'waived',s.waived,'concept_id',s.concept_id,'concept',c.description,
     'concept_status',c.status,'amount',s.amount,'method',s.method,'recipient',s.recipient,'paid_on',s.paid_on,'note',s.note,
     'by',sutifinanzas_private.person_json(s.member_id),'created_at',s.created_at,'updated_at',s.updated_at,'updated_by',sutifinanzas_private.person_json(s.updated_by),
     'files',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'kind',f.kind,'name',f.name,'mime',f.mime,'size',f.size) order by f.created_at)
       from sutifinanzas_private.settlement_files x join sutifinanzas_private.files f on f.id=x.file_id where x.settlement_id=s.id and f.status='ready'),'[]'::jsonb))
     order by s.created_at) from sutifinanzas_private.settlements s join sutifinanzas_private.concepts c on c.id=s.concept_id
     where s.requisition_id=p_req and s.removed_at is null),'[]'::jsonb),
  'missing',jsonb_build_object(
   'proofs',(select count(*) from ap where ap.proof<>'accepted'),
   'classify',(select count(*) from ap where ap.classified_at is null),
   'refunds',(select count(*) from l where l.kind='refund' and (l.pending>0 or l.waiting is not null)),
   'returns',(select count(*) from l where l.kind='return' and l.pending>0)));
$$;
revoke all on function sutifinanzas_private.followup_json(uuid) from public,anon,authenticated;

-- Detalle: además, el seguimiento (reembolsos, reintegros y qué falta), «Terminar seguimiento» sólo cuando no falta
-- ningún comprobante aceptado, clasificación, reembolso ni reintegro (regla 11), y si Finanzas puede registrarlos.
create or replace function sutifinanzas_private.detail_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select s.b||jsonb_build_object('followup',f.j,'final_value',sutifinanzas_private.final_value(p_req),
  'can',(s.b->'can')||jsonb_build_object(
   'finish_followup',coalesce((s.b#>>'{can,finish_followup}')::boolean,false) and (f.j#>>'{missing,proofs}')::integer=0 and (f.j#>>'{missing,refunds}')::integer=0
    and (f.j#>>'{missing,returns}')::integer=0,
   'settle',r.status='submitted' and sutifinanzas_private.has(p_viewer,'review')))
 from (select sutifinanzas_private.detail_revisa(p_req,p_viewer) b) s
  cross join lateral (select sutifinanzas_private.followup_json(p_req) j) f
  join sutifinanzas_private.requisitions r on r.id=p_req;
$$;

-- Resumen (listas): además, cuántos reembolsos y reintegros le quedan y por cuánto, y el valor final.
create or replace function sutifinanzas_private.summary_json(p_req uuid,p_viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select s.b||jsonb_build_object('settle',jsonb_build_object(
  'refunds',l.rn,'refund_pending',l.rp,'returns',l.tn,'return_pending',l.tp),'final_value',sutifinanzas_private.final_value(p_req))
 from (select sutifinanzas_private.summary_revisa(p_req,p_viewer) b) s
  cross join lateral (select count(*) filter(where x.kind='refund' and (x.pending>0 or x.waiting is not null)) rn,coalesce(sum(x.pending) filter(where x.kind='refund'),0) rp,
   count(*) filter(where x.kind='return' and x.pending>0) tn,coalesce(sum(x.pending) filter(where x.kind='return'),0) tp from sutifinanzas_private.settle_lines(p_req) x) l;
$$;

-- Foto que lee la copia al libro: igual que hoy, más lo programado, el valor final (desde la primera devolución o al
-- terminar el seguimiento) y, en cada concepto, el último reembolso registrado.
create or replace function public.sutifinanzas_sheet_snapshot(p_requisition uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when s.b is null then null else s.b||jsonb_build_object(
  'planned_total',(select p.planned_total from sutifinanzas_private.requisition_plans p where p.requisition_id=p_requisition),
  'final_value',coalesce(sutifinanzas_private.final_value(p_requisition),
   case when exists(select 1 from sutifinanzas_private.requisitions q where q.id=p_requisition and q.followup_done_at is not null)
     or exists(select 1 from sutifinanzas_private.closed_before_followup k where k.requisition_id=p_requisition)
    then sutifinanzas_private.final_value_sum(p_requisition) end),
  'concepts',coalesce((select jsonb_agg(e.v||jsonb_build_object('settlement',(select jsonb_build_object('method',x.method,'recipient',x.recipient,'paid_on',x.paid_on,'amount',x.amount)
     from sutifinanzas_private.settlements x where x.concept_id=(e.v->>'id')::uuid and x.kind='refund' and x.removed_at is null order by x.created_at desc limit 1)) order by e.o)
    from jsonb_array_elements(s.b->'concepts') with ordinality e(v,o)),'[]'::jsonb)) end
 from (select sutifinanzas_private.sheet_snapshot_base(p_requisition) b) s;
$$;

-- Si Finanzas borra o corrige un registro después de terminar el seguimiento y vuelve a quedar algo pendiente, el
-- seguimiento se abre otra vez (regresa a «Comprobante en revisión») para registrarlo y terminarlo de nuevo.
create function sutifinanzas_private.reopen_followup(p_req uuid,p_member uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from sutifinanzas_private.requisitions q where q.id=p_req and (q.followup_done_at is not null
     or exists(select 1 from sutifinanzas_private.closed_before_followup k where k.requisition_id=q.id)))
   and exists(select 1 from sutifinanzas_private.settle_lines(p_req) l where l.pending>0) then
  update sutifinanzas_private.requisitions set followup_done_at=null,followup_by=null,version=version+1,updated_at=now() where id=p_req;
  delete from sutifinanzas_private.closed_before_followup where requisition_id=p_req;
  perform sutifinanzas_private.event(p_req,null,p_member,'FOLLOWUP_REOPENED','receipt',null,null,'');
  return true;
 end if;
 return false;
end $$;
revoke all on function sutifinanzas_private.reopen_followup(uuid,uuid) from public,anon,authenticated;

-- Punto de entrada: registrar reembolsos y reintegros (o marcar un reintegro «No aplica»), corregirlos o borrarlos, sus
-- dos listas, cuántos hay (Inicio) y las condiciones nuevas para terminar el seguimiento, con el aviso de cierre en ese
-- momento. Todo lo demás responde el comando de la etapa 4.
create or replace function public.sutifinanzas_command(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:=coalesce(p_data,'{}'::jsonb);m uuid;r sutifinanzas_private.requisitions;c sutifinanzas_private.concepts;result jsonb;
 st sutifinanzas_private.settlements;v_before jsonb;v_waived boolean;
 v_action uuid;v_kind text;v_method text;v_recipient text;v_note text;v_day date;v_amount numeric;v_pending numeric;v_waiting text;
 v_id uuid;v_req uuid;fid uuid;v_missing jsonb;v_n integer;v_n2 integer;
begin
 if p_action='REGISTER_SETTLEMENT' then
  if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
  m:=sutifinanzas_private.me();
  if m is null then raise exception 'SF_ACCESS_DENIED' using errcode='42501';end if;
  if not sutifinanzas_private.has(m,'review') then raise exception 'SF_REVIEW_DENIED' using errcode='42501';end if;
  -- Idempotencia, igual que el comando de hoy: un mismo action_id nunca se aplica dos veces.
  v_action:=sutifinanzas_private.uid(d,'action_id',false);
  if v_action is not null then
   insert into sutifinanzas_private.applied(action_id,member_id,action) values(v_action,m,p_action) on conflict do nothing;
   if not found then return jsonb_build_object('replayed',true,'id',(select target from sutifinanzas_private.applied where action_id=v_action));end if;
  end if;
  select * into c from sutifinanzas_private.concepts where id=sutifinanzas_private.uid(d,'concept_id');
  if c.id is null then raise exception 'SF_NOT_FOUND' using errcode='P0002';end if;
  r:=sutifinanzas_private.load_req(c.requisition_id,m);
  if v_action is not null then update sutifinanzas_private.applied set target=r.id where action_id=v_action;end if;
  if r.status<>'submitted' then raise exception 'SF_SETTLEMENT_DENIED' using errcode='42501';end if;
  v_kind:=d->>'kind';
  if v_kind is null or v_kind not in('refund','return') then raise exception 'SF_FIELD_REQUIRED:kind' using errcode='22023';end if;
  v_waived:=coalesce(d->'waived'='true'::jsonb,false);
  -- «No aplica» sólo existe para un reintegro.
  if v_waived and v_kind<>'return' then raise exception 'SF_SETTLEMENT_DENIED' using errcode='42501';end if;
  select l.pending,l.waiting into v_pending,v_waiting from sutifinanzas_private.settle_lines(r.id) l where l.concept_id=c.id and l.kind=v_kind;
  if coalesce(v_pending,0)<=0 then
   -- Regla 10: el reembolso espera a que Finanzas acepte el comprobante correcto.
   if v_kind='refund' and v_waiting is not null then raise exception 'SF_REFUND_NOT_READY' using errcode='22023';end if;
   raise exception 'SF_NOTHING_PENDING' using errcode='22023';
  end if;
  -- «No aplica»: lo que falta del reintegro deja de estar pendiente; el motivo es opcional. No lleva aviso.
  if v_waived then
   v_note:=sutifinanzas_private.txt(d,'note',1000);
   insert into sutifinanzas_private.settlements(requisition_id,concept_id,kind,amount,waived,note,member_id)
   values(r.id,c.id,'return',v_pending,true,v_note,m);
   perform sutifinanzas_private.event(r.id,c.id,m,'RETURN_WAIVED','receipt',null,jsonb_build_object('amount',v_pending),coalesce(v_note,''));
   perform sutifinanzas_private.touch(r.id);
   -- El valor final cambia: el libro se vuelve a copiar.
   perform sutifinanzas_private.queue_sheet(r.id,'settlement');
   return sutifinanzas_private.detail_json(r.id,m);
  end if;
  -- El reembolso es por lo aceptado; el reintegro, por lo que se regresó (hasta lo que falta).
  if v_kind='refund' then v_amount:=v_pending;
  else
   v_amount:=sutifinanzas_private.num(d,'amount',true);
   if v_amount<=0 or v_amount>v_pending or v_amount<>round(v_amount,2) then raise exception 'SF_AMOUNT_INVALID' using errcode='22023';end if;
  end if;
  v_method:=d->>'method';
  if v_method is null or v_method not in('transferencia','efectivo','cheque') then raise exception 'SF_FIELD_REQUIRED:method' using errcode='22023';end if;
  v_recipient:=sutifinanzas_private.txt(d,'recipient',160,true);
  v_day:=sutifinanzas_private.day(d,'paid_on',true);
  if v_day<date '2000-01-01' or v_day>date '2100-12-31' then raise exception 'SF_DATE_INVALID:paid_on' using errcode='22023';end if;
  v_note:=sutifinanzas_private.txt(d,'note',1000);
  if jsonb_typeof(d->'file_ids') is distinct from 'array' or jsonb_array_length(d->'file_ids')=0 then raise exception 'SF_FILE_REQUIRED' using errcode='22023';end if;
  if jsonb_array_length(d->'file_ids')>10 then raise exception 'SF_TOO_MANY_FILES' using errcode='22023';end if;
  insert into sutifinanzas_private.settlements(requisition_id,concept_id,kind,amount,method,recipient,paid_on,note,member_id)
  values(r.id,c.id,v_kind,v_amount,v_method,v_recipient,v_day,v_note,m) returning id into v_id;
  for fid in select distinct (x#>>'{}')::uuid from jsonb_array_elements(d->'file_ids') x loop
   if not exists(select 1 from sutifinanzas_private.files f where f.id=fid and f.requisition_id=r.id and f.uploaded_by=m and f.status='ready' and f.kind='attachment'
     and f.concept_id is null and f.receipt_id is null and f.message_id is null and f.change_id is null)
    or exists(select 1 from sutifinanzas_private.settlement_files x where x.file_id=fid) then raise exception 'SF_FILE_INVALID' using errcode='22023';end if;
   insert into sutifinanzas_private.settlement_files(file_id,settlement_id) values(fid,v_id);
  end loop;
  perform sutifinanzas_private.event(r.id,c.id,m,case when v_kind='refund' then 'REFUND_REGISTERED' else 'RETURN_REGISTERED' end,'receipt',null,
   jsonb_build_object('amount',v_amount,'method',v_method,'recipient',v_recipient,'paid_on',v_day),coalesce(v_note,''));
  if r.member_id is not null then
   perform sutifinanzas_private.notify(case when v_kind='refund' then 'refund_registered' else 'return_registered' end,r.id,c.id,array[r.member_id],
    sutifinanzas_private.vars(r.id,c.id,m,jsonb_build_object('monto',sutifinanzas_private.money(v_amount),
     'texto',sutifinanzas_private.method_es(v_method)||' el '||sutifinanzas_private.date_es(v_day))),m);
  end if;
  perform sutifinanzas_private.touch(r.id);
  perform sutifinanzas_private.queue_sheet(r.id,'settlement');
  return sutifinanzas_private.detail_json(r.id,m);
 end if;

 -- Corregir o borrar un reembolso o reintegro registrado por error (sólo Finanzas). El borrado queda en el historial.
 if p_action in('UPDATE_SETTLEMENT','DELETE_SETTLEMENT') then
  if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
  m:=sutifinanzas_private.me();
  if m is null then raise exception 'SF_ACCESS_DENIED' using errcode='42501';end if;
  if not sutifinanzas_private.has(m,'review') then raise exception 'SF_REVIEW_DENIED' using errcode='42501';end if;
  select * into st from sutifinanzas_private.settlements where id=sutifinanzas_private.uid(d,'settlement_id') and removed_at is null for update;
  if st.id is null then raise exception 'SF_NOT_FOUND' using errcode='P0002';end if;
  r:=sutifinanzas_private.load_req(st.requisition_id,m);
  if r.status<>'submitted' then raise exception 'SF_SETTLEMENT_DENIED' using errcode='42501';end if;
  v_before:=jsonb_build_object('kind',st.kind,'waived',st.waived,'amount',st.amount,'method',st.method,'recipient',st.recipient,'paid_on',st.paid_on);
  if p_action='DELETE_SETTLEMENT' then
   update sutifinanzas_private.settlements set removed_at=now(),removed_by=m where id=st.id;
   perform sutifinanzas_private.event(r.id,st.concept_id,m,'SETTLEMENT_REMOVED','receipt',v_before,null,'');
  else
   -- Un «No aplica» no tiene datos que corregir: se borra.
   if st.waived then raise exception 'SF_SETTLEMENT_DENIED' using errcode='42501';end if;
   -- El reembolso sigue siendo por lo aceptado; el reintegro puede cambiar hasta lo que falta más lo que ya tenía.
   if st.kind='refund' then v_amount:=st.amount;
   else
    select l.pending into v_pending from sutifinanzas_private.settle_lines(r.id) l where l.concept_id=st.concept_id and l.kind='return';
    v_amount:=sutifinanzas_private.num(d,'amount',true);
    if v_amount<=0 or v_amount>coalesce(v_pending,0)+st.amount or v_amount<>round(v_amount,2) then raise exception 'SF_AMOUNT_INVALID' using errcode='22023';end if;
   end if;
   v_method:=d->>'method';
   if v_method is null or v_method not in('transferencia','efectivo','cheque') then raise exception 'SF_FIELD_REQUIRED:method' using errcode='22023';end if;
   v_recipient:=sutifinanzas_private.txt(d,'recipient',160,true);
   v_day:=sutifinanzas_private.day(d,'paid_on',true);
   if v_day<date '2000-01-01' or v_day>date '2100-12-31' then raise exception 'SF_DATE_INVALID:paid_on' using errcode='22023';end if;
   v_note:=sutifinanzas_private.txt(d,'note',1000);
   if jsonb_typeof(d->'file_ids') is distinct from 'array' or jsonb_array_length(d->'file_ids')=0 then raise exception 'SF_FILE_REQUIRED' using errcode='22023';end if;
   if jsonb_array_length(d->'file_ids')>10 then raise exception 'SF_TOO_MANY_FILES' using errcode='22023';end if;
   -- Los archivos que ya tenía se conservan; uno nuevo debe ser un adjunto listo que subió quien corrige y que no use otro.
   for fid in select distinct (x#>>'{}')::uuid from jsonb_array_elements(d->'file_ids') x loop
    if exists(select 1 from sutifinanzas_private.settlement_files x where x.file_id=fid and x.settlement_id=st.id) then continue;end if;
    if not exists(select 1 from sutifinanzas_private.files f where f.id=fid and f.requisition_id=r.id and f.uploaded_by=m and f.status='ready' and f.kind='attachment'
      and f.concept_id is null and f.receipt_id is null and f.message_id is null and f.change_id is null)
     or exists(select 1 from sutifinanzas_private.settlement_files x where x.file_id=fid) then raise exception 'SF_FILE_INVALID' using errcode='22023';end if;
    insert into sutifinanzas_private.settlement_files(file_id,settlement_id) values(fid,st.id);
   end loop;
   delete from sutifinanzas_private.settlement_files x where x.settlement_id=st.id
    and x.file_id not in(select (y#>>'{}')::uuid from jsonb_array_elements(d->'file_ids') y);
   update sutifinanzas_private.settlements set amount=v_amount,method=v_method,recipient=v_recipient,paid_on=v_day,note=v_note,updated_at=now(),updated_by=m where id=st.id;
   perform sutifinanzas_private.event(r.id,st.concept_id,m,'SETTLEMENT_UPDATED','receipt',v_before,
    jsonb_build_object('kind',st.kind,'waived',false,'amount',v_amount,'method',v_method,'recipient',v_recipient,'paid_on',v_day),coalesce(v_note,''));
  end if;
  perform sutifinanzas_private.reopen_followup(r.id,m);
  perform sutifinanzas_private.touch(r.id);
  -- El reembolso va a sus columnas y la devolución cambia el valor final: en los dos casos el libro se vuelve a copiar.
  perform sutifinanzas_private.queue_sheet(r.id,'settlement');
  return sutifinanzas_private.detail_json(r.id,m);
 end if;

 -- Listas de Finanzas: reembolsos (pendientes o esperando el comprobante correcto) y reintegros pendientes.
 if p_action='LIST' and coalesce(d->>'scope','') in('refunds','returns') then
  if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
  m:=sutifinanzas_private.me();
  if m is null or not sutifinanzas_private.has(m,'review') then raise exception 'SF_ACCESS_DENIED' using errcode='42501';end if;
  v_kind:=case when d->>'scope'='refunds' then 'refund' else 'return' end;
  return coalesce((select jsonb_agg(jsonb_build_object('kind',l.kind,'reason',l.reason,'authorized',l.authorized,'proved',l.proved,'due',l.due,
     'registered',l.registered,'pending',l.pending,'waiting',l.waiting,
     'concept',jsonb_build_object('id',c2.id,'description',c2.description,'total',c2.total,'status',c2.status),
     'receipt',case when l.kind='refund' then sutifinanzas_private.refund_receipt_json(l.concept_id,l.waiting) end,
     'requisition',sutifinanzas_private.summary_json(q.id,m)) order by q.submitted_at,c2.position)
    from sutifinanzas_private.requisitions q cross join lateral sutifinanzas_private.settle_lines(q.id) l
     join sutifinanzas_private.concepts c2 on c2.id=l.concept_id
    where q.status='submitted' and l.kind=v_kind and (l.pending>0 or l.waiting is not null)),'[]'::jsonb);
 end if;

 -- Terminar seguimiento (regla 11): además de la clasificación, no puede faltar ningún comprobante aceptado, reembolso
 -- ni reintegro (un reintegro que no es dinero que regrese se marca «No aplica»).
 if p_action='FINISH_FOLLOWUP' and auth.uid() is not null then
  m:=sutifinanzas_private.me();
  if m is not null and sutifinanzas_private.has(m,'review') then
   v_req:=sutifinanzas_private.uid(d,'id',false);
   select * into r from sutifinanzas_private.requisitions where id=v_req;
   if r.id is not null and r.status='submitted' and r.followup_done_at is null and sutifinanzas_private.can_see(r.id,m) then
    v_missing:=sutifinanzas_private.followup_json(r.id)->'missing';
    if (v_missing->>'proofs')::integer>0 then raise exception 'SF_PROOFS_PENDING' using errcode='22023';end if;
    if (v_missing->>'refunds')::integer>0 then raise exception 'SF_REFUNDS_PENDING' using errcode='22023';end if;
    if (v_missing->>'returns')::integer>0 then raise exception 'SF_RETURNS_PENDING' using errcode='22023';end if;
   end if;
  end if;
 end if;

 -- El comando de la etapa 4, sin cambios.
 result:=sutifinanzas_private.command_revisa(p_action,d);

 -- «Requisición cerrada» llega cuando Finanzas termina el seguimiento (antes: al aceptar el último comprobante).
 if p_action='FINISH_FOLLOWUP' and r.id is not null then
  select * into r from sutifinanzas_private.requisitions where id=r.id;
  if r.followup_done_at=now() and r.followup_by=m and r.member_id is not null and sutifinanzas_private.state(r.id)='closed' then
   perform sutifinanzas_private.notify('closed',r.id,null,array[r.member_id],sutifinanzas_private.vars(r.id,null,m),m);
  end if;
  -- Al terminar el seguimiento el libro recibe el valor final.
  if r.followup_done_at=now() and r.followup_by=m then perform sutifinanzas_private.queue_sheet(r.id,'followup');end if;
 end if;

 -- Inicio: cuántos reembolsos y reintegros quedan (para Finanzas).
 if p_action='HOME' and jsonb_typeof(result)='object' and jsonb_typeof(result->'counts')='object' then
  m:=sutifinanzas_private.me();
  if m is not null and sutifinanzas_private.has(m,'review') then
   select count(*) filter(where l.kind='refund' and (l.pending>0 or l.waiting is not null)),count(*) filter(where l.kind='return' and l.pending>0) into v_n,v_n2
   from sutifinanzas_private.requisitions q cross join lateral sutifinanzas_private.settle_lines(q.id) l where q.status='submitted';
   result:=jsonb_set(jsonb_set(result,'{counts,refunds}',to_jsonb(v_n)),'{counts,returns}',to_jsonb(v_n2));
  end if;
 end if;
 return result;
end $$;
commit;
