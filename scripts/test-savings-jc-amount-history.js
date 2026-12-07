'use strict';
// PostgreSQL/WASM fixtures are isolated. Excel assertions execute the real Edge builder.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const migration='supabase/migrations/20261203000100_savings_jc_amount_history.sql';
const {PGlite}=require(process.env.SUTIAPP_PGLITE_PATH||'C:/Users/david/Downloads/SutiApp/.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite');
function builder(source){
 const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'').split('Deno.serve(')[0]);
 return new Function('ExcelJS','Deno',code+'\nreturn build;')(ExcelJS,{env:{get:()=>''}});
}
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
async function main(){
 const db=new PGlite(),checks=[];
 const q=async(s,p=[]) => (await db.query(s,p)).rows;
 const value=async(s,p=[]) => (await q(s,p))[0].v;
 const check=async(name,f)=>{await f();checks.push(name);console.log('PASS '+name);};
 const get=()=>value('select get_admin_savings_jc_amount_report() v');
 const previous=require('node:child_process').execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),'show','HEAD:supabase/functions/savings-jc-report/index.ts'],{cwd:root,encoding:'utf8'});
 const oldBuild=builder(previous),newBuild=builder(read('supabase/functions/savings-jc-report/index.ts'));
 const people=['0002','2','P','MISSING'].map(folio=>({folio,nombre:folio,proceso:'1',categoria:'BASE',saldo:0,inicial:0,retiros:0,ajustes:0,celdas:{}}));
 const original={today:'2026-12-03',generated_at:'2026-12-03T12:00:00Z',dates:['2026-07-15'],people,withdrawals:[]};
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
   create function public.has_admin_permission(p text) returns boolean language sql stable as $$select coalesce(current_setting('test.permission',true),'')=p$$;
   create function public.get_admin_savings_jc_report() returns jsonb language sql stable as $$select current_setting('test.report')::jsonb$$;
   create table savings_participants(id uuid primary key,legacy_folio text,data_classification text);
   create table savings_balance_certifications(participant_id uuid,enrollment_id uuid,source_snapshot jsonb);
   create table savings_audit_events(id bigint,participant_id uuid,action text,after_data jsonb);
   create table savings_review_records(id uuid primary key,source_sheet text,source_row int,source_folio text,source_data jsonb,proposed_data jsonb);
   create table savings_enrollments(id uuid primary key,participant_id uuid,data_classification text,status text,terminated_at timestamptz);
   create table savings_contribution_plans(id uuid primary key,enrollment_id uuid,amount numeric,effective_from date,effective_to date,data_classification text);
  `);
  const helpers=read('supabase/migrations/20260906001000_savings_reference_panel.sql');
  for(const name of ['number','date'])await db.exec(helpers.match(new RegExp('create function public.savings_panel_'+name+'\\([\\s\\S]*?\\$\\$;'))[0]);
  await q("select set_config('test.report',$1,false),set_config('test.uid',$2,false),set_config('test.permission','savings.reports',false)",[JSON.stringify(original),uid(1)]);
  const baseline=await value("select pg_get_functiondef('get_admin_savings_jc_report()'::regprocedure) v");
  await db.exec(read(migration));
  async function record(n,folio,sheet,d,proposal={}){await q('insert into savings_review_records values($1,$2,$3,$4,$5,$6)',[uid(n),sheet,n,folio,JSON.stringify({A:folio,...d}),JSON.stringify(proposal)]);}
  await record(10,'0002','Solicitud de Ahorro',{C:'15/1/2026',E:1000,G:'Ahorrando'},{E:9999});
  await record(11,'0002','Solicitud Cambio ahorro',{B:'13/3/2026',C:1000,D:500,E:'TRUE'},{D:9999});
  await record(12,'2','Solicitud Cambio ahorro',{B:'15/1/2026',C:0,D:500,E:'-'});
  await record(13,'OLD','Solicitud Cambio ahorro',{B:'sin fecha',C:null,D:0,E:'FALSE'});
  await record(14,null,'Solicitud de Ahorro',{C:'15/8/2026',E:200});
  await q("insert into savings_participants values($1,'0002','CANONICAL'),($2,'P','CANONICAL')",[uid(20),uid(21)]);
  await q("insert into savings_enrollments values($1,$2,'CANONICAL','ACTIVE',null),($3,$4,'CANONICAL','ACTIVE',null)",[uid(30),uid(20),uid(31),uid(21)]);
  await q("insert into savings_contribution_plans values($1,$2,500,'2026-09-15','2026-12-14','CANONICAL'),($3,$2,700,'2026-12-15',null,'CANONICAL'),($4,$5,200,'2026-11-15',null,'CANONICAL')",[uid(40),uid(30),uid(41),uid(42),uid(31)]);
  const accepted={related:[{id:uid(11),source:{A:'0002',B:'13/3/2026',C:1000,D:500,E:'TRUE'},proposal:{D:600}}]};
  await q('insert into savings_balance_certifications values($1,$2,$3)',[uid(20),uid(30),JSON.stringify(accepted)]);
  let data=await get();
  await check('Existing report payload is identical; exact TEXT folios and all-person coverage',async()=>{
   assert.deepEqual(Object.fromEntries(Object.entries(data).filter(([k])=>k!=='amount_history')),original);
   assert.equal(data.amount_history.filter(r=>r.folio==='0002').length,4);
   assert.equal(data.amount_history.filter(r=>r.folio==='2').length,1);
   assert.equal(data.amount_history.find(r=>r.folio==='MISSING').realizado,'Sin registro');
   assert(data.amount_history.some(r=>r.folio==='OLD'));
   assert.equal(data.amount_history.find(r=>r.folio===null).nuevo,200);
  });
  await check('Initial rate/date preserved, unaccepted proposals ignored, accepted correction used',async()=>{
   const r=data.amount_history.find(r=>r.id==='historical:'+uid(10));assert.equal(r.nuevo,1000);assert.equal(r.actual,null);assert.equal(r.fecha,'2026-01-15');
   assert.equal(data.amount_history.find(r=>r.id==='historical:'+uid(11)).nuevo,600);
   accepted.related[0].proposal.D=650;
   await q("insert into savings_audit_events values(1,$1,'ADJUST_CONFIRMED_BALANCE',$2)",[uid(20),JSON.stringify({source_snapshot:accepted})]);
   data=await get();assert.equal(data.amount_history.find(r=>r.id==='historical:'+uid(11)).nuevo,650);
  });
  await check('Zero, missing date/amount and original TRUE/FALSE/guion are not inferred',async()=>{
   const z=data.amount_history.find(r=>r.folio==='2'),m=data.amount_history.find(r=>r.folio==='OLD');
   assert.equal(z.actual,0);assert.equal(z.realizado,'-');assert.equal(m.fecha,null);assert.equal(m.actual,null);assert.equal(m.nuevo,0);assert.equal(m.realizado,'FALSE');
  });
  await check('Certified continuity is not a new change; next plan has prior amount and future status',async()=>{
   const p=data.amount_history.find(r=>r.id==='plan:'+uid(40)),n=data.amount_history.find(r=>r.id==='plan:'+uid(41));
   assert.equal(p.realizado,'Plan registrado');assert.equal(p.fecha,'2026-09-15');assert.match(p.origen,/NO representa un cambio/);
   assert.equal(n.actual,500);assert.equal(n.nuevo,700);assert.equal(n.realizado,'Programado');
   assert.equal(data.amount_history.find(r=>r.folio==='P').realizado,'Alta inicial');
  });
  await check('Backend permission, NULL identity, function grants and hard identity mismatch denial',async()=>{
   const acl=await value("select has_function_privilege('authenticated','get_admin_savings_jc_amount_report()','EXECUTE') and not has_function_privilege('anon','get_admin_savings_jc_amount_report()','EXECUTE') and not has_function_privilege('service_role','get_admin_savings_jc_amount_report()','EXECUTE') v");assert.equal(acl,true);
   await q("select set_config('test.permission','savings.read',false)");await assert.rejects(get,/SAVINGS_REPORT_DENIED/);
   await q("select set_config('test.permission','savings.reports',false),set_config('test.uid','',false)");await assert.rejects(get,/SAVINGS_REPORT_DENIED/);
   await q("select set_config('test.uid',$1,false)",[uid(1)]);
   await q("update savings_review_records set source_data=jsonb_set(source_data,'{A}','\"wrong\"') where id=$1",[uid(13)]);
   await assert.rejects(get,/SAVINGS_JC_AMOUNT_HISTORY_INVALID/);
   await q("update savings_review_records set source_data=jsonb_set(source_data,'{A}','\"OLD\"') where id=$1",[uid(13)]);
  });
  await check('Previous workbook sheets unchanged; fifth column/status, native dates/money, notes and filters survive XLSX roundtrip',async()=>{
   const before=oldBuild(original).wb,after=newBuild(data).wb;
   for(const ws of before.worksheets)assert.deepEqual(JSON.parse(JSON.stringify(after.getWorksheet(ws.name).model)),JSON.parse(JSON.stringify(ws.model)));
   const wb=new ExcelJS.Workbook();await wb.xlsx.load(await after.xlsx.writeBuffer());
   assert.deepEqual(wb.worksheets.map(s=>s.name),['Ahorro','Retiro','Notas','Monto a Ahorrar']);
   const ws=wb.getWorksheet('Monto a Ahorrar');assert.deepEqual(ws.getRow(1).values.slice(1),['Folio','Fecha del cambio','Monto Actual','Nuevo Monto','¿Cambio realizado?']);
   assert.equal(ws.autoFilter,'A1:E'+(data.amount_history.length+1));assert.equal(ws.views[0].ySplit,1);
   assert.equal(ws.getCell('A2').value,'0002');assert.equal(ws.getCell('A2').numFmt,'@');assert.equal(ws.getCell('B2').value.toISOString().slice(0,10),'2026-01-15');assert.equal(ws.getCell('C2').value,'Sin dato');assert.equal(ws.getCell('D2').value,1000);assert.match(ws.getCell('B2').note,/Solicitud de Ahorro/);
  });
  await check('Malformed export contracts fail; Excel strings never become formulas',async()=>{
   for(const patch of [{amount_history:undefined},{amount_history:[]},{amount_history:[...data.amount_history,data.amount_history[0]]}])assert.throws(()=>newBuild({...data,...patch}));
   const h=data.amount_history.map(x=>({...x}));h[0].fecha='2026-02-30';assert.throws(()=>newBuild({...data,amount_history:h}));
   h[0].fecha=null;h[0].realizado='=1+1';const w=newBuild({...data,amount_history:h}).wb.getWorksheet('Monto a Ahorrar');
   const cells=[];w.eachRow(r=>r.eachCell(c=>cells.push(c)));assert(cells.some(c=>c.value==='=1+1'));assert(cells.every(c=>c.type!==ExcelJS.ValueType.Formula));
  });
  await check('Recovery drops only new RPC and preserves old function definition and every business row',async()=>{
   const counts=await q('select (select count(*) from savings_review_records) r,(select count(*) from savings_contribution_plans) p');
   await db.exec(read('supabase/recovery/20261203000100_savings_jc_amount_history.sql'));
   assert.equal(await value("select to_regprocedure('get_admin_savings_jc_amount_report()')::text v"),null);
   assert.equal(await value("select pg_get_functiondef('get_admin_savings_jc_report()'::regprocedure) v"),baseline);
   assert.deepEqual(await q('select (select count(*) from savings_review_records) r,(select count(*) from savings_contribution_plans) p'),counts);
  });
  const out=path.join(root,'docs/qa/evidence/savings-jc-amount-history');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'isolated.json'),JSON.stringify({status:'PASS',checks,productionMutations:0},null,2)+'\n');
 }finally{await db.close();}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={builder};
