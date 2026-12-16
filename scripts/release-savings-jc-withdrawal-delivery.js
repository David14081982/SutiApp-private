'use strict';
// H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 release: the Reporte JC «Retiros» window is the control of withdrawals
// (migration 20261216000100_savings_jc_withdrawal_delivery + new read-only Edge savings-jc-loans).
// Nothing runs on its own. Modes, in this order:
//   db-preflight  read only: the four replaced functions are the reviewed definitions (md5); version and names free.
//   db-rehearsal  write inside ONE transaction that always ends in ROLLBACK: applies the migration, proves the
//                 report / «Historial de retiros» / Flujo de efectivo are unchanged except for the new keys, then
//                 runs every owner rule as the admin test account (delivery of the approved request, «Completo» +
//                 «No» ends the saving from tomorrow, corrections never reactivate, older withdrawals are data only,
//                 required answer and reason, permissions, replay). Row counts must be equal afterwards.
//   db-apply      write: one transaction (migration + schema_migrations row); refuses on drift; no row changes.
//   db-verify     read only (rolled back): new definitions, grants, and the same before/after equalities.
//   edge-deploy   write: creates savings-jc-loans (verify_jwt on) and reads the deployed sources back.
//   edge-verify   read only: anonymous 401, CORS, invalid body 400, unknown person 409, a real person 200.
//   deliver       write, needs --confirm-delivery --folio=<Folio> [--date=YYYY-MM-DD]: delivers the one approved
//                 app withdrawal of that saver through the new capture, as the admin test account.
//   deliver-verify read only, needs --folio=<Folio>: re-checks a delivery already made by `deliver` and records it.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261216000100_savings_jc_withdrawal_delivery.sql.
//   edge-rollback write, needs --confirm-rollback: deletes the new Edge function.
// Evidence keeps counts, booleans and hashes only (no names, Folios or amounts).
// Env: SUTIAPP_ENV_FILE (supabase.env) and SUTIAPP_PG_DIR (pg module + CA), as in the other release scripts.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),cp=require('child_process');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-withdrawal-delivery');
const version='20261216000100',name='savings_jc_withdrawal_delivery',slug='savings-jc-loans';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),lf=s=>s.replace(/\r\n/g,'\n');
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const REVIEWED={'savings_jc_private.report(uuid)':'ca498f614858459388677136b3b7ec33',
 'public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid)':'5644afe27ac6f26a6ce50731fdfb9190',
 'public.get_admin_savings_withdrawal_history(text,text,integer,integer)':'7877e0eec6fb979bed788ec1eb404ca6',
 'public.get_admin_reports_jc_cash_flow(date)':'c62e10f905af84e0db2efa076b53eff8'};
const ADDED=['public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,boolean,text,uuid)','public.get_admin_savings_jc_loan_context(uuid)','savings_jc_private.terminate_after_withdrawal(uuid)'];
const NOBODY='00000000-0000-0000-0000-000000000001';
const counts=`select (select count(*) from public.savings_transactions)::int tx,(select count(*) from public.savings_requests)::int requests,
 (select count(*) from public.savings_enrollments)::int enrollments,(select count(*) from public.savings_jc_withdrawal_entries)::int jc_withdrawals,
 (select count(*) from public.savings_audit_events)::int audit,(select count(*) from public.savings_participants)::int participants,
 (select md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) from public.savings_transactions t) tx_md5,
 (select md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) from public.savings_requests t) requests_md5,
 (select md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) from public.savings_enrollments t) enrollments_md5`;
const stateSql=`select jsonb_build_object(
 'recorded',(select count(*) from supabase_migrations.schema_migrations where version='${version}'),
 'backup',to_regclass('savings_jc_private.withdrawal_delivery_backup') is not null,
 'columns',(select count(*) from pg_attribute where attrelid='public.savings_jc_withdrawal_entries'::regclass and attname in ('continue_saving','reason','terminated_enrollment_id','terminated_on') and not attisdropped),
 'reviewed',(select jsonb_object_agg(f,jsonb_build_object('md5',md5(pg_get_functiondef(p.oid)),'acl',p.proacl::text)) from unnest(array[${Object.keys(REVIEWED).map(lit).join(',')}]) f join pg_proc p on p.oid=to_regprocedure(f)),
 'added',(select coalesce(jsonb_object_agg(f,jsonb_build_object('md5',md5(pg_get_functiondef(p.oid)),'definer',p.prosecdef,
   'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_role',has_function_privilege('service_role',p.oid,'EXECUTE'))),'{}') from unnest(array[${ADDED.map(lit).join(',')}]) f join pg_proc p on p.oid=to_regprocedure(f))
) state`;
const state=async()=>(await query(stateSql))[0].state;
const readJson=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function proof(key,value){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json'),all=fs.existsSync(f)?readJson(f):{};all[key]={at:new Date().toISOString(),...value};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(key,JSON.stringify(all[key],null,1));}
const passed=key=>{const f=path.join(out,'release.json');assert(fs.existsSync(f)&&readJson(f)[key]?.status==='PASS','STEP_MISSING_'+key);return readJson(f)[key];};
const digest=x=>sha(JSON.stringify(x)).slice(0,16);
async function adminUid(){const r=await query(`select id::text from auth.users where lower(email)=lower(${lit(e.H005_TEST_EMAIL)})`);assert.equal(r.length,1);return r[0].id;}
const claims=uid=>`set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';set local request.jwt.claim.sub='${uid}';`;
const noClaims=`set local request.jwt.claims='';set local request.jwt.claim.sub='';`;
// The same three readers before and after: the report (as postgres), the withdrawal history and the cash flow (as the admin).
// The cash flow digest is per section and order-independent: «transactions» and «balance_entries» were always aggregated
// without ORDER BY, so a different plan may list them in another order with the same content.
const section=`case when jsonb_typeof(v)='array' then (select md5(coalesce(string_agg(a::text,',' order by a::text),'')) from jsonb_array_elements(v) a) else md5(v::text) end`;
const cashDigest=from=>`(select md5(string_agg(k||'='||s,'|' order by k)) from (select public.get_admin_reports_jc_cash_flow(${from}) cf) c,
 lateral (select k,${section} s from jsonb_each(c.cf) j(k,v) where k<>'source_bases' union all select 'sb.'||k,${section} from jsonb_each(c.cf->'source_bases') j(k,v)) z)`;
const snapshot=tag=>`select savings_jc_private.report(null) ${tag}_report,
 public.get_admin_savings_withdrawal_history('','all',0,50) ${tag}_history,
 ${cashDigest("date_trunc('month',public.savings_operation_today())::date")} ${tag}_cash_md5,
 ${cashDigest("date '2026-01-01'")} ${tag}_cash_year_md5`;
const oldReport=r=>({...r,withdrawals:r.withdrawals.map(w=>{const x={...w};delete x.motivo;delete x.baja;delete x.editable;return x;})});
function compareSnapshots(rows){
 const get=k=>rows.find(r=>k in r)[k];
 const before=get('before_report'),after=get('after_report');
 assert.equal(digest(oldReport(after)),digest(oldReport(before)),'REPORT_CHANGED_BESIDES_NEW_KEYS');
 // Only approved app requests become editable (deliverable); nothing else changes its editability.
 const flips=after.withdrawals.filter((w,i)=>w.editable!==before.withdrawals[i].editable);
 assert(flips.every(w=>w.origen==='APP'&&w.aplica==='PENDING'&&w.estado==='Aprobado, sin entregar'&&w.editable===true),'EDITABLE_CHANGED');
 assert(after.withdrawals.every(w=>'motivo' in w&&'baja' in w),'NEW_KEYS_MISSING');
 const hb=get('before_history'),ha=get('after_history');
 assert.equal(ha.total,hb.total,'HISTORY_TOTAL_CHANGED');
 assert.equal(digest(ha.rows.map(r=>{const x={...r};delete x.origin;return x;})),digest(hb.rows),'HISTORY_ROWS_CHANGED');
 assert(ha.rows.every(r=>r.origin==='APP'),'HISTORY_ORIGIN');
 assert.equal(get('after_cash_md5'),get('before_cash_md5'),'CASH_FLOW_CHANGED');assert.equal(get('after_cash_year_md5'),get('before_cash_year_md5'),'CASH_FLOW_YEAR_CHANGED');
 return {people:after.people.length,withdrawals:after.withdrawals.length,becameDeliverable:flips.length,historyRows:ha.rows.length,cashFlowIdentical:true};
}
// Every owner rule, run as the admin test account inside the rehearsal transaction. Results are booleans and codes.
const scenarios=`create temp table qa_out(k text primary key,v jsonb) on commit drop;
do $qa$
declare
 today date:=public.savings_operation_today(); start_on constant date:=date '2026-07-05';
 d uuid; dq public.savings_requests%rowtype; x uuid; y uuid; r jsonb; w jsonb; t jsonb; err text; ref text; k uuid; n integer; amt numeric; cat text;
 saldo0 numeric; saldo1 numeric; en public.savings_enrollments%rowtype; admin text:=current_setting('request.jwt.claim.sub');
 cash jsonb; hist jsonb;
 procedure_out text;
begin
 select * into dq from public.savings_requests q where q.status='APPROVED' and q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL') and q.data_classification='CANONICAL' order by q.submitted_at limit 1;
 if dq.id is null then raise exception 'QA_NO_APPROVED_WITHDRAWAL';end if;
 d:=dq.participant_id;amt:=dq.requested_amount;
 cat:=case dq.withdrawal_kind when 'TOTAL' then 'Completo' when 'EXTRAORDINARY' then 'Extraordinario' else 'Parcial' end;
 select p.id into x from public.savings_participants p join public.savings_enrollments e on e.participant_id=p.id and e.status='ACTIVE' and e.terminated_at is null and e.data_classification='CANONICAL'
  where p.data_classification='CANONICAL' and p.id<>d and (savings_jc_private.report(p.id)->'people'->0->>'saldo')::numeric>0 order by p.legacy_folio limit 1;
 select p.id into y from public.savings_participants p join public.savings_enrollments e on e.participant_id=p.id and e.status='ACTIVE' and e.terminated_at is null and e.data_classification='CANONICAL'
  where p.data_classification='CANONICAL' and p.id not in (d,x) order by p.legacy_folio desc limit 1;
 -- 1. The approved request is editable (deliverable) and still not subtracted.
 select v into w from jsonb_array_elements(savings_jc_private.report(d)->'withdrawals') v where v->>'ref'='APP:'||dq.id;
 insert into qa_out values('approved_row_deliverable',to_jsonb(w->>'aplica'='PENDING' and (w->>'editable')::boolean));
 -- 2. Delivery refuses $0 and a date before the request.
 begin perform public.save_admin_savings_jc_withdrawal(d,'APP:'||dq.id,today,0,cat,true,null,gen_random_uuid());err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('deliver_zero',to_jsonb(err));
 begin perform public.save_admin_savings_jc_withdrawal(d,'APP:'||dq.id,(dq.submitted_at at time zone 'America/Hermosillo')::date-1,amt,cat,true,null,gen_random_uuid());err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('deliver_before_request',to_jsonb(err));
 -- 3. Delivery: no window, no loan check; one WITHDRAWAL movement; the request is settled; the person keeps saving.
 saldo0:=(savings_jc_private.report(d)->'people'->0->>'saldo')::numeric;k:=gen_random_uuid();
 r:=public.save_admin_savings_jc_withdrawal(d,'APP:'||dq.id,today,amt,cat,coalesce(dq.continue_saving,true),case when cat='Extraordinario' then dq.reason end,k);
 saldo1:=(r->'person'->>'saldo')::numeric;
 select v into w from jsonb_array_elements(r->'withdrawals') v where v->>'ref'='APP:'||dq.id;
 insert into qa_out values('delivered',jsonb_build_object(
  'request_settled',(select status='SETTLED' and (settled_at at time zone 'America/Hermosillo')::date=today and requested_capital_amount=amt and requested_yield_amount=0 from public.savings_requests where id=dq.id),
  'one_payment',(select count(*)=1 and min(amount)=amt and bool_and(transaction_type='WITHDRAWAL' and direction='DEBIT' and component='CAPITAL' and effective_date=today)
    from public.savings_transactions where idempotency_key like 'SAVINGS_RUNTIME_PAYMENT:'||dq.id||':%'),
  'no_adjustment',(select count(*)=0 from public.savings_transactions t join public.savings_jc_withdrawal_entries v on t.idempotency_key='SAVINGS_JC_WITHDRAWAL:'||v.id where v.entry_key='APP:'||dq.id),
  'saldo_down_by_amount',saldo0-saldo1=amt,
  'row_in_column',w->>'aplica'='COLUMN' and w->>'estado'='Completado' and (w->>'monto')::numeric=amt,
  'keeps_saving',(select status='ACTIVE' from public.savings_enrollments where id=dq.enrollment_id) or coalesce(dq.continue_saving,true)=false,
  'settle_audit',(select count(*)=1 from public.savings_audit_events where resource='savings_runtime' and action='SETTLE' and target_id=dq.id::text),
  'no_new_document',(select count(*)=0 from public.savings_audit_events where resource='savings_runtime' and action='APPROVE' and target_id=dq.id::text and created_at>=now())));
 n:=(select count(*) from public.savings_transactions);
 r:=public.save_admin_savings_jc_withdrawal(d,'APP:'||dq.id,today,amt,cat,coalesce(dq.continue_saving,true),case when cat='Extraordinario' then dq.reason end,k);
 insert into qa_out values('replay_same_key',to_jsonb((select count(*) from public.savings_transactions)=n and (select count(*) from public.savings_jc_withdrawal_entries where entry_key='APP:'||dq.id)=1));
 hist:=public.get_admin_savings_withdrawal_history('','settled',0,50);
 insert into qa_out values('history_delivered',to_jsonb(exists(select 1 from jsonb_array_elements(hist->'rows') h where h->>'id'=dq.id::text and h->>'status'='SETTLED' and (h->>'delivered_amount')::numeric=amt and h->>'origin'='APP')));
 cash:=public.get_admin_reports_jc_cash_flow(date_trunc('month',today)::date);
 insert into qa_out values('cash_flow_delivered',to_jsonb(
  exists(select 1 from jsonb_array_elements(cash->'events') v join public.savings_transactions t on v->>'source_id'=t.id::text
   where t.idempotency_key='SAVINGS_RUNTIME_PAYMENT:'||dq.id||':CAPITAL' and v->>'kind' like 'withdrawal_%' and (v->>'amount')::numeric=amt)
  and not exists(select 1 from jsonb_array_elements(cash->'events') v where v->>'id'='pending:'||dq.id)));
 -- 4. Required answers.
 begin perform public.save_admin_savings_jc_withdrawal(y,null,today,1,'Completo',null,null,gen_random_uuid());err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('completo_without_answer',to_jsonb(err));
 begin perform public.save_admin_savings_jc_withdrawal(y,null,today,1,'Extraordinario',null,'  ',gen_random_uuid());err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('extraordinario_without_reason',to_jsonb(err));
 -- 5. «Completo» + «No»: delivered from the report, the saving ends tomorrow; history and cash flow show it as a paid total withdrawal.
 saldo0:=(savings_jc_private.report(x)->'people'->0->>'saldo')::numeric;
 r:=public.save_admin_savings_jc_withdrawal(x,null,today,saldo0,'Completo',false,null,gen_random_uuid());ref:=r->>'ref';
 select * into en from public.savings_enrollments where participant_id=x order by sequence_number desc limit 1;
 select v into w from jsonb_array_elements(r->'withdrawals') v where v->>'ref'=ref;
 hist:=public.get_admin_savings_withdrawal_history('','settled',0,50);
 cash:=public.get_admin_reports_jc_cash_flow(date_trunc('month',today)::date);
 insert into qa_out values('completo_no',jsonb_build_object(
  'answer_baja',(r->>'baja')::date=today+1,
  'enrollment_terminated_tomorrow',en.status='TERMINATED' and not en.continue_saving and (en.terminated_at at time zone 'America/Hermosillo')::date=today+1 and (en.terminated_at at time zone 'America/Hermosillo')::time=time '00:00',
  'entry_records_it',(select terminated_on=today+1 and terminated_enrollment_id=en.id and continue_saving=false from public.savings_jc_withdrawal_entries where entry_key=ref),
  'row',w->>'continua'='NO' and (w->>'baja')::date=today+1 and w->>'aplica'='COLUMN',
  'saldo_zero',(r->'person'->>'saldo')::numeric=0,
  'history_jc_row',exists(select 1 from jsonb_array_elements(hist->'rows') h where h->>'id'=split_part(ref,':',2) and h->>'origin'='JC' and h->>'status'='SETTLED' and (h->>'continue_saving')::boolean=false and (h->>'delivered_amount')::numeric=saldo0 and h->>'folio' is null),
  'cash_flow_total',exists(select 1 from jsonb_array_elements(cash->'events') v join public.savings_jc_withdrawal_entries j on j.transaction_id::text=v->>'source_id'
   where j.entry_key=ref and v->>'kind'='withdrawal_total' and (v->>'amount')::numeric=saldo0 and v->>'withdrawal_component'='CAPITAL'),
  'rh_stops_tomorrow',public.savings_enrollment_effective_status(en.status,en.terminated_at,today)='ACTIVE' and public.savings_enrollment_effective_status(en.status,en.terminated_at,today+1)<>'ACTIVE'));
 -- 6. Correction to «Sí» never reactivates and keeps showing the end of the saving.
 r:=public.save_admin_savings_jc_withdrawal(x,ref,today,saldo0,'Completo',true,null,gen_random_uuid());
 select v into w from jsonb_array_elements(r->'withdrawals') v where v->>'ref'=ref;
 insert into qa_out values('correction_no_reactivation',jsonb_build_object(
  'still_terminated',(select status='TERMINATED' from public.savings_enrollments where id=en.id),
  'new_version_no_baja',(select terminated_on is null and continue_saving from public.savings_jc_withdrawal_entries where entry_key=ref order by version_number desc limit 1),
  'row_keeps_baja',w->>'continua'='SI' and (w->>'baja')::date=today+1));
 -- 7. Older withdrawals (before 05-07-2026): the answer is data only.
 r:=public.save_admin_savings_jc_withdrawal(y,null,date '2026-07-01',1,'Completo',false,null,gen_random_uuid());ref:=r->>'ref';
 select v into w from jsonb_array_elements(r->'withdrawals') v where v->>'ref'=ref;
 insert into qa_out values('old_withdrawal_data_only',to_jsonb((select status='ACTIVE' from public.savings_enrollments where participant_id=y order by sequence_number desc limit 1)
  and r->>'baja' is null and w->>'aplica'='INITIAL' and w->>'continua'='NO'));
 -- 8. «Parcial» keeps saving even through the previous 6-argument capture; «Extraordinario» keeps its reason.
 r:=public.save_admin_savings_jc_withdrawal(y,null,today,1,'Parcial',gen_random_uuid());
 insert into qa_out values('six_argument_parcial',to_jsonb((select continue_saving from public.savings_jc_withdrawal_entries where entry_key=r->>'ref')));
 r:=public.save_admin_savings_jc_withdrawal(y,null,today,1,'Extraordinario',false,'  Gastos médicos  ',gen_random_uuid());
 select v into w from jsonb_array_elements(r->'withdrawals') v where v->>'ref'=r->>'ref';
 hist:=public.get_admin_savings_withdrawal_history('','all',0,50);
 insert into qa_out values('extraordinario',to_jsonb(w->>'motivo'='Gastos médicos' and w->>'continua'='SI'
  and exists(select 1 from jsonb_array_elements(hist->'rows') h where h->>'id'=split_part(r->>'ref',':',2) and h->>'request_type'='EXTRAORDINARY_WITHDRAWAL')));
 -- 9. Loan-warning context and permissions.
 t:=public.get_admin_savings_jc_loan_context(d);
 insert into qa_out values('loan_context',to_jsonb(t->>'actor'=admin and jsonb_array_length(t->'folios')>=1));
 perform set_config('request.jwt.claims','{"sub":"${NOBODY}","role":"authenticated"}',true);perform set_config('request.jwt.claim.sub','${NOBODY}',true);
 begin perform public.save_admin_savings_jc_withdrawal(y,null,today,1,'Parcial',true,null,gen_random_uuid());err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('save_without_permission',to_jsonb(err));
 begin perform public.get_admin_savings_jc_loan_context(d);err:='NO_ERROR';exception when others then err:=sqlerrm;end;
 insert into qa_out values('loan_context_without_permission',to_jsonb(err));
 perform set_config('request.jwt.claims','{"sub":"'||admin||'","role":"authenticated"}',true);perform set_config('request.jwt.claim.sub',admin,true);
 -- 10. The whole report still builds and reconciles.
 perform savings_jc_private.report(null);
 insert into qa_out values('report_reconciles',to_jsonb(true));
end $qa$;
select jsonb_object_agg(k,v) qa from qa_out;`;
const EXPECTED={approved_row_deliverable:true,deliver_zero:'SAVINGS_JC_AMOUNT_INVALID',deliver_before_request:'SAVINGS_JC_DATE_INVALID',
 delivered:{request_settled:true,one_payment:true,no_adjustment:true,saldo_down_by_amount:true,row_in_column:true,keeps_saving:true,settle_audit:true,no_new_document:true},
 replay_same_key:true,history_delivered:true,cash_flow_delivered:true,completo_without_answer:'SAVINGS_JC_CONTINUE_REQUIRED',extraordinario_without_reason:'SAVINGS_JC_REASON_REQUIRED',
 completo_no:{answer_baja:true,enrollment_terminated_tomorrow:true,entry_records_it:true,row:true,saldo_zero:true,history_jc_row:true,cash_flow_total:true,rh_stops_tomorrow:true},
 correction_no_reactivation:{still_terminated:true,new_version_no_baja:true,row_keeps_baja:true},old_withdrawal_data_only:true,six_argument_parcial:true,extraordinario:true,
 loan_context:true,save_without_permission:'SAVINGS_JC_EDIT_DENIED',loan_context_without_permission:'SAVINGS_JC_EDIT_DENIED',report_reconciles:true};
async function management(route,init={}){const r=await fetch(api+route,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers},signal:AbortSignal.timeout(120000)});if(!r.ok){await r.body?.cancel();throw Object.assign(Error('MANAGEMENT_HTTP_'+r.status),{status:r.status});}return r;}
const exists=async s=>{try{await (await management('/functions/'+s)).json();return true;}catch(x){if(x.status===404)return false;throw x;}};
const edgeNames=['index.ts','loan-status.js'];
const localSources=()=>Object.fromEntries(edgeNames.map(n=>[n,lf(fs.readFileSync(path.join(root,'supabase/functions',slug,n),'utf8'))]));
function modules(buf,fn,names){
 let p=0;const take=n=>{assert(n>=0&&p+n<=buf.length,'ESZIP_TRUNCATED');const b=buf.subarray(p,p+n);p+=n;return b;},u32=()=>take(4).readUInt32BE(),str=()=>take(u32()).toString();
 assert.equal(take(8).toString(),'ESZIP2.3','ESZIP_FORMAT');assert.equal(take(u32()).toString('hex'),'00000100','ESZIP_OPTIONS');
 const end=p+4+buf.readUInt32BE(p),entries=[];u32();
 while(p<end){const n=str(),kind=take(1)[0];if(kind===0)entries.push({name:n,offset:u32(),length:u32(),mapOffset:u32(),mapLength:u32(),kind:take(1)[0]});else if(kind===1)str();else throw Error('ESZIP_KIND');}
 assert.equal(p,end);assert.equal(u32(),0);const sources=take(u32()),maps=take(u32());assert.equal(p,buf.length);
 const all=Object.fromEntries(entries.map(x=>[x.name,x.mapLength?JSON.parse(maps.subarray(x.mapOffset,x.mapOffset+x.mapLength).toString()).sourcesContent?.[0]||sources.subarray(x.offset,x.offset+x.length).toString():sources.subarray(x.offset,x.offset+x.length).toString()]));
 return Object.fromEntries(names.map(n=>{const k=Object.keys(all).find(k=>k==='source/'+n||k===fn+'/'+n||k.endsWith('/'+fn+'/'+n));assert(k,'MODULE_MISSING_'+n);return [n,lf(all[k])];}));
}
const deployed=async(fn,names)=>modules(Buffer.from(await(await management('/functions/'+fn+'/body')).arrayBuffer()),fn,names);
async function login(){const r=await fetch(e.SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:e.H005_TEST_EMAIL,password:e.H005_TEST_PASSWORD}),signal:AbortSignal.timeout(30000)});assert(r.ok,'CONTROLLED_LOGIN_FAILED');const j=await r.json();return {apikey:e.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+j.access_token,'Content-Type':'application/json'};}
async function edge(headers,payload,origin='https://sutiapp.com'){const r=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers:{...headers,Origin:origin},body:typeof payload==='string'?payload:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});const j=await r.json().catch(()=>({}));return {status:r.status,error:j.error||null,data:j.data||null};}
const arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):null;};
// Read-only checks after a delivery. The subqueries name the request as q.id: a bare `id` inside a subquery over
// savings_transactions would be that table's own id (the first `deliver` run, 2026-12-16, counted 0 payments that way).
async function checkDelivered(id,pid,date,cat,w){
 const after=(await query(`select q.status,(q.settled_at at time zone 'America/Hermosillo')::date::text settled_on,q.metadata->>'settlement_source' source,
   (select count(*)::int from public.savings_transactions t where t.idempotency_key like 'SAVINGS_RUNTIME_PAYMENT:'||q.id||':%') payments,
   (select count(*)::int from public.savings_transactions t where t.idempotency_key like 'SAVINGS_RUNTIME_PAYMENT:'||q.id||':%' and t.transaction_type='WITHDRAWAL' and t.component='CAPITAL' and t.direction='DEBIT' and t.amount=q.requested_capital_amount) capital_payment,
   (select count(*)::int from public.savings_audit_events a where a.resource='savings_runtime' and a.action='SETTLE' and a.target_id=q.id::text) settle_audit,
   (select count(*)::int from public.savings_jc_withdrawal_entries j where j.entry_key='APP:'||q.id) entries,
   (select count(*)::int from public.savings_jc_withdrawal_entries j where j.entry_key='APP:'||q.id and j.transaction_id is not null) adjustments,
   (select e.status from public.savings_enrollments e where e.id=q.enrollment_id) enrollment
  from public.savings_requests q where q.id=${lit(id)}::uuid`))[0];
 const person=(await query(`select savings_jc_private.report(${lit(pid)}::uuid)->'people'->0 p`))[0].p;
 const ledger=(await query(`select coalesce(sum(case when direction='CREDIT' then amount else -amount end),0)::numeric(14,2)::text s from public.savings_transactions where participant_id=${lit(pid)}::uuid and data_classification='CANONICAL'`))[0].s;
 assert.equal(after.status,'SETTLED');assert.equal(after.settled_on,date);assert.equal(after.source,'SAVINGS_JC_REPORT');
 assert.equal(after.payments,1,'PAYMENTS');assert.equal(after.capital_payment,1,'CAPITAL_PAYMENT');assert.equal(after.settle_audit,1,'SETTLE_AUDIT');
 assert.equal(after.entries,1,'ENTRY');assert.equal(after.adjustments,0,'NO_ADJUSTMENT');
 assert.equal(w.aplica,'COLUMN');assert.equal(Number(person.saldo).toFixed(2),Number(ledger).toFixed(2),'REPORT_SALDO_EQUALS_LEDGER');
 // Ahorro › Historial and the cash flow of the delivery month, read as the admin test account (rolled back).
 const uid=await adminUid(),seen=(await query(`begin;${claims(uid)}
  with q as (select id,requested_capital_amount amt from public.savings_requests where id=${lit(id)}::uuid),
   hist as (select public.get_admin_savings_withdrawal_history('','settled',0,50) h),
   cash as (select public.get_admin_reports_jc_cash_flow(date_trunc('month',${lit(date)}::date)::date) c)
  select exists(select 1 from hist,q,jsonb_array_elements(hist.h->'rows') r where r->>'id'=q.id::text and r->>'status'='SETTLED' and (r->>'delivered_amount')::numeric=q.amt and r->>'origin'='APP') history,
   exists(select 1 from cash,q,jsonb_array_elements(cash.c->'events') v join public.savings_transactions t on v->>'source_id'=t.id::text
    where t.idempotency_key='SAVINGS_RUNTIME_PAYMENT:'||q.id||':CAPITAL' and v->>'kind' like 'withdrawal_%' and (v->>'amount')::numeric=q.amt)
   and not exists(select 1 from cash,q,jsonb_array_elements(cash.c->'events') v where v->>'id'='pending:'||q.id) cash_flow;
  rollback;`)).find(x=>'history' in x);
 assert.equal(seen.history,true,'HISTORY_SHOWS_DELIVERY');assert.equal(seen.cash_flow,true,'CASH_FLOW_SHOWS_DELIVERY');
 proof('deliver',{status:'PASS',requestRef:sha(id).slice(0,12),category:cat,deliveredOn:date,requestSettled:true,settlementSource:after.source,payments:after.payments,
  capitalPayment:true,settleAudit:true,noAdjustment:true,reportColumn:w.aplica,reportState:w.estado,reportSaldoEqualsLedger:true,historyShowsDelivery:true,cashFlowShowsDelivery:true,
  enrollment:after.enrollment,actor:'admin test account'});
}
async function main(){
 const mode=process.argv[2];
 if(mode==='db-preflight'){
  const s=await state();
  for(const [f,m] of Object.entries(REVIEWED))assert.equal(s.reviewed[f].md5,m,'DRIFT '+f);
  assert.equal(s.recorded,0,'MIGRATION_VERSION_TAKEN');assert.equal(s.backup,false,'ALREADY_INSTALLED');assert.equal(s.columns,0,'COLUMNS_EXIST');assert.deepEqual(s.added,{},'NAMES_TAKEN');
  const c=(await query(counts))[0];
  proof('db-preflight',{status:'PASS',migrationSha256:sha(fs.readFileSync(path.join(root,migrationPath))),recoverySha256:sha(fs.readFileSync(path.join(root,recoveryPath))),
   reviewedMd5:REVIEWED,acl:Object.fromEntries(Object.entries(s.reviewed).map(([f,v])=>[f,v.acl])),rowCounts:{tx:c.tx,requests:c.requests,enrollments:c.enrollments,jc_withdrawals:c.jc_withdrawals}});return;
 }
 if(mode==='db-rehearsal'){
  const sql=body(migrationPath),uid=await adminUid(),before=(await query(counts))[0];
  const started=Date.now();
  const rows=await query(`begin isolation level repeatable read;${claims(uid)}${snapshot('before')};${noClaims}${sql}${claims(uid)}${snapshot('after')};${scenarios}rollback;`,{write:true});
  const ms=Date.now()-started,after=(await query(counts))[0];
  assert.deepEqual(after,before,'REHEARSAL_LEFT_CHANGES');
  const s=await state();for(const [f,m] of Object.entries(REVIEWED))assert.equal(s.reviewed[f].md5,m,'REHEARSAL_LEFT_DEFINITIONS');assert.equal(s.columns,0);
  const equal=compareSnapshots(rows),qa=rows.find(r=>'qa' in r).qa;
  assert.deepEqual(qa,EXPECTED,'SCENARIOS');
  proof('db-rehearsal',{status:'PASS',migrationSha256:sha(fs.readFileSync(path.join(root,migrationPath))),rolledBack:true,rowCountsUnchanged:true,unchangedReaders:equal,scenarios:qa,ms});return;
 }
 if(mode==='db-apply'){
  passed('db-rehearsal');
  const rehearsed=passed('db-rehearsal').migrationSha256;assert.equal(sha(fs.readFileSync(path.join(root,migrationPath))),rehearsed,'MIGRATION_CHANGED_AFTER_REHEARSAL');
  const sql=body(migrationPath);assert(!/\$jcdelivery\$/.test(sql));
  const s=await state();for(const [f,m] of Object.entries(REVIEWED))assert.equal(s.reviewed[f].md5,m,'DRIFT '+f);assert.equal(s.recorded,0);assert.equal(s.backup,false);
  const uid=await adminUid();
  const rows=await query(`begin isolation level repeatable read;
   ${counts};
   ${claims(uid)}${snapshot('before')};${noClaims}
   ${sql}
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jcdelivery$${sql}$jcdelivery$]);
   ${claims(uid)}${snapshot('after')};
   ${counts};
   commit;`,{write:true});
  const countRows=rows.filter(r=>'tx_md5' in r);assert.equal(countRows.length,2);assert.deepEqual(countRows[1],countRows[0],'FINANCIAL_ROWS_CHANGED');
  const equal=compareSnapshots(rows);
  const s2=await state();assert.equal(s2.recorded,1);assert.equal(s2.backup,true);assert.equal(s2.columns,4);
  for(const f of Object.keys(REVIEWED))assert.equal(s2.reviewed[f].acl,s.reviewed[f].acl,'ACL_CHANGED '+f);
  proof('db-apply',{status:'PASS',migrationSha256:sha(fs.readFileSync(path.join(root,migrationPath))),rowCountsUnchanged:true,unchangedReaders:equal,
   newMd5:Object.fromEntries(Object.entries(s2.reviewed).map(([f,v])=>[f,v.md5])),added:s2.added});return;
 }
 if(mode==='db-verify'){
  const s=await state();assert.equal(s.recorded,1,'NOT_INSTALLED');assert.equal(s.backup,true);assert.equal(s.columns,4);
  for(const f of ADDED){assert(s.added[f],'MISSING '+f);assert.equal(s.added[f].definer,true);assert.equal(s.added[f].anon,false,'ANON '+f);assert.equal(s.added[f].service_role,false,'SERVICE '+f);}
  assert.equal(s.added[ADDED[0]].authenticated,true);assert.equal(s.added[ADDED[1]].authenticated,true);assert.equal(s.added[ADDED[2]].authenticated,false);
  const before=(await query(counts))[0],uid=await adminUid();
  const rows=await query('begin;'+claims(uid)+'select public.get_admin_savings_jc_grid() grid,public.get_admin_savings_withdrawal_history(\'\',\'all\',0,50) history;rollback;');
  const {grid,history}=rows.find(r=>r.grid);
  assert(grid.withdrawals.every(w=>'motivo' in w&&'baja' in w));assert(history.rows.every(r=>['APP','JC'].includes(r.origin)));
  let denied;try{await query('begin;'+claims(NOBODY)+'select public.get_admin_savings_jc_loan_context(gen_random_uuid()) r;rollback;');}catch(x){denied=x.message;}
  assert.equal(denied,'SAVINGS_JC_EDIT_DENIED');
  assert.deepEqual((await query(counts))[0],before,'VERIFY_WROTE_DATA');
  proof('db-verify',{status:'PASS',grants:Object.fromEntries(ADDED.map(f=>[f,{authenticated:s.added[f].authenticated,anon:s.added[f].anon,service_role:s.added[f].service_role}])),
   gridWithdrawals:grid.withdrawals.length,deliverable:grid.withdrawals.filter(w=>w.aplica==='PENDING'&&w.editable).length,historyRows:history.rows.length,deniedWithoutPermission:denied,dataUnchanged:true});return;
 }
 if(mode==='edge-deploy'){
  passed('db-verify');assert.equal(await exists(slug),false,'EDGE_NAME_TAKEN');
  const run=cp.spawnSync(process.execPath,[path.join(root,'scripts/test-savings-jc-loans-edge.mjs')],{encoding:'utf8'});assert.equal(run.status,0,'EDGE_OFFLINE_TEST_FAILED');
  const sources=localSources(),form=new FormData();
  form.append('metadata',JSON.stringify({name:slug,entrypoint_path:'index.ts',verify_jwt:true}));
  for(const [file,source] of Object.entries(sources))form.append('file',new Blob([source],{type:file.endsWith('.ts')?'application/typescript':'application/javascript'}),file);
  await (await management('/functions/deploy?slug='+slug,{method:'POST',body:form})).json();
  const meta=await (await management('/functions/'+slug)).json();assert.equal(meta.status,'ACTIVE');assert.equal(meta.verify_jwt,true);
  assert.deepEqual(await deployed(slug,edgeNames),sources,'EDGE_READBACK_MISMATCH');
  proof('edge-deploy',{status:'PASS',version:meta.version,verifyJwt:meta.verify_jwt,files:edgeNames,sourcesSha256:sha(JSON.stringify(sources)),readbackVerified:true,secretChanges:0});return;
 }
 if(mode==='edge-verify'){
  passed('edge-deploy');const before=(await query(counts))[0];
  const pre=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'OPTIONS',headers:{Origin:'https://sutiapp.com','Access-Control-Request-Method':'POST'},signal:AbortSignal.timeout(30000)});await pre.body?.cancel();
  assert.equal(pre.headers.get('access-control-allow-origin'),'https://sutiapp.com','CORS');
  const anon=await edge({apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},{participant_id:crypto.randomUUID()});assert.equal(anon.status,401,'ANONYMOUS_EDGE_NOT_DENIED');
  const user=await login();
  const invalid=await edge(user,{participant_id:'x'});assert.deepEqual([invalid.status,invalid.error],[400,'SAVINGS_COMMAND_INVALID']);
  const unknown=await edge(user,{participant_id:crypto.randomUUID()});assert.deepEqual([unknown.status,unknown.error],[409,'SAVINGS_JC_PARTICIPANT_INVALID']);
  const real=(await query(`select participant_id::text id from public.savings_requests where request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL') and data_classification='CANONICAL' order by submitted_at desc limit 1`))[0].id;
  const known=await edge(user,{participant_id:real});assert.equal(known.status,200,'REAL_PERSON_'+known.status+'_'+known.error);assert(Array.isArray(known.data.loans));assert.equal(typeof known.data.overdue,'boolean');
  assert.deepEqual((await query(counts))[0],before,'DATA_CHANGED');
  proof('edge-verify',{status:'PASS',corsAllowOrigin:pre.headers.get('access-control-allow-origin'),anonymousStatus:anon.status,invalidBody:invalid.error,unknownPerson:unknown.error,realPersonStatus:known.status,dataUnchanged:true,writes:0});return;
 }
 if(mode==='deliver'){
  assert(process.argv.includes('--confirm-delivery'),'DELIVERY_NEEDS_--confirm-delivery');passed('db-verify');
  const folio=arg('folio');assert(folio,'DELIVERY_NEEDS_--folio');
  const q=await query(`select q.id::text id,q.participant_id::text pid,q.withdrawal_kind kind,q.continue_saving cont,q.reason,q.requested_amount::text amount,public.savings_operation_today()::text today
   from public.savings_requests q join public.savings_participants p on p.id=q.participant_id
   where p.legacy_folio=${lit(folio)} and p.data_classification='CANONICAL' and q.data_classification='CANONICAL' and q.status='APPROVED' and q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL')`);
  assert.equal(q.length,1,'EXACTLY_ONE_APPROVED_WITHDRAWAL');const r=q[0],date=arg('date')||r.today;assert(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=r.today,'DATE');
  const cat={TOTAL:'Completo',EXTRAORDINARY:'Extraordinario'}[r.kind]||'Parcial',cont=cat==='Completo'?r.cont:true;assert.equal(typeof cont,'boolean','CONTINUE_UNKNOWN');
  const uid=await adminUid(),key=crypto.randomUUID();
  const res=(await query(`begin;${claims(uid)}select public.save_admin_savings_jc_withdrawal(${lit(r.pid)}::uuid,${lit('APP:'+r.id)},${lit(date)}::date,${r.amount}::numeric,${lit(cat)},${cont},${cat==='Extraordinario'?lit(r.reason):'null'},${lit(key)}::uuid) result;commit;`,{write:true})).find(x=>x.result).result;
  const w=res.withdrawals.find(x=>x.ref==='APP:'+r.id);
  await checkDelivered(r.id,r.pid,date,cat,w);return;
 }
 // Read only: re-checks a delivery already made by `deliver` (the request is SETTLED from the Reporte JC).
 if(mode==='deliver-verify'){
  const folio=arg('folio');assert(folio,'DELIVERY_NEEDS_--folio');
  const q=await query(`select q.id::text id,q.participant_id::text pid,q.withdrawal_kind kind,(q.settled_at at time zone 'America/Hermosillo')::date::text settled_on
   from public.savings_requests q join public.savings_participants p on p.id=q.participant_id
   where p.legacy_folio=${lit(folio)} and p.data_classification='CANONICAL' and q.data_classification='CANONICAL' and q.status='SETTLED'
    and q.metadata->>'settlement_source'='SAVINGS_JC_REPORT' and q.request_type in ('WITHDRAW','EXTRAORDINARY_WITHDRAWAL')`);
  assert.equal(q.length,1,'EXACTLY_ONE_JC_DELIVERY');const r=q[0],cat={TOTAL:'Completo',EXTRAORDINARY:'Extraordinario'}[r.kind]||'Parcial';
  const w=(await query(`select v from jsonb_array_elements(savings_jc_private.report(${lit(r.pid)}::uuid)->'withdrawals') v where v->>'ref'=${lit('APP:'+r.id)}`))[0].v;
  await checkDelivered(r.id,r.pid,r.settled_on,cat,w);return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  const before=(await query(counts))[0];
  await query('begin;'+body(recoveryPath)+`delete from supabase_migrations.schema_migrations where version='${version}';commit;`,{write:true});
  assert.deepEqual((await query(counts))[0],before,'DATA_CHANGED_BY_RECOVERY');
  const s=await state();for(const [f,m] of Object.entries(REVIEWED))assert.equal(s.reviewed[f].md5,m,'NOT_RESTORED '+f);assert.equal(s.backup,false);assert.deepEqual(s.added,{});
  proof('db-recovery',{status:'PASS',recoverySha256:sha(fs.readFileSync(path.join(root,recoveryPath))),restored:true,columnsKept:s.columns,rowCountsUnchanged:true});return;
 }
 if(mode==='edge-rollback'){
  assert(process.argv.includes('--confirm-rollback'),'ROLLBACK_NEEDS_--confirm-rollback');
  if(await exists(slug))await (await management('/functions/'+slug,{method:'DELETE'})).text();
  assert.equal(await exists(slug),false,'EDGE_NOT_DELETED');proof('edge-rollback',{status:'PASS',deleted:slug});return;
 }
 throw Error('MODE: db-preflight | db-rehearsal | db-apply | db-verify | edge-deploy | edge-verify | deliver --confirm-delivery --folio=F [--date=D] | deliver-verify --folio=F | db-recovery --confirm-recovery | edge-rollback --confirm-rollback');
}
main().catch(error=>{console.error('FAIL',error.message);process.exit(1);});
