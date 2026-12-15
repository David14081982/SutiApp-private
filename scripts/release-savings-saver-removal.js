'use strict';
// H-SAVINGS-SAVER-REMOVAL-001 release (migration 20261215000100_savings_saver_removal + new Edge savings-saver-removal).
// Nothing runs on its own and nothing runs before the owner's «sí». Modes, in this order:
//   preflight     read only: tests passed on these exact sources; version and names free; the four history guards
//                 equal the reviewed baseline; data fingerprints; the live withdrawal loan reader equals ours.
//   db-apply      write: one transaction (migration + schema_migrations row); refuses on any drift; no row changes.
//   db-verify     read only: functions, grants and guard definitions equal the tested replica; data unchanged;
//                 the context reader refuses anonymous callers and answers NOT_FOUND for an unknown person.
//   edge-deploy   write: creates savings-saver-removal (verify_jwt on) and reads the deployed sources back.
//   edge-verify   no removal: anonymous 401, CORS, invalid body 400, unknown person 409 NOT_FOUND, loan sheet readable
//                 (read-only source-status of the withdrawal function); data unchanged.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261215000100_savings_saver_removal.sql.
//   edge-rollback write, needs --confirm-rollback: deletes the new Edge function.
// Evidence keeps counts and hashes only (no names, Folios or amounts).
// Env: SUTIAPP_ENV_FILE (supabase.env) and SUTIAPP_PG_DIR (pg module + CA), as in the other release scripts.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),cp=require('child_process');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-saver-removal');
const privateDir=process.env.SAVER_REMOVAL_PRIVATE||path.resolve(root,'../saver-removal-private');
const version='20261215000100',name='savings_saver_removal',slug='savings-saver-removal';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),lf=s=>s.replace(/\r\n/g,'\n');
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const guards=['public.reject_savings_history_mutation()','public.savings_review_immutable()','public.savings_review_normalization_immutable()','savings_refunds_private.immutable()'];
const baseline={'public.reject_savings_history_mutation()':'dba0110aca964829443d7521ace08e05','public.savings_review_immutable()':'3f2dcd7d91983d7d7326604b20a96c41','public.savings_review_normalization_immutable()':'31678c92d4070cc979cbc52418e6f536','savings_refunds_private.immutable()':'ff93c1b461b9674b12be398b3619f9f8'};
const added=['public.get_admin_savings_removal_context(uuid)','public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)','savings_removal_private.remove(uuid,uuid,jsonb)','savings_removal_private.restore(uuid)'];
// Every table the removal can touch, plus the document contexts it archives and the backup table.
const tables=['public.savings_source_acceptances','public.savings_source_observations','public.savings_review_events','public.savings_review_import_normalizations','public.savings_withdrawal_openings','public.savings_action_availability','public.savings_request_approvals','savings_automatic_private.instructions','public.savings_date_authorizations','public.savings_jc_captures','public.savings_jc_withdrawal_entries','public.savings_jc_review_events','savings_period_private.attribution_slices','savings_period_private.attribution_events','savings_refunds_private.payroll_evidence_versions','savings_refunds_private.payments','savings_refunds_private.events','savings_refunds_private.deductions','savings_refunds_private.cases','savings_refunds_private.termination_versions','public.savings_holds','public.savings_yield_allocations','savings_automatic_private.attempts','public.savings_balance_certifications','public.savings_transactions','public.savings_contribution_overrides','public.savings_contribution_plans','public.savings_requests','public.savings_beneficiary_authorizations','public.savings_beneficiary_import_rows','public.savings_beneficiaries','public.savings_beneficiary_versions','public.savings_process_change_events','public.savings_legacy_evidence','public.savings_audit_events','public.savings_enrollments','public.savings_review_records','public.savings_participants','document_evidence_private.contexts','public.savings_registration_removal_archive'];
// Order-independent fingerprint of the full content of every table.
const dataSql=`select jsonb_build_object(${tables.map(t=>`${lit(t)},(select jsonb_build_object('n',count(*),'md5',md5(coalesce(string_agg(h,',' order by h),''))) from (select md5(to_jsonb(x)::text) h from ${t} x) s)`).join(',')}) data`;
const stateSql=`select jsonb_build_object(
 'captured_at',clock_timestamp(),
 'recorded',(select count(*) from supabase_migrations.schema_migrations where version='${version}'),
 'schema',to_regnamespace('savings_removal_private') is not null,
 'guards',(select jsonb_object_agg(f,jsonb_build_object('md5',md5(pg_get_functiondef(p.oid)),'oid',p.oid,'owner',p.proowner,'acl',p.proacl::text,'definer',p.prosecdef)) from unnest(array[${guards.map(lit).join(',')}]) f join pg_proc p on p.oid=f::regprocedure),
 'added',(select coalesce(jsonb_object_agg(f,jsonb_build_object('md5',md5(pg_get_functiondef(p.oid)),'definer',p.prosecdef,
   'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_role',has_function_privilege('service_role',p.oid,'EXECUTE'))),'{}') from unnest(array[${added.map(lit).join(',')}]) f join pg_proc p on p.oid=to_regprocedure(f)),
 'participants',(select count(*) from public.savings_participants)
) state`;
const state=async()=>(await query(stateSql))[0].state;
const data=async()=>(await query(dataSql))[0].data;
const readJson=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function proof(key,value){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json'),all=fs.existsSync(f)?readJson(f):{};all[key]={at:new Date().toISOString(),...value};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(key,JSON.stringify(all[key],null,1));}
const passed=key=>{const f=path.join(out,'release.json');assert(fs.existsSync(f)&&readJson(f)[key]?.status==='PASS','STEP_MISSING_'+key);return readJson(f)[key];};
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
async function rest(headers,fn,args){const r=await fetch(e.SUPABASE_URL+'/rest/v1/rpc/'+fn,{method:'POST',headers,body:JSON.stringify(args),signal:AbortSignal.timeout(30000)});const j=await r.json().catch(()=>({}));return {status:r.status,code:j.code,message:typeof j.message==='string'?j.message.split(/\s/)[0]:null};}
async function edge(headers,payload,origin='https://sutiapp.com'){const r=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers:{...headers,Origin:origin},body:typeof payload==='string'?payload:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});const j=await r.json().catch(()=>({}));return {status:r.status,error:j.error||null,allowOrigin:r.headers.get('access-control-allow-origin')};}
function testGate(){
 const replica=readJson(path.join(out,'replica-results.json')),browser=readJson(path.join(out,'browser.json'));
 assert.equal(replica.status,'PASS','REPLICA_NOT_PASSED');assert.equal(browser.status,'PASS','BROWSER_NOT_PASSED');
 for(const [file,hash] of Object.entries(replica.sources))assert.equal(sha(lf(fs.readFileSync(path.join(root,file),'utf8'))),hash,'TESTED_SOURCE_CHANGED_'+file);
 for(const [file,hash] of Object.entries(browser.sourceHashes))assert.equal(sha(fs.readFileSync(path.join(root,file),'utf8')),hash,'BROWSER_SOURCE_CHANGED_'+file);
 const run=cp.spawnSync(process.execPath,[path.join(root,'scripts/test-savings-saver-removal-edge.mjs')],{encoding:'utf8'});
 assert.equal(run.status,0,'EDGE_TEST_FAILED');assert.equal(JSON.parse(run.stdout).status,'PASS');
 return replica;
}
async function main(){
 const mode=process.argv[2];fs.mkdirSync(privateDir,{recursive:true});
 if(mode==='preflight'){
  const replica=testGate(),s=await state();
  assert.equal(+s.recorded,0,'MIGRATION_VERSION_TAKEN');assert.equal(s.schema,false,'ALREADY_INSTALLED');assert.deepEqual(s.added,{},'ALREADY_INSTALLED');
  for(const g of guards)assert.equal(s.guards[g]?.md5,baseline[g],'GUARD_BASELINE_DRIFT '+g);
  assert.equal(await exists(slug),false,'EDGE_NAME_TAKEN');
  // The new function carries a copy of the withdrawal loan reader: it must equal what production runs today.
  const live=await deployed('savings-settlement',['loan-status.js']);
  assert.equal(live['loan-status.js'],localSources()['loan-status.js'],'LIVE_LOAN_READER_DIFFERS');
  const d=await data();fs.writeFileSync(path.join(privateDir,'before.json'),JSON.stringify({state:s,data:d},null,2));
  proof('preflight',{status:'PASS',migrationSha256:sha(lf(fs.readFileSync(path.join(root,migrationPath),'utf8'))),recoverySha256:sha(lf(fs.readFileSync(path.join(root,recoveryPath),'utf8'))),
   testedOnReplica:replica.finished_at,guardBaselinesMatch:true,guards:Object.fromEntries(guards.map(g=>[g,{md5:s.guards[g].md5,acl:s.guards[g].acl}])),
   participants:+s.participants,tables:Object.keys(d).length,rows:Object.values(d).reduce((t,x)=>t+ +x.n,0),edgeNameFree:true,liveLoanReaderEqual:true});
  return;
 }
 if(mode==='db-apply'){
  const replica=testGate();passed('preflight');
  const before=readJson(path.join(privateDir,'before.json')),s=await state();
  assert.equal(+s.recorded,0,'MIGRATION_VERSION_TAKEN');for(const g of guards)assert.equal(s.guards[g].md5,baseline[g],'GUARD_BASELINE_DRIFT '+g);
  const sql=body(migrationPath);assert(!sql.includes('$saverrm$'));
  const rows=await query(`begin;
   ${dataSql.replace(') data',') b_data')};
   ${sql}
   do $check$ begin
    if (select count(*) from savings_removal_private.function_backup)<>4 then raise exception 'H_SAVER_REMOVAL_BACKUP_INCOMPLETE';end if;
    if has_function_privilege('authenticated','public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)','EXECUTE')
     or has_function_privilege('anon','public.get_admin_savings_removal_context(uuid)','EXECUTE')
     or has_function_privilege('authenticated','savings_removal_private.remove(uuid,uuid,jsonb)','EXECUTE')
     or has_function_privilege('service_role','savings_removal_private.restore(uuid)','EXECUTE') then raise exception 'H_SAVER_REMOVAL_GRANTS';end if;
   end $check$;
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$saverrm$${sql}$saverrm$]);
   ${dataSql.replace(') data',') a_data')};
   commit;`,{write:true});
  const b=rows.find(r=>r.b_data).b_data,a=rows.find(r=>r.a_data).a_data;
  assert.deepEqual(a,b,'DATA_CHANGED_IN_TRANSACTION');assert.deepEqual(a,before.data,'DATA_CHANGED_SINCE_PREFLIGHT');
  const s2=await state();assert.equal(+s2.recorded,1);
  for(const g of guards){assert.equal(s2.guards[g].oid,s.guards[g].oid,'OID_CHANGED');assert.equal(s2.guards[g].owner,s.guards[g].owner,'OWNER_CHANGED');assert.equal(s2.guards[g].acl,s.guards[g].acl,'ACL_CHANGED');assert.equal(s2.guards[g].definer,s.guards[g].definer,'DEFINER_CHANGED');}
  // Same definitions as the replica where the removal, the guards and the recovery were proven.
  for(const [f,m] of Object.entries(replica.applied_md5))assert.equal((s2.guards[f]||s2.added[f])?.md5,m,'APPLIED_DEFINITION_DIFFERS_FROM_REPLICA '+f);
  proof('db-apply',{status:'PASS',migrationSha256:sha(lf(fs.readFileSync(path.join(root,migrationPath),'utf8'))),dataUnchangedInTransaction:true,tables:Object.keys(a).length,
   appliedDefinitionsMatchTestedReplica:Object.keys(replica.applied_md5).length,guardOidOwnerAclPreserved:true});
  return;
 }
 if(mode==='db-verify'){
  passed('db-apply');const before=readJson(path.join(privateDir,'before.json')),s=await state(),replica=readJson(path.join(out,'replica-results.json'));
  assert.equal(+s.recorded,1);assert.equal(s.schema,true);
  for(const [f,m] of Object.entries(replica.applied_md5))assert.equal((s.guards[f]||s.added[f])?.md5,m,'DEFINITION_DRIFT '+f);
  const ctx=s.added['public.get_admin_savings_removal_context(uuid)'],svc=s.added['public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)'];
  assert.deepEqual([ctx.anon,ctx.authenticated,ctx.service_role],[false,true,false],'CONTEXT_GRANTS');assert.deepEqual([svc.anon,svc.authenticated,svc.service_role],[false,false,true],'SERVICE_GRANTS');
  for(const f of ['savings_removal_private.remove(uuid,uuid,jsonb)','savings_removal_private.restore(uuid)'])assert.deepEqual([s.added[f].anon,s.added[f].authenticated,s.added[f].service_role],[false,false,false],'PRIVATE_GRANTS '+f);
  const anonHeaders={apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},unknown=crypto.randomUUID();
  const anon=await rest(anonHeaders,'get_admin_savings_removal_context',{p_participant_id:unknown});assert.notEqual(anon.status,200,'ANONYMOUS_NOT_DENIED');
  const user=await login(),known=await rest(user,'get_admin_savings_removal_context',{p_participant_id:unknown});
  assert(['SAVINGS_REMOVAL_NOT_FOUND','SAVINGS_READ_DENIED'].includes(known.message),'CONTEXT_UNEXPECTED_'+known.status);
  const writer=await rest(user,'service_savings_saver_removal',{p_actor:unknown,p_session:unknown,p_effective_affiliate:unknown,p_participant_id:unknown,p_observation:{}});assert.notEqual(writer.status,200,'WRITER_REACHABLE_BY_USER');
  const d=await data();assert.deepEqual(d,before.data,'DATA_CHANGED');
  proof('db-verify',{status:'PASS',definitionsMatchReplica:Object.keys(replica.applied_md5).length,grants:'context: authenticated only; writer: service_role only; remove/restore: nobody',
   anonymousContextStatus:anon.status,controlledAdminUnknownPerson:known.message,writerFromUserStatus:writer.status,dataUnchanged:true,writes:0});
  return;
 }
 if(mode==='edge-deploy'){
  testGate();passed('db-verify');assert.equal(await exists(slug),false,'EDGE_NAME_TAKEN');
  const sources=localSources(),form=new FormData();
  form.append('metadata',JSON.stringify({name:slug,entrypoint_path:'index.ts',verify_jwt:true}));
  for(const [file,source] of Object.entries(sources))form.append('file',new Blob([source],{type:file.endsWith('.ts')?'application/typescript':'application/javascript'}),file);
  await (await management('/functions/deploy?slug='+slug,{method:'POST',body:form})).json();
  const meta=await (await management('/functions/'+slug)).json();assert.equal(meta.status,'ACTIVE');assert.equal(meta.verify_jwt,true);
  assert.deepEqual(await deployed(slug,edgeNames),sources,'EDGE_READBACK_MISMATCH');
  proof('edge-deploy',{status:'PASS',version:meta.version,verifyJwt:meta.verify_jwt,files:edgeNames,sourcesSha256:sha(JSON.stringify(sources)),readbackVerified:true,secretChanges:0});
  return;
 }
 if(mode==='edge-verify'){
  passed('edge-deploy');const before=readJson(path.join(privateDir,'before.json'));
  const pre=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'OPTIONS',headers:{Origin:'https://sutiapp.com','Access-Control-Request-Method':'POST'},signal:AbortSignal.timeout(30000)});await pre.body?.cancel();
  assert.equal(pre.headers.get('access-control-allow-origin'),'https://sutiapp.com','CORS');
  const anon=await edge({apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},{participant_id:crypto.randomUUID()});assert.equal(anon.status,401,'ANONYMOUS_EDGE_NOT_DENIED');
  const user=await login();
  const invalid=await edge(user,{participant_id:'x'});assert.deepEqual([invalid.status,invalid.error],[400,'SAVINGS_COMMAND_INVALID']);
  const unknown=await edge(user,{participant_id:crypto.randomUUID()});
  assert(['SAVINGS_REMOVAL_NOT_FOUND','SAVINGS_READ_DENIED'].includes(unknown.error),'UNKNOWN_PERSON_'+unknown.status+'_'+unknown.error);
  // Loan sheet readable in production with the same reader and secrets (read-only, service-only, no borrower data).
  const src=await fetch(e.SUPABASE_URL+'/functions/v1/savings-settlement/source-status',{headers:{Authorization:'Bearer '+e.SUPABASE_SECRET_KEY,apikey:e.SUPABASE_SECRET_KEY},signal:AbortSignal.timeout(60000)});
  const sj=await src.json().catch(()=>({}));assert.equal(sj.status,'PASS','LOAN_SOURCE_UNAVAILABLE');
  const d=await data();assert.deepEqual(d,before.data,'DATA_CHANGED');
  proof('edge-verify',{status:'PASS',corsAllowOrigin:pre.headers.get('access-control-allow-origin'),anonymousStatus:anon.status,invalidBody:invalid.error,unknownPerson:unknown.error,
   loanSource:{status:sj.status,scannedRows:sj.scanned_rows,readOnly:sj.read_only},dataUnchanged:true,removals:0});
  return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query('begin;'+body(recoveryPath)+`delete from supabase_migrations.schema_migrations where version='${version}';commit;`,{write:true});
  const s=await state();for(const g of guards)assert.equal(s.guards[g].md5,baseline[g],'GUARD_NOT_RESTORED '+g);
  assert.deepEqual(Object.keys(s.added),['savings_removal_private.restore(uuid)'],'RECOVERY_LEFT_FUNCTIONS');
  proof('db-recovery',{status:'PASS',recoverySha256:sha(lf(fs.readFileSync(path.join(root,recoveryPath),'utf8'))),guardsRestored:true,restoreKeptForArchivedRemovals:true});
  return;
 }
 if(mode==='edge-rollback'){
  assert(process.argv.includes('--confirm-rollback'),'ROLLBACK_NEEDS_--confirm-rollback');
  if(await exists(slug))await (await management('/functions/'+slug,{method:'DELETE'})).text();
  assert.equal(await exists(slug),false,'EDGE_NOT_DELETED');proof('edge-rollback',{status:'PASS',deleted:slug});return;
 }
 throw Error('MODE: preflight | db-apply | db-verify | edge-deploy | edge-verify | db-recovery --confirm-recovery | edge-rollback --confirm-rollback');
}
main().catch(x=>{console.error('FAIL',String(x.message).split('\n')[0]);process.exitCode=1;});
