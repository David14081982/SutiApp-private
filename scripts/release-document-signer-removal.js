'use strict';
// H-DOCUMENT-SIGNER-REMOVAL-001 release (migration 20261208000200_document_signer_removal + Edge document-generation).
// Owner authorized each step on 2026-12-08. Nothing runs on its own; modes run in this order:
//   preflight     read only: function baselines, constraint, version free; data fingerprints; Edge source equals origin.
//   edge-compile  bundleOnly deploy of the local Edge sources (no version change).
//   db-apply      write: one transaction (migration + schema_migrations row); refuses on any drift; data untouched.
//   edge-deploy   write: deploys the two-line renderer change; reads the deployed sources back.
//   db-verify     read only: roster unchanged, REMOVE_SIGNER answers NOT_FOUND for an unknown id, anonymous denied.
//   edge-verify   synthetic previews only (no configuration is saved): zero signers and current signers both render.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery/20261208000200_document_signer_removal.sql.
//   edge-rollback write, needs --confirm-rollback: redeploys the Edge sources saved by preflight.
// Evidence keeps counts and hashes only. Edge backup and synthetic PDFs stay in ../signer-removal-private (not in git).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),cp=require('child_process');
const {query,body,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/document-signer-removal');
const privateDir=process.env.SIGNER_REMOVAL_PRIVATE||path.resolve(root,'../signer-removal-private');
const version='20261208000200',name='document_signer_removal',slug='document-generation';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),lf=s=>s.replace(/\r\n/g,'\n');
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const functions=['public.document_generation_command(text,jsonb)','public.document_layout_persist(text,jsonb)','document_private.resolve_configuration_without_layout(text,text,timestamptz)'];
const baseline={'public.document_generation_command(text,jsonb)':'e3ff41ba07a09e1079eb341535142e94','public.document_layout_persist(text,jsonb)':'ff800adc2362990f326a46818e0387ef','document_private.resolve_configuration_without_layout(text,text,timestamptz)':'b8f2c37c27a5f10bdaf02789a4893cb9'};
// Same definitions after the patch, as measured in the isolated PGlite replica (docs/qa/evidence/document-signer-removal/database.json).
const applied={'public.document_generation_command(text,jsonb)':'2732e3dd59c6676a7b15d7a51c3bd714','public.document_layout_persist(text,jsonb)':'a9e07b14c7535947604ec7ef771a8677','document_private.resolve_configuration_without_layout(text,text,timestamptz)':'a002a82f35327e4af7845fb356acc632'};
const strictCheck=`CHECK (((jsonb_typeof(signers) = 'array'::text) AND (jsonb_array_length(signers) > 0)))`,relaxedCheck=`CHECK ((jsonb_typeof(signers) = 'array'::text))`;
const edgeNames=['index.ts','renderer.mjs','layout.mjs','render-layout.mjs','layout-service.mjs'];
const localSources=()=>Object.fromEntries(edgeNames.map(n=>[n,lf(fs.readFileSync(path.join(root,'supabase/functions',slug,n),'utf8'))]));
const originSources=()=>Object.fromEntries(edgeNames.map(n=>[n,lf(cp.execFileSync('git',['show','origin/main:supabase/functions/'+slug+'/'+n],{cwd:root,encoding:'utf8',maxBuffer:64<<20}))]));
const fingerprint=t=>`(select jsonb_build_object('n',count(*),'md5',md5(coalesce(jsonb_agg(to_jsonb(x) order by x.id)::text,'[]'))) from document_private.${t} x)`;
const stateSql=`select jsonb_build_object(
 'captured_at',clock_timestamp(),
 'recorded',(select count(*) from supabase_migrations.schema_migrations where version='${version}'),
 'removals_table',to_regclass('document_private.signer_removals') is not null,
 'recovery_column',exists(select 1 from information_schema.columns where table_schema='document_private' and table_name='installation' and column_name='signer_removal_recovery'),
 'constraint',(select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid='document_private.configurations'::regclass and c.conname='configurations_signers_check'),
 'functions',(select jsonb_object_agg(f,jsonb_build_object('md5',md5(replace(pg_get_functiondef(p.oid),chr(13),'')),'oid',p.oid,'owner',p.proowner,'acl',p.proacl::text)) from unnest(array[${functions.map(lit).join(',')}]) f join pg_proc p on p.oid=f::regprocedure),
 'signers',${fingerprint('signers')},'configurations',${fingerprint('configurations')},'layouts',${fingerprint('layouts')},'layout_activations',${fingerprint('layout_activations')},
 'records',(select count(*) from document_private.records),'audit',(select count(*) from document_private.audit),
 'roster',(select count(distinct person_id) from document_private.signers),
 'scopes',(select coalesce(jsonb_agg(jsonb_build_object('program',program,'document_type',document_type,'signers',n) order by program,document_type),'[]') from (select distinct on (program,document_type) program,document_type,jsonb_array_length(signers) n from document_private.configurations order by program,document_type,created_at desc,id desc) c)
) state`;
const state=async()=>(await query(stateSql))[0].state;
const historical=at=>`(select jsonb_build_object('n',count(*),'md5',md5(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'))) from document_private.records r where r.created_at<=${lit(at)}::timestamptz)`;
// Every scope's effective signers at one fixed instant: identical before and after the migration while nobody is removed.
async function resolved(at){
 const result={};
 for(const s of (await state()).scopes){
  const key=s.program+'/'+s.document_type;
  try{const [r]=await query(`select md5(document_private.resolve_configuration_without_layout(${lit(s.program)},${lit(s.document_type)},${lit(at)}::timestamptz)::text) h`);result[key]=r.h;}
  catch(x){result[key]='ERROR:'+String(x.message).split(/[\s:]/)[0];}
 }
 return result;
}
const readJson=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json'),all=fs.existsSync(f)?readJson(f):{};all[key]={at:new Date().toISOString(),...data};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(key,JSON.stringify(all[key],null,1));}
const passed=key=>{const f=path.join(out,'release.json');assert(fs.existsSync(f)&&readJson(f)[key]?.status==='PASS','STEP_MISSING_'+key);return readJson(f)[key];};
async function management(route,init={}){const r=await fetch(api+route,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers},signal:AbortSignal.timeout(120000)});if(!r.ok){await r.body?.cancel();throw Error('MANAGEMENT_HTTP_'+r.status);}return r;}
function modules(buf){
 let p=0;const take=n=>{assert(n>=0&&p+n<=buf.length,'ESZIP_TRUNCATED');const b=buf.subarray(p,p+n);p+=n;return b;},u32=()=>take(4).readUInt32BE(),str=()=>take(u32()).toString();
 assert.equal(take(8).toString(),'ESZIP2.3','ESZIP_FORMAT');assert.equal(take(u32()).toString('hex'),'00000100','ESZIP_OPTIONS');
 const end=p+4+buf.readUInt32BE(p),entries=[];u32();
 while(p<end){const n=str(),kind=take(1)[0];if(kind===0)entries.push({name:n,offset:u32(),length:u32(),mapOffset:u32(),mapLength:u32(),kind:take(1)[0]});else if(kind===1)str();else throw Error('ESZIP_KIND');}
 assert.equal(p,end);assert.equal(u32(),0);const sources=take(u32()),maps=take(u32());assert.equal(p,buf.length);
 const all=Object.fromEntries(entries.map(x=>[x.name,x.mapLength?JSON.parse(maps.subarray(x.mapOffset,x.mapOffset+x.mapLength).toString()).sourcesContent?.[0]||sources.subarray(x.offset,x.offset+x.length).toString():sources.subarray(x.offset,x.offset+x.length).toString()]));
 return Object.fromEntries(edgeNames.map(n=>{const k=Object.keys(all).find(k=>k==='source/'+n||k===slug+'/'+n||k.endsWith('/'+slug+'/'+n));assert(k,'MODULE_MISSING_'+n);return [n,lf(all[k])];}));
}
const deployed=async()=>modules(Buffer.from(await(await management('/functions/'+slug+'/body')).arrayBuffer()));
const metadata=async()=>(await management('/functions/'+slug)).json();
async function deploy(sources,verifyJwt,bundleOnly){
 const form=new FormData();form.append('metadata',JSON.stringify({name:slug,entrypoint_path:'index.ts',verify_jwt:verifyJwt}));
 for(const [file,source] of Object.entries(sources))form.append('file',new Blob([source],{type:file.endsWith('.ts')?'application/typescript':'application/javascript'}),file);
 return (await management('/functions/deploy?slug='+slug+(bundleOnly?'&bundleOnly=true':''),{method:'POST',body:form})).json();
}
async function login(){const r=await fetch(e.SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:e.H005_TEST_EMAIL,password:e.H005_TEST_PASSWORD}),signal:AbortSignal.timeout(30000)});assert(r.ok,'CONTROLLED_LOGIN_FAILED');const s=await r.json();return {apikey:e.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'};}
async function command(headers,action,data){const r=await fetch(e.SUPABASE_URL+'/rest/v1/rpc/document_generation_command',{method:'POST',headers,body:JSON.stringify({p_action:action,p_data:data}),signal:AbortSignal.timeout(30000)});const j=await r.json().catch(()=>({}));return {status:r.status,body:j};}
async function edge(headers,payload){const r=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});const buf=Buffer.from(await r.arrayBuffer());return {status:r.status,buf};}
function testGate(){
 const db=readJson(path.join(out,'database.json')),browser=readJson(path.join(out,'browser.json'));
 assert.equal(db.status,'PASS');assert.equal(browser.status,'PASS');
 for(const [file,hash] of Object.entries(db.sourceHashes))assert.equal(sha(fs.readFileSync(path.join(root,file))),hash,'TESTED_SOURCE_CHANGED_'+file);
 assert.equal(sha(fs.readFileSync(path.join(root,'app/screens-admin-document-generation.jsx'))),browser.sourceHashes['app/screens-admin-document-generation.jsx'],'BROWSER_SOURCE_CHANGED');
}
function sameData(a,b,label){for(const k of ['signers','configurations','layouts','layout_activations'])assert.deepEqual(a[k],b[k],label+'_'+k.toUpperCase()+'_CHANGED');}
async function main(){
 const mode=process.argv[2];fs.mkdirSync(privateDir,{recursive:true});
 if(mode==='preflight'){
  testGate();
  const s=await state();
  assert.equal(+s.recorded,0,'MIGRATION_VERSION_TAKEN');assert.equal(s.removals_table,false,'ALREADY_INSTALLED');assert.equal(s.recovery_column,false,'ALREADY_INSTALLED');
  assert.equal(s.constraint,strictCheck,'CONSTRAINT_DRIFT');
  for(const f of functions)assert.equal(s.functions[f]?.md5,baseline[f],'FUNCTION_BASELINE_DRIFT '+f);
  assert(s.scopes.every(x=>x.signers>0),'EMPTY_CONFIGURATION_ALREADY_EXISTS');
  const at=s.captured_at,resolvedBefore=await resolved(at);
  const meta=await metadata(),raw=Buffer.from(await(await management('/functions/'+slug+'/body')).arrayBuffer()),live=modules(raw),origin=originSources(),local=localSources();
  assert.deepEqual(live,origin,'DEPLOYED_EDGE_DIFFERS_FROM_ORIGIN_MAIN');
  const changed=edgeNames.filter(n=>local[n]!==origin[n]);assert.deepEqual(changed,['renderer.mjs','render-layout.mjs'],'UNEXPECTED_EDGE_CHANGES');
  fs.writeFileSync(path.join(privateDir,'edge-body-before.bin'),raw);fs.writeFileSync(path.join(privateDir,'edge-metadata-before.json'),JSON.stringify(meta,null,2));
  fs.writeFileSync(path.join(privateDir,'before.json'),JSON.stringify({state:s,resolved:resolvedBefore},null,2));
  proof('preflight',{status:'PASS',migrationSha256:sha(fs.readFileSync(path.join(root,migrationPath))),recoverySha256:sha(fs.readFileSync(path.join(root,recoveryPath))),
   functionBaselinesMatch:true,functions:Object.fromEntries(functions.map(f=>[f,{md5:s.functions[f].md5,acl:s.functions[f].acl}])),constraint:'strict (>0 signers)',
   scopes:s.scopes.length,scopeSignerCounts:s.scopes.map(x=>x.signers),roster:s.roster,signers:s.signers,configurations:s.configurations,records:s.records,
   resolvedScopes:Object.keys(resolvedBefore).length,resolveErrors:Object.values(resolvedBefore).filter(v=>v.startsWith('ERROR')).length,
   edge:{version:meta.version,verifyJwt:meta.verify_jwt,deployedEqualsOriginMain:true,changedFiles:changed,backupBytes:raw.length}});
  return;
 }
 if(mode==='edge-compile'){
  passed('preflight');const meta=readJson(path.join(privateDir,'edge-metadata-before.json'));
  await deploy(localSources(),meta.verify_jwt,true);const after=await metadata();assert.equal(after.version,meta.version,'COMPILE_CHANGED_VERSION');
  proof('edge-compile',{status:'PASS',fingerprint:sha(JSON.stringify(localSources())),liveVersionUnchanged:after.version});return;
 }
 if(mode==='db-apply'){
  testGate();passed('preflight');passed('edge-compile');
  const before=readJson(path.join(privateDir,'before.json')),s=await state();
  assert.equal(+s.recorded,0,'MIGRATION_VERSION_TAKEN');for(const f of functions)assert.equal(s.functions[f].md5,baseline[f],'FUNCTION_BASELINE_DRIFT '+f);
  const sql=body(migrationPath);assert(!sql.includes('$sigrem$'));
  const rows=await query(`begin;
   select ${fingerprint('signers')} b_signers,${fingerprint('configurations')} b_configurations,${fingerprint('layouts')} b_layouts,${fingerprint('layout_activations')} b_activations,${fingerprint('records')} b_records;
   ${sql}
   do $guard$ declare f text; expected jsonb:=${lit(JSON.stringify(applied))}::jsonb; begin
    foreach f in array array[${functions.map(lit).join(',')}] loop
     if md5(replace(pg_get_functiondef(f::regprocedure),chr(13),''))<>expected->>f then raise exception 'DOCUMENT_SIGNER_REMOVAL_APPLIED_HASH_MISMATCH: %',f;end if;
    end loop;
    if (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid='document_private.configurations'::regclass and c.conname='configurations_signers_check')<>${lit(relaxedCheck)} then raise exception 'DOCUMENT_SIGNER_REMOVAL_CONSTRAINT_NOT_RELAXED';end if;
    if has_table_privilege('authenticated','document_private.signer_removals','SELECT') or has_table_privilege('anon','document_private.signer_removals','SELECT') then raise exception 'DOCUMENT_SIGNER_REMOVAL_TABLE_EXPOSED';end if;
   end $guard$;
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$sigrem$${sql}$sigrem$]);
   select ${fingerprint('signers')} a_signers,${fingerprint('configurations')} a_configurations,${fingerprint('layouts')} a_layouts,${fingerprint('layout_activations')} a_activations,${fingerprint('records')} a_records,(select count(*) from document_private.signer_removals)::int a_removals;
   commit;`,{write:true});
  const b=rows.find(r=>r.b_signers),a=rows.find(r=>r.a_signers);
  for(const k of ['signers','configurations','layouts','activations','records'])assert.deepEqual(a['a_'+k],b['b_'+k],'DATA_CHANGED_'+k);
  assert.equal(a.a_removals,0);
  const s2=await state();assert.equal(+s2.recorded,1);assert.equal(s2.constraint,relaxedCheck);
  for(const f of functions){assert.equal(s2.functions[f].md5,applied[f]);assert.equal(s2.functions[f].oid,s.functions[f].oid,'OID_CHANGED');assert.equal(s2.functions[f].owner,s.functions[f].owner,'OWNER_CHANGED');assert.equal(s2.functions[f].acl,s.functions[f].acl,'ACL_CHANGED');}
  const resolvedAfter=await resolved(before.state.captured_at);assert.deepEqual(resolvedAfter,before.resolved,'EFFECTIVE_SIGNERS_CHANGED');
  proof('db-apply',{status:'PASS',migrationSha256:sha(fs.readFileSync(path.join(root,migrationPath))),dataUnchangedInTransaction:true,signers:a.a_signers,configurations:a.a_configurations,
   appliedHashesMatchTestedReplica:true,oidOwnerAclPreserved:true,constraint:'relaxed (array, any length)',effectiveSignersIdenticalForEveryScope:Object.keys(resolvedAfter).length,removals:0});
  return;
 }
 if(mode==='edge-deploy'){
  testGate();passed('db-apply');const meta=readJson(path.join(privateDir,'edge-metadata-before.json')),compiled=passed('edge-compile'),sources=localSources();
  assert.equal(sha(JSON.stringify(sources)),compiled.fingerprint,'SOURCE_CHANGED_AFTER_COMPILE');
  const current=await metadata();assert.equal(current.version,meta.version,'EDGE_VERSION_DRIFT');assert.deepEqual(await deployed(),modules(fs.readFileSync(path.join(privateDir,'edge-body-before.bin'))),'EDGE_SOURCE_DRIFT');
  await deploy(sources,meta.verify_jwt,false);
  const after=await metadata();assert.equal(after.verify_jwt,meta.verify_jwt);assert.equal(after.status,'ACTIVE');assert(after.version>meta.version,'EDGE_VERSION_NOT_ADVANCED');
  assert.deepEqual(await deployed(),sources,'EDGE_READBACK_MISMATCH');
  proof('edge-deploy',{status:'PASS',previousVersion:meta.version,version:after.version,verifyJwt:after.verify_jwt,changedFiles:['renderer.mjs','render-layout.mjs'],readbackVerified:true,secretChanges:0});return;
 }
 if(mode==='db-verify'){
  passed('db-apply');const before=readJson(path.join(privateDir,'before.json')),s=await state();
  assert.equal(+s.recorded,1);assert.equal(s.removals_table,true);assert.equal(s.constraint,relaxedCheck);
  const headers=await login(),dash=await command(headers,'DASHBOARD',{});assert.equal(dash.status,200,'DASHBOARD_HTTP_'+dash.status);
  const [{removed}]=await query('select count(*)::int removed from document_private.signer_removals');
  assert.equal(dash.body.signers.length,s.roster-removed,'ROSTER_MISMATCH');
  const unknown=await command(headers,'REMOVE_SIGNER',{id:crypto.randomUUID()});assert.notEqual(unknown.status,200);assert.match(String(unknown.body.message),/DOCUMENT_SIGNER_NOT_FOUND/,'UNKNOWN_SIGNER_NOT_REFUSED');
  const anon=await command({apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},'REMOVE_SIGNER',{id:crypto.randomUUID()});assert.notEqual(anon.status,200,'ANONYMOUS_NOT_DENIED');
  const after=await state();sameData(after,s,'VERIFY');
  const hist=(await query(`select ${historical(before.state.captured_at)} h`))[0].h;assert.equal(hist.n,before.state.records,'HISTORICAL_RECORDS_CHANGED');
  proof('db-verify',{status:'PASS',dashboardSigners:dash.body.signers.length,roster:s.roster,removals:removed,unknownSigner:'DOCUMENT_SIGNER_NOT_FOUND',anonymousStatus:anon.status,historicalRecordsUnchanged:hist.n,writes:0});return;
 }
 if(mode==='edge-verify'){
  passed('edge-deploy');const s0=await state(),headers=await login();
  const anon=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({action:'LAYOUT_CONFIGURE_PREVIEW'}),signal:AbortSignal.timeout(30000)});await anon.body?.cancel();assert.equal(anon.status,401,'ANONYMOUS_EDGE_NOT_DENIED');
  const scopes=await query(`select c.id configuration_id,c.program,c.document_type,c.signers,c.valid_from::text valid_from,c.valid_until::text valid_until,a.id assignment_id,l.template_id
   from (select distinct on (program,document_type) * from document_private.configurations order by program,document_type,created_at desc,id desc) c
   join lateral (select * from document_private.layout_activations a where a.program=c.program and a.document_type=c.document_type and a.fund_key='' order by a.created_at desc,a.id desc limit 1) a on true
   join document_private.layouts l on l.id=a.layout_id where a.layout_id is not null order by (c.program ilike '%farm%' or c.program ilike '%pharm%') desc,c.program,c.document_type`);
  assert(scopes.length,'NO_ASSIGNED_SCOPE');const t=scopes[0],results={};
  for(const [label,signers] of [['zero',[]],['current',t.signers]]){
   const r=await edge(headers,{action:'LAYOUT_CONFIGURE_PREVIEW',program:t.program,document_type:t.document_type,fund_key:'',expected_configuration_id:t.configuration_id,expected_assignment_id:t.assignment_id,template_id:t.template_id,signers,valid_from:t.valid_from,valid_until:t.valid_until});
   const err=r.status===200?null:(()=>{try{return JSON.parse(r.buf.toString()).error;}catch(_){return 'HTTP_'+r.status;}})();
   assert.equal(r.status,200,'PREVIEW_'+label+'_FAILED '+err);assert.equal(r.buf.subarray(0,5).toString(),'%PDF-','PREVIEW_'+label+'_NOT_PDF');
   fs.writeFileSync(path.join(privateDir,'preview-'+label+'-signers.pdf'),r.buf);results[label]={bytes:r.buf.length,signers:signers.length};
  }
  const s1=await state();sameData(s1,s0,'PREVIEW');
  proof('edge-verify',{status:'PASS',scope:t.program+'/'+t.document_type,syntheticPreviews:results,anonymousStatus:anon.status,configurationsSaved:0,auditRowsDuringPreview:s1.audit-s0.audit});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query('begin;'+body(recoveryPath)+`delete from supabase_migrations.schema_migrations where version='${version}';commit;`,{write:true});
  const s=await state();assert.equal(s.removals_table,false);assert.equal(s.constraint,strictCheck);for(const f of functions)assert.equal(s.functions[f].md5,baseline[f]);
  proof('db-recovery',{status:'PASS',recoverySha256:sha(fs.readFileSync(path.join(root,recoveryPath))),functionsRestored:true,constraint:'strict'});return;
 }
 if(mode==='edge-rollback'){
  assert(process.argv.includes('--confirm-rollback'),'ROLLBACK_NEEDS_--confirm-rollback');
  const meta=readJson(path.join(privateDir,'edge-metadata-before.json')),sources=modules(fs.readFileSync(path.join(privateDir,'edge-body-before.bin')));
  await deploy(sources,meta.verify_jwt,false);assert.deepEqual(await deployed(),sources,'EDGE_ROLLBACK_READBACK');
  proof('edge-rollback',{status:'PASS',restoredSourcesOf:meta.version,version:(await metadata()).version});return;
 }
 throw Error('MODE: preflight | edge-compile | db-apply | edge-deploy | db-verify | edge-verify | db-recovery --confirm-recovery | edge-rollback --confirm-rollback');
}
main().catch(x=>{console.error('FAIL',String(x.message).split('\n')[0]);process.exitCode=1;});
