'use strict';
// H-SAVINGS-JC-IMPORT-001 release: «Importar» del Reporte JC (migration 20261208000100_savings_jc_import).
// Modes (run only with the owner's explicit approval; nothing runs on its own):
//   db-preflight  read only: the grid writers and helpers the import calls exist; the two new functions
//                 and the version are free. Records the writers' md5 (the import calls them as they are).
//   db-apply      write: one transaction (migration + schema_migrations row). Financial row counts must not change.
//   db-verify     read only: as the admin test account the folio lookup and one refused batch answer
//                 without writing anything; a user without permission is denied.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261208000100_savings_jc_import.sql
//                 (drops the two functions; imported amounts stay as ordinary grid captures).
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts and hashes only (no PII).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-import');
const version='20261208000100',name='savings_jc_import';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const e=env();
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const dependencies=['public.save_admin_savings_jc_cell(uuid,date,numeric,uuid)','public.save_admin_savings_jc_opening(uuid,numeric,uuid)',
 'savings_jc_private.report(uuid)','savings_jc_private.actor()','savings_jc_private.capture_effect()'];
const newFunctions=['public.lookup_admin_savings_jc_folios(text[])','public.apply_admin_savings_jc_import(jsonb)'];
const counts=`select (select count(*) from public.savings_transactions)::int tx,(select count(*) from public.savings_requests)::int req,
 (select count(*) from public.savings_participants)::int part,(select count(*) from public.savings_contribution_overrides)::int receipts,
 (select count(*) from public.savings_balance_certifications)::int cert,(select count(*) from public.savings_audit_events)::int audit,
 (select count(*) from public.savings_jc_captures)::int captures,
 (select md5(string_agg(source_snapshot::text,'' order by id)) from public.savings_balance_certifications) cert_snapshot_md5`;
const state=`select (select jsonb_object_agg(f,md5(pg_get_functiondef(to_regprocedure(f)))) from unnest(array[${dependencies.map(lit).join(',')}]) f where to_regprocedure(f) is not null) deps,
 (select count(*) from unnest(array[${dependencies.map(lit).join(',')}]) f where to_regprocedure(f) is null)::int missing,
 to_regclass('public.savings_jc_captures') is not null captures_table,
 (select count(*) from unnest(array[${newFunctions.map(lit).join(',')}]) f where to_regprocedure(f) is not null)::int installed,
 (select count(*) from supabase_migrations.schema_migrations where version='${version}')::int recorded`;
function proof(key,data){fs.mkdirSync(out,{recursive:true});const file=path.join(out,'release.json');const all=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
async function adminUid(){const r=await query(`select id::text from auth.users where lower(email)=lower(${lit(e.H005_TEST_EMAIL)})`);assert.equal(r.length,1);return r[0].id;}
const claims=uid=>`set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';set local request.jwt.claim.sub='${uid}';`;
async function main(){
 const mode=process.argv[2];
 if(mode==='db-preflight'){
  const s=(await query(state))[0];
  assert.equal(s.missing,0,'DEPENDENCY_MISSING');assert.equal(s.captures_table,true);assert.equal(s.installed,0,'ALREADY_INSTALLED');assert.equal(s.recorded,0,'MIGRATION_VERSION_TAKEN');
  proof('db-preflight',{status:'PASS',migrationSha256:sha(raw(migrationPath)),recoverySha256:sha(raw(recoveryPath)),writersMd5:s.deps,versionFree:true,rowCounts:(await query(counts))[0]});return;
 }
 if(mode==='db-apply'){
  const sql=body(migrationPath);assert(!/\$jcimport\$/.test(sql));
  const s=(await query(state))[0];assert.equal(s.missing,0,'DEPENDENCY_MISSING');assert.equal(s.installed,0,'ALREADY_INSTALLED');assert.equal(s.recorded,0,'MIGRATION_VERSION_TAKEN');
  const before=(await query(counts))[0];
  await query(`begin;do $g$ begin if exists(select 1 from supabase_migrations.schema_migrations where version='${version}') then raise exception 'MIGRATION_VERSION_TAKEN'; end if; end $g$;${sql}insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jcimport$${sql}$jcimport$]);commit;`,{write:true});
  const after=(await query(counts))[0];
  assert.deepEqual(after,before,'FINANCIAL_ROWS_CHANGED');
  const acl=await query('select f,(select p.proacl::text from pg_proc p where p.oid=to_regprocedure(f)) acl,(select p.prosecdef from pg_proc p where p.oid=to_regprocedure(f)) secdef from unnest(array['+newFunctions.map(lit).join(',')+']) f');
  for(const r of acl){assert.equal(r.acl,'{postgres=X/postgres,authenticated=X/postgres}',r.f);assert.equal(r.secdef,true,r.f);}
  const s2=(await query(state))[0];assert.deepEqual(s2.deps,s.deps,'WRITERS_CHANGED');
  proof('db-apply',{status:'PASS',migrationSha256:sha(raw(migrationPath)),rowCountsUnchanged:after,newFunctions:acl.length,writersUnchanged:true});return;
 }
 if(mode==='db-verify'){
  const s=(await query(state))[0];assert.equal(s.recorded,1,'NOT_INSTALLED');assert.equal(s.installed,2,'NOT_INSTALLED');
  const before=(await query(counts))[0],uid=await adminUid();
  // A refused batch (unknown person) goes through the whole server path without writing.
  const probe=JSON.stringify([{pid:'00000000-0000-4000-8000-00000000c0de',col:'inicial',amount:1,key:crypto.randomUUID()}]);
  const started=Date.now();
  const rows=await query('begin;'+claims(uid)+`select public.lookup_admin_savings_jc_folios(array['QA-FOLIO-INEXISTENTE']) l,public.apply_admin_savings_jc_import(${lit(probe)}::jsonb) a;rollback;`);
  const {l,a}=rows.find(x=>x.l);const ms=Date.now()-started;
  assert.deepEqual(l,[{folio:'QA-FOLIO-INEXISTENTE',estado:'NOT_FOUND',nombre:null}]);
  assert.deepEqual(a.results,[{i:0,status:'ERROR',code:'SAVINGS_JC_PARTICIPANT_INVALID'}]);
  let denied;try{await query('begin;'+claims('00000000-0000-0000-0000-000000000001')+`select public.lookup_admin_savings_jc_folios(array['1']) r;rollback;`);}catch(x){denied=x.message;}
  assert.equal(denied,'SAVINGS_JC_EDIT_DENIED');
  assert.deepEqual((await query(counts))[0],before,'VERIFY_WROTE_DATA');
  proof('db-verify',{status:'PASS',lookupUnknownFolio:'NOT_FOUND',refusedBatch:'SAVINGS_JC_PARTICIPANT_INVALID',deniedWithoutPermission:denied,rowCountsUnchanged:true,ms});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  const before=(await query(counts))[0];
  await query('begin;'+body(recoveryPath)+'commit;',{write:true});
  const after=(await query(counts))[0];assert.deepEqual(after,before,'DATA_CHANGED_BY_RECOVERY');
  assert.equal((await query(state))[0].installed,0,'FUNCTIONS_STILL_PRESENT');
  proof('db-recovery',{status:'PASS',recoverySha256:sha(raw(recoveryPath)),removed:2,rowCountsUnchanged:after});return;
 }
 throw Error('MODE: db-preflight | db-apply | db-verify | db-recovery --confirm-recovery');
}
main().catch(error=>{console.error('FAIL',error.message);process.exit(1);});
