'use strict';
// H-SAVINGS-JC-YIELD-001 release: columna «Rendimientos» del Reporte JC (migration 20261215000200_savings_jc_yield
// + Edge savings-jc-report). Modes (run only with the owner's explicit approval; nothing runs on its own):
//   db-preflight  read only: the live report is the reviewed definition (md5), the backup table and the version
//                 are free. Records row counts and how many yield credits exist (expected 0).
//   edge-compile  bundles the Edge on Supabase without deploying it (bundleOnly).
//   db-apply      write: one transaction (migration + schema_migrations row). In the SAME transaction the admin
//                 report is read before and after: without the new keys it must be identical, and no table row
//                 may change.
//   edge-deploy   write: saves the deployed Edge body to the private folder, then deploys index.ts (verify_jwt).
//   db-verify     read only: as the admin test account the report carries the semester columns, every person
//                 reconciles with the yield, and a user without permission is denied.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261215000200_savings_jc_yield.sql.
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js; JC_YIELD_PRIVATE (outside the repo) for
// the Edge backup. Evidence keeps counts and hashes only (no PII, no amounts).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-yield');
const privateDir=process.env.JC_YIELD_PRIVATE||path.resolve(root,'../jc-yield-private');
const version='20261215000200',name='savings_jc_yield',slug='savings-jc-report';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const edgePath='supabase/functions/'+slug+'/index.ts';
const REPORT_MD5='1780db9e8e4d7347dad71bec132270cf';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const counts=`select (select count(*) from public.savings_transactions)::int tx,(select count(*) from public.savings_participants)::int part,
 (select count(*) from public.savings_jc_captures)::int captures,(select count(*) from public.savings_jc_withdrawal_entries)::int jc_withdrawals,
 (select count(*) from public.savings_yield_periods)::int yield_periods,(select count(*) from public.savings_yield_allocations)::int allocations,
 (select count(*) from public.savings_transactions where transaction_type='YIELD_CREDIT')::int yield_credits,
 (select md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) from public.savings_transactions t) tx_md5`;
const state=`select md5(pg_get_functiondef(to_regprocedure('savings_jc_private.report(uuid)'))) report_md5,
 (select proacl::text from pg_proc where oid=to_regprocedure('savings_jc_private.report(uuid)')) report_acl,
 to_regclass('savings_jc_private.yield_column_backup') is not null backup,
 (select count(*) from supabase_migrations.schema_migrations where version='${version}')::int recorded`;
function proof(key,data){fs.mkdirSync(out,{recursive:true});const file=path.join(out,'release.json');const all=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
async function adminUid(){const r=await query(`select id::text from auth.users where lower(email)=lower(${lit(e.H005_TEST_EMAIL)})`);assert.equal(r.length,1);return r[0].id;}
const claims=uid=>`set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';set local request.jwt.claim.sub='${uid}';`;
const strip=r=>{const o={...r};delete o.yields;o.people=(r.people||[]).map(p=>{const x={...p};delete x.rendimientos;delete x.rend_periodos;return x;});return o;};
const digest=x=>sha(JSON.stringify(x)).slice(0,16);
const cents=n=>Math.round(Number(n)*100);
async function management(url,init={}){const r=await fetch(api+url,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers}});assert(r.ok,'MANAGEMENT_HTTP_'+r.status);return r.json();}
function form(){const f=new FormData();f.append('metadata',JSON.stringify({name:slug,slug,entrypoint_path:'index.ts',verify_jwt:true}));
 f.append('file',new Blob([raw(edgePath).toString('utf8').replace(/\r\n/g,'\n')],{type:'application/typescript'}),'index.ts');return f;}
function reconcile(report){
 const keys=new Set((report.yields||[]).map(y=>y.key));let pending=0,closed=0;
 for(const p of report.people){
  const per=p.rend_periodos||{};assert(Object.keys(per).every(k=>keys.has(k)),'UNKNOWN_SEMESTER');
  assert.equal(Object.values(per).reduce((s,v)=>s+cents(v),0),cents(p.rendimientos),'SEMESTER_SUM');
  assert.equal(cents(p.inicial)+Object.values(p.celdas).reduce((s,v)=>s+cents(v),0)+cents(p.rendimientos)-cents(p.retiros)+cents(p.ajustes),cents(p.saldo),'IDENTITY');
  for(const k of keys)(k in per?closed++:pending++);
 }
 return {people:report.people.length,semesters:[...keys],pendingCells:pending,closedCells:closed};
}
async function main(){
 const mode=process.argv[2];
 if(mode==='db-preflight'){
  const s=(await query(state))[0];
  assert.equal(s.report_md5,REPORT_MD5,'REPORT_DRIFT');assert.equal(s.backup,false,'ALREADY_INSTALLED');assert.equal(s.recorded,0,'MIGRATION_VERSION_TAKEN');
  proof('db-preflight',{status:'PASS',migrationSha256:sha(raw(migrationPath)),recoverySha256:sha(raw(recoveryPath)),edgeSha256:sha(raw(edgePath)),reportMd5:s.report_md5,reportAcl:s.report_acl,versionFree:true,rowCounts:(await query(counts))[0]});return;
 }
 if(mode==='edge-compile'){
  const r=await management('/functions/deploy?slug='+slug+'&bundleOnly=true',{method:'POST',body:form()});
  proof(mode,{status:'PASS',edgeSha256:sha(raw(edgePath)),bundled:!!r});return;
 }
 if(mode==='edge-deploy'){
  fs.mkdirSync(privateDir,{recursive:true});assert(!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');
  const before=await management('/functions/'+slug);
  const backup=await fetch(api+'/functions/'+slug+'/body',{headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN}});assert(backup.ok,'EDGE_BACKUP_FAILED');
  fs.writeFileSync(path.join(privateDir,'edge-before-deploy-v'+before.version+'.bundle'),Buffer.from(await backup.arrayBuffer()));
  const r=await management('/functions/deploy?slug='+slug,{method:'POST',body:form()});
  assert.equal(r.status,'ACTIVE');assert.equal(r.verify_jwt,true);
  proof(mode,{status:'PASS',edgeSha256:sha(raw(edgePath)),previousVersion:before.version,version:r.version,verifyJwt:r.verify_jwt});return;
 }
 if(mode==='db-apply'){
  const sql=body(migrationPath);assert(!/\$jcyield\$/.test(sql));
  const s=(await query(state))[0];assert.equal(s.report_md5,REPORT_MD5,'REPORT_DRIFT');assert.equal(s.backup,false,'ALREADY_INSTALLED');assert.equal(s.recorded,0,'MIGRATION_VERSION_TAKEN');
  const uid=await adminUid();
  const rows=await query(`begin isolation level repeatable read;
   ${counts} ;
   ${claims(uid)}select public.get_admin_savings_jc_report() before_report;
   set local request.jwt.claims='';set local request.jwt.claim.sub='';
   ${sql}
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jcyield$${sql}$jcyield$]);
   ${claims(uid)}select public.get_admin_savings_jc_report() after_report;
   ${counts} ;
   commit;`,{write:true});
  const countRows=rows.filter(r=>'tx_md5' in r);assert.equal(countRows.length,2);
  assert.deepEqual(countRows[1],countRows[0],'FINANCIAL_ROWS_CHANGED');
  const before=rows.find(r=>r.before_report).before_report,after=rows.find(r=>r.after_report).after_report;
  assert.equal(digest(strip(after)),digest(strip(before)),'REPORT_CHANGED_BESIDES_YIELD');
  const s2=(await query(state))[0];
  assert.notEqual(s2.report_md5,REPORT_MD5);assert.equal(s2.report_acl,s.report_acl,'ACL_CHANGED');assert.equal(s2.backup,true);assert.equal(s2.recorded,1);
  proof('db-apply',{status:'PASS',migrationSha256:sha(raw(migrationPath)),rowCountsUnchanged:countRows[1],reportIdenticalBesidesYield:true,
   newReportMd5:s2.report_md5,aclUnchanged:s2.report_acl,yieldCheck:reconcile(after)});return;
 }
 if(mode==='db-verify'){
  const s=(await query(state))[0];assert.equal(s.recorded,1,'NOT_INSTALLED');assert.equal(s.backup,true,'NOT_INSTALLED');
  const before=(await query(counts))[0],uid=await adminUid();
  const started=Date.now();
  const rows=await query('begin;'+claims(uid)+'select public.get_admin_savings_jc_report() report,public.get_admin_savings_jc_grid() grid,public.get_admin_savings_jc_amount_report() amount;rollback;');
  const ms=Date.now()-started,{report,grid,amount}=rows.find(x=>x.report);
  const check=reconcile(report);assert(check.semesters.includes('2026-S2'),'NO_SEMESTER_COLUMN');
  assert.deepEqual(grid.yields,report.yields);assert.deepEqual(amount.yields,report.yields);
  let denied;try{await query('begin;'+claims('00000000-0000-0000-0000-000000000001')+'select public.get_admin_savings_jc_report() r;rollback;');}catch(x){denied=x.message;}
  assert.equal(denied,'SAVINGS_REPORT_DENIED');
  assert.deepEqual((await query(counts))[0],before,'VERIFY_WROTE_DATA');
  proof('db-verify',{status:'PASS',yieldCheck:check,labels:report.yields.map(y=>y.label),deniedWithoutPermission:denied,rowCountsUnchanged:true,ms});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  const before=(await query(counts))[0];
  await query('begin;'+body(recoveryPath)+'delete from supabase_migrations.schema_migrations where version='+lit(version)+';commit;',{write:true});
  const after=(await query(counts))[0];assert.deepEqual(after,before,'DATA_CHANGED_BY_RECOVERY');
  const s=(await query(state))[0];assert.equal(s.report_md5,REPORT_MD5,'NOT_RESTORED');assert.equal(s.backup,false);
  proof('db-recovery',{status:'PASS',recoverySha256:sha(raw(recoveryPath)),restoredMd5:s.report_md5,rowCountsUnchanged:after});return;
 }
 throw Error('MODE: db-preflight | edge-compile | db-apply | edge-deploy | db-verify | db-recovery --confirm-recovery');
}
main().catch(error=>{console.error('FAIL',error.message);process.exit(1);});
