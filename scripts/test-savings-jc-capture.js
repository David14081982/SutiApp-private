'use strict';
// H-SAVINGS-JC-EDITABLE-001 · Reporte JC editable.
// Runs against a PRIVATE local PostgreSQL/WASM replica of production (read-only
// extraction, never in git): SUTIAPP_JC_BASE_TAR=<replica.tar>. Nothing here
// contains personal data; the evidence file keeps counts, timings and verdicts only.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const {PGlite}=require(process.env.SUTIAPP_PGLITE_PATH||'C:/Users/david/Downloads/SutiApp/.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite');
const BASE=process.env.SUTIAPP_JC_BASE_TAR;
const MIGRATION='supabase/migrations/20261207000100_savings_jc_capture.sql';
const RECOVERY='supabase/recovery/20261207000100_savings_jc_capture.sql';
const EVIDENCE=process.env.SUTIAPP_JC_EVIDENCE||path.join(root,'docs/qa/evidence/savings-jc-capture/replica-results.json');
const ONLY=(process.env.SUTIAPP_JC_PHASES||'identical,captures,negative,permissions,recovery').split(',');
if(!BASE||!fs.existsSync(BASE))throw Error('SUTIAPP_JC_BASE_TAR (private replica) is required');
const ADMIN='00000000-0000-4000-8000-0000000000aa',REPORTER='00000000-0000-4000-8000-0000000000ab';
const ALL='savings.read,savings.reports,savings.approve,savings.write';
const uuid=()=>require('crypto').randomUUID();
const evidence={hito:'H-SAVINGS-JC-EDITABLE-001',started_at:new Date().toISOString(),replica:{},checks:[],timings:{},identical:{}};
function builder(source){
 const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'').split('Deno.serve(')[0]);
 return new Function('ExcelJS','Deno',code+'\nreturn build;')(ExcelJS,{env:{get:()=>''}});
}
const build=builder(read('supabase/functions/savings-jc-report/index.ts'));
async function open(buffer){
 const db=new PGlite({loadDataDir:new Blob([buffer])});await db.waitReady;
 const q=async(s,p=[])=>(await db.query(s,p)).rows;
 const v=async(s,p=[])=>{const r=await q(s,p);return r[0]?Object.values(r[0])[0]:undefined;};
 const as=async(uid,perms)=>q("select set_config('test.uid',$1,false),set_config('test.perms',$2,false)",[uid||'',perms||'']);
 const call=async(s,p=[])=>{try{return {ok:await v(s,p)};}catch(e){return {error:e.message};}};
 const dump=async()=>Buffer.from(await (await db.dumpDataDir('none')).arrayBuffer());
 return {db,q,v,as,call,dump};
}
async function migrate(r){await r.db.exec(read(MIGRATION));await r.q('insert into auth.users(id) values($1),($2) on conflict do nothing',[ADMIN,REPORTER]);}
async function check(name,f){const t=Date.now();await f();evidence.checks.push({name,ms:Date.now()-t});console.log('PASS '+name);}
const strip=(o,keys)=>{if(o&&typeof o==='object'&&!Array.isArray(o)){const c={...o};for(const k of keys)delete c[k];return c;}return o;};
async function workbook(data){
 const {wb}=build({...data,generated_at:'2026-12-07T12:00:00Z'});
 return wb.worksheets.map(ws=>({name:ws.name,model:ws.model}));
}
const timing=(k,ms)=>{(evidence.timings[k]=evidence.timings[k]||[]).push(ms);};
async function timed(k,f){const t=Date.now();const r=await f();timing(k,Date.now()-t);return r;}

async function main(){
 const base=fs.readFileSync(BASE);
 const oldDb=await open(base),newDb=await open(base);
 await migrate(newDb);
 for(const r of [oldDb,newDb])await r.as(ADMIN,ALL);
 const people=await oldDb.q("select id from public.savings_participants where data_classification='CANONICAL' order by id");
 evidence.replica={participants:people.length,transactions:Number(await oldDb.v('select count(*) from public.savings_transactions')),
  yield_periods:Number(await oldDb.v('select count(*) from public.savings_yield_periods')),yield_allocations:Number(await oldDb.v('select count(*) from public.savings_yield_allocations')),
  yield_credits:Number(await oldDb.v("select count(*) from public.savings_transactions where transaction_type='YIELD_CREDIT'"))};

 // ---------------------------------------------------------------- 1. identical
 if(ONLY.includes('identical')){
  const jcDates=(await oldDb.v('select public.get_admin_savings_jc_report() v')).dates;
  const globals=[
   ['jc_report','select public.get_admin_savings_jc_report() v',['generated_at']],
   ['jc_amount_report','select public.get_admin_savings_jc_amount_report() v',['generated_at']],
   ['workspace_summary','select public.get_admin_savings_workspace_summary() v',[]],
   ['personas','select public.get_admin_savings_workspace_people($1,$2,$3,$4) v',[],['','todos',0,50]],
   ['dashboard','select public.get_admin_savings_dashboard(null) v',[]],
   ['period_2026','select public.get_admin_savings_period_report($1,$2) v',[],['2026-01-01','2026-12-31']],
   ['period_s2','select public.get_admin_savings_period_report($1,$2) v',[],['2026-07-01','2026-12-31']],
   ['rh_annual','select public.get_admin_savings_rh_report($1,$2) v',[],['anual',2026]],
   ['due','select jsonb_agg(to_jsonb(d) order by d) v from savings_automatic_private.due(null,false) d',[]],
  ];
  for(let o=0;o<200;o+=50)globals.push(['withdrawal_history_'+o,'select public.get_admin_savings_withdrawal_history($1,$2,$3,$4) v',[],['','all',o,50]]);
  for(const d of jcDates.concat(['2026-12-05','2026-12-15'])){
   globals.push(['reconciliation_'+d,'select public.get_admin_savings_reconciliation($1) v',[],[d]]);
   const [y,m,day]=d.split('-').map(Number);
   if([5,15,28,30].includes(day))globals.push(['rh_'+d,'select public.get_admin_savings_rh_report($1,$2,$3,$4) v',[],['mensual',y,m,day]]);
  }
  let compared=0;
  for(const [name,sql,ignore,params] of globals){
   const a=await oldDb.call(sql,params||[]),b=await newDb.call(sql,params||[]);
   assert.deepEqual(strip(b.ok,ignore),strip(a.ok,ignore),name);assert.equal(b.error,a.error,name);compared++;
  }
  await check('Sin capturas: '+compared+' consultas globales idénticas (JC, Resumen, Personas, Historial de retiros, conciliación por fecha, RH, periodo, automáticos)',async()=>{});
  const jcOld=await oldDb.v('select public.get_admin_savings_jc_amount_report() v'),jcNew=await newDb.v('select public.get_admin_savings_jc_amount_report() v');
  await check('Sin capturas: el Excel del Reporte JC (3 hojas, celdas, formatos y notas) sale idéntico',async()=>{
   assert.deepEqual(await workbook(jcNew),await workbook(jcOld));
  });
  const perPerson=[
   ['workspace_person','select public.get_admin_savings_workspace_person($1,0,50) v'],
   ['account','select public.get_admin_savings_account($1,null) v'],
   ['affiliate_projection','select public.savings_canonical_user_projection($1) v'],
   ['composition','select savings_period_private.composition($1,null) v'],
   ['period_composition','select public.get_admin_savings_period_composition($1,null) v'],
  ];
  const counts={};
  for(const {id} of people){
   for(const [name,sql] of perPerson){
    const a=await oldDb.call(sql,[id]),b=await newDb.call(sql,[id]);
    assert.deepEqual(b,a,name+' '+id);counts[name]=(counts[name]||0)+1;
   }
  }
  evidence.identical.per_person=counts;
  await check('Sin capturas: por persona ('+people.length+'), historial, cuenta, app del agremiado y periodos idénticos',async()=>{});
  // Affiliate entry point and its read cache, as each affiliate. The session -> affiliate
  // resolution (auth.users / impersonation) is outside the replica: a test-only stub sets it.
  for(const r of [oldDb,newDb])await r.db.exec("create or replace function public.get_effective_affiliate_id() returns uuid language sql stable as $$select nullif(current_setting('test.affiliate',true),'')::uuid$$;");
  // The replica does not copy function grants; self_version also checks them. Reproduce the
  // production grants it expects (same list in both databases) so the cache check is real.
  for(const r of [oldDb,newDb]){
   const def=await r.v("select pg_get_functiondef('savings_read_private.self_version(uuid,jsonb,date)'::regprocedure) v");
   const i=def.indexOf("jsonb_array_elements('[")+"jsonb_array_elements('".length,deps=JSON.parse(def.slice(i,def.indexOf("]'::jsonb",i)+1));
   for(const d of deps){
    await r.db.exec('revoke all on function '+d.signature+' from public');
    for(const g of d.acl.replace(/[{}]/g,'').split(',').map(x=>x.split('=')[0]).filter(x=>x&&x!=='postgres'))await r.db.exec('grant execute on function '+d.signature+' to '+g);
   }
   const bad=await r.v(`select count(*)::int v from jsonb_array_elements($1::jsonb) f where to_regprocedure(f->>'signature') is null
    or md5(pg_get_functiondef(to_regprocedure(f->>'signature'))) is distinct from f->>'md5'
    or (select p.proacl::text from pg_proc p where p.oid=to_regprocedure(f->>'signature')) is distinct from f->>'acl'`,[JSON.stringify(deps)]);
   assert.equal(bad,0,'self_version dependency guard');
  }
  const affiliates=await oldDb.q(`select p.affiliate_id aff from public.savings_participants p where p.data_classification='CANONICAL' and p.affiliate_id is not null order by p.id`);
  let selfCompared=0,cacheValid=0,cacheValidBefore=0;
  for(const {aff} of affiliates){
   for(const r of [oldDb,newDb]){await r.as(ADMIN,'');await r.q("select set_config('test.affiliate',$1,false)",[aff]);}
   const a=await oldDb.call('select public.get_self_savings_live_readonly() v'),b=await newDb.call('select public.get_self_savings_live_readonly() v');
   assert.deepEqual(b,a,'self '+aff);selfCompared++;
   const sv="select savings_read_private.self_version($1,'{}'::jsonb,public.savings_operation_today()) v";
   if(await oldDb.v(sv,[aff]))cacheValidBefore++;
   const v1=await newDb.v(sv,[aff]);if(v1&&v1===await newDb.v(sv,[aff]))cacheValid++;
  }
  for(const r of [oldDb,newDb]){await r.as(ADMIN,ALL);await r.q("select set_config('test.affiliate','',false)");}
  evidence.identical.affiliate_self=selfCompared;evidence.identical.self_cache_valid=cacheValid;evidence.identical.self_cache_valid_before=cacheValidBefore;
  await check('Sin capturas: lo que ve cada agremiado en la app ('+selfCompared+' cuentas) es idéntico y su caché sigue validando',async()=>{assert.equal(cacheValidBefore,selfCompared);assert.equal(cacheValid,selfCompared);});
  evidence.identical.global_queries=compared;
 }
 await oldDb.db.close();
 const migrated=await newDb.dump();await newDb.db.close();
 let captured=null;

 // ---------------------------------------------------------------- 2. captures
 if(ONLY.includes('captures')){
  const r=await open(migrated);await r.as(ADMIN,ALL);
  const grid=async()=>r.v('select public.get_admin_savings_jc_grid() v');
  const person=(g,pid)=>g.people.find(p=>p.pid===pid);
  const cell=(pid,date,amount)=>timed('cell',()=>r.v('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[pid,date,amount,uuid()]));
  const summary=async()=>(await r.v('select public.get_admin_savings_workspace_summary() v')).attention;
  const g0=await grid();
  const attention0=await summary();
  const totalBefore=g0.people.reduce((n,p)=>n+Number(p.saldo),0);
  // A certified person (process 1) with an August value, and a person with receipts after the cutoff.
  const cert=await r.q(`select c.participant_id pid,c.cutoff_on from public.savings_balance_certifications c join public.savings_participants p on p.id=c.participant_id
   where p.current_process='PROCESS_1' and p.identity_status='RESOLVED' and p.certification_status='CERTIFIED'
    and not exists(select 1 from public.savings_audit_events a where a.participant_id=p.id and a.action='ADJUST_CONFIRMED_BALANCE')
    and (select count(*) from public.affiliates a where a.numero_control=p.legacy_folio and not coalesce(a.is_archived,false))=1
    and exists(select 1 from public.savings_contribution_overrides o join public.savings_enrollments e on e.id=o.enrollment_id where e.participant_id=p.id and o.contribution_date='2026-11-15')
   order by p.legacy_folio limit 3`);
  const A=cert[0].pid,B=cert[1].pid,C=cert[2].pid;
  const pA=person(g0,A),aug=Number(pA.celdas['2026-08-15']||0);
  const projA0=await r.v('select public.savings_canonical_user_projection($1) v',[A]);
  const compA0=await r.v('select savings_period_private.composition($1,null) v',[A]);
  let res;
  await check('Captura de fecha cerrada (antes del corte): la celda, el saldo y el total cambian al instante',async()=>{
   res=await cell(A,'2026-08-15',aug+250);
   assert.equal(Number(res.person.celdas['2026-08-15']),aug+250);
   assert.equal(Number(res.person.saldo),Number(pA.saldo)+250);
   assert.equal(Number(res.person.inicial),Number(pA.inicial));
   assert.equal(Number(res.capture_effect),250);
  });
  await check('La misma captura se ve igual en Historial de la persona, conciliación, Reporte RH y app del agremiado, sin «Corregida» ni ajustes',async()=>{
   const hist=(await r.v('select public.get_admin_savings_workspace_person($1,0,50) v',[A])).history.find(h=>h.date==='2026-08-15');
   assert.equal(Number(hist.amount),aug+250);assert.equal(hist.status,'RECEIVED');
   const rec=(await r.v('select public.get_admin_savings_reconciliation($1) v',['2026-08-15'])).rows.find(x=>x.participant_id===A);
   if(rec)assert.equal(Number(rec.actual),aug+250);
   const rh=(await r.v("select public.get_admin_savings_rh_report('mensual',2026,8,15) v")).rows.find(x=>x.Folio===pA.folio);
   assert.equal(Number(rh.Monto),aug+250);
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[A]);
   assert.equal(Number(proj.history.find(h=>h.effective_date==='2026-08-15').amount),aug+250);
   const s2=x=>Number(x.annual.find(a=>a.year==='2026-S2').capital);
   assert.equal(s2(proj),s2(projA0)+250);
   assert.equal(Number(proj.balances.total),Number(projA0.balances.total)+250);
   const comp=await r.v('select savings_period_private.composition($1,null) v',[A]);
   assert.deepEqual(comp.periods.map(p=>Number(p.adjustments)),compA0.periods.map(p=>Number(p.adjustments)));
   assert.equal(comp.unresolved.length,compA0.unresolved.length);
   const opening=x=>x.periods.find(p=>p.origin_key==='OPENING'&&p.component==='CAPITAL');
   assert.equal(Number(opening(comp).recognized),Number(opening(compA0).recognized)+250);
  });
  const pB=person(g0,B),nov=Number(pB.celdas['2026-11-15']||0);
  await check('Captura después del corte: nuevo recibo confirmado; sin diferencias ni pendientes en Atención; el historial lo muestra como aplicado',async()=>{
   res=await cell(B,'2026-11-15',nov+40);
   assert.equal(Number(res.person.celdas['2026-11-15']),nov+40);assert.equal(Number(res.person.saldo),Number(pB.saldo)+40);
   const att=await summary();assert.equal(att.receipt_conflicts,attention0.receipt_conflicts);assert.equal(att.pending_receipts,attention0.pending_receipts);
   const hist=(await r.v('select public.get_admin_savings_workspace_person($1,0,50) v',[B])).history.find(h=>h.date==='2026-11-15');
   assert.equal(Number(hist.amount),nov+40);assert.equal(hist.status,'RECEIVED');assert.equal(hist.data_conflict,false);
   const rec=(await r.v('select public.get_admin_savings_reconciliation($1) v',['2026-11-15'])).rows.find(x=>x.participant_id===B);
   assert.equal(Number(rec.actual),nov+40);
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[B]);
   assert.equal(Number(proj.history.find(h=>h.effective_date==='2026-11-15').amount),nov+40);
   const rh=(await r.v("select public.get_admin_savings_rh_report('mensual',2026,11,15) v")).rows.find(x=>x.Folio===pB.folio);
   assert.equal(Number(rh.Monto),nov+40);
   const period=(await r.v("select public.get_admin_savings_period_report('2026-11-01','2026-11-30') v")).rows.find(x=>x.id===B);
   assert.equal(Number(period.actual_received),Number(proj.history.filter(h=>h.effective_date>='2026-11-01'&&h.effective_date<='2026-11-30').reduce((n,h)=>n+Number(h.amount),0)));
   const comp=await r.v('select savings_period_private.composition($1,null) v',[B]);assert.equal(comp.unresolved.length,0);
   assert(comp.periods.every(p=>Number(p.adjustments)===0||p.origin_key.startsWith('UNALLOCATED')));
  });
  await check('El registro interno no aparece en ningún historial visible',async()=>{
   const acc=await r.v('select public.get_admin_savings_account($1,null) v',[B]);
   assert(!acc.history.some(h=>String(h.action).startsWith('JC_')));
   const dash=await r.v('select public.get_admin_savings_dashboard(null) v');assert(!dash.audit.some(a=>a.resource==='savings_jc_report'));
   assert.equal(Number(await r.v("select count(*) from public.savings_audit_events where resource='savings_jc_report'")),2);
   const ev=await r.q("select actor_real_auth_user_id actor,before_data,after_data from public.savings_audit_events where resource='savings_jc_report' order by id");
   assert.equal(ev[0].actor,ADMIN);assert.equal(Number(ev[0].before_data.amount),aug);assert.equal(Number(ev[0].after_data.amount),aug+250);
  });
  await check('Última captura gana; Enter repetido con el mismo valor no crea otra versión; reintento idéntico es idempotente',async()=>{
   await cell(A,'2026-08-15',aug+100);await cell(A,'2026-08-15',aug+100);
   const key=uuid();
   await r.v('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[A,'2026-08-15',aug+90,key]);
   await r.v('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[A,'2026-08-15',aug+90,key]);
   const versions=await r.q("select version_number,amount from public.savings_jc_captures where participant_id=$1 and contribution_date='2026-08-15' order by version_number",[A]);
   assert.deepEqual(versions.map(x=>Number(x.amount)),[aug+250,aug+100,aug+90]);
   const g=await grid();assert.equal(Number(person(g,A).celdas['2026-08-15']),aug+90);
   assert.equal(Number(person(g,A).saldo),Number(pA.saldo)+90);
  });
  await check('Cero es un valor válido: la fecha queda «Sin aportación registrada» y la celda vacía',async()=>{
   res=await cell(A,'2026-08-15',0);assert.equal(res.person.celdas['2026-08-15'],undefined);
   const hist=(await r.v('select public.get_admin_savings_workspace_person($1,0,50) v',[A])).history.find(h=>h.date==='2026-08-15');
   assert.equal(hist.status,'NO_DEDUCTION');
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[A]);
   assert(!proj.history.some(h=>h.effective_date==='2026-08-15'));
  });
  await check('Saldo inicial editable: la diferencia queda en «Saldo inicial», no en Ajustes; la app no muestra ajustes',async()=>{
   const before=person(await grid(),C);
   res=await timed('opening',()=>r.v('select public.save_admin_savings_jc_opening($1,$2,$3) v',[C,Number(before.inicial)+1000,uuid()]));
   assert.equal(Number(res.person.inicial),Number(before.inicial)+1000);assert.equal(Number(res.person.ajustes),Number(before.ajustes));
   assert.equal(Number(res.person.saldo),Number(before.saldo)+1000);
   const comp=await r.v('select savings_period_private.composition($1,null) v',[C]);
   assert(comp.periods.every(p=>Number(p.adjustments)===0||p.origin_key.startsWith('UNALLOCATED')));
  });
  // Withdrawals
  const g1=await grid();
  const imp=g1.withdrawals.find(w=>w.ref.startsWith('IMPORT:')&&w.aplica==='COLUMN'&&w.editable);
  const impInitial=g1.withdrawals.find(w=>w.ref.startsWith('IMPORT:')&&w.aplica==='INITIAL'&&w.editable&&w.pid!==imp.pid);
  const save=(w,date,amount,category,ref)=>timed('withdrawal',()=>r.v('select public.save_admin_savings_jc_withdrawal($1,$2,$3,$4,$5,$6) v',[w.pid,ref===undefined?w.ref:ref,date,amount,category===undefined?w.categoria:category,uuid()]));
  await check('Retiro importado: corregir importe actualiza Retiros y saldo; el Excel lo muestra en la hoja Retiro',async()=>{
   const before=person(g1,imp.pid);
   res=await save(imp,imp.fecha,Number(imp.monto)+300);
   assert.equal(Number(res.person.retiros),Number(before.retiros)+300);assert.equal(Number(res.person.saldo),Number(before.saldo)-300);
   assert.equal(Number(res.person.inicial),Number(before.inicial));
   const data=await r.v('select public.get_admin_savings_jc_amount_report() v');
   const {wb}=build(data);const sheet=wb.worksheets.find(ws=>ws.name==='Retiro');
   let found=false;sheet.eachRow(row=>{if(row.getCell(1).value===imp.folio&&Number(row.getCell(7).value)===Number(imp.monto)+300)found=true;});assert(found);
  });
  await check('Cambiar la fecha de un retiro antes del 5 de julio lo mueve de Retiros a Saldo inicial (y viceversa)',async()=>{
   const before=person(await grid(),imp.pid);
   res=await save(imp,'2026-06-20',Number(imp.monto)+300);
   const w=res.withdrawals.find(x=>x.ref===imp.ref);assert.equal(w.aplica,'INITIAL');
   assert.equal(Number(res.person.retiros),Number(before.retiros)-(Number(imp.monto)+300));
   assert.equal(Number(res.person.inicial),Number(before.inicial)-(Number(imp.monto)+300));
   assert.equal(Number(res.person.saldo),Number(before.saldo));
   const back=await save(imp,imp.fecha,Number(imp.monto)+300);assert.equal(Number(back.person.retiros),Number(before.retiros));
   const before2=person(await grid(),impInitial.pid);
   res=await save(impInitial,'2026-08-01',Number(impInitial.monto));
   assert.equal(res.withdrawals.find(x=>x.ref===impInitial.ref).aplica,'COLUMN');
   assert.equal(Number(res.person.retiros),Number(before2.retiros)+Number(impInitial.monto));
   assert.equal(Number(res.person.inicial),Number(before2.inicial)+Number(impInitial.monto));
   assert.equal(Number(res.person.saldo),Number(before2.saldo));
  });
  await check('Retiro en $0 (duplicado): desaparece de la hoja Retiro, de la app y del cálculo; el saldo recupera el importe',async()=>{
   const before=person(await grid(),imp.pid);
   res=await save(imp,imp.fecha,0);
   assert(!res.withdrawals.some(x=>x.ref===imp.ref));
   assert.equal(Number(res.person.saldo),Number(before.saldo)+Number(imp.monto)+300);
   const g=await grid();assert(!g.withdrawals.some(x=>x.ref===imp.ref));
   const pub=await r.v('select public.get_admin_savings_jc_report() v');assert(!pub.withdrawals.some(x=>x.folio===imp.folio&&x.fecha===imp.fecha&&Number(x.monto)===0));
   const proj=await r.call('select public.savings_canonical_user_projection($1) v',[imp.pid]);
   if(proj.ok)assert(!proj.ok.withdrawals.some(w=>w.id===imp.ref.split(':')[1]));
  });
  const adminPid=A;
  let adminRef;
  await check('Retiro nuevo desde el reporte: aparece en hoja Retiro (Completado · Columna Retiros), en la app y en el saldo; no crea solicitud ni documento',async()=>{
   const requests0=Number(await r.v('select count(*) from public.savings_requests'));
   const before=person(await grid(),adminPid);
   res=await save({pid:adminPid,ref:null,categoria:null},'2026-10-20',1234.5,'Parcial',null);
   adminRef=res.ref;const w=res.withdrawals.find(x=>x.ref===adminRef);
   assert.equal(w.estado,'Completado');assert.equal(w.aplica,'COLUMN');assert.equal(Number(w.monto),1234.5);
   assert.equal(Number(res.person.saldo),Number(before.saldo)-1234.5);assert.equal(Number(res.person.retiros),Number(before.retiros)+1234.5);
   assert.equal(Number(await r.v('select count(*) from public.savings_requests')),requests0);
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[adminPid]);
   assert(proj.withdrawals.some(x=>x.effective_date==='2026-10-20'&&Number(x.amount)===1234.5));
   const comp=await r.v('select savings_period_private.composition($1,null) v',[adminPid]);assert.equal(comp.unresolved.length,0);
   const pub=await r.v('select public.get_admin_savings_jc_report() v');
   assert(pub.withdrawals.some(x=>x.fecha==='2026-10-20'&&Number(x.monto)===1234.5&&x.aplica==='COLUMN'));
   const res2=await save({pid:adminPid,ref:adminRef,categoria:'Parcial'},'2026-10-20',1000,'Parcial');
   assert.equal(Number(res2.person.saldo),Number(before.saldo)-1000);
  });
  await check('Retiros «sin entregar» son de solo lectura',async()=>{
   const pending=(await grid()).withdrawals.find(w=>w.aplica==='PENDING');
   if(pending){const e=await r.call('select public.save_admin_savings_jc_withdrawal($1,$2,$3,$4,$5,$6) v',[pending.pid,pending.ref,pending.fecha,1,pending.categoria,uuid()]);assert.match(e.error,/READONLY/);}
   evidence.replica.pending_withdrawals=(await grid()).withdrawals.filter(w=>w.aplica==='PENDING').length;
  });
  const app=(await grid()).withdrawals.find(w=>w.ref.startsWith('APP:')&&w.editable);
  if(app)await check('Retiro de la app ya entregado: el importe capturado se ve en Historial de retiros, reporte por periodo y app; su desglose por periodo sigue clasificado',async()=>{
   const before=person(await grid(),app.pid);
   res=await save(app,app.fecha,Number(app.monto)-500);
   assert.equal(Number(res.person.saldo),Number(before.saldo)+500);
   const hist=await r.v("select public.get_admin_savings_withdrawal_history('','all',0,50) v");
   const row=hist.rows.find(x=>x.id===app.ref.split(':')[1]);assert.equal(Number(row.delivered_amount),Number(app.monto)-500);
   const comp=await r.v('select savings_period_private.composition($1,null) v',[app.pid]);assert.equal(comp.unresolved.length,0);
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[app.pid]);
   assert.equal(Number(proj.withdrawals.find(w=>w.id===app.ref.split(':')[1]).amount),Number(app.monto)-500);
  });
  await check('Solo se rechazan datos inválidos: negativos, no numéricos, fechas futuras, inexistentes o anteriores al reporte',async()=>{
   for(const [pid,date,amount] of [[A,'2026-08-15',-1],[A,'2026-08-15',1.234],[A,'2027-01-15',1],[A,'2026-08-16',1],[A,'2026-06-30',1]]){
    const e=await r.call('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[pid,date,amount,uuid()]);assert.match(e.error,/SAVINGS_JC_(AMOUNT|DATE)_INVALID/);
   }
   const e=await r.call('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[A,'2026-08-15','abc',uuid()]);assert(e.error);
   const f=await r.call('select public.save_admin_savings_jc_withdrawal($1,null,$2,$3,null,$4) v',[A,'2027-01-01',10,uuid()]);assert.match(f.error,/DATE_INVALID/);
  });
  await check('Nada bloquea una captura: saldo negativo permitido y mostrado tal cual (en rojo en la pantalla)',async()=>{
   const p=person(await grid(),C);
   res=await r.v('select public.save_admin_savings_jc_withdrawal($1,null,$2,$3,$4,$5) v',[C,'2026-11-01',Number(p.saldo)+700,'Completo',uuid()]);
   assert.equal(Number(res.person.saldo),-700);
   const proj=await r.v('select public.savings_canonical_user_projection($1) v',[C]);assert.equal(Number(proj.balances.total),-700);
   const comp=await r.call('select savings_period_private.composition($1,null) v',[C]);assert(comp.ok);
  });
  await check('No se crean solicitudes, documentos ni alertas; todas las vistas siguen cuadrando (el reporte se valida contra el saldo de cada persona)',async()=>{
   const g=await grid();
   for(const p of g.people)assert.equal(Math.round((Number(p.inicial)+Object.values(p.celdas).reduce((n,x)=>n+Number(x),0)-Number(p.retiros)+Number(p.ajustes))*100),Math.round(Number(p.saldo)*100));
   const att=await summary();assert.equal(att.receipt_conflicts,attention0.receipt_conflicts);assert.equal(att.pending_receipts,attention0.pending_receipts);
   const totalAfter=g.people.reduce((n,p)=>n+Number(p.saldo),0);
   assert.equal(Math.round((totalAfter-totalBefore)*100),Math.round(Number(g.capture_effect)*100));
   evidence.capture_effect_example=Number(g.capture_effect);
  });
  await check('Rendimientos: no hay periodos, asignaciones ni abonos de rendimiento antes ni después de capturar (incluido el semestre cerrado en el saldo inicial)',async()=>{
   assert.equal(Number(await r.v('select count(*) from public.savings_yield_periods')),0);
   assert.equal(Number(await r.v('select count(*) from public.savings_yield_allocations')),0);
   assert.equal(Number(await r.v("select count(*) from public.savings_transactions where transaction_type='YIELD_CREDIT' or component='YIELD' and starts_with(idempotency_key,'SAVINGS_JC_')")),0);
  });
  await check('Bitácora completa: cada captura deja quién, cuándo, valor anterior y nuevo; nada se edita ni se borra',async()=>{
   const n=Number(await r.v("select count(*) from public.savings_audit_events where resource='savings_jc_report'"));
   const caps=Number(await r.v('select count(*) from public.savings_jc_captures'))+Number(await r.v('select count(*) from public.savings_jc_withdrawal_entries'));
   assert.equal(n,caps);
   for(const t of ['savings_jc_captures','savings_jc_withdrawal_entries','savings_jc_review_events','savings_transactions']){
    // Row triggers only fire on existing rows: every table must carry the trigger, and a non-empty one must refuse edits and deletes.
    assert.equal(Number(await r.v(`select count(*) from pg_trigger where tgrelid='public.${t}'::regclass and tgname like '%append_only' and tgenabled<>'D'`)),1,t);
    if(Number(await r.v(`select count(*) from public.${t}`))>0){
     assert.match((await r.call(`update public.${t} set created_at=created_at where true`)).error,/APPEND_ONLY/,t);
     assert.match((await r.call(`delete from public.${t} where true`)).error,/APPEND_ONLY/,t);
    }
   }
   const snap=await r.v('select md5(string_agg(source_snapshot::text,\'\' order by id)) v from public.savings_balance_certifications');
   const baseDb=await open(base);assert.equal(await baseDb.v('select md5(string_agg(source_snapshot::text,\'\' order by id)) v from public.savings_balance_certifications'),snap);
   const oldTx=await baseDb.v('select md5(string_agg(to_jsonb(t)::text,\'\' order by id)) v from public.savings_transactions t');
   assert.equal(await r.v("select md5(string_agg(to_jsonb(t)::text,'' order by id)) v from public.savings_transactions t where not starts_with(idempotency_key,'SAVINGS_JC_')"),oldTx);
   await baseDb.db.close();
  });
  await check('Revisado: se marca y desmarca por persona; cuenta «X de N revisados»',async()=>{
   await r.v('select public.save_admin_savings_jc_reviewed($1,true,$2) v',[A,uuid()]);
   await r.v('select public.save_admin_savings_jc_reviewed($1,true,$2) v',[B,uuid()]);
   await r.v('select public.save_admin_savings_jc_reviewed($1,false,$2) v',[B,uuid()]);
   const g=await grid();assert.equal(g.people.filter(p=>p.reviewed).length,1);
   assert.match((await r.call('update public.savings_jc_review_events set reviewed=not reviewed where true')).error,/APPEND_ONLY/);
   const pub=await r.v('select public.get_admin_savings_jc_report() v');assert(!('reviewed' in pub.people[0])&&!('pid' in pub.people[0]));
  });
  // Speed: one save per type on several people.
  for(const p of (await grid()).people.slice(0,12)){
   const date=p.proceso==='JUB'?'2026-11-05':'2026-11-30';
   await cell(p.pid,date,Number(p.celdas[date]||0)+1);
  }
  captured=await r.dump();
  await r.db.close();
 }

 // ---------------------------------------------------------------- 3. negative balance + automatic discounts
 if(ONLY.includes('negative')){
  const scenario=async(migratedDb)=>{
   const r=await open(migratedDb?migrated:base);
   if(!migratedDb)await r.q('insert into auth.users(id) values($1) on conflict do nothing',[ADMIN]);
   await r.as(ADMIN,ALL);
   // Next payroll date becomes "today" so the automatic job applies it.
   await r.db.exec("create or replace function public.savings_operation_today() returns date language sql stable as $$select date '2026-12-15'$$;");
   const target=await r.v(`select d.participant_id v from savings_automatic_private.due(null,true) d join public.savings_participants p on p.id=d.participant_id
    where d.contribution_date='2026-12-15' and d.expected_amount>0 order by p.legacy_folio limit 1`);
   // Push the balance below zero with a direct, append-only movement (same effect as a captured withdrawal).
   const bal=await r.v('select capital v from public.savings_participant_balance($1)',[target]);
   await r.q(`insert into public.savings_transactions(participant_id,transaction_type,component,direction,amount,effective_date,idempotency_key,data_classification)
     values($1::uuid,'ADJUSTMENT','CAPITAL','DEBIT',$2,'2026-12-01','TEST_NEGATIVE:'||$1::text,'CANONICAL')`,[target,Number(bal)+500]);
   const run=await r.v('select savings_automatic_private.run_due(1000) v');
   const attempt=await r.q("select status,error_code from savings_automatic_private.attempts where participant_id=$1 and contribution_date='2026-12-15'",[target]);
   const after=await r.v('select capital v from public.savings_participant_balance($1)',[target]);
   const proj=await r.call('select public.savings_canonical_user_projection($1) v',[target]);
   await r.db.close();
   return {run,attempt,after:Number(after),proj};
  };
  const before=await scenario(false),now=await scenario(true);
  evidence.negative={before:{status:before.attempt[0]&&before.attempt[0].status,error:before.attempt[0]&&before.attempt[0].error_code,app_error:before.proj.error||null},
   after:{status:now.attempt[0]&&now.attempt[0].status,error:now.attempt[0]&&now.attempt[0].error_code,app_error:now.proj.error||null,balance_after:now.after}};
  await check('Saldo negativo: hoy el descuento automático fallaría; con el cambio se aplica normal y la app muestra el saldo negativo sin error',async()=>{
   assert.equal(before.attempt[0].status,'FAILED');assert.equal(before.attempt[0].error_code,'SAVINGS_RECEIPT_EXCEEDS_AVAILABLE_CAPITAL');
   assert.match(before.proj.error,/SAVINGS_NEGATIVE_COMPONENT/);
   assert.equal(now.attempt[0].status,'APPLIED');assert.equal(now.attempt[0].error_code,null);
   assert(now.after>-500&&now.after<0||now.after>=0);assert(now.proj.ok);
   assert.equal(Number(now.proj.ok.balances.capital),now.after);
  });
 }

 // ---------------------------------------------------------------- 4. permissions
 if(ONLY.includes('permissions')){
  const r=await open(migrated);
  const calls=[['grid','select public.get_admin_savings_jc_grid() v',[]],
   ['cell','select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',null]];
  const pid=await r.v("select id from public.savings_participants where data_classification='CANONICAL' order by legacy_folio limit 1");
  calls[1][2]=[pid,'2026-11-15',1,null];
  const attempt=async(perms,i)=>{await r.as(REPORTER,perms);const p=calls[i][2].map(x=>x===null?uuid():x);return r.call(calls[i][1],p);};
  await check('Permisos: ver requiere savings.reports; editar requiere savings.approve y savings.write; sin sesión no hay acceso',async()=>{
   assert((await attempt('savings.reports',0)).ok);assert.equal((await attempt('savings.reports',0)).ok.can_edit,false);
   assert.match((await attempt('savings.read',0)).error,/REPORT_DENIED/);
   assert.match((await attempt('savings.reports',1)).error,/EDIT_DENIED/);
   assert.match((await attempt('savings.reports,savings.write',1)).error,/EDIT_DENIED/);
   assert.match((await attempt('savings.reports,savings.approve',1)).error,/EDIT_DENIED/);
   await r.q('insert into auth.users(id) values($1) on conflict do nothing',[REPORTER]);
   assert((await attempt('savings.reports,savings.approve,savings.write',1)).ok);
   await r.as('','*');assert.match((await r.call('select public.get_admin_savings_jc_grid() v')).error,/REPORT_DENIED/);
   const acl=await r.v(`select bool_and(has_function_privilege('authenticated',f,'EXECUTE') and not has_function_privilege('anon',f,'EXECUTE')
     and not has_function_privilege('service_role',f,'EXECUTE')) v from unnest(array['public.get_admin_savings_jc_grid()','public.save_admin_savings_jc_cell(uuid,date,numeric,uuid)',
     'public.save_admin_savings_jc_opening(uuid,numeric,uuid)','public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid)','public.save_admin_savings_jc_reviewed(uuid,boolean,uuid)']) f`);
   assert.equal(acl,true);
   const tables=await r.v(`select bool_and(not has_table_privilege(r,t,'SELECT') and not has_table_privilege(r,t,'INSERT')) v from unnest(array['public.savings_jc_captures','public.savings_jc_withdrawal_entries','public.savings_jc_review_events']) t cross join unnest(array['anon','authenticated','service_role']) r`);
   assert.equal(tables,true);
   const priv=await r.v(`select bool_and(not has_function_privilege('authenticated',p.oid,'EXECUTE')) v from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='savings_jc_private'`);
   assert.equal(priv,true);
  });
  await r.db.close();
 }

 // ---------------------------------------------------------------- 5. recovery
 if(ONLY.includes('recovery')){
  const r=await open(captured||migrated);await r.as(ADMIN,ALL);
  const counts0=await r.v("select jsonb_build_object('captures',(select count(*) from public.savings_jc_captures),'entries',(select count(*) from public.savings_jc_withdrawal_entries),'tx',(select count(*) from public.savings_transactions)) v");
  const saldos0=(await r.v('select public.get_admin_savings_jc_report() v')).people.map(p=>[p.folio,Number(p.saldo)]).sort();
  await r.db.exec(read(RECOVERY));
  await check('Recuperación: las 14 funciones vuelven exactamente a su versión anterior, las nuevas se retiran y se conservan todos los datos',async()=>{
   const back=await r.q('select signature,md5,md5(pg_get_functiondef(to_regprocedure(signature))) now from savings_jc_private.function_backup');
   assert.equal(back.length,14);for(const b of back)assert.equal(b.now,b.md5,b.signature);
   assert.equal(await r.v("select to_regprocedure('public.get_admin_savings_jc_grid()') v"),null);
   const counts1=await r.v("select jsonb_build_object('captures',(select count(*) from public.savings_jc_captures),'entries',(select count(*) from public.savings_jc_withdrawal_entries),'tx',(select count(*) from public.savings_transactions)) v");
   assert.deepEqual(counts1,counts0);
   const rep=await r.v('select public.get_admin_savings_jc_report() v');
   assert.deepEqual(rep.people.map(p=>[p.folio,Number(p.saldo)]).sort(),saldos0);
  });
  await r.db.close();
 }
 const summarize=a=>{const s=[...a].sort((x,y)=>x-y);return {n:s.length,p50:s[Math.floor(s.length/2)],max:s[s.length-1]};};
 evidence.timings=Object.fromEntries(Object.entries(evidence.timings).map(([k,v])=>[k,summarize(v)]));
 evidence.finished_at=new Date().toISOString();
 fs.mkdirSync(path.dirname(EVIDENCE),{recursive:true});
 fs.writeFileSync(EVIDENCE,JSON.stringify(evidence,null,1)+'\n');
 console.log(`${evidence.checks.length} checks passed`);console.log(JSON.stringify(evidence.timings));
}
main().catch(e=>{console.error('FAIL',e.stack||e.message);process.exit(1);});
