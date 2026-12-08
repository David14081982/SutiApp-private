'use strict';
// H-SAVINGS-JC-IMPORT-001 · «Importar» del Reporte JC with REAL data.
// Runs against a PRIVATE local PostgreSQL/WASM replica of production (read-only extraction,
// never in git): SUTIAPP_JC_BASE_TAR=<replica.tar>. The browser module (app/savings-jc-import.js)
// runs here as is. Two identical copies receive the same corrections: one through «Importar»,
// the other cell by cell with the grid's writers (what a person does by hand). Every view must
// come out identical. The evidence keeps counts, timings and verdicts only (no personal data).
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),crypto=require('crypto');
const {stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const {PGlite}=require(process.env.SUTIAPP_PGLITE_PATH||'C:/Users/david/Downloads/SutiApp/.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite');
const BASE=process.env.SUTIAPP_JC_BASE_TAR;
const MIGRATION='supabase/migrations/20261208000100_savings_jc_import.sql';
const RECOVERY='supabase/recovery/20261208000100_savings_jc_import.sql';
const EVIDENCE=process.env.SUTIAPP_JC_IMPORT_EVIDENCE||path.join(root,'docs/qa/evidence/savings-jc-import/replica-results.json');
if(!BASE||!fs.existsSync(BASE))throw Error('SUTIAPP_JC_BASE_TAR (private replica) is required');
const ADMIN='00000000-0000-4000-8000-0000000000aa';
const ALL='savings.read,savings.reports,savings.approve,savings.write';
const BATCH=20;
const uuid=()=>crypto.randomUUID();
const evidence={hito:'H-SAVINGS-JC-IMPORT-001',started_at:new Date().toISOString(),data:'PRIVATE_REPLICA_OF_PRODUCTION',replica:{},checks:[],timings:{},counts:{}};
async function check(name,f){const t=Date.now();await f();evidence.checks.push({name,ms:Date.now()-t});console.log('PASS '+name);}

// The browser module, unchanged, in THIS realm: ExcelJS recognizes arrays and dates with
// instanceof, so a vm context (other realm) would write empty rows.
function importModule(){
 const win={ExcelJS};new Function('window','document',read('app/savings-jc-import.js'))(win,{});return win.SavingsJcImport;
}
const J=importModule();
function builder(source){
 const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'').split('Deno.serve(')[0]);
 return new Function('ExcelJS','Deno',code+'\nreturn build;')(ExcelJS,{env:{get:()=>''}});
}
const buildJc=builder(read('supabase/functions/savings-jc-report/index.ts'));
async function open(buffer){
 const db=new PGlite({loadDataDir:new Blob([buffer])});await db.waitReady;
 const q=async(s,p=[])=>(await db.query(s,p)).rows;
 const v=async(s,p=[])=>{const r=await q(s,p);return r[0]?Object.values(r[0])[0]:undefined;};
 const as=async(uid,perms)=>q("select set_config('test.uid',$1,false),set_config('test.perms',$2,false)",[uid||'',perms||'']);
 const call=async(s,p=[])=>{try{return {ok:await v(s,p)};}catch(e){return {error:e.message};}};
 return {db,q,v,as,call};
}
const counts=r=>r.v(`select jsonb_build_object('tx',(select count(*) from public.savings_transactions),'captures',(select count(*) from public.savings_jc_captures),
 'overrides',(select count(*) from public.savings_contribution_overrides),'audit',(select count(*) from public.savings_audit_events)) v`);
// Values that differ between two runs by construction: generated ids, keys and timestamps.
const UUIDRE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,TSRE=/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/;
function normal(x,stable){
 if(Array.isArray(x))return x.map(y=>normal(y,stable));
 // «version» (e.g. the period composition) is md5 over the movements including their generated ids
 // and timestamps; everything it hashes is compared field by field.
 if(x&&typeof x==='object'){const o={};for(const k of Object.keys(x).sort()){if(k==='generated_at')continue;
  o[k]=k==='version'&&/^[0-9a-f]{32}$/.test(x[k])?'<hash-over-generated-ids>':normal(x[k],stable);}return o;}
 if(typeof x==='string'){
  if(UUIDRE.test(x))return stable.has(x)?x:'<generated-id>';
  if(TSRE.test(x))return '<timestamp>';
  if(/^SAVINGS_JC_[A-Z]+:[0-9a-f-]{36}$/i.test(x))return x.split(':')[0]+':<generated-id>';
 }
 return x;
}
const canon=x=>Array.isArray(x)?x.map(canon).sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,y])=>[k,canon(y)])):x;
let reordered=0;
function same(a,b,name,stable){
 const x=normal(a,stable),y=normal(b,stable);
 try{assert.deepEqual(y,x);}catch(e){assert.deepEqual(canon(y),canon(x),name);reordered++;}
}

async function main(){
 const base=fs.readFileSync(BASE);
 const imp=await open(base),man=await open(base);
 let t=Date.now();
 for(const r of [imp,man]){await r.db.exec(read(MIGRATION));await r.q('insert into auth.users(id) values($1) on conflict do nothing',[ADMIN]);await r.as(ADMIN,ALL);}
 evidence.timings.migration_ms=Date.now()-t;
 evidence.replica={participants:Number(await imp.v("select count(*) from public.savings_participants where data_classification='CANONICAL'")),
  transactions:Number(await imp.v('select count(*) from public.savings_transactions')),captures_before:Number(await imp.v('select count(*) from public.savings_jc_captures'))};
 const stable=new Set((await imp.q(`select id::text i from public.savings_participants union all select id::text from public.affiliates union all select id::text from public.savings_enrollments
  union all select id::text from public.savings_requests union all select id::text from public.savings_review_records union all select id::text from public.savings_balance_certifications`)).map(r=>r.i));
 const grid0=await imp.v('select public.get_admin_savings_jc_grid() v');
 const lookup=async(r,folios)=>folios.length?r.v('select public.lookup_admin_savings_jc_folios($1::text[]) v',[folios]):[];
 const summarize=async(r,buffer,grid)=>{const file=await J.read(buffer);return J.compare(file,grid,await lookup(r,J.unmatched(file,grid)));};

 // ------------------------------------------------------------ 1. template unchanged and the full JC Excel
 const templateBuffer=await J.template(grid0);
 await check('Plantilla con datos reales ('+grid0.people.length+' personas, '+grid0.dates.length+' fechas) subida sin cambios: 0 montos, 0 personas, nada que no se importe',async()=>{
  const s=await summarize(imp,templateBuffer,grid0);
  // Real data holds a few negative «Saldo inicial»: back unchanged they are not listed as errors.
  evidence.counts.negative_opening=grid0.people.filter(p=>Number(p.inicial)<0).length;
  assert.equal(s.rows,grid0.people.length);assert.equal(s.changes.length,0);assert.equal(s.people.length,0);assert.equal(s.delta,0);
  assert.deepEqual(s.rejected,[]);assert.deepEqual(s.columns,[]);
 });
 await check('El Excel completo del Reporte JC (el que se descarga) subido tal cual: 0 cambios; sólo Nombre, Proceso, Tipo, Saldo (HOY), Retiros y Ajustes «se toman del sistema»',async()=>{
  const {wb}=buildJc({...(await imp.v('select public.get_admin_savings_jc_amount_report() v')),generated_at:'2026-12-08T12:00:00Z'});
  const s=await summarize(imp,await wb.xlsx.writeBuffer(),grid0);
  assert.equal(s.changes.length,0);assert.deepEqual(s.rejected,[]);
  assert.deepEqual(s.columns.map(c=>c.column+'='+c.reason),['Nombre agremiado','Proceso','Tipo de empleado','Saldo (HOY)','Retiros','Ajustes'].map(c=>c+'=Se toma del sistema'));
 });

 // ------------------------------------------------------------ 2. a correction for every person
 // Deterministic plan over the real grid: Saldo inicial, a date inside the certified period and a
 // date after the cutoff, increases and decreases, only on dates open for the person's process.
 const PROC={'1':'PROCESS_1','3':'PROCESS_3',JUB:'JUB'},rules=grid0.date_rules;
 const openFor=(p,d)=>{const pr=PROC[p.proceso];return !pr||!rules[d]||rules[d][pr]===true||Number(p.celdas&&p.celdas[d]||0)!==0;};
 const people=[...grid0.people].sort((a,b)=>Number(a.folio)-Number(b.folio)||String(a.folio).localeCompare(String(b.folio)));
 const plan=new Map();
 people.forEach((p,i)=>{
  const cur=d=>Math.round(Number(p.celdas&&p.celdas[d]||0)*100)/100,r2=x=>Math.round(x*100)/100;
  // A negative amount is never importable: a negative «Saldo inicial» is corrected to a value ≥ 0.
  if(i%3===0)plan.set(p.pid,{col:'inicial',to:r2(Math.max(0,Number(p.inicial)+10.25))});
  else{
   const choices=i%3===1?['2026-08-15','2026-08-05','2026-07-30']:['2026-11-15','2026-11-05','2026-11-30'];
   const d=choices.find(x=>grid0.dates.includes(x)&&openFor(p,x));if(!d)return;
   const to=i%2?r2(cur(d)+5):r2(Math.max(0,cur(d)-3));
   if(to!==cur(d))plan.set(p.pid,{col:d,to});
  }
 });
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(templateBuffer);const ws=wb.getWorksheet('Ahorro');
 const colOf={inicial:2};grid0.dates.forEach((d,i)=>{colOf[d]=3+i;});
 const pidOf=new Map(people.map(p=>[String(p.folio),p.pid]));
 ws.eachRow((row,n)=>{if(n===1)return;const pid=pidOf.get(String(row.getCell(1).value)),c=pid&&plan.get(pid);if(c)row.getCell(colOf[c.col]).value=c.to;});
 const corrected=await wb.xlsx.writeBuffer();
 const summary=await summarize(imp,corrected,grid0);
 evidence.counts.planned=plan.size;evidence.counts.summary_changes=summary.changes.length;evidence.counts.summary_people=summary.people.length;
 evidence.counts.by_column={inicial:summary.changes.filter(c=>c.col==='inicial').length,certified_period:summary.changes.filter(c=>c.col!=='inicial'&&c.col<='2026-09-06').length,after_cutoff:summary.changes.filter(c=>c.col!=='inicial'&&c.col>'2026-09-06').length};
 await check('Archivo corregido con datos reales: el resumen trae exactamente los '+plan.size+' montos cambiados ('+summary.people.length+' personas) y su diferencia total; nada más',async()=>{
  assert.deepEqual(summary.rejected.map(r=>r.column+' | '+r.reason),[]);assert.deepEqual(summary.columns,[]);assert.equal(summary.changes.length,plan.size);
  for(const c of summary.changes){const pl=plan.get(c.pid);assert.equal(c.col,pl.col);assert.equal(c.to,pl.to);}
  const delta=summary.changes.reduce((n,c)=>n+Math.round(c.to*100)-Math.round(c.from*100),0)/100;assert.equal(summary.delta,delta);
 });

 // ------------------------------------------------------------ 3. apply: «Importar» vs by hand
 const changes=summary.changes.map(c=>({...c,key:uuid()}));
 const before=await counts(imp);
 const batchMs=[],results=[];
 t=Date.now();
 for(let i=0;i<changes.length;i+=BATCH){
  const slice=changes.slice(i,i+BATCH),s=Date.now();
  const res=await imp.v('select public.apply_admin_savings_jc_import($1::jsonb) v',[JSON.stringify(slice.map(c=>({pid:c.pid,col:c.col,amount:c.to,key:c.key})))]);
  batchMs.push(Date.now()-s);assert.equal(res.results.length,slice.length);res.results.forEach(r=>results.push({...r,change:slice[r.i]}));
 }
 evidence.timings.import_total_ms=Date.now()-t;evidence.timings.import_batches=batchMs.length;evidence.timings.import_batch_max_ms=Math.max(...batchMs);
 evidence.timings.import_batch_avg_ms=Math.round(batchMs.reduce((a,b)=>a+b,0)/batchMs.length);
 const manualErrors=[];
 t=Date.now();
 for(const c of changes){
  const r=c.col==='inicial'?await man.call('select public.save_admin_savings_jc_opening($1,$2,$3) v',[c.pid,c.to,uuid()])
   :await man.call('select public.save_admin_savings_jc_cell($1,$2,$3,$4) v',[c.pid,c.col,c.to,uuid()]);
  if(r.error)manualErrors.push({pid:c.pid,col:c.col,code:r.error});
 }
 evidence.timings.manual_total_ms=Date.now()-t;
 const importErrors=results.filter(r=>r.status==='ERROR').map(r=>({pid:r.change.pid,col:r.change.col,code:r.code}));
 evidence.counts.applied=results.filter(r=>r.status==='APPLIED').length;evidence.counts.unchanged=results.filter(r=>r.status==='UNCHANGED').length;
 evidence.counts.refused=importErrors.length;evidence.counts.refused_codes=[...new Set(importErrors.map(e=>e.code))];
 await check('«Aplicar» en lotes de '+BATCH+': '+evidence.counts.applied+' montos aplicados; los que el servidor rechaza son los mismos (y por el mismo motivo) que rechaza la edición a mano',async()=>{
  assert.deepEqual(importErrors,manualErrors);
  assert.equal(evidence.counts.applied+importErrors.length,changes.length);
 });
 const grid1=await imp.v('select public.get_admin_savings_jc_grid() v');
 await check('Después de importar, cada celda del Reporte JC tiene el valor del archivo y el saldo de cada persona cambió exactamente por su diferencia',async()=>{
  const by=new Map(grid1.people.map(p=>[p.pid,p])),old=new Map(grid0.people.map(p=>[p.pid,p])),refused=new Set(importErrors.map(e=>e.pid+'|'+e.col));
  const deltaOf=new Map();
  for(const c of changes){if(refused.has(c.pid+'|'+c.col))continue;
   const p=by.get(c.pid),v=c.col==='inicial'?Number(p.inicial):Number(p.celdas&&p.celdas[c.col]||0);assert.equal(v,c.to,c.col);
   deltaOf.set(c.pid,(deltaOf.get(c.pid)||0)+Math.round(c.to*100)-Math.round(c.from*100));}
  for(const p of grid1.people)assert.equal(Math.round(Number(p.saldo)*100),Math.round(Number(old.get(p.pid).saldo)*100)+(deltaOf.get(p.pid)||0));
  const applied=[...deltaOf.values()].reduce((a,b)=>a+b,0);
  assert.equal(Math.round(Number(grid1.capture_effect)*100),applied);
 });
 const after=await counts(imp);
 await check('Mismo archivo otra vez: 0 cambios. Mismos lotes reenviados (respuesta perdida): «ya aplicado», ninguna fila nueva',async()=>{
  const again=await summarize(imp,corrected,grid1);assert.equal(again.changes.length,0);
  for(let i=0;i<Math.min(changes.length,BATCH*2);i+=BATCH){const slice=changes.slice(i,i+BATCH);
   const res=await imp.v('select public.apply_admin_savings_jc_import($1::jsonb) v',[JSON.stringify(slice.map(c=>({pid:c.pid,col:c.col,amount:c.to,key:c.key})))]);
   res.results.forEach(r=>{const e=importErrors.find(x=>x.pid===slice[r.i].pid&&x.col===slice[r.i].col);assert.equal(r.status,e?r.status:'APPLIED');});}
  assert.deepEqual(await counts(imp),after);
 });
 evidence.counts.rows_added={tx:after.tx-before.tx,captures:after.captures-before.captures,overrides:after.overrides-before.overrides,audit:after.audit-before.audit};

 // ------------------------------------------------------------ 4. every view: import ≡ by hand
 const globals=[
  ['jc_report','select public.get_admin_savings_jc_report() v'],['jc_grid','select public.get_admin_savings_jc_grid() v'],
  ['summary','select public.get_admin_savings_workspace_summary() v'],  ['dashboard','select public.get_admin_savings_dashboard(null) v'],['period_2026','select public.get_admin_savings_period_report($1,$2) v',['2026-01-01','2026-12-31']],
  ['period_s2','select public.get_admin_savings_period_report($1,$2) v',['2026-07-01','2026-12-31']],['rh_annual','select public.get_admin_savings_rh_report($1,$2) v',['anual',2026]],
  ['due','select jsonb_agg(to_jsonb(d) order by d) v from savings_automatic_private.due(null,false) d'],
 ];
 for(let o=0;o<450;o+=50)globals.push(['personas_'+o,'select public.get_admin_savings_workspace_people($1,$2,$3,$4) v',['','todos',o,50]]);
 for(let o=0;o<250;o+=50)globals.push(['withdrawal_history_'+o,'select public.get_admin_savings_withdrawal_history($1,$2,$3,$4) v',['','all',o,50]]);
 for(const d of grid1.dates){globals.push(['reconciliation_'+d,'select public.get_admin_savings_reconciliation($1) v',[d]]);
  const [y,m,day]=d.split('-').map(Number);globals.push(['rh_'+d,'select public.get_admin_savings_rh_report($1,$2,$3,$4) v',['mensual',y,m,day]]);}
 // The dashboard's «history» is the last 500 movements (effective_date desc, created_at desc).
 // A batch saves its 20 amounts at the same instant, so on the cut-off date the list may pick other
 // rows of equal rank than 20 separate saves would. Everything else must be identical; above the
 // cut-off date the history must be identical too, and on it the same number of rows.
 function sameDashboard(a,b){
  const {history:ha,...ra}=a,{history:hb,...rb}=b;same(ra,rb,'dashboard',stable);
  assert.equal(hb.length,ha.length,'dashboard.history length');
  const edge=ha.length?ha[ha.length-1].effective_date:null;
  assert.equal(hb.length?hb[hb.length-1].effective_date:null,edge,'dashboard.history cut-off date');
  same(ha.filter(t=>t.effective_date!==edge),hb.filter(t=>t.effective_date!==edge),'dashboard.history above cut-off',stable);
  assert.equal(hb.filter(t=>t.effective_date===edge).length,ha.filter(t=>t.effective_date===edge).length,'dashboard.history on cut-off');
  evidence.counts.dashboard_history={rows:ha.length,cutoff_date:edge,rows_on_cutoff:ha.filter(t=>t.effective_date===edge).length};
 }
 let compared=0;
 for(const [name,sql,params] of globals){const a=await man.call(sql,params||[]),b=await imp.call(sql,params||[]);
  assert.equal(b.error,a.error,name);if(a.ok!==undefined)(name==='dashboard'?sameDashboard(a.ok,b.ok):same(a.ok,b.ok,name,stable));compared++;}
 evidence.counts.global_views=compared;
 await check('Importar ≡ editar a mano: '+compared+' vistas globales idénticas (Reporte JC, Resumen, Personas, Historial de retiros, conciliación y RH por fecha, periodos, automáticos)',async()=>{});
 await check('Importar ≡ editar a mano: el Excel del Reporte JC (3 hojas, celdas, fórmulas y formatos) sale idéntico',async()=>{
  const sheets=async r=>{const {wb}=buildJc({...(await r.v('select public.get_admin_savings_jc_amount_report() v')),generated_at:'2026-12-08T12:00:00Z'});return wb.worksheets.map(w=>({name:w.name,model:w.model}));};
  same(await sheets(man),await sheets(imp),'excel',stable);
 });
 const perPerson=[['historial','select public.get_admin_savings_workspace_person($1,0,50) v'],['account','select public.get_admin_savings_account($1,null) v'],
  ['affiliate_projection','select public.savings_canonical_user_projection($1) v'],['composition','select savings_period_private.composition($1,null) v'],
  ['period_composition','select public.get_admin_savings_period_composition($1,null) v']];
 const ids=grid1.people.map(p=>p.pid);let personViews=0;
 for(const id of ids)for(const [name,sql] of perPerson){const a=await man.call(sql,[id]),b=await imp.call(sql,[id]);assert.equal(b.error,a.error,name);same(a.ok,b.ok,name+' '+id,stable);personViews++;}
 evidence.counts.person_views=personViews;
 await check('Importar ≡ editar a mano: por persona ('+ids.length+') Historial, cuenta, app del agremiado (proyección) y periodos idénticos ('+personViews+' vistas)',async()=>{});
 // What each member sees in the app (entry point and read cache), as each member.
 for(const r of [imp,man]){
  await r.db.exec("create or replace function public.get_effective_affiliate_id() returns uuid language sql stable as $$select nullif(current_setting('test.affiliate',true),'')::uuid$$;");
  const def=await r.v("select pg_get_functiondef('savings_read_private.self_version(uuid,jsonb,date)'::regprocedure) v");
  const i=def.indexOf("jsonb_array_elements('[")+"jsonb_array_elements('".length,deps=JSON.parse(def.slice(i,def.indexOf("]'::jsonb",i)+1));
  for(const d of deps){await r.db.exec('revoke all on function '+d.signature+' from public');
   for(const g of d.acl.replace(/[{}]/g,'').split(',').map(x=>x.split('=')[0]).filter(x=>x&&x!=='postgres'))await r.db.exec('grant execute on function '+d.signature+' to '+g);}
 }
 const affiliates=await imp.q("select p.affiliate_id aff from public.savings_participants p where p.data_classification='CANONICAL' and p.affiliate_id is not null order by p.id");
 let selfCompared=0;
 for(const {aff} of affiliates){
  for(const r of [imp,man]){await r.as(ADMIN,'');await r.q("select set_config('test.affiliate',$1,false)",[aff]);}
  const a=await man.call('select public.get_self_savings_live_readonly() v'),b=await imp.call('select public.get_self_savings_live_readonly() v');
  assert.equal(b.error,a.error,'self');same(a.ok,b.ok,'self '+aff,stable);selfCompared++;
 }
 for(const r of [imp,man]){await r.as(ADMIN,ALL);await r.q("select set_config('test.affiliate','',false)");}
 evidence.counts.member_app_views=selfCompared;
 await check('Importar ≡ editar a mano: lo que ve cada agremiado en la app ('+selfCompared+' cuentas) es idéntico',async()=>{});
 await check('Importar ≡ editar a mano: mismos movimientos, capturas, recibos y bitácora interna (sólo cambian ids, claves y horas)',async()=>{
  const ledger=async r=>({
   tx:await r.q(`select participant_id,enrollment_id,transaction_type,component,direction,amount,effective_date,contribution_date,expected_amount,actual_amount,difference_amount,split_part(idempotency_key,':',1) k
    from public.savings_transactions where starts_with(idempotency_key,'SAVINGS_JC_')`),
   captures:await r.q('select participant_id,kind,contribution_date,route,enrollment_id,amount,previous_amount,version_number,override_id is not null o,transaction_id is not null t from public.savings_jc_captures'),
   overrides:await r.q("select enrollment_id,contribution_date,expected_amount,actual_amount,version_number,reason,entry_source from public.savings_contribution_overrides where reason='Descuento confirmado' and entry_source='MANUAL'"),
   audit:await r.q("select participant_id,resource,action,target_id,before_data,after_data-'capture_id'-'transaction_id'-'override_id' after_data,reason from public.savings_audit_events where resource='savings_jc_report'")});
  const a=await ledger(man),b=await ledger(imp);
  for(const k of Object.keys(a)){assert.equal(b[k].length,a[k].length,k);assert.deepEqual(canon(normal(b[k],stable)),canon(normal(a[k],stable)),k);}
  evidence.counts.ledger_compared=Object.fromEntries(Object.entries(a).map(([k,x])=>[k,x.length]));
 });
 evidence.counts.reordered_only=reordered;

 // ------------------------------------------------------------ 5. permission and recovery
 await check('Sin savings.approve + savings.write el servidor rechaza importar y buscar folios (SAVINGS_JC_EDIT_DENIED)',async()=>{
  await imp.as(ADMIN,'savings.read,savings.reports');
  for(const sql of ["select public.apply_admin_savings_jc_import('[{\"pid\":\"00000000-0000-4000-8000-000000000001\",\"col\":\"inicial\",\"amount\":1,\"key\":\"00000000-0000-4000-8000-000000000002\"}]'::jsonb) v",
   "select public.lookup_admin_savings_jc_folios(array['1']) v"])assert.match((await imp.call(sql)).error||'',/SAVINGS_JC_EDIT_DENIED/);
  await imp.as(ADMIN,ALL);
 });
 await check('Recuperación: quita las dos funciones y deja lo importado como capturas normales; el Reporte JC sigue cuadrando',async()=>{
  const g=await imp.v('select public.get_admin_savings_jc_grid() v');
  await imp.db.exec(read(RECOVERY));
  assert.equal(await imp.v("select to_regprocedure('public.apply_admin_savings_jc_import(jsonb)') is null and to_regprocedure('public.lookup_admin_savings_jc_folios(text[])') is null v"),true);
  same(g,await imp.v('select public.get_admin_savings_jc_grid() v'),'grid after recovery',stable);
  assert.ok(await imp.v('select public.get_admin_savings_jc_report() v'));
 });
 await imp.db.close();await man.db.close();
 evidence.finished_at=new Date().toISOString();evidence.status='PASS';
}
main().catch(e=>{evidence.status='FAIL';evidence.failure=String(e.message).split(/\r?\n/)[0].slice(0,300);process.exitCode=1;console.error(String(e.stack||e.message).split(/\r?\n/).slice(0,40).join('\n'));})
 .finally(()=>{fs.mkdirSync(path.dirname(EVIDENCE),{recursive:true});fs.writeFileSync(EVIDENCE,JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({status:evidence.status,failure:evidence.failure,timings:evidence.timings,counts:evidence.counts},null,1));
  // PGlite keeps the event loop alive: end explicitly, also after a failure.
  process.exit(process.exitCode||0);});
