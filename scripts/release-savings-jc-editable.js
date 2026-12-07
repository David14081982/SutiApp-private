'use strict';
// H-SAVINGS-JC-EDITABLE-001 release: editable Reporte JC (migration 20261207000100_savings_jc_capture).
// Modes (run only with the owner's explicit approval; nothing runs on its own):
//   db-preflight  read only: the 14 functions the migration replaces still match the reviewed versions;
//                 the version, schema and tables are free.
//   db-apply      write: one transaction (migration + schema_migrations row). Financial row counts must not change.
//   db-verify     read only (rolled back): as the admin test account the grid loads, the report total equals the
//                 ledger, nothing has been captured yet and a user without permission is denied.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261207000100_savings_jc_capture.sql
//                 (restores the 14 definitions byte for byte; keeps every captured row).
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts and hashes only (no PII).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-capture');
const version='20261207000100',name='savings_jc_capture';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const e=env();
// The reviewed definitions, read from the migration's own drift guard (single source).
const reviewed=[...raw(migrationPath).toString('utf8').matchAll(/\('([a-z_]+\.[a-z_]+\([^)]*\))','([0-9a-f]{32})'\)/g)].map(m=>({sig:m[1],md5:m[2]}));
assert.equal(reviewed.length,14,'REVIEWED_LIST');
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const reviewedSql='select v.sig,v.expected,to_regprocedure(v.sig) is not null present,md5(pg_get_functiondef(to_regprocedure(v.sig))) actual from (values '+reviewed.map(r=>'('+lit(r.sig)+','+lit(r.md5)+')').join(',')+') v(sig,expected)';
const counts=`select (select count(*) from public.savings_transactions)::int tx,(select count(*) from public.savings_requests)::int req,
 (select count(*) from public.savings_participants)::int part,(select count(*) from public.savings_contribution_overrides)::int receipts,
 (select count(*) from public.savings_balance_certifications)::int cert,(select count(*) from public.savings_review_records)::int rec,
 (select count(*) from public.savings_audit_events)::int audit,
 (select md5(string_agg(source_snapshot::text,'' order by id)) from public.savings_balance_certifications) cert_snapshot_md5`;
const fresh=`select to_regnamespace('savings_jc_private') is null schema_free,to_regclass('public.savings_jc_captures') is null tables_free,
 (select count(*) from supabase_migrations.schema_migrations where version='${version}')::int recorded`;
const newFunctions=['public.get_admin_savings_jc_grid()','public.save_admin_savings_jc_cell(uuid,date,numeric,uuid)','public.save_admin_savings_jc_opening(uuid,numeric,uuid)',
 'public.save_admin_savings_jc_withdrawal(uuid,text,date,numeric,text,uuid)','public.save_admin_savings_jc_reviewed(uuid,boolean,uuid)'];
function proof(key,data){fs.mkdirSync(out,{recursive:true});const file=path.join(out,'release.json');const all=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');console.log(key,JSON.stringify(all[key]));}
async function adminUid(){const r=await query(`select id::text from auth.users where lower(email)=lower(${lit(e.H005_TEST_EMAIL)})`);assert.equal(r.length,1);return r[0].id;}
const claims=uid=>`set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';set local request.jwt.claim.sub='${uid}';`;
async function preflight(){
 const rows=await query(reviewedSql),drift=rows.filter(r=>!r.present||r.actual!==r.expected).map(r=>r.sig);
 const state=(await query(fresh))[0];
 return {drift,state};
}
async function main(){
 const mode=process.argv[2];
 if(mode==='db-preflight'){
  const {drift,state}=await preflight();
  assert.deepEqual(drift,[],'PRODUCTION_DRIFT');assert.equal(state.schema_free,true);assert.equal(state.tables_free,true);assert.equal(state.recorded,0);
  proof('db-preflight',{status:'PASS',migrationSha256:sha(raw(migrationPath)),recoverySha256:sha(raw(recoveryPath)),reviewedFunctions:reviewed.length,drift:0,versionFree:true,rowCounts:(await query(counts))[0]});return;
 }
 if(mode==='db-apply'){
  const sql=body(migrationPath);assert(!/\$jceditable\$/.test(sql));
  const {drift,state}=await preflight();assert.deepEqual(drift,[],'PRODUCTION_DRIFT');assert.equal(state.recorded,0,'MIGRATION_VERSION_TAKEN');
  const before=(await query(counts))[0];
  await query(`begin;do $g$ begin if exists(select 1 from supabase_migrations.schema_migrations where version='${version}') then raise exception 'MIGRATION_VERSION_TAKEN'; end if; end $g$;${sql}insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jceditable$${sql}$jceditable$]);commit;`,{write:true});
  const after=(await query(counts))[0];
  assert.deepEqual(after,before,'FINANCIAL_ROWS_CHANGED');
  const acl=await query('select f,(select p.proacl::text from pg_proc p where p.oid=to_regprocedure(f)) acl,(select p.prosecdef from pg_proc p where p.oid=to_regprocedure(f)) secdef from unnest(array['+newFunctions.map(lit).join(',')+']) f');
  for(const r of acl){assert.equal(r.acl,'{postgres=X/postgres,authenticated=X/postgres}',r.f);assert.equal(r.secdef,true,r.f);}
  const backups=(await query('select count(*)::int n from savings_jc_private.function_backup'))[0].n;assert.equal(backups,14);
  proof('db-apply',{status:'PASS',migrationSha256:sha(raw(migrationPath)),rowCountsUnchanged:after,newFunctions:acl.length,backups});return;
 }
 if(mode==='db-verify'){
  assert.equal((await query(fresh))[0].recorded,1,'NOT_INSTALLED');
  const uid=await adminUid(),started=Date.now();
  const rows=await query('begin;'+claims(uid)+'select public.get_admin_savings_jc_grid() g,public.get_admin_savings_jc_report() r;rollback;');
  const {g,r}=rows.find(x=>x.g);const ms=Date.now()-started;
  let denied;try{await query('begin;'+claims('00000000-0000-0000-0000-000000000001')+'select public.get_admin_savings_jc_grid() r;rollback;');}catch(x){denied=x.message;}
  assert.equal(denied,'SAVINGS_REPORT_DENIED');
  const total=r.people.reduce((s,p)=>s+Math.round(p.saldo*100),0),ledger=(await query(`select round(sum(case when t.direction='CREDIT' then t.amount else -t.amount end)*100)::bigint c from public.savings_transactions t join public.savings_participants p on p.id=t.participant_id and p.data_classification='CANONICAL'`))[0].c;
  assert.equal(String(total),String(ledger),'TOTAL_DIFFERS_FROM_LEDGER');
  assert.equal(g.people.length,r.people.length);assert.equal(Number(g.capture_effect),0);assert(!('pid' in r.people[0])&&!('reviewed' in r.people[0]));
  const captures=(await query('select (select count(*) from public.savings_jc_captures)+(select count(*) from public.savings_jc_withdrawal_entries) n'))[0].n;
  proof('db-verify',{status:'PASS',people:g.people.length,withdrawals:g.withdrawals.length,dates:g.dates.length,canEditAdmin:g.can_edit,captureEffect:Number(g.capture_effect),
   totalCentsEqualsLedger:true,captures:Number(captures),deniedWithoutPermission:denied,gridAndReportMs:ms});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  const before=(await query(counts))[0];
  await query(body(recoveryPath).replace(/^/,'begin;')+'commit;',{write:true});
  const after=(await query(counts))[0];assert.deepEqual(after,before,'DATA_CHANGED_BY_RECOVERY');
  const {drift}=await preflight();assert.deepEqual(drift,[],'DEFINITIONS_NOT_RESTORED');
  proof('db-recovery',{status:'PASS',recoverySha256:sha(raw(recoveryPath)),restored:14,rowCountsUnchanged:after});return;
 }
 throw Error('MODE: db-preflight | db-apply | db-verify | db-recovery --confirm-recovery');
}
main().catch(error=>{console.error('FAIL',error.message);process.exit(1);});
