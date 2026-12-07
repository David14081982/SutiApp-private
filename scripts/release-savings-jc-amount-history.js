'use strict';
// Additive report release. No financial DML. PII artifacts remain in an ignored/private directory.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
const {query,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),version='20261203000100',name='savings_jc_amount_history',slug='savings-jc-report';
const out=path.join(root,'docs/qa/evidence/savings-jc-amount-history');
const privateDir=process.env.JC_PRIVATE_OUTPUT||path.resolve(root,'../jc-amount-history-private');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const migration=read('supabase/migrations/'+version+'_'+name+'.sql'),edge=read('supabase/functions/'+slug+'/index.ts');
const e=env(),ref=new URL(e.SUPABASE_URL).hostname.split('.')[0],api='https://api.supabase.com/v1/projects/'+ref;
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json'),all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};all[key]={at:new Date().toISOString(),...data};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(key,JSON.stringify(all[key]));}
const tables=['savings_participants','savings_enrollments','savings_contribution_plans','savings_requests','savings_review_records','savings_balance_certifications','savings_audit_events','savings_transactions'];
const fingerprint=tables.map(t=>`select '${t}' relation,count(*)::int n,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) hash from public.${t} t`).join(' union all ');
const functions=`select oid::text,proname,md5(pg_get_functiondef(oid)) hash,proacl::text acl,proowner::text owner from pg_proc where pronamespace='public'::regnamespace and proname like '%savings%' and proname<>'get_admin_savings_jc_amount_report' order by oid`;
async function claims(){const r=await query(`select id from auth.users where lower(email)=lower('${e.H005_TEST_EMAIL.replace(/'/g,"''")}')`);assert.equal(r.length,1);return `set local request.jwt.claims='{"sub":"${r[0].id}","role":"authenticated"}';set local request.jwt.claim.sub='${r[0].id}';`;}
async function management(url,init={}){const r=await fetch(api+url,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers}});assert(r.ok,'MANAGEMENT_HTTP_'+r.status);return r.json();}
function form(){const f=new FormData();f.append('metadata',JSON.stringify({name:slug,slug,entrypoint_path:'index.ts',verify_jwt:true}));f.append('file',new Blob([edge],{type:'application/typescript'}),'index.ts');return f;}
async function main(){
 const mode=process.argv[2];fs.mkdirSync(privateDir,{recursive:true});
 if(mode==='preview'){
  const ctes=migration.match(/ with accepted[\s\S]*? into history from covered;/)[0]
   .replace('with accepted','with base as materialized (select public.get_admin_savings_jc_report() r), accepted')
   .replaceAll('result->','(select r from base)->').replace('into history from covered;','as history from covered;');
  const result=await query('begin isolation level repeatable read;'+await claims()+'select public.get_admin_savings_jc_report() report;'+ctes+'rollback;');
  const report=result.find(x=>x.report).report,history=result.find(x=>x.history).history;
  assert.equal(history.invalid,false);assert.equal(history.duplicate,false);
  const data={...report,amount_history:history.rows};fs.writeFileSync(path.join(privateDir,'preview.json'),JSON.stringify(data));
  const {builder}=require('./test-savings-jc-amount-history');
  fs.writeFileSync(path.join(privateDir,'Reporte_JC_con_Monto_a_Ahorrar.xlsx'),Buffer.from(await builder(edge)(data).wb.xlsx.writeBuffer()));
  const stats={rows:history.rows.length,folios:new Set(history.rows.map(r=>r.folio)).size,people:report.people.length,
   historical:history.rows.filter(r=>r.id.startsWith('historical:')).length,plans:history.rows.filter(r=>r.id.startsWith('plan:')).length,
   missing:history.rows.filter(r=>r.id.startsWith('missing:')).length,nullDates:history.rows.filter(r=>r.fecha===null).length,nullNewAmount:history.rows.filter(r=>r.nuevo===null).length};
  proof(mode,{status:'PASS',...stats,financialWrites:0,previewSha256:sha(JSON.stringify(data))});return;
 }
 if(mode==='edge-compile'||mode==='edge-deploy'){
  if(mode==='edge-deploy'){
   const installed=await query(`select prosrc from pg_proc where oid=to_regprocedure('get_admin_savings_jc_amount_report()')`);assert.equal(installed.length,1);assert.equal(installed[0].prosrc.trim(),migration.match(/as \$\$([\s\S]*?)\$\$;/)[1].trim());
   const backup=await fetch(api+'/functions/'+slug+'/body',{headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN}});assert(backup.ok,'EDGE_BACKUP_FAILED');
   fs.writeFileSync(path.join(privateDir,'edge-before-deploy.bundle'),Buffer.from(await backup.arrayBuffer()));
  }
  const r=await management('/functions/deploy?slug='+slug+(mode==='edge-compile'?'&bundleOnly=true':''),{method:'POST',body:form()});
  if(mode==='edge-deploy'){assert.equal(r.status,'ACTIVE');assert.equal(r.verify_jwt,true);}
  proof(mode,{status:'PASS',sourceSha256:sha(edge),...(mode==='edge-deploy'?{version:r.version,verifyJwt:r.verify_jwt}:{})});return;
 }
 if(mode==='db-apply'){
  const body=migration.replace(/^\s*begin;/i,'').replace(/commit;\s*$/i,'');
  assert.equal((await query(`select 1 from supabase_migrations.schema_migrations where version='${version}'`)).length,0,'MIGRATION_VERSION_TAKEN');
  assert.equal((await query(`select 1 from pg_proc where oid=to_regprocedure('get_admin_savings_jc_amount_report()')`)).length,0,'RPC_EXISTS');
  const prior=await query(functions);fs.writeFileSync(path.join(privateDir,'functions-before.json'),JSON.stringify(prior));
  // Fingerprints and unchanged-function comparison share the installation transaction snapshot.
  const rows=await query(`begin isolation level repeatable read;
   select jsonb_agg(v) before_tables from (${fingerprint}) v;
   select jsonb_agg(v) before_functions from (${functions}) v;
   ${body}
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jchmigration$${body}$jchmigration$]);
   do $verify$ begin
    if not has_function_privilege('authenticated','public.get_admin_savings_jc_amount_report()','EXECUTE')
     or has_function_privilege('anon','public.get_admin_savings_jc_amount_report()','EXECUTE')
     or has_function_privilege('service_role','public.get_admin_savings_jc_amount_report()','EXECUTE') then raise exception 'INVALID_GRANTS';end if;
   end $verify$;
   select jsonb_agg(v) after_tables from (${fingerprint}) v;
   select jsonb_agg(v) after_functions from (${functions}) v;
   commit;`,{write:true});
  assert.deepEqual(rows.find(r=>r.before_tables).before_tables,rows.find(r=>r.after_tables).after_tables);
  assert.deepEqual(rows.find(r=>r.before_functions).before_functions,rows.find(r=>r.after_functions).after_functions);
  proof(mode,{status:'PASS',migrationSha256:sha(migration),unchangedTables:rows.find(r=>r.before_tables).before_tables,unchangedFunctions:prior.length});return;
 }
 if(mode==='db-verify'){
  const rows=await query('begin isolation level repeatable read;'+await claims()+`select public.get_admin_savings_jc_report() original,public.get_admin_savings_jc_amount_report() expanded;rollback;`);
  const {original,expanded}=rows.find(r=>r.original);assert.deepEqual(Object.fromEntries(Object.entries(expanded).filter(([k])=>k!=='amount_history')),original);
  const f=(await query(`select prosrc,prosecdef,provolatile,proacl::text acl from pg_proc where oid=to_regprocedure('get_admin_savings_jc_amount_report()')`))[0];assert.equal(f.prosrc.trim(),migration.match(/as \$\$([\s\S]*?)\$\$;/)[1].trim());assert.equal(f.prosecdef,true);assert.equal(f.provolatile,'s');assert.equal(f.acl,'{postgres=X/postgres,authenticated=X/postgres}');
  await assert.rejects(()=>query('select public.get_admin_savings_jc_amount_report()'),/SAVINGS_REPORT_DENIED/);
  fs.writeFileSync(path.join(privateDir,'live.json'),JSON.stringify(expanded));
  proof(mode,{status:'PASS',oldPayloadIdentical:true,historyRows:expanded.amount_history.length,anonymousDenied:true,acl:f.acl});return;
 }
 throw Error('MODE_INVALID');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
