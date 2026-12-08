'use strict';
// H-DOCUMENT-SIGNER-REMOVAL-001. Isolated PostgreSQL (PGlite) and PDF contract tests.
// No network, live identities or production writes; every person and asset is synthetic.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..'),uid='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
// SQL dollar-quoted baseline fragments must use PostgreSQL's normalized LF source.
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
function dependency(variable,relative){
 if(process.env[variable])return require(path.join(process.env[variable],relative));
 for(let folder=root;;folder=path.dirname(folder)){
  const candidate=path.join(folder,relative);if(fs.existsSync(candidate))return require(candidate);
  if(path.dirname(folder)===folder)throw Error('Set '+variable+' to the dependency root. Missing '+relative);
 }
}
const {PGlite}=dependency('SUTIAPP_TEST_ROOT','.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite');
const PDFLib=process.env.SUTIAPP_DOCUMENT_DEPS?require(path.join(process.env.SUTIAPP_DOCUMENT_DEPS,'node_modules/pdf-lib')):dependency('SUTIAPP_TEST_ROOT','.tmp/document-employee-category/node_modules/pdf-lib');
const migration='20261208000200_document_signer_removal.sql',checks=[],evidence=path.join(root,'docs/qa/evidence/document-signer-removal/database.json');
const hash=value=>crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
async function test(name,fn){await fn();checks.push(name);console.log('PASS '+name);}
async function main(){
 const renderer=await import(pathToFileURL(path.join(root,'supabase/functions/document-generation/renderer.mjs')));
 const layouts=await import(pathToFileURL(path.join(root,'supabase/functions/document-generation/layout.mjs')));
 const {handleLayout}=await import(pathToFileURL(path.join(root,'supabase/functions/document-generation/layout-service.mjs')));
 const db=new PGlite(),q=async(sql,args=[])=>(await db.query(sql,args)).rows,scalar=async(sql,args=[])=>(await q(sql,args))[0]?.v;
 const rpc=(name,action,data={})=>scalar('select public.'+name+'($1,$2::jsonb) v',[action,JSON.stringify(data)]);
 const permissions=['config.read','templates.write','signers.write','signatures.write','signatures.read','config.write','read','retry'].map(p=>'document_generation.'+p).concat(['program_requests.read','savings.read']);
 let principal=uid,granted=permissions;
 const asUser=async(fn)=>{await db.exec('reset role');await q("select set_config('test.uid',$1,false),set_config('test.permissions',$2,false)",[principal,JSON.stringify(granted)]);await db.exec('set role authenticated');try{return await fn();}finally{await db.exec('reset role');}};
 const call=(a,d)=>asUser(()=>rpc('document_generation_command',a,d));
 const contextCall=(a,d)=>asUser(()=>rpc('document_layout_context',a,d));
 const persist=async(a,d)=>{await db.exec('set role service_role');try{return await rpc('document_layout_persist',a,d);}finally{await db.exec('reset role');}};
 const worker=(a,d)=>rpc('document_generation_worker',a,d);
 const resolve=scope=>scalar('select document_private.resolve_scoped_layout($1,$2,clock_timestamp(),$3::jsonb) v',[scope.program,scope.document_type,'{}']);
 const latestConfig=async scope=>(await q('select * from document_private.configurations where program=$1 and document_type=$2 order by created_at desc,id desc limit 1',[scope.program,scope.document_type]))[0];
 const exact=async scope=>(await q("select * from document_private.layout_activations where program=$1 and document_type=$2 and fund_key='' order by created_at desc,id desc limit 1",[scope.program,scope.document_type]))[0];
 const state=()=>q("select 'configurations' domain,to_jsonb(c) value from document_private.configurations c union all select 'layouts',to_jsonb(l) from document_private.layouts l union all select 'activations',to_jsonb(a) from document_private.layout_activations a union all select 'records',to_jsonb(r) from document_private.records r union all select 'signers',to_jsonb(s) from document_private.signers s union all select 'assets',to_jsonb(a) from document_private.assets a union all select 'audit',to_jsonb(a) from document_private.audit a order by domain,value");
 const signatures=['public.document_generation_command(text,jsonb)','public.document_layout_persist(text,jsonb)','document_private.resolve_configuration_without_layout(text,text,timestamptz)'];
 const functionState=()=>q("select p.oid::int oid,p.proowner::int owner,p.proacl::text acl,md5(replace(pg_get_functiondef(p.oid),chr(13),'')) md5 from pg_proc p where p.oid = any($1::regprocedure[]) order by p.oid",[signatures]);
 const schemaState=()=>q("select (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid='document_private.configurations'::regclass and c.conname='configurations_signers_check') constraint_def,to_regclass('document_private.signer_removals')::text removal_table,exists(select 1 from information_schema.columns where table_schema='document_private' and table_name='installation' and column_name='signer_removal_recovery') recovery_column");
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create schema cron;create schema admin_support_private;
 create function admin_support_private.module_visible(uuid,text) returns boolean language sql as $$select exists(select 1 from (values ('requests','program_requests.read',array[]::text[])) modules(key,permission,section_keys) where key=$2)$$;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function public.has_admin_permission(p text) returns boolean language sql stable as $$select coalesce(current_setting('test.permissions',true),'[]')::jsonb ? p$$;
 create function public.admin_request_module_boundary(uuid) returns boolean language sql stable as $$select coalesce(current_setting('test.module_denied',true),'false')<>'true'$$;
 create function public.admin_module_boundary(text[]) returns boolean language sql stable as $$select coalesce(current_setting('test.module_denied',true),'false')<>'true'$$;
 create function public.get_effective_affiliate_id() returns uuid language sql stable as $$select auth.uid()$$;
 create table admin_assignments(permissions text[],constraint admin_assignments_permissions_check check(permissions<@array['authorization.read'::text]));
 create table admin_roles(id uuid primary key,code text);insert into admin_roles values('${uid}','principal_admin');create table admin_role_permissions(role_id uuid,permission text);
 create table admin_section_definitions(section_key text primary key,display_name text,data_boundary text,allowed_actions text[],enforcement_status text,module_key text unique,module_read_permissions text[],module_write_permissions text[],module_sections text[],module_total_only boolean,module_order integer);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
 create table storage.objects(id uuid,bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert,update,delete on storage.objects to authenticated;
 create table cron.job(jobid bigint,jobname text);create function cron.schedule(text,text,text) returns bigint language sql as $$insert into cron.job values(1,$1) returning jobid$$;create function cron.unschedule(bigint) returns boolean language sql as $$delete from cron.job where jobid=$1 returning true$$;
 create table affiliates(id uuid primary key,numero_control text,full_name text,financial_union_code text,financial_employee_category_code text,unit_raw text);
 insert into affiliates values('${uid}','00001','Persona sintética','TEST','TEST','Unidad de ejemplo'),('${other}','00002','Otra persona','TEST','TEST',null);
 create table program_catalog_items(program_key text);insert into program_catalog_items values('auto');
 create table program_requests(id uuid primary key,affiliate_id uuid,folio text,program_id text,membership_offering_id uuid,financial_approval_snapshot jsonb,financial_submission_snapshot jsonb,financial_profile_snapshot jsonb,terms_version_id uuid,terms_accepted boolean);
 create table program_request_admin_events(id uuid primary key,request_id uuid,actor_auth_user_id uuid,to_status text,from_status text,created_at timestamptz default now());
 create table loan_request_deposit_snapshots(request_id uuid,bank_name text,card_number text,clabe text,account_holder text);
 create table savings_audit_events(id bigint generated always as identity primary key,resource text,action text,after_data jsonb,usuario_contexto_affiliate_id uuid,actor_real_auth_user_id uuid,reason text);
 create table savings_requests(id uuid primary key,participant_id uuid);create table savings_participants(id uuid,affiliate_id uuid);
 create table savings_contribution_plans(enrollment_id uuid,source_request_id uuid,process_snapshot text,amount numeric,effective_from date,effective_to date);
 grant usage on schema public,auth,storage to anon,authenticated,service_role;
 alter table affiliates add column rfc_raw text,add column curp_raw text,add column phone_raw text,add column historical_email_raw text,add column address_raw text,add column city_raw text,add column employment_position_raw text,add column employment_area_raw text,add column employment_level_raw text,add column occupation_raw text,add column subdirectorate_raw text,add column employment_entry_date_raw text,add column institute_entry_date_raw text,add column union_position_raw text,add column union_enrollment_date_raw text;
 create table segmentation_catalog_entries(catalog_type text,code text,label text,enabled boolean);
 create table financial_funds(program_id text,name text,enabled boolean,publication_status text);
 insert into financial_funds values('prestamo','Fondo A',true,'PUBLISHED'),('prestamo','Fondo B',true,'PUBLISHED');`);
 for(const file of ['20260928000100_document_generation_core.sql','20260928000200_document_signer_assignment_order.sql','20260928000300_document_layout_designer.sql','20260928000400_document_layout_refinement.sql','20260928000500_document_deposit_authorization.sql'])await db.exec(read('supabase/migrations/'+file));
 const normalize=read('supabase/migrations/20260826000100_authenticated_loan_snapshot_quote_rpc.sql'),begin=normalize.indexOf('create function public.normalize_suti_financial_key(');assert(begin>=0);await db.exec(normalize.slice(begin,normalize.indexOf('$$;',begin)+3));
 await db.exec(read('supabase/migrations/20260929000200_document_layout_scopes.sql'));
 await db.exec(read('supabase/migrations/20261007000200_document_assignment_consistency.sql'));

 // Synthetic roster: Gamma is the only signer of Farmacia (the owner's reported case).
 const assetBytes=new Map(),templatePdf=await PDFLib.PDFDocument.create();templatePdf.addPage([612,792]);
 const templateBytes=await templatePdf.save(),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9p8AAAAASUVORK5CYII=','base64');
 const asset=async kind=>{const bytes=kind==='TEMPLATE'?templateBytes:png,p='assets/'+crypto.randomUUID()+'.'+(kind==='TEMPLATE'?'pdf':'png');assetBytes.set(p,bytes);return worker('REGISTER_ASSET',{kind,mime:kind==='TEMPLATE'?'application/pdf':'image/png',path:p,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),size:bytes.length,dimensions:{width:kind==='TEMPLATE'?612:1,height:kind==='TEMPLATE'?792:1},actor:uid});};
 const loadAsset=async a=>{assert(assetBytes.has(a.path),'Renderer requested an unknown synthetic asset');return assetBytes.get(a.path);};
 const templateAsset=await asset('TEMPLATE'),template=await call('SAVE_TEMPLATE',{asset_id:templateAsset.id,name:'Membrete sintético',margins:{top:24,bottom:20,left:20,right:20},valid_from:'2020-01-01'});
 const signer=async(name,title,previous)=>call('SAVE_SIGNER',{previous_id:previous?.id,asset_id:previous?.asset_id||(await asset('SIGNATURE')).id,full_name:name,title,valid_from:'2020-01-01',enabled:true});
 const alpha=await signer('Alfa Sintética','Presidencia sintética'),beta=await signer('Beta Sintética','Tesorería sintética'),gamma=await signer('Gamma Sintética','Secretaría sintética');
 for(const s of [alpha,beta,gamma])s.asset_id=(await q('select asset_id from document_private.signers where id=$1',[s.id]))[0].asset_id;
 const membership={program:'membership',document_type:'MEMBERSHIP_APPROVAL'},auto={program:'auto',document_type:'PROGRAM_FINANCING_APPROVAL'},farma={program:'farma',document_type:'PROGRAM_FINANCING_APPROVAL'},caja={program:'caja',document_type:'SAVINGS_WITHDRAWAL_APPROVAL'};
 const roster=[[membership,[{version_id:alpha.id,role:'Autoriza'},{version_id:gamma.id,role:'Testigo'},{version_id:beta.id,role:'Visto bueno'}]],[auto,[{version_id:gamma.id,role:'Responsable del programa'},{version_id:alpha.id,role:'Autoriza'}]],[farma,[{version_id:gamma.id,role:'Autoriza'}]],[caja,[{version_id:alpha.id,role:'Autoriza'},{version_id:beta.id,role:'Testigo'}]]];
 for(const [scope,signers] of roster){
  await call('SAVE_CONFIGURATION',{...scope,template_id:template.id,follow_active:false,valid_from:'2020-01-01',signers});
  const current=await call('PREVIEW_CONFIG',{...scope,template_id:template.id,signers});
  const layout=await persist('SAVE',{...scope,fund_key:'',id:crypto.randomUUID(),actor:uid,context_affiliate:uid,name:'Diseño sintético',template_id:template.id,definition:layouts.initialLayout(scope.document_type,current.template)});
  await persist('ACTIVATE',{...scope,fund_key:'',id:crypto.randomUUID(),actor:uid,context_affiliate:uid,layout_id:layout.id,assignments:[{program:scope.program,fund_key:'',expected_id:null}]});
 }
 // An issued PDF (READY) that names Gamma: it must stay exactly as issued.
 const issuedResolved=await resolve(membership),issuedId=crypto.randomUUID(),issuedOp=crypto.randomUUID(),issuedSnapshot=renderer.syntheticSnapshot('MEMBERSHIP_APPROVAL','membership',issuedResolved);
 issuedSnapshot.signers=issuedResolved.signers;issuedSnapshot.event_id=crypto.randomUUID();issuedSnapshot.operation.id=issuedOp;
 await q('insert into program_requests(id,affiliate_id,folio,program_id) values($1,$2,$3,$4)',[issuedOp,uid,'SYNTHETIC-ISSUED','membership']);
 const issuedSource=structuredClone(issuedSnapshot);for(const k of ['signers','template','layout','layout_assignment','configuration_id'])delete issuedSource[k];
 await q("insert into document_private.records(id,domain,operation_id,final_event_id,document_type,affiliate_id,program,folio,occurred_at,source_snapshot,document_snapshot,status,path,sha256,snapshot_sha256,ready_at) values($1,'program',$2,$3,'MEMBERSHIP_APPROVAL',$4,'membership','SYNTHETIC-ISSUED','2026-09-28T12:00:00Z',$5::jsonb,$6::jsonb,'READY',$7,repeat('a',64),repeat('b',64),now())",[issuedId,issuedOp,issuedSnapshot.event_id,uid,JSON.stringify(issuedSource),JSON.stringify({...issuedSource,...issuedResolved}),'issued/'+issuedId+'.pdf']);
 const issued=(await q('select * from document_private.records where id=$1',[issuedId]))[0];
 assert.deepEqual(issued.document_snapshot.signers.map(s=>s.full_name),['Alfa Sintética','Gamma Sintética','Beta Sintética']);

 const functionsBefore=await functionState(),schemaBefore=await schemaState(),before=await state();
 await test('migration rejects an unexpected function source without altering anything',async()=>{
  const source=await scalar("select pg_get_functiondef('public.document_layout_persist(text,jsonb)'::regprocedure) v");
  await db.exec('begin');await db.exec(source.replace('begin\n','begin\n -- unexpected live edit\n'));
  await assert.rejects(db.exec(read('supabase/migrations/'+migration)),/DOCUMENT_SIGNER_REMOVAL_BASELINE_DRIFT/);await db.exec('rollback');
  assert.deepEqual(await functionState(),functionsBefore);assert.deepEqual(await schemaState(),schemaBefore);assert.deepEqual(await state(),before);
 });
 await test('forward changes only definitions and schema; OID owner ACL and every row are preserved',async()=>{
  await db.exec(read('supabase/migrations/'+migration));
  const after=await functionState();assert.deepEqual(after.map(({md5,...r})=>r),functionsBefore.map(({md5,...r})=>r));for(let n=0;n<after.length;n++)assert.notEqual(after[n].md5,functionsBefore[n].md5);
  assert.deepEqual(await state(),before);assert.deepEqual(await schemaState(),[{constraint_def:"CHECK ((jsonb_typeof(signers) = 'array'::text))",removal_table:'document_private.signer_removals',recovery_column:true}]);
  assert.deepEqual(await q("select relrowsecurity,relforcerowsecurity from pg_class where oid='document_private.signer_removals'::regclass"),[{relrowsecurity:true,relforcerowsecurity:true}]);
  for(const role of ['anon','authenticated','service_role'])for(const privilege of ['select','insert','update','delete'])assert.equal(await scalar('select has_table_privilege($1,$2,$3) v',[role,'document_private.signer_removals',privilege]),false);
 });
 const appliedFunctions=await functionState();
 await test('recovery before any removal is exact; reapply yields the same definitions',async()=>{
  await db.exec(read('supabase/recovery/'+migration));assert.deepEqual(await functionState(),functionsBefore);assert.deepEqual(await schemaState(),schemaBefore);assert.deepEqual(await state(),before);
  await db.exec(read('supabase/migrations/'+migration));assert.deepEqual(await functionState(),appliedFunctions);assert.deepEqual(await state(),before);
 });
 await test('removal requires authentication, signer write and configuration write',async()=>{
  for(const missing of ['document_generation.signers.write','document_generation.config.write']){granted=permissions.filter(p=>p!==missing);await assert.rejects(call('REMOVE_SIGNER',{id:gamma.id}),/PERMISSION_DENIED/);}
  granted=permissions;principal='';await assert.rejects(call('REMOVE_SIGNER',{id:gamma.id}),/AUTH_REQUIRED/);principal=uid;
  assert.equal(await scalar("select has_function_privilege('anon','public.document_generation_command(text,jsonb)','execute') v"),false);
  await assert.rejects(call('REMOVE_SIGNER',{id:crypto.randomUUID()}),/SIGNER_NOT_FOUND/);assert.deepEqual(await state(),before);
 });
 // Editing creates a newer version: a removal against the version the admin saw earlier is stale.
 const gammaCurrent=await signer('Gamma Sintética','Secretaría vigente',gamma);
 await test('a stale signer version cannot be removed',async()=>{
  const now=await state();await assert.rejects(call('REMOVE_SIGNER',{id:gamma.id}),/DOCUMENT_SIGNER_CHANGED/);assert.deepEqual(await state(),now);
 });
 const configsBefore=Object.fromEntries(await Promise.all([membership,auto,farma,caja].map(async s=>[s.program,await latestConfig(s)])));
 const preRemoval=await state();let removal;
 await test('removal retires the person from every current configuration and keeps the rest in order',async()=>{
  removal=await call('REMOVE_SIGNER',{id:gammaCurrent.id});
  assert.deepEqual(removal,{id:gammaCurrent.id,configurations:[{program:'auto',document_type:'PROGRAM_FINANCING_APPROVAL'},{program:'farma',document_type:'PROGRAM_FINANCING_APPROVAL'},{program:'membership',document_type:'MEMBERSHIP_APPROVAL'}]});
  const m=await latestConfig(membership),a=await latestConfig(auto),f=await latestConfig(farma),c=await latestConfig(caja);
  assert.deepEqual(m.signers,[{version_id:alpha.id,role:'Autoriza'},{version_id:beta.id,role:'Visto bueno'}]);assert.deepEqual(a.signers,[{version_id:alpha.id,role:'Autoriza'}]);assert.deepEqual(f.signers,[]);
  assert.deepEqual(c,configsBefore.caja,'A configuration without the person must not get a new version');
  for(const [scope,row] of [[membership,m],[auto,a],[farma,f]]){const prior=configsBefore[scope.program];assert.notEqual(row.id,prior.id);for(const k of ['template_id','follow_active','valid_from','valid_until','document_type'])assert.deepEqual(row[k],prior[k]);assert.equal(row.created_by,uid);}
  assert.deepEqual(await q('select person_id,signer_id,removed_by,context_affiliate from document_private.signer_removals'),[{person_id:(await q('select person_id from document_private.signers where id=$1',[gamma.id]))[0].person_id,signer_id:gammaCurrent.id,removed_by:uid,context_affiliate:uid}]);
  assert.equal(await scalar("select count(*)::int v from document_private.audit where action='REMOVE_SIGNER' and resource_id=$1 and actor=$2",[gammaCurrent.id,uid]),1);
 });
 await test('signer versions, assets, layouts, assignments and issued PDFs are untouched',async()=>{
  const now=await state(),pick=(rows,domain)=>rows.filter(r=>r.domain===domain);
  for(const domain of ['signers','assets','layouts','activations','records'])assert.deepEqual(pick(now,domain),pick(preRemoval,domain),domain);
  assert.deepEqual((await q('select * from document_private.records where id=$1',[issuedId]))[0],issued);
  assert.deepEqual(pick(now,'configurations').slice(0,pick(preRemoval,'configurations').length).length,pick(preRemoval,'configurations').length);
  for(const row of pick(preRemoval,'configurations'))assert(pick(now,'configurations').some(r=>JSON.stringify(r.value)===JSON.stringify(row.value)),'Configuration history must be retained');
 });
 await test('the roster hides the removed person while historical versions stay resolvable',async()=>{
  const dashboard=await call('DASHBOARD');assert.deepEqual(dashboard.signers.map(s=>s.full_name).sort(),['Alfa Sintética','Beta Sintética']);
  for(const id of [gamma.id,gammaCurrent.id])assert(dashboard.signer_versions.some(v=>v.id===id));
  assert.deepEqual(dashboard.configurations.find(c=>c.program==='farma').signers,[]);
 });
 await test('a second removal or any attempt to bring the person back is rejected without writes',async()=>{
  const now=await state();
  await assert.rejects(call('REMOVE_SIGNER',{id:gammaCurrent.id}),/DOCUMENT_SIGNER_REMOVED/);
  await assert.rejects(call('SAVE_SIGNER',{previous_id:gammaCurrent.id,asset_id:gamma.asset_id,full_name:'Gamma Sintética',title:'Regreso',valid_from:'2020-01-01',enabled:true}),/DOCUMENT_SIGNER_REMOVED/);
  for(const version of [gamma.id,gammaCurrent.id]){
   await assert.rejects(call('SAVE_CONFIGURATION',{...farma,template_id:template.id,follow_active:false,valid_from:'2020-01-01',signers:[{version_id:version,role:'Autoriza'}]}),/SIGNER_ASSIGNMENT_INVALID/);
   await assert.rejects(call('PREVIEW_CONFIG',{...farma,template_id:template.id,valid_from:'2020-01-01',configuration_candidate:true,signers:[{version_id:version,role:'Autoriza'}]}),/SIGNER_ASSIGNMENT_INVALID/);
  }
  assert.deepEqual(await state(),now);
 });
 const deps={contextCall,command:call,persist,loadAsset,render:renderer.createRenderer(PDFLib)};
 const edge=async(action,body)=>{const response=await handleLayout({action,...body},deps);if(response.status!==200)throw Error(response.data?.error||'HTTP_'+response.status);return response;};
 const draft=async(scope,signers)=>({...scope,fund_key:'',id:crypto.randomUUID(),expected_configuration_id:(await latestConfig(scope)).id,expected_assignment_id:(await exact(scope)).id,template_id:template.id,signers,valid_from:'2020-01-01',valid_until:null});
 await test('the document designer path rejects the removed person too',async()=>{
  const now=await state();await assert.rejects(edge('LAYOUT_CONFIGURE',await draft(farma,[{version_id:gammaCurrent.id,role:'Autoriza'}])),/SIGNER_ASSIGNMENT_INVALID/);assert.deepEqual(await state(),now);
 });
 await test('new PDFs resolve without the removed person; zero signers resolve without error',async()=>{
  assert.deepEqual((await resolve(membership)).signers.map(s=>[s.full_name,s.role]),[['Alfa Sintética','Autoriza'],['Beta Sintética','Visto bueno']]);
  assert.deepEqual((await resolve(auto)).signers.map(s=>s.full_name),['Alfa Sintética']);
  assert.deepEqual((await resolve(farma)).signers,[]);
  const context=await contextCall('READ',{...farma,fund_key:''});assert.deepEqual(context.config.signers,[]);
 });
 await test('an older still-effective configuration never prints the removed person',async()=>{
  await db.exec('begin');
  await q("insert into document_private.configurations(program,document_type,template_id,follow_active,signers,valid_from,created_by,created_at) values('auto','PROGRAM_FINANCING_APPROVAL',$1,false,$2::jsonb,'2020-01-01',$3,clock_timestamp())",[template.id,JSON.stringify([{version_id:gamma.id,role:'Testigo'},{version_id:alpha.id,role:'Autoriza'}]),uid]);
  assert.deepEqual((await resolve(auto)).signers.map(s=>[s.full_name,s.role]),[['Alfa Sintética','Autoriza']]);
  await db.exec('rollback');
 });
 await test('any number of signers can be saved, including none, through every writer',async()=>{
  // Legacy writer and the existing signer-editor flow (unselecting the last signer of a document).
  await call('SAVE_CONFIGURATION',{...caja,template_id:template.id,follow_active:false,valid_from:'2020-01-01',signers:[{version_id:beta.id,role:'Testigo'}]});
  assert.deepEqual((await resolve(caja)).signers.map(s=>s.full_name),['Beta Sintética']);
  await call('SAVE_SIGNER',{previous_id:beta.id,asset_id:beta.asset_id,full_name:'Beta Sintética',title:'Tesorería sintética',valid_from:'2020-01-01',enabled:true,role:'Testigo',assignments:[{program:'caja',document_type:'SAVINGS_WITHDRAWAL_APPROVAL',template_id:template.id,selected:false}]});
  assert.deepEqual((await latestConfig(caja)).signers,[]);assert.deepEqual((await resolve(caja)).signers,[]);
  // Designer writer: preview and save with no signers, then with one again.
  const preview=await edge('LAYOUT_CONFIGURE_PREVIEW',await draft(auto,[]));assert(preview.pdf.length>1000);
  const saved=(await edge('LAYOUT_CONFIGURE',await draft(auto,[]))).data;assert.equal((await latestConfig(auto)).id,saved.configuration_id);assert.deepEqual((await resolve(auto)).signers,[]);
  await edge('LAYOUT_CONFIGURE',await draft(auto,[{version_id:alpha.id,role:'Autoriza'}]));assert.deepEqual((await resolve(auto)).signers.map(s=>s.full_name),['Alfa Sintética']);
 });
 const render=renderer.createRenderer(PDFLib);
 const pdfText=async bytes=>{const loaded=await PDFLib.PDFDocument.load(bytes);assert(loaded.getPageCount()>=1);return loaded.getPages().flatMap(p=>p.node.Contents().asArray().flatMap(ref=>[...Buffer.from(PDFLib.decodePDFRawStream(loaded.context.lookup(ref)).decode()).toString().matchAll(/<([0-9A-F]+)> Tj/g)].map(m=>Buffer.from(m[1],'hex').toString('latin1')))).join('\n');};
 const withHeading=snapshot=>{snapshot.layout=structuredClone(snapshot.layout);for(const e of snapshot.layout.definition.elements)if(e.kind==='SIGNERS')e.heading='Bloque de firmas sintético';return snapshot;};
 await test('a real approval with no signers is captured, claimed and rendered without a signer block',async()=>{
  const op=crypto.randomUUID(),financial={...renderer.syntheticSnapshot('PROGRAM_FINANCING_APPROVAL','farma',{signers:[]}).operation.financial,approval_contract_version:'PROGRAM_PRODUCT_PAYMENT_APPROVAL_V1'};
  await q('insert into program_requests(id,affiliate_id,folio,program_id,financial_approval_snapshot) values($1,$2,$3,$4,$5::jsonb)',[op,uid,'SYNTHETIC-FARMA','farma',JSON.stringify(financial)]);
  await q("insert into program_request_admin_events(id,request_id,actor_auth_user_id,to_status,from_status) values($1,$2,$3,'approved','pending')",[crypto.randomUUID(),op,uid]);
  const row=(await q('select * from document_private.records where operation_id=$1',[op]))[0];assert.equal(row.status,'PENDING');assert.equal(row.error_code,null);assert.deepEqual(row.document_snapshot.signers,[]);
  const job=await worker('CLAIM');assert.equal(job.id,row.id);const output=await render(withHeading(job.document_snapshot),loadAsset),text=await pdfText(output.bytes);
  assert(text.includes('Financiamiento autorizado'));for(const absent of ['Bloque de firmas sintético','Gamma Sintética','Alfa Sintética'])assert(!text.includes(absent),'Unexpected signer text: '+absent);
  await worker('READY',{id:job.id,lease_id:job.lease_id,path:'issued/'+job.id+'.pdf',sha256:hash(output.bytes),snapshot_sha256:hash(job.document_snapshot)});
  assert.equal((await q('select status from document_private.records where id=$1',[row.id]))[0].status,'READY');
  const out=path.join(root,'.tmp/document-signer-removal/synthetic-zero-signers.pdf');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,output.bytes);
 });
 await test('a real approval with remaining signers prints exactly those, in order, never the removed one',async()=>{
  const resolved=await resolve(membership),snapshot=renderer.syntheticSnapshot('MEMBERSHIP_APPROVAL','membership',resolved);snapshot.signers=resolved.signers;
  const text=await pdfText((await render(withHeading(snapshot),loadAsset)).bytes);
  assert(text.includes('Bloque de firmas sintético'));for(const s of resolved.signers)for(const value of [s.full_name,s.title,s.role])assert(text.includes(value),'Missing '+value);assert(!text.includes('Gamma Sintética'));
  assert(text.indexOf('Alfa Sintética')<text.indexOf('Beta Sintética'));
 });
 await test('recovery refuses once removal history exists and changes nothing',async()=>{
  const now=await state(),functions=await functionState();await assert.rejects(db.exec(read('supabase/recovery/'+migration)),/RECOVERY_HISTORY_EXISTS/);await db.exec('rollback');
  assert.deepEqual(await state(),now);assert.deepEqual(await functionState(),functions);assert.equal(await scalar('select count(*)::int v from document_private.signer_removals'),1);
 });
 await test('history immutability holds for the new removal metadata',async()=>{
  await assert.rejects(q('delete from document_private.signer_removals'),/HISTORY_IMMUTABLE/);await assert.rejects(q('update document_private.signer_removals set removed_by=$1',[other]),/HISTORY_IMMUTABLE/);
  await assert.rejects(q("update document_private.records set document_snapshot='{}'::jsonb where id=$1",[issuedId]),/HISTORY_IMMUTABLE/);
 });
 const files=['supabase/migrations/'+migration,'supabase/recovery/'+migration,'scripts/test-document-signer-removal.js','app/screens-admin-document-generation.jsx',...['index.ts','layout-service.mjs','renderer.mjs','layout.mjs','render-layout.mjs'].map(f=>'supabase/functions/document-generation/'+f)];
 const result={status:'PASS',checks,baselineFunctions:functionsBefore,appliedFunctions,sourceHashes:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(path.join(root,f)))])),syntheticOnly:true,productionTouched:false,networkUsed:false};
 fs.mkdirSync(path.dirname(evidence),{recursive:true});fs.writeFileSync(evidence,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status:'PASS',checks:checks.length}));
 }finally{await db.close();}
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1);});
