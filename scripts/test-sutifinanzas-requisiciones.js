'use strict';
// H-SUTIFINANZAS-REQUISICIONES-001 · prueba aislada en PostgreSQL local (PGlite).
// Personas y montos sintéticos, sin red y sin escribir en producción.
// Usa la capa Admin del fixture del repo + las funciones de acceso vivas capturadas en solo lectura
// (.tmp/sutifinanzas/screen-baseline.json).
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {PGlite}=require(process.env.SUTIAPP_PGLITE_PATH||path.join(root,'.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite'));
const baseline=JSON.parse(read('scripts/fixtures/admin-revocation-20260924.json'));
const captured=JSON.parse(read('.tmp/sutifinanzas/screen-baseline.json'));
const moduleMigration=read('supabase/migrations/20261227000100_sutifinanzas_requisiciones.sql');
const moduleRecovery=read('supabase/recovery/20261227000100_sutifinanzas_requisiciones.sql');
const screenMigration=read('supabase/migrations/20261227000200_sutifinanzas_admin_screens.sql');
const screenRecovery=read('supabase/recovery/20261227000200_sutifinanzas_admin_screens.sql');
const takeControlMigration=read('supabase/migrations/20261227000300_sutifinanzas_tomar_control.sql');
const takeControlRecovery=read('supabase/recovery/20261227000300_sutifinanzas_tomar_control.sql');
const hintsMigration=read('supabase/migrations/20261227000400_sutifinanzas_busqueda_partidas.sql');
const hintsRecovery=read('supabase/recovery/20261227000400_sutifinanzas_busqueda_partidas.sql');
const deleteMigration=read('supabase/migrations/20261227000500_sutifinanzas_borrado_en_libro.sql');
const deleteRecovery=read('supabase/recovery/20261227000500_sutifinanzas_borrado_en_libro.sql');
const homeMigration=read('supabase/migrations/20261228000100_sutifinanzas_mostrar_en_inicio.sql');
const homeRecovery=read('supabase/recovery/20261228000100_sutifinanzas_mostrar_en_inicio.sql');
const homeTalCual=read('supabase/migrations/20261228000200_sutifinanzas_inicio_tal_cual.sql');
const homeTalCualRecovery=read('supabase/recovery/20261228000200_sutifinanzas_inicio_tal_cual.sql');
const pideMigration=read('supabase/migrations/20261228000300_sutifinanzas_rediseno_pide.sql');
const pideRecovery=read('supabase/recovery/20261228000300_sutifinanzas_rediseno_pide.sql');
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const SIG='data:image/png;base64,'+'iVBORw0KGgo'.repeat(20);
const year=Number(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Hermosillo',year:'numeric'}).format(new Date()));
async function main(){
 const db=new PGlite(),checks=[];
 const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
 const val=async(sql,args=[])=>(await q(sql,args))[0]?.v;
 const check=async(name,body)=>{await body();checks.push(name);console.log('PASS '+name);};
 const as=async(n,session='isolated-session')=>{await db.exec('reset role');await q("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:n?uid(n):null,session_id:session,role:n?'authenticated':'anon'})]);await db.exec('set role '+(n?'authenticated':'anon'));};
 const cmd=(action,data={})=>val('select public.sutifinanzas_command($1,$2::jsonb) v',[action,JSON.stringify(data)]);
 const admin=(action,data={})=>val('select public.sutifinanzas_admin_command($1,$2::jsonb) v',[action,JSON.stringify(data)]);
 const sys=async(sql,args=[])=>{await db.exec('reset role');if(!args.length&&/;\s*\S/.test(sql)){await db.exec(sql);return [];}return q(sql,args);};
 const denied=async(body,pattern)=>{let error;try{await body();}catch(e){error=e;}assert(error,'expected rejection');assert.match(error.message,pattern);};
 try{
  // ── Entorno base: mismas piezas que el precedente test-reports-jc-screen.js ──
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create role supabase_admin;
   create schema auth;create schema extensions;create schema admin_support_private;create schema storage;create schema cron;create schema vault;create schema net;
   create function extensions.gen_random_uuid() returns uuid language sql as $$select gen_random_uuid()$$;
   create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
   create function auth.uid() returns uuid language sql stable as $$select nullif(auth.jwt()->>'sub','')::uuid$$;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
   create table public.affiliates(id uuid primary key,auth_user_id uuid,numero_control text,full_name text,display_name text,affiliate_status_raw text,is_archived boolean not null default false,historical_email_normalized text);
   create function public.has_certified_affiliate_auth_link(uuid,uuid,text) returns boolean language sql stable as $$select false$$;
   create table public.savings_admin_access_mode(id boolean primary key,mode text);insert into public.savings_admin_access_mode values(true,'OPEN');
   create table public.request_push_subscriptions(id uuid primary key default gen_random_uuid(),auth_user_id uuid,affiliate_id uuid,endpoint text,p256dh text,auth_key text,expiration_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now(),revoked_at timestamptz);
   create table public.request_push_config(singleton boolean primary key default true,public_key text,enabled boolean);insert into public.request_push_config values(true,'k',true);
   create function public.request_push_affiliate(p_user uuid) returns uuid language sql stable as $$select id from public.affiliates where auth_user_id=p_user and not is_archived$$;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
   create table cron.job(jobid bigint generated always as identity,jobname text,schedule text,command text);
   create function cron.schedule(text,text,text) returns bigint language sql as $$insert into cron.job(jobname,schedule,command) values($1,$2,$3) returning jobid$$;
   create function cron.unschedule(bigint) returns boolean language sql as $$delete from cron.job where jobid=$1 returning true$$;
   create table vault.decrypted_secrets(name text,decrypted_secret text);
   create table net.calls(url text,body jsonb);create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) returns bigint language sql as $$insert into net.calls values(url,body) returning 1::bigint$$;
   grant usage on schema public,auth to anon,authenticated,service_role;set check_function_bodies=off;`);
  for(const t of [...new Set(baseline.columns.map(c=>c.table_name))]){
   const columns=baseline.columns.filter(c=>c.table_name===t).map(c=>quote(c.name)+' '+c.type+(c.name==='id'&&c.type==='bigint'&&!c.default_expr?' generated by default as identity':c.default_expr?' default '+c.default_expr:'')+(c.not_null?' not null':''));
   await db.exec(`create table public.${quote(t)}(${columns.join(',')})`);
  }
  for(const fk of [false,true])for(const c of baseline.constraints.filter(c=>(c.type==='f')===fk))await db.exec(`alter table public.${quote(c.table_name)} add constraint ${quote(c.name)} ${c.definition}`);
  for(const f of baseline.functions)await db.exec(f.definition);
  for(const t of baseline.triggers){await db.exec(t.function_definition);await db.exec(t.definition);}
  for(const f of captured.functions)await db.exec(f.definition);
  await db.exec(captured.module_definition);
  await db.exec('revoke all on all functions in schema public,admin_support_private from public,anon,authenticated,service_role');
  for(const f of baseline.functions)for(const role of ['anon','authenticated','service_role'])if(f.acl===null||f.acl.includes(role+'=X')||/[{,]=X/.test(f.acl))await db.exec(`grant execute on function ${f.signature} to ${role}`);
  for(const s of baseline.security){if(s.rls)await db.exec(`alter table ${quote(s.table_name)} enable row level security`);if(s.force_rls)await db.exec(`alter table ${quote(s.table_name)} force row level security`);}
  await db.exec('alter table admin_assignments drop constraint admin_assignments_permissions_check;alter table admin_assignments add constraint admin_assignments_permissions_check '+captured.permissionConstraint);
  for(const r of baseline.roles)await q('insert into admin_roles(code,name,enabled,system_role) values($1,$2,$3,$4)',[r.code,r.name,r.enabled,r.system_role]);
  for(const p of captured.rolePermissions)await q('insert into admin_role_permissions select id,$2 from admin_roles where code=$1 on conflict do nothing',[p.code,p.permission]);
  for(const s of captured.sections){const keys=Object.keys(s);await q(`insert into admin_section_definitions(${keys.map(quote)}) values(${keys.map((_,i)=>'$'+(i+1))})`,Object.values(s));}
  // Personas sintéticas: 1 administra · 2 seguimiento · 3 autoriza (admin sólo de afiliados) · 4 pide gastos · 5 sin alta · 6 de baja.
  const people=[[1,'Persona Uno',null],[2,'Persona Dos','Activo'],[3,'Persona Tres','Activo'],[4,'Persona Cuatro','Activo'],[5,'Persona Cinco','Activo'],[6,'Persona Seis','Baja']];
  for(const [n,name,status] of people){
   const email='synthetic'+n+'@example.invalid';await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[uid(n),email]);
   await q('insert into affiliates(id,auth_user_id,numero_control,full_name,affiliate_status_raw,historical_email_normalized) values($1,$1,$2,$3,$4,$5)',[uid(n),'00'+n,name,status,email]);
   await q("insert into request_push_subscriptions(id,auth_user_id,affiliate_id,endpoint,p256dh,auth_key) values($1,$2,$2,'https://fcm.googleapis.com/x','p','a')",[uid(100+n),uid(n)]);
  }
  for(const n of [1,2])await q("insert into admin_assignments(auth_user_id,role,role_id,permissions,enabled,protected_assignment) select $1,'visual_admin',id,array['authorization.read','authorization.write'],true,true from admin_roles where code='principal_admin'",[uid(n)]);
  await q("insert into admin_assignments(auth_user_id,role,role_id,permissions,enabled) select $1,'visual_admin',id,array[]::text[],true from admin_roles where code='module_admin'",[uid(3)]);
  for(const action of ['read','update'])await q("insert into admin_section_responsibilities(auth_user_id,section_key,action,granted_by_auth_user_id) select $1,section_key,$2,$3 from admin_section_definitions where module_key='affiliates' limit 1",[uid(3),action,uid(1)]);
  await q("insert into vault.decrypted_secrets values('request_push_edge_url','https://example.supabase.co/functions/v1/request-push'),('request_push_worker_key','x')");

  await check('baseline: captured live module_visible reproduces the production hash used by the guard',async()=>{
   assert.equal(await val("select md5(pg_get_functiondef('admin_support_private.module_visible(uuid,text)'::regprocedure)) v"),captured.module_hash);
  });
  await db.exec(moduleMigration);
  await check('module migration: 22 private tables with forced RLS, browser roles denied, bucket private, no storage policies added',async()=>{
   assert.equal(Number(await val("select count(*) v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relkind='r' and c.relrowsecurity and c.relforcerowsecurity")),22);
   assert.equal(await val("select public v from storage.buckets where id='sutifinanzas-requisiciones'"),false);
   assert.equal(Number(await val("select count(*) v from pg_policies where schemaname='storage'")),0);
   await as(4);await denied(()=>q('select * from sutifinanzas_private.requisitions'),/permission denied/);
   await as(null);await denied(()=>cmd('HOME'),/permission denied/);
   assert.equal((await sys("select has_function_privilege('authenticated','public.claim_sutifinanzas_push_batch()','EXECUTE') v"))[0].v,false);
   assert.equal((await sys("select count(*)::int v from cron.job where jobname='sutifinanzas-web-push'"))[0].v,1);
  });
  const before=await val("select jsonb_build_object('a',(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from admin_assignments t),'r',(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from admin_section_responsibilities t)) v");
  await db.exec(screenMigration);
  await check('screen registration: only the 5 entries are added, assignments untouched, principal admin sees them, affiliates-only module admin does not',async()=>{
   const def=await val("select pg_get_functiondef('admin_support_private.module_visible(uuid,text)'::regprocedure) v");
   const added=",('sutifinanzas_usuarios','program_requests.read',array[]::text[]),('sutifinanzas_permisos','program_requests.read',array[]::text[]),('sutifinanzas_notificaciones','program_requests.read',array[]::text[]),('sutifinanzas_secretarias','program_requests.read',array[]::text[]),('sutifinanzas_claves','program_requests.read',array[]::text[])";
   assert.equal(def.split(added).length,2);assert.equal(def.replace(added,''),captured.module_definition);
   assert.deepEqual(await val("select jsonb_build_object('a',(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from admin_assignments t),'r',(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from admin_section_responsibilities t)) v"),before);
   for(const key of ['sutifinanzas_usuarios','sutifinanzas_permisos','sutifinanzas_notificaciones','sutifinanzas_secretarias','sutifinanzas_claves']){
    assert.equal(await val('select admin_support_private.module_visible($1,$2) v',[uid(2),key]),true);
    assert.equal(await val('select admin_support_private.module_visible($1,$2) v',[uid(3),key]),false);
    assert.equal(await val('select admin_support_private.module_visible($1,$2) v',[uid(4),key]),false);
   }
   assert.equal(await val("select admin_support_private.module_visible($1,'affiliates') v",[uid(3)]),true);
  });
  // Alta inicial local (en producción la hace un script fuera del repo, con autorización).
  await sys(`insert into sutifinanzas_private.members(id,affiliate_id,secretariat_id,can_request) values('${uid(201)}','${uid(1)}',null,false),('${uid(202)}','${uid(2)}',28,true),('${uid(203)}','${uid(3)}',1,true);
   insert into sutifinanzas_private.grants(member_id,permission) values('${uid(201)}','manage'),('${uid(202)}','manage'),('${uid(202)}','review'),('${uid(202)}','receipts'),('${uid(202)}','view_all'),
   ('${uid(202)}','edit_authorized'),('${uid(202)}','delete_authorized'),('${uid(202)}','capture_other'),('${uid(203)}','authorize'),('${uid(203)}','view_all'),('${uid(203)}','edit_authorized'),('${uid(203)}','delete_authorized');`);

  await check('admin: affiliates-only module admin and plain affiliates are denied; manager adds a requester by email; Baja and unknown emails refused',async()=>{
   await as(3);await denied(()=>admin('ADMIN_STATE'),/SF_ADMIN_DENIED/);
   await as(4);await denied(()=>admin('ADMIN_STATE'),/SF_ADMIN_DENIED/);
   await as(1);const state=await admin('ADMIN_STATE',{screen:'sutifinanzas_permisos'});assert.equal(state.can_manage,true);assert.equal(state.enabled,false);
   const added=await admin('ADMIN_ADD_MEMBER',{email:'SYNTHETIC4@example.invalid',secretariat_id:4,can_request:true});assert.equal(added.secretariat.id,4);assert.equal(added.secretariat.clave,4);
   const again=await admin('ADMIN_ADD_MEMBER',{email:'synthetic4@example.invalid',secretariat_id:9,can_request:false});assert.equal(again.already,true);assert.equal(again.secretariat.id,4);assert.equal(again.can_request,true);
   await denied(()=>admin('ADMIN_ADD_MEMBER',{email:'synthetic6@example.invalid',secretariat_id:4}),/SF_AFFILIATE_NOT_ACTIVE/);
   await denied(()=>admin('ADMIN_ADD_MEMBER',{email:'nobody@example.invalid',secretariat_id:4}),/SF_EMAIL_NOT_FOUND/);
  });
  await check('disabled module: only managers see it; ordinary requester gets no member; test folio PRUEBA-AAAA-N',async()=>{
   await as(4);assert.equal((await cmd('HOME')).member,null);await denied(()=>cmd('LIST'),/SF_ACCESS_DENIED/);
   await as(2);const home=await cmd('HOME');assert.equal(home.member.name,'Persona Dos');
   let draft=await cmd('SAVE_DRAFT',{name:'Prueba interna',needed_on:'2027-01-15',budget_item_id:35,locality:'Hermosillo',justification:'Prueba',beneficiaries:'10'});
   draft=await cmd('SAVE_CONCEPT',{requisition_id:draft.id,description:'Renta de sillas',provider:'Proveedor X',quantity:'100',unit:'Pieza',unit_price:'15',vat_rate:'0.16'});
   assert.equal(Number(draft.concepts[0].total),1740);
   const sent=await cmd('SUBMIT',{id:draft.id,signature:SIG});assert.equal(sent.folio,'PRUEBA-'+year+'-1');assert.equal(sent.is_test,true);
  });
  await check('enabling: manager switch; Permisos by email; manage cannot be left without a holder',async()=>{
   await as(1);assert.equal((await admin('ADMIN_SET_ENABLED',{enabled:true})).enabled,true);
   const granted=await admin('ADMIN_GRANT',{email:'synthetic5@example.invalid',permission:'receipts'});assert.deepEqual(granted.permissions,['receipts']);assert.equal(granted.already,undefined);
   assert.equal((await admin('ADMIN_GRANT',{email:'synthetic5@example.invalid',permission:'receipts'})).already,true);
   await admin('ADMIN_REVOKE',{member_id:granted.id,permission:'receipts'});
   await denied(()=>admin('ADMIN_REVOKE',{member_id:uid(999),permission:'nope'}),/SF_PERMISSION_INVALID/);
   await as(4);await denied(()=>admin('ADMIN_SET_ENABLED',{enabled:false}),/SF_ADMIN_DENIED/);
  });
  let req,req2;
  await check('folio: REQ-AAAA-N starts at 1 per year, never collides with other years or migrated numbers',async()=>{
   await sys(`insert into sutifinanzas_private.requisitions(source,folio,folio_year,folio_number,requester_name,status,name) values('glide','REQ-${year-1}-1',${year-1},1,'Histórico','submitted','x'),('glide','REQ-${year-1}-745',${year-1},745,'Histórico','submitted','x')`);
   await as(4);
   let d=await cmd('SAVE_DRAFT',{name:'Papelería de oficina',needed_on:'2099-12-28',budget_item_id:18,locality:'Hermosillo',justification:'Material para credencialización',beneficiaries:'5',step:1});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Hojas blancas tamaño carta',provider:'Papelería La Central',quantity:'10',unit:'Paquete',unit_price:'85',vat_rate:'0.16'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Plumas y marcadores',provider:'Papelería La Central',quantity:'3',unit:'Caja',unit_price:'50',vat_rate:'0.16'});
   assert.equal(d.folio,null);await denied(()=>cmd('SUBMIT',{id:d.id}),/SF_SIGNATURE_REQUIRED/);
   req=await cmd('SUBMIT',{id:d.id,signature:SIG,action_id:uid(500)});assert.equal(req.folio,'REQ-'+year+'-1');assert.equal(req.state,'review');assert.equal(Number(req.total),1160);
   assert.equal((await cmd('SUBMIT',{id:d.id,signature:SIG,action_id:uid(500)})).replayed,true);
   assert.equal(req.authorizers[0].name,'Persona Tres');
   await sys(`insert into sutifinanzas_private.requisitions(source,folio,folio_year,folio_number,requester_name,status,name) values('glide','REQ-${year}-7',${year},7,'Histórico','submitted','x')`);
   await as(4);let e=await cmd('SAVE_DRAFT',{name:'Torneo',needed_on:'2000-01-01',budget_item_id:36,locality:'Caborca',justification:'Torneo anual'});
   e=await cmd('SAVE_CONCEPT',{requisition_id:e.id,description:'Balones',quantity:'4',unit:'Pieza',unit_price:'300',vat_rate:'0'});
   e=await cmd('SAVE_CONCEPT',{requisition_id:e.id,description:'Arbitraje',quantity:'1',unit:'Servicio',unit_price:'1000',vat_rate:'0.16'});
   assert.equal((await cmd('HOME')).member.has_signature,false);req2=await cmd('SUBMIT',{id:e.id,signature:SIG,save_signature:true});assert.equal(req2.folio,'REQ-'+year+'-8');assert.equal((await cmd('HOME')).member.has_signature,true);
   await sys(`update sutifinanzas_private.folio_counters set last_number=744 where year=${year} and not test`);
   await as(4);let f=await cmd('SAVE_DRAFT',{name:'Otra',needed_on:'2099-01-01',budget_item_id:1,locality:'Guaymas',justification:'x'});
   f=await cmd('SAVE_CONCEPT',{requisition_id:f.id,description:'Algo',quantity:'1',unit:'Pieza',unit_price:'1',vat_rate:'0'});
   assert.equal((await cmd('SUBMIT',{id:f.id,signature:'saved'})).folio,'REQ-'+year+'-745');
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.requisitions where folio like 'REQ-%-745'`))[0].v,2);
  });
  await check('notices: authorizer gets one notice and one push per device; requester cannot decide or capture for other secretariats',async()=>{
   const rows=await sys(`select n.title,n.body,d.subscription_id from sutifinanzas_private.notices n join sutifinanzas_private.push_deliveries d on d.notice_id=n.id where n.requisition_id='${req.id}'`);
   assert.equal(rows.length,1);assert.equal(rows[0].subscription_id,uid(103));assert.match(rows[0].body,/REQ-\d{4}-1 · Papelería de oficina por \$1,160\.00/);
   await as(4);await denied(()=>cmd('DECIDE_REQUISITION',{id:req.id,decision:'approve',signature:SIG}),/SF_AUTHORIZE_DENIED/);
   await denied(()=>cmd('SAVE_DRAFT',{name:'x',secretariat_id:28}),/SF_CAPTURE_OTHER_DENIED/);
  });
  await check('authorizer: per-concept decision with saved signature, partial result notice, ready to classify notice',async()=>{
   await as(3);const pending=await cmd('LIST',{scope:'pending'});assert(pending.some(r=>r.id===req.id));
   const detail=await cmd('GET',{id:req.id});assert.equal(detail.can.decide,true);assert.equal(detail.counts.missing_quote,2);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:detail.concepts[0].id,decision:'approve',signature:'saved'}),/SF_SIGNATURE_REQUIRED/);
   let after=await cmd('DECIDE_CONCEPT',{concept_id:detail.concepts[0].id,decision:'approve',signature:SIG,save_signature:true,note:'Compra pronto'});
   assert.equal(after.state,'review');assert.equal((await cmd('HOME')).member.has_signature,true);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:detail.concepts[1].id,decision:'reject'}),/SF_FIELD_REQUIRED:note/);
   after=await cmd('DECIDE_CONCEPT',{concept_id:detail.concepts[1].id,decision:'reject',note:'El precio es muy alto'});
   assert.equal(after.state,'approved');assert.equal(Number(after.approved_total),986);
   const notices=await sys(`select template_key,recipient_member_id from sutifinanzas_private.notices where requisition_id='${req.id}' order by created_at`);
   const keys=notices.map(n=>n.template_key);assert.equal(keys.filter(k=>k==='partial').length,1);assert.equal(keys.filter(k=>k==='ready_to_classify').length,1);assert(!keys.includes('authorized'));
  });
  await check('whole requisition: ask for information, requester reply closes it, approve all with saved signature, self-approval recorded',async()=>{
   await as(3);let d=await cmd('DECIDE_REQUISITION',{id:req2.id,decision:'info',text:'¿Tienes la cotización del arbitraje?'});assert.equal(d.state,'info');
   await as(4);assert(((await cmd('HOME')).todo).some(t=>t.type==='question'));
   d=await cmd('SEND_MESSAGE',{requisition_id:req2.id,text:'Sí, la subo hoy.',client_id:uid(600)});assert.equal(d.state,'review');
   assert.equal((await cmd('SEND_MESSAGE',{requisition_id:req2.id,text:'Sí, la subo hoy.',client_id:uid(600)})).messages.filter(m=>m.kind==='message').length,1);
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:req2.id,decision:'approve',signature:'saved'});assert.equal(d.state,'to_prove');
   let own=await cmd('SAVE_DRAFT',{name:'Gasto propio',needed_on:'2099-01-01',budget_item_id:10,locality:'Nogales',justification:'x'});
   own=await cmd('SAVE_CONCEPT',{requisition_id:own.id,description:'Comida',quantity:'1',unit:'Servicio',unit_price:'100',vat_rate:'0'});
   own=await cmd('SUBMIT',{id:own.id,signature:SIG});own=await cmd('DECIDE_REQUISITION',{id:own.id,decision:'approve',signature:'saved'});
   const ev=await sys(`select after_data from sutifinanzas_private.events where requisition_id='${own.id}' and action='CONCEPT_APPROVED'`);assert.equal(ev[0].after_data.self,true);
  });
  await check('capture for another secretariat: gasto secretariat differs from the captor secretariat',async()=>{
   await as(2);const cat=await cmd('CATALOGS');assert.equal(cat.can_capture_other,true);assert.equal(cat.secretariats.length,31);assert.equal(cat.budget_items.length,38);
   let d=await cmd('SAVE_DRAFT',{name:'Evento general',secretariat_id:1,needed_on:'2099-02-01',budget_item_id:35,locality:'Hermosillo',justification:'x'});
   assert.equal(d.secretariat.id,1);assert.equal(d.requester_secretariat,'Comisión de Hacienda-Secretaria');
  });
  await check('delete only without authorized concepts, with reason and undo; duplicate gets the next folio when sent',async()=>{
   await as(4);await denied(()=>cmd('DELETE',{id:req.id,reason:'Ya no se necesita'}),/SF_DELETE_DENIED_AUTHORIZED/);
   let d=await cmd('SAVE_DRAFT',{name:'Borrable',needed_on:'2099-01-01',budget_item_id:1,locality:'Navojoa',justification:'x'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Uno',quantity:'1',unit:'Pieza',unit_price:'10',vat_rate:'0'});
   d=await cmd('SUBMIT',{id:d.id,signature:SIG});const folio=d.folio;
   await denied(()=>cmd('DELETE',{id:d.id}),/SF_FIELD_REQUIRED:reason/);
   assert.equal((await cmd('DELETE',{id:d.id,reason:'La pedí dos veces'})).state,'deleted');
   assert.equal((await cmd('UNDELETE',{id:d.id})).folio,folio);
   const copy=await cmd('DUPLICATE',{id:req.id});assert.equal(copy.folio,null);assert.equal(copy.status,'draft');assert.equal(copy.concepts.length,2);
   await cmd('SAVE_DRAFT',{id:copy.id,version:copy.version,name:copy.name,needed_on:'2099-03-01',budget_item_id:copy.budget_item.id,locality:copy.locality,justification:copy.justification,beneficiaries:String(copy.beneficiaries),step:3});
   const sent=await cmd('SUBMIT',{id:copy.id,signature:SIG});assert.equal(sent.folio,'REQ-'+year+'-'+(Number(folio.split('-')[2])+1));
   await sys(`select 1`);await denied(()=>sys(`delete from sutifinanzas_private.requisitions where id='${d.id}'`),/SF_DELETE_FORBIDDEN/);
  });
  let receipt;
  await check('receipts: upload through prepared private file, reviewer returns, requester corrects, reviewer accepts and the requisition closes',async()=>{
   await as(4);const detail=await cmd('GET',{id:req.id});const concept=detail.concepts.find(c=>c.status==='approved');
   await denied(()=>cmd('SAVE_RECEIPT',{concept_id:concept.id,receipt:{kind:'factura',folio:'A-1452',total:'986',paid_on:'2026-12-20',payment:'efectivo',refund:true},file_ids:[]}),/SF_FILE_REQUIRED/);
   const file=await cmd('FILE_PREPARE',{requisition_id:req.id,kind:'receipt',name:'factura-A1452.pdf',mime:'application/pdf',size:1000});
   await denied(()=>cmd('FILE_READY',{file_id:file.file_id}),/SF_FILE_NOT_UPLOADED/);
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${file.path}','{"size":1000,"mimetype":"application/pdf"}')`);
   await as(5);await denied(()=>cmd('FILE_ACCESS',{file_id:file.file_id}),/SF_NOT_FOUND/);
   await as(4);assert.equal((await cmd('FILE_READY',{file_id:file.file_id})).status,'ready');
   let d=await cmd('SAVE_RECEIPT',{concept_id:concept.id,receipt:{kind:'factura',folio:'A-1452',total:'986',paid_on:'2026-12-20',payment:'efectivo',refund:true},file_ids:[file.file_id]});
   assert.equal(d.state,'receipt_review');receipt=d.concepts.find(c=>c.id===concept.id).receipts[0];
   await as(3);await denied(()=>cmd('REVIEW_RECEIPT',{receipt_id:receipt.id,decision:'accept'}),/SF_RECEIPTS_DENIED/);
   assert.equal((await cmd('FILE_ACCESS',{file_id:file.file_id})).path,file.path);
   await as(2);assert(((await cmd('LIST',{scope:'receipts'}))).some(r=>r.receipt_id===receipt.id));
   d=await cmd('REVIEW_RECEIPT',{receipt_id:receipt.id,decision:'return',reasons:['Falta el archivo XML'],note:'Sube el XML de la factura'});assert.equal(d.state,'to_prove');
   await as(4);assert(((await cmd('HOME')).todo).some(t=>t.type==='receipt'&&t.id===req.id&&t.title==='Corrige tu comprobante'));const xml=await cmd('FILE_PREPARE',{requisition_id:req.id,kind:'xml',name:'A1452.xml',mime:'text/xml',size:200});
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${xml.path}','{"size":200}')`);await as(4);await cmd('FILE_READY',{file_id:xml.file_id});
   d=await cmd('SAVE_RECEIPT',{receipt_id:receipt.id,receipt:{kind:'factura',folio:'A-1452',total:'986',paid_on:'2026-12-20',payment:'efectivo',refund:true,note:'Agregué el XML'},file_ids:[xml.file_id]});
   assert.equal(d.state,'receipt_review');
   await as(2);d=await cmd('REVIEW_RECEIPT',{receipt_id:receipt.id,decision:'accept'});assert.equal(d.state,'closed');
   const keys=(await sys(`select template_key from sutifinanzas_private.notices where requisition_id='${req.id}' and recipient_member_id=(select id from sutifinanzas_private.members where affiliate_id='${uid(4)}')`)).map(r=>r.template_key);
   assert(keys.includes('receipt_returned')&&keys.includes('closed'));
  });
  await check('authorized concept: requester asks to change and to remove; either holder of the decide permission decides; both get the notice',async()=>{
   await as(4);let d=await cmd('GET',{id:req2.id});const [a,b]=d.concepts;
   d=await cmd('REQUEST_CHANGE',{concept_id:a.id,kind:'change',quantity:'5',unit_price:'300',vat_rate:'0',reason:'Necesitamos un balón más'});
   assert.equal(d.concepts.find(c=>c.id===a.id).status,'approved');assert.equal(d.concepts.find(c=>c.id===a.id).change.status,'pending');
   await denied(()=>cmd('REQUEST_CHANGE',{concept_id:a.id,kind:'remove',reason:'otro'}),/SF_CHANGE_PENDING/);
   const recipients=(await sys(`select recipient_member_id from sutifinanzas_private.notices where template_key='change_request' and concept_id='${a.id}' order by 1`)).map(r=>r.recipient_member_id);
   assert.deepEqual(recipients,[uid(202),uid(203)]);
   await as(4);await denied(()=>cmd('DECIDE_CHANGE',{change_id:d.concepts.find(c=>c.id===a.id).change.id,decision:'approve',signature:SIG}),/SF_CHANGE_DECISION_DENIED/);
   await as(2);d=await cmd('DECIDE_CHANGE',{change_id:d.concepts.find(c=>c.id===a.id).change.id,decision:'approve',signature:SIG});
   assert.equal(Number(d.concepts.find(c=>c.id===a.id).total),1500);
   await as(4);d=await cmd('REQUEST_CHANGE',{concept_id:b.id,kind:'remove',reason:'Ya no habrá arbitraje'});
   await as(3);d=await cmd('DECIDE_CHANGE',{change_id:d.concepts.find(c=>c.id===b.id).change.id,decision:'approve',signature:'saved'});
   assert.equal(d.concepts.find(c=>c.id===b.id).status,'removed');
   await as(4);const hist=await cmd('HISTORY',{id:req2.id});assert(hist.some(e=>e.action==='REMOVAL_APPROVED')&&hist.some(e=>e.action==='CHANGE_APPROVED'));
  });
  await check('added expense goes to the authorizer and reopens review; follow-up needs every approved concept classified',async()=>{
   await as(4);const f=await cmd('FILE_PREPARE',{requisition_id:req2.id,kind:'receipt',name:'ticket.jpg',mime:'image/jpeg',size:500});
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":500}')`);await as(4);await cmd('FILE_READY',{file_id:f.file_id});
   let d=await cmd('ADD_EXPENSE',{requisition_id:req2.id,description:'Hielo',reason:'Hizo mucho calor',receipt:{kind:'ticket',total:'120',paid_on:'2026-12-20',payment:'efectivo',refund:true},file_ids:[f.file_id]});
   assert.equal(d.state,'review');const added=d.concepts.find(c=>c.added_after_approval);const rid=added.receipts[0].id;
   await as(2);assert(!(await cmd('LIST',{scope:'receipts'})).some(x=>x.receipt_id===rid));await denied(()=>cmd('REVIEW_RECEIPT',{receipt_id:rid,decision:'accept'}),/SF_RECEIPT_NOT_READY/);
   await as(3);d=await cmd('DECIDE_CONCEPT',{concept_id:added.id,decision:'approve',signature:'saved'});
   await as(2);assert((await cmd('LIST',{scope:'receipts'})).some(x=>x.receipt_id===rid));
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.notices where template_key='receipt_uploaded' and concept_id='${added.id}' and recipient_member_id='${uid(202)}'`))[0].v,1);
   await as(2);await denied(()=>cmd('FINISH_FOLLOWUP',{id:req2.id}),/SF_CLASSIFY_PENDING/);
   await denied(()=>cmd('CLASSIFY',{concept_id:d.concepts[0].id,classification:{expense_type:'Inventado',description:'Material',budget_type:'Ticket',payment_type:'Efectivo',payment_method:'Efectivo',receipt_type:'Ticket'}}),/SF_CHOICE_INVALID:expense_type/);
   for(const c of d.concepts.filter(c=>c.status==='approved'))d=await cmd('CLASSIFY',{concept_id:c.id,classification:{expense_type:'Material deportivo',description:'Material',budget_type:'Cotización',payment_type:'Efectivo',payment_method:'Efectivo',refund:'Efectivo',receipt_type:'Ticket'}});
   d=await cmd('FINISH_FOLLOWUP',{id:req2.id});assert(d.followup_done_at);
   d=await cmd('SEND_NOTICE',{requisition_id:req2.id,kind:'requirement',text:'Firma el recibo de entrega',also_authorizer:true});
   await as(4);assert(((await cmd('HOME')).todo).some(t=>t.type==='requirement'));
   d=await cmd('RESOLVE_REQUIREMENT',{message_id:d.messages.find(m=>m.kind==='requirement').id});assert.equal(d.open_requirements,0);
  });
  await check('templates: editable, placeholders validated, reset restores the original text, rendered in the next notice',async()=>{
   await as(1);await denied(()=>admin('ADMIN_SAVE_TEMPLATE',{key:'reminder',title:'Hola {apodo}',body:'x'}),/SF_TEMPLATE_PLACEHOLDER_INVALID/);
   const saved=await admin('ADMIN_SAVE_TEMPLATE',{key:'reminder',title:'Faltan comprobantes · {folio}',body:'Por favor sube lo de {requisicion}.'});assert.equal(saved.title,'Faltan comprobantes · {folio}');
   await as(2);await cmd('REMIND',{id:req2.id});await denied(()=>cmd('REMIND',{id:req2.id}),/SF_REMINDER_TOO_SOON/);
   assert.equal((await sys(`select body v from sutifinanzas_private.notices where template_key='reminder'`))[0].v,'Por favor sube lo de Torneo.');
   await as(1);assert.equal((await admin('ADMIN_RESET_TEMPLATE',{key:'reminder'})).title,'Te faltan comprobantes · {folio}');
   await as(4);await denied(()=>admin('ADMIN_SAVE_TEMPLATE',{key:'reminder',title:'x',body:'y'}),/SF_ADMIN_DENIED/);
  });
  await check('Secretarías and Claves presupuestales: manager adds, edits and deletes; repeats are saved and flagged; requisitions keep what was captured',async()=>{
   await as(3);await denied(()=>admin('ADMIN_STATE',{screen:'sutifinanzas_secretarias'}),/SF_ADMIN_DENIED/);
   await as(4);await denied(()=>admin('ADMIN_SAVE_SECRETARIAT',{clave:'40',name:'x'}),/SF_ADMIN_DENIED/);
   await as(1);let st=await admin('ADMIN_STATE',{screen:'sutifinanzas_secretarias'});assert.equal(st.secretariats.length,31);assert(st.secretariats.every(x=>!x.dup_clave&&!x.dup_name));
   assert.equal((await admin('ADMIN_STATE',{screen:'sutifinanzas_claves'})).budget_items.length,38);
   await denied(()=>admin('ADMIN_SAVE_SECRETARIAT',{clave:'doce',name:'x'}),/SF_CLAVE_INVALID/);
   await denied(()=>admin('ADMIN_SAVE_SECRETARIAT',{clave:'40',name:'  '}),/SF_FIELD_REQUIRED:name/);
   const nueva=await admin('ADMIN_SAVE_SECRETARIAT',{clave:'32',name:'Secretaría   Nueva'});assert.equal(nueva.clave,32);assert.equal(nueva.name,'Secretaría Nueva');assert.equal(nueva.dup_clave,false);
   const repetida=await admin('ADMIN_SAVE_SECRETARIAT',{clave:'12',name:'Otra secretaría'});assert.equal(repetida.dup_clave,true);assert.equal(repetida.dup_name,false);
   st=await admin('ADMIN_STATE',{screen:'sutifinanzas_secretarias'});assert.deepEqual(st.secretariats.filter(x=>x.dup_clave).map(x=>x.clave),[12,12]);
   const partida=await admin('ADMIN_SAVE_BUDGET_ITEM',{clave:'39',name:'renta de OFICINA'});assert.equal(partida.dup_name,true);assert.equal(partida.dup_clave,false);
   await as(2);const cat=await cmd('CATALOGS');assert.equal(cat.secretariats.length,33);assert.equal(cat.budget_items.length,39);assert(cat.secretariats.some(x=>x.id===nueva.id&&x.clave===32));
   // Editar: lo nuevo toma el nombre nuevo; lo ya pedido conserva el de la captura.
   await as(1);const ed=await admin('ADMIN_SAVE_SECRETARIAT',{id:4,clave:'4',name:'Secretaría de Organización y Propaganda'});assert.equal(ed.name,'Secretaría de Organización y Propaganda');
   await as(4);assert.equal((await cmd('GET',{id:req.id})).secretariat.name,'Secretaría de Organizacion y propaganda');
   assert.equal((await cmd('HOME')).member.secretariat.name,'Secretaría de Organización y Propaganda');
   let fresh=await cmd('SAVE_DRAFT',{name:'Nueva con nombre nuevo',needed_on:'2099-04-01',budget_item_id:18,locality:'Hermosillo',justification:'x'});
   assert.equal(fresh.secretariat.name,'Secretaría de Organización y Propaganda');assert.equal(fresh.budget_item.clave,18);
   // Eliminar: deja de aparecer; lo ya pedido conserva clave y nombre; un borrador debe elegir otra partida.
   await as(1);assert.equal((await admin('ADMIN_DELETE_BUDGET_ITEM',{id:18})).deleted,true);await denied(()=>admin('ADMIN_DELETE_BUDGET_ITEM',{id:18}),/SF_NOT_FOUND/);
   await as(4);let kept=await cmd('GET',{id:req.id});assert.equal(kept.budget_item.clave,18);assert.equal(kept.budget_item.name,'Papelería y artículos de oficina');assert.equal(kept.budget_item.id,null);
   await denied(()=>cmd('SAVE_DRAFT',{id:fresh.id,version:fresh.version,name:fresh.name,needed_on:'2099-04-01',budget_item_id:18,locality:'Hermosillo',justification:'x'}),/SF_BUDGET_ITEM_INVALID/);
   assert(!(await cmd('CATALOGS')).budget_items.some(x=>x.clave===18));
   await as(1);await admin('ADMIN_DELETE_SECRETARIAT',{id:4});
   await as(4);const home=await cmd('HOME');assert.equal(home.member.secretariat,null);assert.equal(home.member.can_request,false);
   kept=await cmd('GET',{id:req.id});assert.equal(kept.secretariat.clave,4);assert.equal(kept.secretariat.name,'Secretaría de Organizacion y propaganda');assert.equal(kept.requester_secretariat,'Secretaría de Organizacion y propaganda');
   // La persona sin secretaría se corrige a mano en Usuarios.
   await as(1);const m4=(await admin('ADMIN_STATE')).members.find(m=>m.name==='Persona Cuatro');assert.equal(m4.secretariat,null);
   assert.equal((await admin('ADMIN_UPDATE_MEMBER',{member_id:m4.id,version:m4.version,secretariat_id:nueva.id})).secretariat.clave,32);
   // Cada cambio queda en la cola de la copia al libro, en orden.
   const ops=(await sys("select payload from sutifinanzas_private.sheet_outbox where kind='catalog' order by id")).map(r=>r.payload.list+':'+r.payload.op+':'+(r.payload.after||r.payload.before).clave);
   assert.deepEqual(ops,['secretariats:add:32','secretariats:add:12','budget_items:add:39','secretariats:edit:4','budget_items:delete:18','secretariats:delete:4']);
  });
  await check('push worker: service role claims leased jobs with the sutifinanzas kind, receipts finish them, removed members are suppressed',async()=>{
   await as(1);await sys(`set role service_role`);
   const jobs=(await q('select * from public.claim_sutifinanzas_push_batch()')).map(r=>Object.values(r)[0]);
   assert(jobs.length>3);assert(jobs.every(j=>j.kind==='sutifinanzas'&&j.title&&j.body&&j.request_id));
   assert.equal(await val('select public.finish_sutifinanzas_push($1,$2,201) v',[jobs[0].id,jobs[0].lease_token]),true);
   assert.equal(await val('select public.finish_sutifinanzas_push($1,$2,201) v',[jobs[0].id,jobs[0].lease_token]),false);
   await sys(`update sutifinanzas_private.push_deliveries set status='pending',lease_until=null,next_attempt_at=now() where status='sending';update sutifinanzas_private.members set active=false where affiliate_id='${uid(4)}'`);
   await db.exec('set role service_role');const again=(await q('select * from public.claim_sutifinanzas_push_batch()')).map(r=>Object.values(r)[0]);
   assert(again.every(j=>j.subscription_id!==uid(104)));
   await sys(`update sutifinanzas_private.members set active=true where affiliate_id='${uid(4)}'`);
   assert.equal((await sys('select public.wake_sutifinanzas_push() v'))[0].v,null);
   await sys(`update sutifinanzas_private.push_deliveries set lease_until=now()-interval '1 second' where status='sending'`);
   assert.equal(Number((await sys('select public.wake_sutifinanzas_push() v'))[0].v),1);
   assert.match((await sys('select url from net.calls'))[0].url,/\/functions\/v1\/sutifinanzas-requisiciones$/);
  });
  await check('sheet copy: changes are queued while it is off and nothing is claimed; once on, requisitions and one list change at a time in order',async()=>{
   assert(Number((await sys("select count(*) v from sutifinanzas_private.sheet_outbox where kind='requisition'"))[0].v)>0);
   assert.equal((await sys("select count(*)::int v from sutifinanzas_private.sheet_outbox o join sutifinanzas_private.requisitions r on r.id=o.requisition_id where r.is_test"))[0].v,0);
   await db.exec('set role service_role');assert.equal((await q('select * from public.claim_sutifinanzas_sheet_batch()')).length,0);
   const snap=(await sys(`select public.sutifinanzas_sheet_snapshot('${req.id}') v`))[0].v;assert.equal(snap.folio,req.folio);
   assert.deepEqual(snap.requester_secretariat,{id:null,clave:4,name:'Secretaría de Organizacion y propaganda'});assert.deepEqual(snap.budget_item,{id:null,clave:18,name:'Papelería y artículos de oficina'});
   await sys('update sutifinanzas_private.settings set sheet_sync_enabled=true');
   assert.notEqual((await sys('select public.wake_sutifinanzas_push() v'))[0].v,null);
   await db.exec('set role service_role');let jobs=(await q('select * from public.claim_sutifinanzas_sheet_batch()')).map(r=>Object.values(r)[0]);
   const cats=jobs.filter(j=>j.kind==='catalog');assert.equal(cats.length,1);assert.deepEqual(cats[0].payload,{list:'secretariats',op:'add',before:null,after:{clave:32,name:'Secretaría Nueva'}});
   assert(jobs.some(j=>j.kind==='requisition'&&j.snapshot&&j.snapshot.folio===req.folio));
   await db.exec('set role service_role');assert.equal((await q('select * from public.claim_sutifinanzas_sheet_batch()')).length,0);
   assert.equal(await val('select public.finish_sutifinanzas_sheet_job($1,$2,true) v',[cats[0].job_id,cats[0].lease_token]),true);
   assert.equal(await val('select public.finish_sutifinanzas_sheet_job($1,$2,true) v',[cats[0].job_id,cats[0].lease_token]),false);
   jobs=(await q('select * from public.claim_sutifinanzas_sheet_batch()')).map(r=>Object.values(r)[0]);
   assert.deepEqual(jobs.map(j=>j.kind+':'+(j.payload&&j.payload.after.clave)),['catalog:12']);
   assert.equal((await sys('select has_function_privilege(\'authenticated\',\'public.finish_sutifinanzas_sheet_job(bigint,uuid,boolean,text)\',\'EXECUTE\') v'))[0].v,false);
   await sys('update sutifinanzas_private.settings set sheet_sync_enabled=false');
  });
  const tcBefore=(await sys(`select md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure)) me,md5(pg_get_functiondef('sutifinanzas_private.admin_screen(text)'::regprocedure)) screen,md5(pg_get_functiondef('sutifinanzas_private.admin_member()'::regprocedure)) member`))[0];
  const execFails=async sql=>{let error;try{await db.exec('reset role');await db.exec(sql);}catch(e){error=e;}try{await db.exec('rollback');}catch(_){}return error;};
  await check('take-control migration: guarded by the exact installed definitions; adds only real_member, not executable by browser roles',async()=>{
   assert.deepEqual(tcBefore,{me:'f7dacb2b623a6102f8b3fee5fae0ddf7',screen:'c6390e3dfeea3f76b4c665b15f59cfb3',member:'3110f9742600351b23f7dfd8682d0df6'});
   await db.exec('reset role');await db.exec(takeControlMigration);
   assert.equal((await sys("select has_function_privilege('authenticated','sutifinanzas_private.real_member()','EXECUTE') v"))[0].v,false);
   assert.match((await execFails(takeControlMigration)).message,/SF_TAKE_CONTROL_BASELINE_CHANGED/);
  });
  await check('tomar control: the operator acts as the attended person (card, capture, signature, authorization); Admin shows only what both can see and acts with the attended permissions; history keeps the real operator; with the module off a manager operator can still test; history and signatures are immutable',async()=>{
   await sys(`insert into admin_role_permissions select id,'affiliates.impersonate' from admin_roles where code='principal_admin' on conflict do nothing`);
   const stop=()=>sys(`update impersonation_sessions set ended_at=now() where ended_at is null`);
   const control=async n=>{await stop();await sys(`insert into impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id) values('${uid(1)}','${uid(n)}','Prueba aislada',now()+interval '15 minutes','isolated-session')`);await as(1);};
   const m4=(await sys(`select id from sutifinanzas_private.members where affiliate_id='${uid(4)}'`))[0].id;
   await control(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
   let d=await cmd('SAVE_DRAFT',{name:'Prueba con tomar control',needed_on:'2099-02-01',budget_item_id:35,locality:'Hermosillo',justification:'Prueba',beneficiaries:'3'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Engrapadora',quantity:'1',unit:'Pieza',unit_price:'100',vat_rate:'0'});
   assert.match((await cmd('SUBMIT',{id:d.id,signature:'saved'})).folio,/^REQ-\d{4}-\d+$/);
   await denied(()=>admin('ADMIN_STATE'),/SF_ADMIN_DENIED/);
   await control(3);assert.equal((await cmd('GET',{id:d.id})).can.decide,true);
   await cmd('DECIDE_REQUISITION',{id:d.id,decision:'approve',signature:'saved'});
   const ev=await sys(`select action,actor_member_id,actor_auth_user_id from sutifinanzas_private.events where requisition_id='${d.id}' and action in('SUBMITTED','CONCEPT_APPROVED') order by created_at`);
   assert.deepEqual(ev.map(e=>[e.action,e.actor_member_id,e.actor_auth_user_id]),[['SUBMITTED',m4,uid(1)],['CONCEPT_APPROVED',uid(203),uid(1)]]);
   await denied(()=>admin('ADMIN_STATE'),/SF_ADMIN_DENIED/);
   await sys(`delete from sutifinanzas_private.grants where member_id='${uid(202)}' and permission='manage'`);
   await control(2);assert.equal((await admin('ADMIN_STATE')).can_manage,false);
   await denied(()=>admin('ADMIN_SAVE_SECRETARIAT',{clave:77,name:'Prueba'}),/SF_MANAGE_DENIED/);
   await sys(`insert into sutifinanzas_private.grants(member_id,permission) values('${uid(202)}','manage')`);
   await as(1);assert.equal((await admin('ADMIN_STATE')).can_manage,true);
   await sys('update sutifinanzas_private.settings set enabled=false');
   await control(3);assert.equal((await cmd('HOME')).member.name,'Persona Tres');
   await stop();await as(3);assert.equal((await cmd('HOME')).member,null);
   await as(1);assert.equal((await cmd('HOME')).member.name,'Persona Uno');
   await sys('update sutifinanzas_private.settings set enabled=true');
   await denied(()=>sys(`update sutifinanzas_private.events set note='x'`),/SF_HISTORY_IMMUTABLE/);
   await denied(()=>sys(`delete from sutifinanzas_private.signatures`),/SF_HISTORY_IMMUTABLE/);
  });
  const it=async c=>Number((await sys(`select id from sutifinanzas_private.budget_items where clave=${c} order by id limit 1`))[0].id);
  const ids=async t=>(await val('select public.sutifinanzas_find_items($1) v',[t])).map(x=>x.id);
  await check('partida search migration: only new objects; the history load maps each clave to its current partida and replaces the previous load; browser roles cannot read or load it',async()=>{
   await db.exec('reset role');await db.exec(hintsMigration);
   assert.match((await execFails(hintsMigration)).message,/SF_HINTS_ALREADY_APPLIED/);
   assert.equal(await val("select sutifinanzas_private.norm_words('Hojas  Blancas, tamaño CARTA para la oficina') v"),'hoja blanca tamano carta oficina');
   const load=async p=>(await sys(`select sutifinanzas_private.load_glide_hints($1::jsonb) v`,[JSON.stringify(p)]))[0].v;
   assert.deepEqual(await load([['Prueba',24],['Otra prueba',24]]),{rows:2,pairs:2,items:1});
   const pairs=[['Hojas blancas tamaño carta','24'],['HOJAS BLANCAS',24],['Hojas blancas',24],['Hoja membretada',19],['Renta de sillas',12],['Sillas plegables',12],['Silla ejecutiva',35],
    ['Gasolina',5],['Plumones de colores',24],['Hojas recicladas',18],['Concepto sin clave',''],['Clave que no existe',999],['  ',12]];
   assert.deepEqual(await load(pairs),{rows:8,pairs:13,items:5});
   assert.equal(Number(await val("select count(*) v from sutifinanzas_private.item_hints where words='hoja blanca'")),1);
   assert.equal(Number(await val("select uses v from sutifinanzas_private.item_hints where words='hoja blanca'")),2);
   assert.deepEqual(await sys(`select has_table_privilege('authenticated','sutifinanzas_private.item_hints','select') t,has_function_privilege('authenticated','sutifinanzas_private.load_glide_hints(jsonb)','execute') l,
    has_function_privilege('anon','public.sutifinanzas_find_items(text)','execute') a,has_function_privilege('authenticated','public.sutifinanzas_find_items(text)','execute') u`),[{t:false,l:false,a:false,u:true}]);
  });
  await check('partida search: what will be bought suggests its partida (history + approved SutiApp concepts); only partida numbers reach the browser; deleted partidas drop out; non-members are denied',async()=>{
   await as(4);
   assert.equal((await ids('hojas blancas'))[0],await it(24));assert.equal((await ids('HOJAS'))[0],await it(24));assert.equal((await ids('plumon'))[0],await it(24));
   assert.deepEqual(await ids('sillas'),[await it(12),await it(35)]);assert.deepEqual(await ids('silla plegable'),[await it(12),await it(35)]);
   assert.deepEqual(await ids(''),[]);assert.deepEqual(await ids('de la'),[]);assert.deepEqual(await ids('reciclada'),[]);
   assert.deepEqual(Object.keys((await val('select public.sutifinanzas_find_items($1) v',['hojas']))[0]).sort(),['id','score']);
   assert.deepEqual(await ids('cartucho'),[]);
   let d=await cmd('SAVE_DRAFT',{name:'Tinta para impresora',needed_on:'2099-03-01',budget_item_id:await it(21),locality:'Hermosillo',justification:'Prueba de partida',beneficiaries:'3'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Cartuchos de tinta',quantity:'2',unit:'Pieza',unit_price:'100',vat_rate:'0'});
   await cmd('SUBMIT',{id:d.id,signature:'saved'});
   let z=await cmd('SAVE_DRAFT',{name:'Calzado',needed_on:'2099-03-01',budget_item_id:await it(34),locality:'Hermosillo',justification:'Prueba de partida',beneficiaries:'3'});
   z=await cmd('SAVE_CONCEPT',{requisition_id:z.id,description:'Zapatos tácticos',quantity:'1',unit:'Pieza',unit_price:'100',vat_rate:'0'});
   await cmd('SUBMIT',{id:z.id,signature:'saved'});
   assert.deepEqual(await ids('cartucho'),[]);
   await as(3);await cmd('DECIDE_REQUISITION',{id:d.id,decision:'approve',signature:'saved'});
   await as(4);assert.deepEqual(await ids('cartuchos de tinta'),[await it(21)]);assert.deepEqual(await ids('zapatos'),[]);
   await as(1);await admin('ADMIN_DELETE_BUDGET_ITEM',{id:await it(19)});await as(4);assert.deepEqual(await ids('membretada'),[]);
   await as(99);await denied(()=>ids('hojas'),/SF_ACCESS_DENIED/);
   await as(0);await denied(()=>ids('hojas'),/permission denied/);
  });
  const SNAP_MD5='de296d44936d2cb1cf2c0db761c0ad00';
  const snapMd5=async()=>(await sys("select md5(pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure)) v"))[0].v;
  const outbox=async id=>(await sys(`select reason from sutifinanzas_private.sheet_outbox where requisition_id='${id}' order by id`)).map(r=>r.reason);
  const snapOf=async id=>(await sys(`select public.sutifinanzas_sheet_snapshot('${id}') v`))[0].v;
  await check('workbook delete migration: guarded by the exact installed snapshot (same hash as production); adds only a module trigger and its function, not executable by browser roles',async()=>{
   assert.equal(await snapMd5(),SNAP_MD5);
   await db.exec('reset role');await db.exec(deleteMigration);
   assert.match((await execFails(deleteMigration)).message,/SF_SHEET_DELETE_ALREADY_APPLIED/);
   assert.notEqual(await snapMd5(),SNAP_MD5);
   assert.deepEqual(await sys(`select has_function_privilege('authenticated','sutifinanzas_private.queue_sheet_on_delete()','execute') a,has_function_privilege('anon','sutifinanzas_private.queue_sheet_on_delete()','execute') n,
    has_function_privilege('authenticated','public.sutifinanzas_sheet_snapshot(uuid)','execute') u,(select count(*)::int from pg_trigger where tgname='sutifinanzas_requisition_sheet_delete') t`),[{a:false,n:false,u:false,t:1}]);
  });
  await check('workbook delete: deleting a sent requisition queues «deleted» and its snapshot says so (with every product); recovering queues «restored»; drafts, test folios and Glide rows are never queued',async()=>{
   await as(4);
   let d=await cmd('SAVE_DRAFT',{name:'Para borrar del libro',needed_on:'2099-04-01',budget_item_id:await it(24),locality:'Hermosillo',justification:'Prueba de borrado',beneficiaries:'3'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Hojas',quantity:'1',unit:'Paquete',unit_price:'90',vat_rate:'0'});
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Clips',quantity:'1',unit:'Caja',unit_price:'20',vat_rate:'0'});
   const sent=await cmd('SUBMIT',{id:d.id,signature:'saved'});assert.match(sent.folio,/^REQ-\d{4}-\d+$/);
   assert.deepEqual(await outbox(sent.id),['submitted']);
   await as(4);assert.equal((await cmd('DELETE',{id:sent.id,reason:'Ya no se necesita'})).state,'deleted');
   assert.deepEqual(await outbox(sent.id),['submitted','deleted']);
   const snap=await snapOf(sent.id);assert.equal(snap.state,'deleted');assert.equal(snap.folio,sent.folio);assert.equal(snap.concepts.length,2);
   await as(4);await cmd('UNDELETE',{id:sent.id});
   assert.deepEqual(await outbox(sent.id),['submitted','deleted','restored']);assert.notEqual((await snapOf(sent.id)).state,'deleted');
   await as(4);const z=await cmd('SAVE_DRAFT',{name:'Borrador',needed_on:'2099-04-01',budget_item_id:await it(24),locality:'Hermosillo',justification:'x'});
   await cmd('DELETE',{id:z.id,reason:'No va'});await cmd('UNDELETE',{id:z.id});
   assert.deepEqual(await outbox(z.id),[]);assert.equal(await snapOf(z.id),null);
   const t=(await sys(`select r.id from sutifinanzas_private.requisitions r where r.is_test and r.status='submitted' and r.member_id='${uid(202)}'
    and not exists(select 1 from sutifinanzas_private.concepts c where c.requisition_id=r.id and c.status='approved') limit 1`))[0].id;
   await as(2);await cmd('DELETE',{id:t,reason:'Era prueba'});assert.equal(await snapOf(t),null);await cmd('UNDELETE',{id:t});
   assert.deepEqual(await outbox(t),[]);
   const g=(await sys(`select id from sutifinanzas_private.requisitions where source='glide' and status='submitted' limit 1`))[0].id;
   await sys(`update sutifinanzas_private.requisitions set status='deleted',deleted_from='submitted' where id='${g}'`);assert.equal(await snapOf(g),null);
   await sys(`update sutifinanzas_private.requisitions set status='submitted',deleted_from=null where id='${g}'`);
   assert.deepEqual(await outbox(g),[]);
   // Con la copia encendida, la requisición eliminada sale una vez, con estado «deleted».
   await as(4);await cmd('DELETE',{id:sent.id,reason:'Ahora sí'});
   await sys('update sutifinanzas_private.settings set sheet_sync_enabled=true');
   await db.exec('set role service_role');const jobs=(await q('select * from public.claim_sutifinanzas_sheet_batch()')).map(r=>Object.values(r)[0]);
   const mine=jobs.filter(j=>j.requisition_id===sent.id);assert.equal(mine.length,1);assert.equal(mine[0].snapshot.state,'deleted');assert.equal(mine[0].snapshot.concepts.length,2);
   assert.equal(await val('select public.finish_sutifinanzas_sheet($1,$2,true) v',[sent.id,mine[0].lease_token]),true);
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.sheet_outbox where requisition_id='${sent.id}' and status<>'done'`))[0].v,0);
   await sys('update sutifinanzas_private.settings set sheet_sync_enabled=false');
  });
  const card=()=>val('select public.sutifinanzas_home_card() v');
  const setCard=s=>val('select public.sutifinanzas_set_home_card($1) v',[s]);
  const endTC=()=>sys(`update impersonation_sessions set ended_at=now() where ended_at is null`);
  const attend=async n=>{await endTC();await sys(`insert into impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id) values('${uid(1)}','${uid(n)}','Prueba aislada',now()+interval '15 minutes','isolated-session')`);await as(1);};
  const HOME_SRC_0100='7b74f5a4826c190302b9e9cffe856e01';
  const homeSrc=async()=>(await sys(`select md5(prosrc) v from pg_proc where oid='public.sutifinanzas_home_card()'::regprocedure`))[0].v;
  const homeMeta=async()=>(await sys(`select proacl::text a,prosecdef s,provolatile p,proconfig::text c from pg_proc where oid='public.sutifinanzas_home_card()'::regprocedure`))[0];
  const setterDef=async()=>(await sys(`select md5(pg_get_functiondef('public.sutifinanzas_set_home_card(boolean)'::regprocedure)) v`))[0].v;
  await check('home card migration: only new objects (one-row table with forced RLS, two entry points for signed-in people); browser roles cannot read the table; a second run is refused',async()=>{
   await db.exec('reset role');await db.exec(homeMigration);
   assert.match((await execFails(homeMigration)).message,/SF_HOME_CARD_ALREADY_APPLIED/);
   assert.deepEqual(await sys(`select (select count(*)::int from sutifinanzas_private.home_card) r,(select shown from sutifinanzas_private.home_card) s,
    (select relforcerowsecurity from pg_class where oid='sutifinanzas_private.home_card'::regclass) f,has_table_privilege('authenticated','sutifinanzas_private.home_card','select') ts,
    has_function_privilege('anon','public.sutifinanzas_home_card()','execute') ah,has_function_privilege('anon','public.sutifinanzas_set_home_card(boolean)','execute') aset,
    has_function_privilege('authenticated','public.sutifinanzas_home_card()','execute') uh,has_function_privilege('authenticated','public.sutifinanzas_set_home_card(boolean)','execute') uset`),
    [{r:1,s:true,f:true,ts:false,ah:false,aset:false,uh:true,uset:true}]);
  });
  await check('home card: on (as applied) everyone in the module sees it; off only managers see it and, under Tomar control by a manager, the attended person; only a manager on Permisos switches it, with history; the module keeps working',async()=>{
   for(const n of [1,2,3,4,5]){await as(n);assert.deepEqual(await card(),{shown:true,visible:true});}
   await as(6);assert.deepEqual(await card(),{shown:true,visible:false});
   await as(null);await denied(()=>card(),/permission denied/);await denied(()=>setCard(false),/permission denied/);
   for(const n of [3,4]){await as(n);await denied(()=>setCard(false),/SF_ADMIN_DENIED/);}
   await as(1);await denied(()=>setCard(null),/SF_FIELD_REQUIRED:shown/);
   assert.deepEqual(await setCard(false),{shown:false});
   for(const [n,v] of [[1,true],[2,true],[3,false],[4,false],[5,false],[6,false]]){await as(n);assert.deepEqual(await card(),{shown:false,visible:v});}
   await as(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
   await as(3);assert.equal((await cmd('HOME')).member.name,'Persona Tres');
   const stop=()=>sys(`update impersonation_sessions set ended_at=now() where ended_at is null`);
   const control=async n=>{await stop();await sys(`insert into impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id) values('${uid(1)}','${uid(n)}','Prueba aislada',now()+interval '15 minutes','isolated-session')`);await as(1);};
   for(const n of [3,4]){await control(n);assert.deepEqual(await card(),{shown:false,visible:true});}
   await denied(()=>setCard(true),/SF_ADMIN_DENIED/);
   await sys(`delete from sutifinanzas_private.grants where member_id='${uid(201)}' and permission='manage'`);
   await control(3);assert.deepEqual(await card(),{shown:false,visible:false});
   await sys(`insert into sutifinanzas_private.grants(member_id,permission) values('${uid(201)}','manage')`);
   await stop();
   await as(2);assert.deepEqual(await setCard(true),{shown:true});
   await as(3);assert.deepEqual(await card(),{shown:true,visible:true});
   const ev=await sys(`select action,before_data b,after_data a,actor_auth_user_id u from sutifinanzas_private.events where action like 'HOME_CARD_%' order by created_at`);
   assert.deepEqual(ev.map(e=>[e.action,e.b.shown,e.a.shown,e.u]),[['HOME_CARD_HIDDEN',true,false,uid(1)],['HOME_CARD_SHOWN',false,true,uid(2)]]);
  });
  await check('home card tal cual migration: replaces only the card reader created by 20261228000100 (same grants, security and settings; the switch setter untouched); a second run is refused',async()=>{
   assert.equal(await homeSrc(),HOME_SRC_0100);
   const meta=await homeMeta(),setter=await setterDef(),row=await sys('select shown,version from sutifinanzas_private.home_card');
   await db.exec('reset role');await db.exec(homeTalCual);
   assert.match((await execFails(homeTalCual)).message,/SF_HOME_CARD_TAL_CUAL_ALREADY_APPLIED/);
   assert.notEqual(await homeSrc(),HOME_SRC_0100);
   assert.deepEqual(await homeMeta(),meta);assert.equal(await setterDef(),setter);
   assert.deepEqual(await sys('select shown,version from sutifinanzas_private.home_card'),row);
  });
  await check('home card tal cual: off, Tomar control shows exactly what the attended person sees (a manager attended sees it, anyone else does not); the module still acts as the attended person; on, everyone in the module sees it',async()=>{
   await as(1);assert.deepEqual(await setCard(false),{shown:false});
   for(const [n,v] of [[1,true],[2,true],[3,false],[4,false],[5,false],[6,false]]){await as(n);assert.deepEqual(await card(),{shown:false,visible:v});}
   for(const [n,v] of [[2,true],[3,false],[4,false],[5,false]]){await attend(n);assert.deepEqual(await card(),{shown:false,visible:v});}
   await attend(3);assert.equal((await cmd('HOME')).member.name,'Persona Tres');
   await denied(()=>setCard(true),/SF_ADMIN_DENIED/);
   await endTC();
   await as(1);assert.deepEqual(await setCard(true),{shown:true});
   for(const n of [3,4]){await attend(n);assert.deepEqual(await card(),{shown:true,visible:true});}
   await endTC();
  });
  // ── Rediseño · etapa 2 (quien pide): monto programado, documento o casilla, tipo de documento, IVA de otro %, candado ──
  const PIDE_MD5={cmd:'705e48289bcac8131f02d6c372dba9b3',summ:'bffbd9473e4344d0328ab309c4b111d2',conc:'19ed6cd30707cb9ea0d0b3206f9f5586',files:'cb49d9dcff197ec5f578e23c1e7ab6e3'};
  const pideMd5=async(names=['public.sutifinanzas_command','sutifinanzas_private.summary_json','sutifinanzas_private.concept_json','sutifinanzas_private.files_json'])=>(await sys(`select
   md5(replace(pg_get_functiondef('${names[0]}(text,jsonb)'::regprocedure),'${names[0]}(','public.sutifinanzas_command(')) cmd,
   md5(replace(pg_get_functiondef('${names[1]}(uuid,uuid)'::regprocedure),'${names[1]}(','sutifinanzas_private.summary_json(')) summ,
   md5(replace(pg_get_functiondef('${names[2]}(uuid,uuid)'::regprocedure),'${names[2]}(','sutifinanzas_private.concept_json(')) conc,
   md5(replace(pg_get_functiondef('${names[3]}(text,uuid)'::regprocedure),'${names[3]}(','sutifinanzas_private.files_json(')) files`))[0];
  const BASES=['sutifinanzas_private.command_base','sutifinanzas_private.summary_base','sutifinanzas_private.concept_base','sutifinanzas_private.files_base'];
  const vatRules=async()=>(await sys(`select conname,pg_get_constraintdef(oid) d from pg_constraint where conname in('concepts_vat_rate_check','change_requests_new_vat_rate_check') order by conname`)).map(r=>r.d);
  const VAT_BEFORE=['CHECK (((new_vat_rate IS NULL) OR (new_vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16]))))','CHECK ((vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16])))'];
  const cmdAcl=async()=>(await sys(`select proacl::text a,prosecdef s,proconfig::text c from pg_proc where oid='public.sutifinanzas_command(text,jsonb)'::regprocedure`))[0];
  let pideAcl,pideReq;
  await check('rediseño quien pide migration: guarded by the exact installed definitions (production hashes); the 4 functions kept byte for byte as *_base; 3 new tables with forced RLS; only the 2 VAT rules change; browser roles cannot run the copies; a second run is refused',async()=>{
   assert.deepEqual(await pideMd5(),PIDE_MD5);assert.deepEqual(await vatRules(),VAT_BEFORE);pideAcl=await cmdAcl();
   await db.exec('reset role');await db.exec(pideMigration);
   assert.match((await execFails(pideMigration)).message,/SF_REDISENO_PIDE_ALREADY_APPLIED/);
   assert.deepEqual(await pideMd5(BASES),PIDE_MD5);assert.notEqual((await pideMd5()).cmd,PIDE_MD5.cmd);
   assert.deepEqual(await cmdAcl(),pideAcl);
   assert.equal(Number((await sys("select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in('requisition_plans','concept_docs','file_doc_types') and c.relrowsecurity and c.relforcerowsecurity"))[0].v),3);
   assert.deepEqual(await vatRules(),['CHECK (((new_vat_rate IS NULL) OR ((new_vat_rate >= (0)::numeric) AND (new_vat_rate < (1)::numeric))))','CHECK (((vat_rate >= (0)::numeric) AND (vat_rate < (1)::numeric)))']);
   for(const b of BASES)assert.equal((await sys(`select has_function_privilege('authenticated','${b}(${b.endsWith('command_base')?'text,jsonb':b.endsWith('files_base')?'text,uuid':'uuid,uuid'})','EXECUTE') v`))[0].v,false);
   await as(4);await denied(()=>q('select * from sutifinanzas_private.requisition_plans'),/permission denied/);
   assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('rediseño quien pide: monto programado (needed to send, kept while a draft, a change after sending goes to the history); each concept needs its document or «Aún no tengo cotización»; files say what document they are; IVA of any whole percent; the list searches by folio or project name',async()=>{
   const full=x=>({id:x.id,version:x.version,name:x.name,needed_on:x.needed_on,budget_item_id:x.budget_item&&x.budget_item.id,locality:x.locality,justification:x.justification,beneficiaries:x.beneficiaries==null?'':String(x.beneficiaries)});
   await as(4);const BI=(await cmd('CATALOGS')).budget_items[0].id;let d=await cmd('SAVE_DRAFT',{name:'Asamblea Anual',needed_on:'2099-04-01',budget_item_id:BI,locality:'Hermosillo',justification:'Viáticos y papelería para la asamblea',beneficiaries:'100',step:1});
   assert.equal(d.planned_total,null);
   await denied(()=>cmd('SAVE_DRAFT',{...full(d),planned_total:'0'}),/SF_NUMBER_INVALID:planned_total/);
   await denied(()=>cmd('SAVE_DRAFT',{...full(d),planned_total:'12.345'}),/SF_NUMBER_INVALID:planned_total/);
   d=await cmd('SAVE_DRAFT',{...full(d),planned_total:'5000'});assert.equal(Number(d.planned_total),5000);
   d=await cmd('SAVE_DRAFT',{...full(d),planned_total:''});assert.equal(Number(d.planned_total),5000);
   const qf=await cmd('FILE_PREPARE',{requisition_id:d.id,kind:'quote',name:'cotizacion.pdf',mime:'application/pdf',size:900});
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${qf.path}','{"size":900}')`);await as(4);await cmd('FILE_READY',{file_id:qf.file_id});
   await denied(()=>cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Tóner',quantity:'1',unit:'Paquete',unit_price:'1',vat_rate:'0.16',quote_file_ids:[qf.file_id],doc_types:{[qf.file_id]:'recibo'}}),/SF_DOC_TYPE_INVALID/);
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Tóner y papelería',provider:'Papelería La Central',quantity:'1',unit:'Paquete',unit_price:'2137.93',vat_rate:'0.16',quote_file_ids:[qf.file_id],doc_types:{[qf.file_id]:'factura'}});
   const c1=d.concepts.find(c=>c.description==='Tóner y papelería');assert.equal(c1.quotes[0].doc_type,'factura');assert.equal(c1.no_quote,false);assert.equal(Number(c1.total),2480);
   await denied(()=>cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Viáticos',quantity:'1',unit:'Servicio',unit_price:'100',vat_rate:'0.105'}),/SF_VAT_INVALID/);
   await denied(()=>cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Viáticos',quantity:'1',unit:'Servicio',unit_price:'100',vat_rate:'1'}),/SF_VAT_INVALID/);
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Viáticos a Navojoa',provider:'Comisión sindical',quantity:'1',unit:'Servicio',unit_price:'1850',vat_rate:'0.11'});
   let c2=d.concepts.find(c=>c.description==='Viáticos a Navojoa');assert.equal(Number(c2.vat_rate),0.11);assert.equal(Number(c2.total),2053.5);
   assert.equal(d.counts.missing_quote,1);assert.equal(d.counts.no_quote,0);
   await denied(()=>cmd('SUBMIT',{id:d.id,signature:SIG}),/SF_QUOTE_REQUIRED/);
   d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,concept_id:c2.id,concept_version:c2.version,description:c2.description,provider:c2.provider,quantity:'1',unit:'Servicio',unit_price:'1850',vat_rate:'0.11',no_quote:true});
   assert.equal(d.concepts.find(c=>c.id===c2.id).no_quote,true);assert.equal(d.counts.missing_quote,0);assert.equal(d.counts.no_quote,1);
   const nop=await cmd('SAVE_DRAFT',{name:'Sin programado',needed_on:'2099-04-01',budget_item_id:BI,locality:'Hermosillo',justification:'Prueba sin monto programado'});
   await cmd('SAVE_CONCEPT',{requisition_id:nop.id,description:'Algo',quantity:'1',unit:'Pieza',unit_price:'10',vat_rate:'0',no_quote:true});
   await denied(()=>cmd('SUBMIT',{id:nop.id,signature:SIG}),/SF_FIELD_REQUIRED:planned_total/);
   d=await cmd('SAVE_DRAFT',{...full(d),planned_total:'4000'});
   const sent=await cmd('SUBMIT',{id:d.id,signature:SIG});pideReq=sent;
   assert.equal(sent.state,'review');assert.equal(Number(sent.planned_total),4000);assert.equal(Number(sent.total),4533.5);assert.equal(Number(sent.proved_total),0);
   assert((await cmd('LIST',{scope:'mine',q:sent.folio})).some(x=>x.id===sent.id&&Number(x.planned_total)===4000));
   assert((await cmd('LIST',{scope:'mine',q:'ASAMBLEA'})).some(x=>x.id===sent.id));
   assert.equal((await cmd('LIST',{scope:'mine',q:'no existe ningún proyecto así'})).length,0);
   await as(3);await cmd('DECIDE_REQUISITION',{id:sent.id,decision:'info',text:'¿Puedes ajustar lo programado?'});
   await as(4);let s=await cmd('GET',{id:sent.id});
   await denied(()=>cmd('SAVE_DRAFT',{...full(s),planned_total:''}),/SF_FIELD_REQUIRED:planned_total/);
   s=await cmd('SAVE_DRAFT',{...full(s),planned_total:'4600'});assert.equal(Number(s.planned_total),4600);
   const pc=(await cmd('HISTORY',{id:sent.id})).find(e=>e.action==='PLANNED_CHANGED');assert.equal(Number(pc.before.planned_total),4000);assert.equal(Number(pc.after.planned_total),4600);
   await denied(()=>cmd('SAVE_CONCEPT',{requisition_id:sent.id,description:'Lonas',quantity:'2',unit:'Pieza',unit_price:'100',vat_rate:'0.16'}),/SF_QUOTE_REQUIRED/);
   assert.equal((await cmd('GET',{id:sent.id})).concepts.filter(c=>c.description==='Lonas').length,0);
   const copy=await cmd('DUPLICATE',{id:sent.id});assert.equal(Number(copy.planned_total),4600);
   assert.equal(copy.concepts.find(c=>c.description==='Viáticos a Navojoa').no_quote,true);assert.equal(copy.concepts.find(c=>c.description==='Tóner y papelería').quotes[0].doc_type,'factura');
  });
  await check('rediseño candado: with its receipt accepted a concept can no longer be asked to change and a pending change can only be rejected; a closed requisition takes no added expense; the requester still sees everything',async()=>{
   const upReceipt=async(reqId,conceptId,total)=>{await as(4);const f=await cmd('FILE_PREPARE',{requisition_id:reqId,kind:'receipt',name:'ticket.pdf',mime:'application/pdf',size:100});
    await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":100}')`);await as(4);await cmd('FILE_READY',{file_id:f.file_id});
    return cmd('SAVE_RECEIPT',{concept_id:conceptId,receipt:{kind:'ticket',total:String(total),paid_on:'2026-12-20',payment:'efectivo',refund:false},file_ids:[f.file_id]});};
   await as(3);let d=await cmd('DECIDE_REQUISITION',{id:pideReq.id,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');
   const [a,b]=['Tóner y papelería','Viáticos a Navojoa'].map(n=>d.concepts.find(c=>c.description===n));
   d=await upReceipt(pideReq.id,a.id,2480);assert.equal(Number(d.proved_total),2480);
   await as(4);d=await cmd('REQUEST_CHANGE',{concept_id:a.id,kind:'change',quantity:'2',unit_price:'2137.93',vat_rate:'0.16',reason:'Hacen falta dos'});
   const ch=d.concepts.find(c=>c.id===a.id).change;
   await as(2);d=await cmd('REVIEW_RECEIPT',{receipt_id:d.concepts.find(c=>c.id===a.id).receipts[0].id,decision:'accept'});
   await as(3);await denied(()=>cmd('DECIDE_CHANGE',{change_id:ch.id,decision:'approve',signature:'saved'}),/SF_CONCEPT_PROVED/);
   d=await cmd('DECIDE_CHANGE',{change_id:ch.id,decision:'reject',note:'Ya se comprobó'});assert.equal(d.concepts.find(c=>c.id===a.id).change.status,'rejected');
   await as(4);await denied(()=>cmd('REQUEST_CHANGE',{concept_id:a.id,kind:'remove',reason:'Ya no'}),/SF_CONCEPT_PROVED/);
   const rc=(await cmd('GET',{id:pideReq.id})).concepts.find(c=>c.id===a.id).receipts[0];assert.equal(rc.status,'accepted');assert.equal(rc.files.length,1);
   await denied(()=>cmd('SAVE_RECEIPT',{receipt_id:rc.id,receipt:{kind:'ticket',total:'1',paid_on:'2026-12-20',payment:'efectivo',refund:false}}),/SF_RECEIPT_LOCKED/);
   d=await upReceipt(pideReq.id,b.id,2053.5);
   await as(2);d=await cmd('REVIEW_RECEIPT',{receipt_id:d.concepts.find(c=>c.id===b.id).receipts[0].id,decision:'accept'});assert.equal(d.state,'closed');
   await as(4);await denied(()=>cmd('ADD_EXPENSE',{requisition_id:pideReq.id,description:'Hielo',reason:'Calor',receipt:{kind:'ticket',total:'50',paid_on:'2026-12-20',payment:'efectivo',refund:false},file_ids:[]}),/SF_REQUISITION_CLOSED/);
   d=await cmd('GET',{id:pideReq.id});assert.equal(d.state,'closed');assert.equal(Number(d.proved_total),4533.5);assert.equal(d.can.edit,false);assert.equal(d.can.delete,false);
  });
  // ── Rediseño · etapa 3 (quien autoriza): motivo al pasar de lo programado, revisión de Finanzas en el detalle ──
  const AUT_MD5={cmd:'793a2e5e8cf2d13145853279db48c994',detail:'33398fde8e306b1b4a30a1b6102aaae3'};
  const autMd5=async(names=['public.sutifinanzas_command','sutifinanzas_private.detail_json'])=>(await sys(`select
   md5(replace(pg_get_functiondef('${names[0]}(text,jsonb)'::regprocedure),'${names[0]}(','public.sutifinanzas_command(')) cmd,
   md5(replace(pg_get_functiondef('${names[1]}(uuid,uuid)'::regprocedure),'${names[1]}(','sutifinanzas_private.detail_json(')) detail`))[0];
  const AUT_COPIES=['sutifinanzas_private.command_pide','sutifinanzas_private.detail_base'];
  const autMigration=read('supabase/migrations/20261228000400_sutifinanzas_rediseno_autoriza.sql');
  const autRecovery=read('supabase/recovery/20261228000400_sutifinanzas_rediseno_autoriza.sql');
  const sendReq=async(name,planned,concepts)=>{await as(4);const BI=(await cmd('CATALOGS')).budget_items[0].id;
   let d=await cmd('SAVE_DRAFT',{name,needed_on:'2099-06-01',budget_item_id:BI,locality:'Hermosillo',justification:'Prueba de lo programado',planned_total:String(planned)});
   for(const [description,price] of concepts)d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description,quantity:'1',unit:'Pieza',unit_price:String(price),vat_rate:'0',no_quote:true});
   return cmd('SUBMIT',{id:d.id,signature:SIG});};
  let autAcl,overReq;
  await check('rediseño quien autoriza migration: needs stage 2 and the exact installed definitions; entry and detail kept byte for byte as command_pide / detail_base; 2 new tables with forced RLS; browser roles cannot run the copies; a second run is refused',async()=>{
   assert.deepEqual(await autMd5(),AUT_MD5);autAcl=await cmdAcl();
   await db.exec('reset role');await db.exec(autMigration);
   assert.match((await execFails(autMigration)).message,/SF_REDISENO_AUTORIZA_ALREADY_APPLIED/);
   assert.deepEqual(await autMd5(AUT_COPIES),AUT_MD5);assert.notEqual((await autMd5()).cmd,AUT_MD5.cmd);assert.notEqual((await autMd5()).detail,AUT_MD5.detail);
   assert.deepEqual(await cmdAcl(),autAcl);
   assert.equal(Number((await sys("select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in('approval_reasons','finance_reviews') and c.relrowsecurity and c.relforcerowsecurity"))[0].v),2);
   for(const b of AUT_COPIES)assert.equal((await sys(`select has_function_privilege('authenticated','${b}(${b.endsWith('command_pide')?'text,jsonb':'uuid,uuid'})','EXECUTE') v`))[0].v,false);
   await as(4);await denied(()=>q('select * from sutifinanzas_private.approval_reasons'),/permission denied/);
   assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('rediseño quien autoriza: within lo programado it authorizes as today; when what is authorized would pass it, only with a reason (whole requisition or one concept), kept in its table and in the history, seen by the requester; a replay stores nothing twice; Finanzas review shows in the detail',async()=>{
   const over=await sendReq('Torneo de aniversario',1000,[['Balones',600],['Trofeos',700]]);overReq=over;
   assert.equal(over.approval_reasons.length,0);assert.equal(over.finance_review,null);assert(over.finance_reviewers.some(p=>p.name==='Persona Dos'));
   const [a,b]=['Balones','Trofeos'].map(n=>over.concepts.find(c=>c.description===n));
   await as(3);await denied(()=>cmd('DECIDE_REQUISITION',{id:over.id,decision:'approve',signature:'saved'}),/SF_REASON_REQUIRED/);
   let d=await cmd('GET',{id:over.id});assert.equal(d.state,'review');assert.equal(d.counts.approved,0);
   d=await cmd('DECIDE_CONCEPT',{concept_id:a.id,concept_version:a.version,decision:'approve',signature:'saved'});assert.equal(d.counts.approved,1);assert.equal(d.approval_reasons.length,0);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:b.id,concept_version:b.version,decision:'approve',signature:'saved'}),/SF_REASON_REQUIRED/);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:b.id,concept_version:b.version,decision:'approve',signature:'saved',reason:'   '}),/SF_REASON_REQUIRED/);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:b.id,concept_version:b.version,decision:'approve',signature:'saved',reason:'x'.repeat(1001)}),/SF_FIELD_TOO_LONG:reason/);
   assert.equal((await cmd('GET',{id:over.id})).counts.approved,1);
   const act=require('crypto').randomUUID();
   d=await cmd('DECIDE_CONCEPT',{concept_id:b.id,concept_version:b.version,decision:'approve',signature:'saved',reason:'Es una urgencia',action_id:act});
   assert.equal(d.state,'approved');assert.equal(d.approval_reasons.length,1);
   const ar=d.approval_reasons[0];assert.equal(ar.reason,'Es una urgencia');assert.equal(ar.concept,'Trofeos');assert.equal(Number(ar.over),300);assert.equal(Number(ar.planned_total),1000);assert.equal(ar.by.name,'Persona Tres');
   assert.equal((await cmd('DECIDE_CONCEPT',{concept_id:b.id,concept_version:b.version,decision:'approve',signature:'saved',reason:'Es una urgencia',action_id:act})).replayed,true);
   assert.equal(Number((await sys('select count(*)::int v from sutifinanzas_private.approval_reasons'))[0].v),1);
   const ev=(await cmd('HISTORY',{id:over.id})).filter(e=>e.action==='OVER_PLANNED_APPROVED');assert.equal(ev.length,1);assert.equal(ev[0].note,'Es una urgencia');assert.equal(Number(ev[0].after.over),300);
   await as(4);d=await cmd('GET',{id:over.id});assert.equal(d.approval_reasons[0].reason,'Es una urgencia');
   // Requisición completa por encima: con motivo se autoriza todo de una vez; rechazar no pide motivo de lo programado.
   const whole=await sendReq('Café para asamblea',500,[['Café',300],['Pan',400]]);
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:whole.id,decision:'approve',signature:'saved',reason:'El evento no se puede mover'});
   assert.equal(d.state,'approved');assert.equal(d.approval_reasons.length,1);assert.equal(d.approval_reasons[0].concept_id,null);assert.equal(Number(d.approval_reasons[0].over),200);
   const rej=await sendReq('Lonas',100,[['Lona',900]]);
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:rej.id,decision:'reject',note:'No corresponde'});assert.equal(d.state,'rejected');assert.equal(d.approval_reasons.length,0);
   // Dentro de lo programado: como hoy, sin motivo.
   const under=await sendReq('Papelería',2000,[['Hojas',500]]);
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:under.id,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');assert.equal(d.approval_reasons.length,0);
   // Revisión de Finanzas (la marca la pone Finanzas en la etapa 4): el detalle dice quién y cuándo.
   await sys(`insert into sutifinanzas_private.finance_reviews(requisition_id,member_id) select '${under.id}',id from sutifinanzas_private.members where affiliate_id='${uid(2)}'`);
   await as(4);d=await cmd('GET',{id:under.id});assert.equal(d.finance_review.by.name,'Persona Dos');assert(d.finance_review.at);
  });
  // ── Rediseño · etapa 4 (Finanzas): revisión previa sin autorizar y fecha límite para comprobar ──
  const REV_MD5={cmd:'bca70a0e5e52f3ab94369bb4a0caf1f5',detail:'fa4788d42baa21dbddd250f373e05910',summ:'c68a35c51a5a4a6c827287a67649347e'};
  const revMd5=async(names=['public.sutifinanzas_command','sutifinanzas_private.detail_json','sutifinanzas_private.summary_json'])=>(await sys(`select
   md5(replace(pg_get_functiondef('${names[0]}(text,jsonb)'::regprocedure),'${names[0]}(','public.sutifinanzas_command(')) cmd,
   md5(replace(pg_get_functiondef('${names[1]}(uuid,uuid)'::regprocedure),'${names[1]}(','sutifinanzas_private.detail_json(')) detail,
   md5(replace(pg_get_functiondef('${names[2]}(uuid,uuid)'::regprocedure),'${names[2]}(','sutifinanzas_private.summary_json(')) summ`))[0];
  const REV_COPIES=['sutifinanzas_private.command_autoriza','sutifinanzas_private.detail_autoriza','sutifinanzas_private.summary_pide'];
  const REV_KEYS=['finance_reviewed','correction_requested','deadline_set','deadline_changed'];
  const revMigration=read('supabase/migrations/20261228000500_sutifinanzas_rediseno_revisa.sql');
  const revRecovery=read('supabase/recovery/20261228000500_sutifinanzas_rediseno_revisa.sql');
  const noticesFor=async(key,n)=>(await sys(`select x.title,x.body from sutifinanzas_private.notices x join sutifinanzas_private.members m on m.id=x.recipient_member_id where x.template_key=$1 and m.affiliate_id=$2 order by x.created_at`,[key,uid(n)]));
  let revAcl;
  await check('rediseño Finanzas migration: needs stage 3 and the exact installed definitions; entry, detail and summary kept byte for byte as command_autoriza / detail_autoriza / summary_pide; 2 new tables with forced RLS; 4 new notice texts; browser roles cannot run the copies; a second run is refused',async()=>{
   assert.deepEqual(await revMd5(),REV_MD5);revAcl=await cmdAcl();
   const tplBefore=(await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v;
   await db.exec('reset role');await db.exec(revMigration);
   assert.match((await execFails(revMigration)).message,/SF_REDISENO_REVISA_ALREADY_APPLIED/);
   assert.deepEqual(await revMd5(REV_COPIES),REV_MD5);const now=await revMd5();assert.notEqual(now.cmd,REV_MD5.cmd);assert.notEqual(now.detail,REV_MD5.detail);assert.notEqual(now.summ,REV_MD5.summ);
   assert.deepEqual(await cmdAcl(),revAcl);
   assert.equal(Number((await sys("select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in('proof_deadlines','correction_requests') and c.relrowsecurity and c.relforcerowsecurity"))[0].v),2);
   for(const b of REV_COPIES)assert.equal((await sys(`select has_function_privilege('authenticated','${b}(${b.endsWith('command_autoriza')?'text,jsonb':'uuid,uuid'})','EXECUTE') v`))[0].v,false);
   assert.equal((await sys(`select has_function_privilege('authenticated','sutifinanzas_private.date_es(date)','EXECUTE') v`))[0].v,false);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v,tplBefore+4);
   assert.deepEqual((await sys(`select key,sort from sutifinanzas_private.templates where key=any($1) order by sort`,[REV_KEYS])).map(x=>x.key+':'+x.sort),['finance_reviewed:20','correction_requested:21','deadline_set:22','deadline_changed:23']);
   assert.equal((await sys(`select sutifinanzas_private.date_es('2026-12-28') v`))[0].v,'28 de diciembre de 2026');
   await as(4);await denied(()=>q('select * from sutifinanzas_private.proof_deadlines'),/permission denied/);
   assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  let revReq;
  await check('rediseño Finanzas: reviews before the authorizer without authorizing; «marcar revisada» tells the authorizer once and leaves «Por revisar»; «pedir corrección» opens «Requiere información» and the authorizer can still authorize; then the proof deadline is set and changed, the requester is told each time, and a past date only marks it',async()=>{
   const toReview=async()=>{await as(2);return (await cmd('HOME')).counts.to_review;};
   const n0=await toReview();
   const req=await sendReq('Asamblea Anual',5000,[['Viáticos a Navojoa',1850],['Tóner y papelería',2480]]);revReq=req;
   assert.equal(await toReview(),n0+1);
   await as(2);let d=await cmd('GET',{id:req.id});assert.equal(d.can.finance_review,true);assert.equal(d.can.set_deadline,false);assert.equal(d.proof_deadline,null);assert.equal(d.finance_review,null);
   await denied(()=>cmd('SET_DEADLINE',{id:req.id,due_on:'2099-01-10'}),/SF_DEADLINE_DENIED/);
   await as(3);d=await cmd('GET',{id:req.id});assert.equal(d.can.finance_review,false);assert.equal(d.can.decide,true);
   await denied(()=>cmd('FINANCE_REVIEW',{id:req.id}),/SF_REVIEW_DENIED/);await denied(()=>cmd('FINANCE_CORRECTION',{id:req.id,text:'x'}),/SF_REVIEW_DENIED/);
   await as(4);await denied(()=>cmd('FINANCE_REVIEW',{id:req.id}),/SF_REVIEW_DENIED/);
   // Pedir corrección: «Requiere información»; quien pidió lo ve como corrección de Finanzas.
   await as(2);await denied(()=>cmd('FINANCE_CORRECTION',{id:req.id,text:'  '}),/SF_FIELD_REQUIRED:text/);
   const client=require('crypto').randomUUID();
   d=await cmd('FINANCE_CORRECTION',{id:req.id,text:'Falta la cotización del tóner.',client_id:client});assert.equal(d.state,'info');assert.equal(d.last_question.correction,true);
   d=await cmd('FINANCE_CORRECTION',{id:req.id,text:'Falta la cotización del tóner.',client_id:client});
   assert.equal(d.messages.filter(x=>x.kind==='question').length,1);
   assert((await cmd('LIST',{scope:'pending'})).find(x=>x.id===req.id).correction_open);
   assert.deepEqual((await noticesFor('correction_requested',4)).map(x=>x.body),['Falta la cotización del tóner.']);
   assert.match((await noticesFor('correction_requested',4))[0].title,/^Persona Dos te pide corregir REQ-/);
   await as(4);d=await cmd('GET',{id:req.id});assert.equal(d.last_question.correction,true);assert.equal(d.last_question.author.name,'Persona Dos');assert(((await cmd('HOME')).todo).some(t=>t.type==='question'&&t.id===req.id));
   assert(((await cmd('HISTORY',{id:req.id}))).some(e=>e.action==='CORRECTION_REQUESTED'&&e.note==='Falta la cotización del tóner.'));
   // Quien autoriza pregunta: no es corrección de Finanzas.
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:req.id,decision:'info',text:'¿Para cuántas personas?'});assert.equal(d.last_question.correction,false);
   // Marcar revisada: una sola vez, aviso a quien autoriza, sale de «Por revisar».
   const act=require('crypto').randomUUID();
   await as(2);d=await cmd('FINANCE_REVIEW',{id:req.id,action_id:act});assert.equal(d.finance_review.by.name,'Persona Dos');assert.equal(d.state,'info');
   assert.equal((await cmd('FINANCE_REVIEW',{id:req.id,action_id:act})).replayed,true);
   d=await cmd('FINANCE_REVIEW',{id:req.id});assert.equal(d.finance_review.by.name,'Persona Dos');
   assert.equal((await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='FINANCE_REVIEWED').length,1);
   assert.equal((await noticesFor('finance_reviewed',3)).length,1);assert.match((await noticesFor('finance_reviewed',3))[0].body,/^Persona Dos revisó REQ-.* · Asamblea Anual por \$4,330\.00\.$/);
   assert.equal(await toReview(),n0);await as(2);assert.equal((await cmd('LIST',{scope:'pending'})).find(x=>x.id===req.id).finance_reviewed,true);
   // Si quien pidió la corrige después de marcada, la marca se quita y vuelve a «Por revisar» (decisión del 2026-12-28).
   const evs=async()=>(await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='FINANCE_REVIEW_CLEARED').length;
   await as(4);d=await cmd('SEND_MESSAGE',{requisition_id:req.id,text:'Son 100 personas.'});assert.equal(d.finance_review.by.name,'Persona Dos');assert.equal(await evs(),0);
   d=await cmd('GET',{id:req.id});const toner=d.concepts.find(c=>c.description==='Tóner y papelería');
   d=await cmd('SAVE_CONCEPT',{requisition_id:req.id,concept_id:toner.id,concept_version:toner.version,description:'Tóner y papelería',quantity:'1',unit:'Paquete',unit_price:'2480',vat_rate:'0',no_quote:true});
   assert.equal(d.finance_review,null);assert.equal(await evs(),1);
   await as(2);assert.equal(await toReview(),n0+1);assert.equal((await cmd('GET',{id:req.id})).finance_review,null);assert.equal((await cmd('LIST',{scope:'pending'})).find(x=>x.id===req.id).finance_reviewed,false);
   d=await cmd('FINANCE_REVIEW',{id:req.id});assert.equal(d.finance_review.by.name,'Persona Dos');assert.equal(await toReview(),n0);
   assert.equal((await noticesFor('finance_reviewed',3)).length,2);
   await as(4);d=await cmd('SEND_MESSAGE',{requisition_id:req.id,text:'Listo.'});assert(d.finance_review);
   // Quien autoriza autoriza aunque esté en «Requiere información» (6A); después ya no hay revisión previa.
   await as(3);d=await cmd('DECIDE_REQUISITION',{id:req.id,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');
   await as(2);await denied(()=>cmd('FINANCE_REVIEW',{id:req.id}),/SF_ALREADY_DECIDED/);await denied(()=>cmd('FINANCE_CORRECTION',{id:req.id,text:'x'}),/SF_ALREADY_DECIDED/);
   d=await cmd('GET',{id:req.id});assert.equal(d.can.finance_review,false);assert.equal(d.can.set_deadline,true);
   // Fecha límite: requerida y válida; poner, repetir (nada nuevo) y cambiar; cada vez un aviso a quien pidió.
   await denied(()=>cmd('SET_DEADLINE',{id:req.id}),/SF_FIELD_REQUIRED:due_on/);
   await denied(()=>cmd('SET_DEADLINE',{id:req.id,due_on:'2026-13-40'}),/SF_DATE_INVALID:due_on/);
   await denied(()=>cmd('SET_DEADLINE',{id:req.id,due_on:'1999-12-31'}),/SF_DATE_INVALID:due_on/);
   await as(3);await denied(()=>cmd('SET_DEADLINE',{id:req.id,due_on:'2099-01-10'}),/SF_REVIEW_DENIED/);
   await as(2);d=await cmd('SET_DEADLINE',{id:req.id,due_on:'2099-01-10'});assert.equal(d.proof_deadline.due_on,'2099-01-10');assert(d.proof_deadline.days_left>0);assert.equal(d.proof_deadline.by.name,'Persona Dos');
   d=await cmd('SET_DEADLINE',{id:req.id,due_on:'2099-01-10'});
   assert.deepEqual((await noticesFor('deadline_set',4)).map(x=>x.body),['Sube los comprobantes de Asamblea Anual a más tardar el 10 de enero de 2099.']);
   d=await cmd('SET_DEADLINE',{id:req.id,due_on:'2000-02-01'});assert.equal(d.proof_deadline.due_on,'2000-02-01');assert(d.proof_deadline.days_left<0);
   assert.deepEqual((await noticesFor('deadline_changed',4)).map(x=>x.body),['Ahora tienes hasta el 1 de febrero de 2000 para subir los comprobantes de Asamblea Anual.']);
   const ev=(await cmd('HISTORY',{id:req.id})).filter(e=>e.action.startsWith('DEADLINE_'));assert.deepEqual(ev.map(e=>e.action).sort(),['DEADLINE_CHANGED','DEADLINE_SET']);
   assert.equal(ev.find(e=>e.action==='DEADLINE_CHANGED').before.due_on,'2099-01-10');
   // Vencida sólo se marca: quien pidió la ve, la puede comprobar y «Te falta hacer» dice la fecha.
   await as(4);d=await cmd('GET',{id:req.id});assert.equal(d.proof_deadline.due_on,'2000-02-01');assert.equal(d.can.prove,true);
   const mine=(await cmd('LIST',{scope:'mine'})).find(x=>x.id===req.id);assert.equal(mine.proof_due_on,'2000-02-01');assert(mine.proof_days_left<0);
   assert(((await cmd('HOME')).todo).some(t=>t.type==='receipt'&&t.id===req.id&&t.detail==='Asamblea Anual, antes del 01/02/2000'));
   // En el seguimiento: si se autorizó con motivo de quien autoriza y si Finanzas la revisó.
   await as(2);const ap=await cmd('LIST',{scope:'classify'});
   assert.equal(ap.find(x=>x.id===overReq.id).over_reason_by,'Persona Tres');assert.equal(ap.find(x=>x.id===overReq.id).finance_reviewed,false);
   assert.equal(ap.find(x=>x.id===req.id).over_reason_by,null);assert.equal(ap.find(x=>x.id===req.id).finance_reviewed,true);
  });
  // ── Rediseño · etapa 5 (seguimiento): reembolsos, reintegros, cierre y copia al libro ──
  const SEG_MD5={cmd:'bfa8b7c5749c56a313241483d2ea1212',detail:'37572edc0473a8709b489d0f06606899',summ:'d929e3d48fc148c91530aeccf4d7a164',state:'9a7009c9e69e8c21398133e57852a0f2',snap:'a126bba9677ccdbecb2e978c930630f8'};
  const segMd5=async(n=['public.sutifinanzas_command','sutifinanzas_private.detail_json','sutifinanzas_private.summary_json','sutifinanzas_private.state','public.sutifinanzas_sheet_snapshot'])=>(await sys(`select
   md5(replace(pg_get_functiondef('${n[0]}(text,jsonb)'::regprocedure),'${n[0]}(','public.sutifinanzas_command(')) cmd,
   md5(replace(pg_get_functiondef('${n[1]}(uuid,uuid)'::regprocedure),'${n[1]}(','sutifinanzas_private.detail_json(')) detail,
   md5(replace(pg_get_functiondef('${n[2]}(uuid,uuid)'::regprocedure),'${n[2]}(','sutifinanzas_private.summary_json(')) summ,
   md5(replace(pg_get_functiondef('${n[3]}(uuid)'::regprocedure),'${n[3]}(','sutifinanzas_private.state(')) state,
   md5(replace(pg_get_functiondef('${n[4]}(uuid)'::regprocedure),'${n[4]}(','public.sutifinanzas_sheet_snapshot(')) snap`))[0];
  const SEG_COPIES=['sutifinanzas_private.command_revisa','sutifinanzas_private.detail_revisa','sutifinanzas_private.summary_revisa','sutifinanzas_private.state_base','sutifinanzas_private.sheet_snapshot_base'];
  const SEG_SIGS=['sutifinanzas_private.command_revisa(text,jsonb)','sutifinanzas_private.detail_revisa(uuid,uuid)','sutifinanzas_private.summary_revisa(uuid,uuid)','sutifinanzas_private.state_base(uuid)',
   'sutifinanzas_private.sheet_snapshot_base(uuid)','sutifinanzas_private.method_es(text)','sutifinanzas_private.settle_lines(uuid)','sutifinanzas_private.refund_receipt_json(uuid,text)','sutifinanzas_private.followup_json(uuid)','sutifinanzas_private.reopen_followup(uuid,uuid)',
   'sutifinanzas_private.final_value_sum(uuid)','sutifinanzas_private.final_value(uuid)'];
  const segMigration=read('supabase/migrations/20261228000600_sutifinanzas_rediseno_seguimiento.sql');
  const segRecovery=read('supabase/recovery/20261228000600_sutifinanzas_rediseno_seguimiento.sql');
  const snapAcl=async()=>(await sys(`select proacl::text a,prosecdef s,proconfig::text c from pg_proc where oid='public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure`))[0];
  const stateOf=async id=>(await sys('select sutifinanzas_private.state($1) v',[id]))[0].v;
  let segAcl,segSnapAcl,segReq,segClosed;
  await check('rediseño seguimiento migration: needs stage 4 and the exact installed definitions (state and workbook snapshot: production hashes); entry, detail, summary, state and snapshot kept byte for byte; 3 new tables with forced RLS; 2 new notice texts; requisitions already closed stay closed; browser roles cannot run the copies or the helpers; a second run is refused',async()=>{
   assert.deepEqual(await segMd5(),SEG_MD5);segAcl=await cmdAcl();segSnapAcl=await snapAcl();
   segClosed=(await sys(`select id from sutifinanzas_private.requisitions where status='submitted' and followup_done_at is null and sutifinanzas_private.state(id)='closed'`)).map(x=>x.id);
   assert(segClosed.length>0);
   const tplBefore=(await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v;
   await db.exec('reset role');await db.exec(segMigration);
   assert.match((await execFails(segMigration)).message,/SF_REDISENO_SEGUIMIENTO_ALREADY_APPLIED/);
   assert.deepEqual(await segMd5(SEG_COPIES),SEG_MD5);const now=await segMd5();for(const k of Object.keys(SEG_MD5))assert.notEqual(now[k],SEG_MD5[k]);
   assert.deepEqual(await cmdAcl(),segAcl);assert.deepEqual(await snapAcl(),segSnapAcl);
   assert.equal(Number((await sys("select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in('closed_before_followup','settlements','settlement_files') and c.relrowsecurity and c.relforcerowsecurity"))[0].v),3);
   for(const s of SEG_SIGS)assert.equal((await sys(`select has_function_privilege('authenticated','${s}','EXECUTE') v`))[0].v,false,s);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v,tplBefore+2);
   assert.deepEqual((await sys(`select key,sort from sutifinanzas_private.templates where key in('refund_registered','return_registered') order by sort`)).map(x=>x.key+':'+x.sort),['refund_registered:24','return_registered:25']);
   for(const id of segClosed)assert.equal(await stateOf(id),'closed');
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.closed_before_followup'))[0].v,segClosed.length);
   await as(4);await denied(()=>q('select * from sutifinanzas_private.settlements'),/permission denied/);
   assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('rediseño seguimiento: reembolso only with the accepted receipt and for what was accepted; reintegro for what was proved below the authorized amount or for a concept removed after approval; only Finanzas registers them (form, editable recipient, date, file), the requester is told; «Cerrada» = follow-up finished, which needs every receipt accepted, every concept classified, every reembolso and every reintegro (or «No aplica»); Finanzas can correct or delete a record (if that leaves something pending after finishing, the follow-up reopens); the closing notice comes then; the workbook snapshot carries lo programado and the reembolso',async()=>{
   const upFile=async(n,reqId,kind,name)=>{await as(n);const f=await cmd('FILE_PREPARE',{requisition_id:reqId,kind,name,mime:'application/pdf',size:100});
    await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":100}')`);await as(n);await cmd('FILE_READY',{file_id:f.file_id});return f.file_id;};
   const upReceipt=async(reqId,conceptId,total,refund)=>{const fid=await upFile(4,reqId,'receipt','comprobante.pdf');await as(4);
    return cmd('SAVE_RECEIPT',{concept_id:conceptId,receipt:{kind:'ticket',total:String(total),paid_on:'2026-12-20',payment:'efectivo',refund},file_ids:[fid]});};
   const closedBefore=(await noticesFor('closed',4)).length;
   const req=await sendReq('Viáticos a Guaymas',6000,[['Alimentos',1550],['Hospedaje',2650],['Gasolina',800]]);segReq=req;
   await as(3);let d=await cmd('DECIDE_REQUISITION',{id:req.id,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');
   const [A,B,C]=['Alimentos','Hospedaje','Gasolina'].map(n=>d.concepts.find(c=>c.description===n).id);
   d=await upReceipt(req.id,A,1550,true);d=await upReceipt(req.id,B,2500,false);
   await as(4);d=await cmd('REQUEST_CHANGE',{concept_id:C,kind:'remove',reason:'Ya no se viajó en carro'});
   await as(3);d=await cmd('DECIDE_CHANGE',{change_id:d.concepts.find(c=>c.id===C).change.id,decision:'approve',signature:'saved'});
   // Mientras los comprobantes están en revisión: el reembolso espera; el concepto quitado ya es reintegro pendiente.
   await as(2);d=await cmd('GET',{id:req.id});
   assert.deepEqual(d.followup.refunds.map(x=>[x.description,x.waiting,Number(x.pending)]),[['Alimentos','in_review',0]]);
   assert.deepEqual(d.followup.returns.map(x=>[x.description,x.reason,Number(x.pending)]),[['Gasolina','removed',800]]);
   assert.deepEqual(d.followup.missing,{proofs:2,classify:2,refunds:1,returns:1});assert.equal(d.can.finish_followup,false);assert.equal(d.can.settle,true);
   assert((await cmd('LIST',{scope:'refunds'})).some(x=>x.concept.id===A&&x.waiting==='in_review'&&x.receipt.status==='in_review'));
   const h0=(await cmd('HOME')).counts;assert(h0.refunds>=1&&h0.returns>=1);
   await denied(()=>cmd('FINISH_FOLLOWUP',{id:req.id}),/SF_PROOFS_PENDING/);
   const f1=await upFile(2,req.id,'attachment','reembolso.pdf');await as(2);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:A,kind:'refund',method:'efectivo',recipient:'Persona Cuatro',paid_on:'2026-12-28',file_ids:[f1]}),/SF_REFUND_NOT_READY/);
   // Devuelto y corregido: sigue esperando; al aceptarse se puede reembolsar.
   const rcA=d.concepts.find(c=>c.id===A).receipts[0];
   d=await cmd('REVIEW_RECEIPT',{receipt_id:rcA.id,decision:'return',reasons:['No se lee']});assert.equal(d.followup.refunds[0].waiting,'returned');
   await as(4);d=await cmd('SAVE_RECEIPT',{receipt_id:rcA.id,receipt:{kind:'ticket',total:'1550',paid_on:'2026-12-20',payment:'efectivo',refund:true,note:'Cambié el archivo'},file_ids:[]});
   await as(2);d=await cmd('REVIEW_RECEIPT',{receipt_id:rcA.id,decision:'accept'});
   d=await cmd('REVIEW_RECEIPT',{receipt_id:d.concepts.find(c=>c.id===B).receipts[0].id,decision:'accept'});
   // Todo aceptado pero sin terminar el seguimiento: no está cerrada y aún no llega el aviso de cierre.
   assert.equal(d.state,'receipt_review');assert.equal((await noticesFor('closed',4)).length,closedBefore);
   assert.deepEqual(d.followup.refunds.map(x=>[x.description,x.waiting,Number(x.pending)]),[['Alimentos',null,1550]]);
   assert.deepEqual(d.followup.returns.map(x=>[x.description,x.reason,Number(x.pending)]),[['Hospedaje','less',150],['Gasolina','removed',800]]);
   assert.deepEqual(d.followup.missing,{proofs:0,classify:2,refunds:1,returns:2});
   await denied(()=>cmd('FINISH_FOLLOWUP',{id:req.id}),/SF_REFUNDS_PENDING/);
   await as(4);assert.equal((await cmd('LIST',{scope:'mine'})).find(x=>x.id===req.id).state,'receipt_review');
   // Sólo Finanzas registra; cada dato se pide.
   for(const n of [3,4]){await as(n);await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:A,kind:'refund',method:'efectivo',recipient:'X',paid_on:'2026-12-28',file_ids:[f1]}),/SF_REVIEW_DENIED/);}
   await as(2);const base={concept_id:A,kind:'refund',method:'efectivo',recipient:'Persona Cuatro',paid_on:'2026-12-28',file_ids:[f1]};
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,kind:'otro'}),/SF_FIELD_REQUIRED:kind/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,method:'tarjeta'}),/SF_FIELD_REQUIRED:method/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,recipient:'  '}),/SF_FIELD_REQUIRED:recipient/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,paid_on:'2026-02-31'}),/SF_DATE_INVALID:paid_on/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,file_ids:[]}),/SF_FILE_REQUIRED/);
   const fOther=await upFile(4,req.id,'attachment','otro.pdf');await as(2);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...base,file_ids:[fOther]}),/SF_FILE_INVALID/);
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.settlements where requisition_id=$1`,[req.id]))[0].v,0);
   // Reembolso: por lo aceptado (aunque se mande otro monto), una sola vez; aviso a quien pidió e historial.
   const act=require('crypto').randomUUID();
   d=await cmd('REGISTER_SETTLEMENT',{...base,amount:'1',action_id:act});
   assert.deepEqual(d.followup.settlements.map(x=>[x.kind,x.concept,Number(x.amount),x.method,x.recipient,x.paid_on,x.by.name,x.files.length]),[['refund','Alimentos',1550,'efectivo','Persona Cuatro','2026-12-28','Persona Dos',1]]);
   assert.equal(Number(d.followup.refunds[0].pending),0);assert.equal(d.followup.missing.refunds,0);
   assert.equal((await cmd('REGISTER_SETTLEMENT',{...base,action_id:act})).replayed,true);
   await denied(()=>cmd('REGISTER_SETTLEMENT',base),/SF_NOTHING_PENDING/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:B,kind:'return',amount:'50',method:'efectivo',recipient:'Persona Cuatro',paid_on:'2026-12-28',file_ids:[f1]}),/SF_FILE_INVALID/);
   assert.deepEqual((await noticesFor('refund_registered',4)).map(x=>[x.title.replace(/REQ-\S+/,'REQ'),x.body]),[['Se registró tu reembolso · REQ','Persona Dos registró tu reembolso de $1,550.00 por «Alimentos», en efectivo el 28 de diciembre de 2026.']]);
   const ev=(await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='REFUND_REGISTERED');assert.equal(ev.length,1);assert.equal(Number(ev[0].after.amount),1550);assert.equal(ev[0].after.recipient,'Persona Cuatro');
   assert(!(await cmd('LIST',{scope:'refunds'})).some(x=>x.concept.id===A));
   // Quien pidió ve su reembolso y abre su comprobante; no puede registrar.
   await as(4);d=await cmd('GET',{id:req.id});assert.equal(d.followup.settlements.length,1);assert.equal(d.can.settle,false);
   assert.equal(d.final_value,null);assert.equal((await cmd('LIST',{scope:'mine'})).find(x=>x.id===req.id).final_value,null);
   assert.equal((await cmd('FILE_ACCESS',{file_id:f1})).name,'reembolso.pdf');
   // Reintegros: hasta lo que falta; el parcial deja el resto pendiente.
   await as(2);const f2=await upFile(2,req.id,'attachment','reintegro.jpg');const f3=await upFile(2,req.id,'attachment','reintegro2.pdf');const f4=await upFile(2,req.id,'attachment','reintegro3.pdf');await as(2);
   const ret={concept_id:B,kind:'return',method:'transferencia',recipient:'Persona Cuatro',paid_on:'2026-12-27',file_ids:[f2]};
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...ret,amount:'200'}),/SF_AMOUNT_INVALID/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',{...ret,amount:'0'}),/SF_AMOUNT_INVALID/);
   await denied(()=>cmd('REGISTER_SETTLEMENT',ret),/SF_FIELD_REQUIRED:amount/);
   d=await cmd('REGISTER_SETTLEMENT',{...ret,amount:'100'});
   assert.deepEqual(d.followup.returns.map(x=>[x.description,Number(x.pending)]),[['Hospedaje',50],['Gasolina',800]]);
   assert.deepEqual((await noticesFor('return_registered',4)).map(x=>x.body),['Persona Dos registró la devolución de $100.00 de «Hospedaje», por transferencia el 27 de diciembre de 2026.']);
   // Valor final (2026-12-29): desde la primera devolución; cada concepto autorizado cuenta por lo comprobado, el quitado no cuenta.
   assert.equal(Number(d.final_value),4050);
   d=await cmd('REGISTER_SETTLEMENT',{concept_id:C,kind:'return',amount:'800',method:'cheque',recipient:'Persona Cuatro',paid_on:'2026-12-27',file_ids:[f3]});
   const lr=await cmd('LIST',{scope:'returns'});assert.deepEqual(lr.filter(x=>x.requisition.id===req.id).map(x=>[x.concept.description,Number(x.pending)]),[['Hospedaje',50]]);
   assert.equal(lr.find(x=>x.requisition.id===req.id).requisition.settle.return_pending,50);assert.equal(Number(lr.find(x=>x.requisition.id===req.id).requisition.final_value),4050);
   await as(4);assert.equal(Number((await cmd('LIST',{scope:'mine'})).find(x=>x.id===req.id).final_value),4050);assert.equal(Number((await cmd('GET',{id:req.id})).final_value),4050);
   await as(4);await denied(()=>cmd('LIST',{scope:'refunds'}),/SF_ACCESS_DENIED/);
   // Terminar: ya no falta comprobante ni reembolso, pero sí un reintegro (lo impide: decisión del 2026-12-28) y clasificar.
   await as(2);await denied(()=>cmd('FINISH_FOLLOWUP',{id:req.id}),/SF_RETURNS_PENDING/);
   const K={expense_type:'Material deportivo',description:'Material',budget_type:'Cotización',payment_type:'Efectivo',payment_method:'Efectivo',refund:'Efectivo',receipt_type:'Ticket'};
   d=await cmd('CLASSIFY',{concept_id:A,classification:K});d=await cmd('CLASSIFY',{concept_id:B,classification:{...K,refund:null}});
   assert.equal(d.can.finish_followup,false);assert.equal(d.followup.missing.returns,1);assert.equal(d.state,'receipt_review');
   // «No aplica»: sólo Finanzas y sólo en un reintegro; deja de estar pendiente sin aviso y queda en el historial.
   await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:A,kind:'refund',waived:true}),/SF_SETTLEMENT_DENIED/);
   await as(4);await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:B,kind:'return',waived:true}),/SF_REVIEW_DENIED/);
   const outbox=async reason=>(await sys(`select count(*)::int v from sutifinanzas_private.sheet_outbox where requisition_id=$1 and reason=$2`,[req.id,reason]))[0].v;const ob0=await outbox('settlement');
   await as(2);const retNotices=(await noticesFor('return_registered',4)).length;
   d=await cmd('REGISTER_SETTLEMENT',{concept_id:B,kind:'return',waived:true,note:'Finanzas le pagó directo al hotel'});
   assert.deepEqual(d.followup.returns.map(x=>[x.description,Number(x.registered),Number(x.waived),Number(x.pending)]),[['Hospedaje',100,50,0],['Gasolina',800,0,0]]);
   const sw=d.followup.settlements.find(x=>x.waived);assert.deepEqual([sw.kind,Number(sw.amount),sw.method,sw.recipient,sw.paid_on,sw.files.length],['return',50,null,null,null,0]);
   assert.equal(d.followup.missing.returns,0);assert.equal(d.can.finish_followup,true);
   assert.equal((await noticesFor('return_registered',4)).length,retNotices);assert.equal(await outbox('settlement'),ob0+1);assert.equal(Number(d.final_value),4050);
   assert.equal((await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='RETURN_WAIVED'&&e.note==='Finanzas le pagó directo al hotel').length,1);
   assert(!(await cmd('LIST',{scope:'returns'})).some(x=>x.requisition.id===req.id));
   await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:B,kind:'return',waived:true}),/SF_NOTHING_PENDING/);
   // Corregir: sólo Finanzas; un «No aplica» no se corrige (se borra); el reintegro hasta lo que falta más lo que tenía.
   const sr=d.followup.settlements.find(x=>x.kind==='return'&&!x.waived&&x.concept_id===B);
   const f5=await upFile(2,req.id,'attachment','reintegro-bien.pdf');await as(2);
   const upd={settlement_id:sr.id,amount:'100',method:'efectivo',recipient:'Persona Cuatro Corregida',paid_on:'2026-12-26',file_ids:[f2,f5]};
   await as(4);await denied(()=>cmd('UPDATE_SETTLEMENT',upd),/SF_REVIEW_DENIED/);await denied(()=>cmd('DELETE_SETTLEMENT',{settlement_id:sr.id}),/SF_REVIEW_DENIED/);
   await as(2);await denied(()=>cmd('UPDATE_SETTLEMENT',{...upd,settlement_id:sw.id}),/SF_SETTLEMENT_DENIED/);
   await denied(()=>cmd('UPDATE_SETTLEMENT',{...upd,amount:'150'}),/SF_AMOUNT_INVALID/);
   await denied(()=>cmd('UPDATE_SETTLEMENT',{...upd,file_ids:[]}),/SF_FILE_REQUIRED/);
   await denied(()=>cmd('UPDATE_SETTLEMENT',{...upd,file_ids:[f3]}),/SF_FILE_INVALID/);
   d=await cmd('UPDATE_SETTLEMENT',upd);let su=d.followup.settlements.find(x=>x.id===sr.id);
   assert.deepEqual([Number(su.amount),su.method,su.recipient,su.paid_on,su.files.length,su.updated_by.name],[100,'efectivo','Persona Cuatro Corregida','2026-12-26',2,'Persona Dos']);
   d=await cmd('UPDATE_SETTLEMENT',{...upd,file_ids:[f5]});su=d.followup.settlements.find(x=>x.id===sr.id);assert.deepEqual(su.files.map(f=>f.name),['reintegro-bien.pdf']);
   const evu=(await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='SETTLEMENT_UPDATED');assert.equal(evu.length,2);
   assert.deepEqual([evu[evu.length-1].before.method,evu[evu.length-1].after.method],['transferencia','efectivo']);
   // Borrar el reembolso: vuelve a estar pendiente; se registra de nuevo y el libro toma el nuevo.
   const sref=d.followup.settlements.find(x=>x.kind==='refund');
   d=await cmd('DELETE_SETTLEMENT',{settlement_id:sref.id});assert.equal(d.followup.missing.refunds,1);assert(!d.followup.settlements.some(x=>x.id===sref.id));
   await denied(()=>cmd('DELETE_SETTLEMENT',{settlement_id:sref.id}),/SF_NOT_FOUND/);
   assert((await cmd('LIST',{scope:'refunds'})).some(x=>x.concept.id===A&&Number(x.pending)===1550));
   const f6=await upFile(2,req.id,'attachment','reembolso-bien.pdf');await as(2);
   d=await cmd('REGISTER_SETTLEMENT',{concept_id:A,kind:'refund',method:'transferencia',recipient:'Persona Cuatro',paid_on:'2026-12-29',file_ids:[f6]});
   assert.equal(d.followup.missing.refunds,0);
   assert.equal((await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='SETTLEMENT_REMOVED'&&e.before.kind==='refund').length,1);
   // Terminar: ahora sí; el aviso de cierre llega una vez.
   d=await cmd('FINISH_FOLLOWUP',{id:req.id});assert(d.followup_done_at);assert.equal(d.state,'closed');
   d=await cmd('FINISH_FOLLOWUP',{id:req.id});
   assert.equal((await noticesFor('closed',4)).length,closedBefore+1);
   // Borrar el «No aplica» después de terminar: el reintegro vuelve a quedar pendiente y el seguimiento se abre otra vez.
   d=await cmd('DELETE_SETTLEMENT',{settlement_id:sw.id});
   assert.equal(d.state,'receipt_review');assert.equal(d.followup_done_at,null);assert.equal(d.followup.missing.returns,1);assert.equal(d.can.finish_followup,false);
   assert.equal((await cmd('HISTORY',{id:req.id})).filter(e=>e.action==='FOLLOWUP_REOPENED').length,1);
   await denied(()=>cmd('FINISH_FOLLOWUP',{id:req.id}),/SF_RETURNS_PENDING/);
   d=await cmd('REGISTER_SETTLEMENT',{...ret,amount:'50',file_ids:[f4]});assert.equal(d.followup.missing.returns,0);assert.equal(d.state,'receipt_review');
   d=await cmd('FINISH_FOLLOWUP',{id:req.id});assert.equal(d.state,'closed');assert.equal((await noticesFor('closed',4)).length,closedBefore+2);
   assert.equal(await outbox('followup'),2);
   // Corregir sin dejar nada pendiente no lo vuelve a abrir.
   d=await cmd('UPDATE_SETTLEMENT',{...upd,file_ids:[f5]});assert.equal(d.state,'closed');
   await as(4);assert.equal((await cmd('LIST',{scope:'mine'})).find(x=>x.id===req.id).state,'closed');
   for(const id of segClosed)assert.equal(await stateOf(id),'closed');
   // Copia al libro: lo programado y el reembolso del concepto (sólo folios reales: aquí se marca como real para verlo).
   assert((await sys(`select count(*)::int v from sutifinanzas_private.sheet_outbox where requisition_id=$1 and reason='settlement'`,[req.id]))[0].v>=4);
   await sys(`update sutifinanzas_private.requisitions set is_test=false where id=$1`,[req.id]);
   const snap=(await sys('select public.sutifinanzas_sheet_snapshot($1) v',[req.id]))[0].v;
   assert.equal(Number(snap.planned_total),6000);assert.equal(Number(snap.final_value),4050);
   assert.deepEqual(snap.concepts.map(c=>[c.description,c.settlement&&c.settlement.method,c.settlement&&c.settlement.recipient,c.settlement&&c.settlement.paid_on]),
    [['Alimentos','transferencia','Persona Cuatro','2026-12-29'],['Hospedaje',null,null,null],['Gasolina',null,null,null]]);
   await sys(`update sutifinanzas_private.requisitions set is_test=true where id=$1`,[req.id]);
   assert.equal((await sys('select public.sutifinanzas_sheet_snapshot($1) v',[req.id]))[0].v,null);
   // Una requisición que ya estaba cerrada, sin devoluciones: la app no muestra valor final, pero el libro sí lo recibe.
   const cid=segClosed[0];const t0=(await sys('select is_test v from sutifinanzas_private.requisitions where id=$1',[cid]))[0].v;
   await sys('update sutifinanzas_private.requisitions set is_test=false where id=$1',[cid]);
   const sc=(await sys('select public.sutifinanzas_sheet_snapshot($1) v,sutifinanzas_private.final_value($1) f,sutifinanzas_private.final_value_sum($1) s',[cid]))[0];
   assert.equal(sc.f,null);assert(Number(sc.s)>0);assert.equal(Number(sc.v.final_value),Number(sc.s));
   await sys('update sutifinanzas_private.requisitions set is_test=$2 where id=$1',[cid,t0]);
  });
  // ── Rediseño · etapa 6 (avisos): Finanzas también se entera, el motivo, comprobante aceptado y recordatorios ──
  const AVI_MD5={cmd:'ea5a3000b4246e19b0494f5e0fc4b8f6',notify:'5c048246c19e09f91b796a7b3f8359be'};
  const aviMd5=async(n='public.sutifinanzas_command')=>(await sys(`select md5(replace(pg_get_functiondef('${n}(text,jsonb)'::regprocedure),'${n}(','public.sutifinanzas_command(')) cmd,
   md5(pg_get_functiondef('sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)'::regprocedure)) notify`))[0];
  const AVI_KEYS=['new_requisition_finance','authorized_reason','receipt_accepted','added_expense_finance','deadline_tomorrow','deadline_today'];
  const AVI_SIGS=['sutifinanzas_private.command_seguimiento(text,jsonb)','sutifinanzas_private.render_notice(text,uuid,jsonb)','sutifinanzas_private.finance_only()','sutifinanzas_private.deadline_reminders()'];
  const aviMigration=read('supabase/migrations/20261228000700_sutifinanzas_rediseno_avisos.sql');
  const aviRecovery=read('supabase/recovery/20261228000700_sutifinanzas_rediseno_avisos.sql');
  const noticesOn=async(key,n,reqId)=>(await sys(`select x.title,x.body,(select count(*) from sutifinanzas_private.push_deliveries p where p.notice_id=x.id)::int push from sutifinanzas_private.notices x
   join sutifinanzas_private.members m on m.id=x.recipient_member_id where x.template_key=$1 and m.affiliate_id=$2 and x.requisition_id=$3 order by x.created_at`,[key,uid(n),reqId]))
   .map(x=>[x.title.replace(/(REQ|PRUEBA)-\d{4}-\d+/g,'F'),x.body.replace(/(REQ|PRUEBA)-\d{4}-\d+/g,'F'),x.push]);
  let aviAcl;
  await check('rediseño avisos migration: needs stage 5 and the exact installed entry (and the notice sender as in production); the entry kept byte for byte as command_seguimiento; 1 new table with forced RLS; 6 new notice texts; the daily reminder scheduled at 8:00 Hermosillo; browser roles cannot run the copy or the helpers; a second run is refused',async()=>{
   assert.deepEqual(await aviMd5(),AVI_MD5);aviAcl=await cmdAcl();
   const tplBefore=(await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v;
   await db.exec('reset role');await db.exec(aviMigration);
   assert.match((await execFails(aviMigration)).message,/SF_REDISENO_AVISOS_ALREADY_APPLIED/);
   assert.deepEqual(await aviMd5('sutifinanzas_private.command_seguimiento'),AVI_MD5);assert.notEqual((await aviMd5()).cmd,AVI_MD5.cmd);
   assert.deepEqual(await cmdAcl(),aviAcl);
   assert.equal(Number((await sys("select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname='deadline_reminders' and c.relrowsecurity and c.relforcerowsecurity"))[0].v),1);
   for(const s of AVI_SIGS)assert.equal((await sys(`select has_function_privilege('authenticated','${s}','EXECUTE') v`))[0].v,false,s);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.templates'))[0].v,tplBefore+6);
   assert.deepEqual((await sys(`select key,sort,audience from sutifinanzas_private.templates where key=any($1) order by sort`,[AVI_KEYS])).map(x=>x.key+':'+x.sort+':'+x.audience),
    ['new_requisition_finance:26:Quien revisa requisiciones','authorized_reason:27:Quien revisa requisiciones','receipt_accepted:28:Quien pidió','added_expense_finance:29:Quien revisa requisiciones','deadline_tomorrow:30:Quien pidió','deadline_today:31:Quien pidió']);
   assert.deepEqual(await sys(`select schedule,command from cron.job where jobname='sutifinanzas-deadline-reminders'`),[{schedule:'0 15 * * *',command:'select sutifinanzas_private.deadline_reminders()'}]);
   assert.equal((await sys("select count(*)::int v from cron.job where jobname='sutifinanzas-web-push'"))[0].v,1);
   await as(4);await denied(()=>q('select * from sutifinanzas_private.deadline_reminders'),/permission denied/);
   assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('rediseño avisos: a sent requisition and an added expense also reach Finanzas (not twice to whoever also authorizes); authorizing above lo programado tells Finanzas the reason (only the new ones); an accepted receipt tells the requester; one reminder the day before and one on the day of the proof deadline, once each, only while a receipt is missing or returned, again for a new date; every notice with its push',async()=>{
   const upFile=async(n,reqId,kind,name)=>{await as(n);const f=await cmd('FILE_PREPARE',{requisition_id:reqId,kind,name,mime:'application/pdf',size:100});
    await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":100}')`);await as(n);await cmd('FILE_READY',{file_id:f.file_id});return f.file_id;};
   const upReceipt=async(reqId,conceptId,total)=>{const fid=await upFile(4,reqId,'receipt','comprobante.pdf');await as(4);
    return cmd('SAVE_RECEIPT',{concept_id:conceptId,receipt:{kind:'ticket',total:String(total),paid_on:'2026-12-20',payment:'efectivo',refund:false},file_ids:[fid]});};
   // Se envía: a quien autoriza, como hoy, y también a Finanzas.
   const req=await sendReq('Uniformes del torneo',1000,[['Playeras',1100],['Gorras',50]]);
   assert.deepEqual(await noticesOn('new_requisition_finance',2,req.id),[['Nueva requisición · F','Persona Cuatro envió Uniformes del torneo por $1,150.00. Ya la puedes revisar.',1]]);
   assert.equal((await noticesOn('new_requisition',3,req.id)).length,1);
   for(const n of [3,4])assert.equal((await noticesOn('new_requisition_finance',n,req.id)).length,0);
   // Quien autoriza y además revisa no lo recibe dos veces.
   await sys(`insert into sutifinanzas_private.grants(member_id,permission) values('${uid(203)}','review')`);
   const both=await sendReq('Silbatos',100,[['Silbato',40]]);
   assert.equal((await noticesOn('new_requisition',3,both.id)).length,1);assert.equal((await noticesOn('new_requisition_finance',3,both.id)).length,0);
   assert.equal((await noticesOn('new_requisition_finance',2,both.id)).length,1);
   await sys(`delete from sutifinanzas_private.grants where member_id='${uid(203)}' and permission='review'`);
   await as(3);await cmd('DECIDE_REQUISITION',{id:both.id,decision:'reject',note:'Ya hay silbatos'});
   // Por encima de lo programado, concepto por concepto: al terminar, Finanzas recibe un solo aviso con los dos motivos.
   const [P,G]=['Playeras','Gorras'].map(n=>req.concepts.find(c=>c.description===n));
   let d=await cmd('DECIDE_CONCEPT',{concept_id:P.id,concept_version:P.version,decision:'approve',signature:'saved',reason:'Subieron los precios'});
   assert.equal((await noticesOn('authorized_reason',2,req.id)).length,0);
   d=await cmd('DECIDE_CONCEPT',{concept_id:G.id,concept_version:G.version,decision:'approve',signature:'saved',reason:'Faltaban gorras'});assert.equal(d.state,'approved');
   assert.deepEqual(await noticesOn('authorized_reason',2,req.id),[['Autorizada aunque pasa de lo programado · F','F · Uniformes del torneo de Persona Cuatro. Motivo: Subieron los precios · Faltaban gorras',1]]);
   assert.equal((await noticesOn('ready_to_classify',2,req.id)).length,0);assert.equal((await noticesOn('authorized',4,req.id)).length,1);
   // Dentro de lo programado: el aviso de siempre.
   const under=await sendReq('Agua para el torneo',500,[['Garrafones',200]]);
   await as(3);await cmd('DECIDE_REQUISITION',{id:under.id,decision:'approve',signature:'saved'});
   assert.deepEqual(await noticesOn('ready_to_classify',2,under.id),[['Requisición autorizada para clasificar','F · Agua para el torneo de Persona Cuatro.',1]]);
   assert.equal((await noticesOn('authorized_reason',2,under.id)).length,0);
   // Comprobante: devuelto, como hoy (sin «aceptaron»); aceptado, aviso a quien pidió una vez.
   d=await upReceipt(req.id,P.id,1100);const rP=d.concepts.find(c=>c.id===P.id).receipts[0];
   await as(2);await cmd('REVIEW_RECEIPT',{receipt_id:rP.id,decision:'return',reasons:['No se lee']});
   assert.equal((await noticesOn('receipt_accepted',4,req.id)).length,0);assert.equal((await noticesOn('receipt_returned',4,req.id)).length,1);
   await as(4);await cmd('SAVE_RECEIPT',{receipt_id:rP.id,receipt:{kind:'ticket',total:'1100',paid_on:'2026-12-20',payment:'efectivo',refund:false,note:'Otro archivo'},file_ids:[]});
   await as(2);await cmd('REVIEW_RECEIPT',{receipt_id:rP.id,decision:'accept'});
   await denied(()=>cmd('REVIEW_RECEIPT',{receipt_id:rP.id,decision:'accept'}),/SF_ALREADY_REVIEWED/);
   assert.deepEqual(await noticesOn('receipt_accepted',4,req.id),[['Aceptaron tu comprobante · F','Persona Dos aceptó tu comprobante de «Playeras».',1]]);
   // Gasto que no estaba: Finanzas también; al autorizarlo con motivo, sólo el motivo nuevo.
   const fh=await upFile(4,req.id,'receipt','hielo.pdf');await as(4);
   d=await cmd('ADD_EXPENSE',{requisition_id:req.id,description:'Hielo',reason:'Hizo calor',receipt:{kind:'ticket',total:'120',paid_on:'2026-12-20',payment:'efectivo',refund:false},file_ids:[fh]});
   const H=d.concepts.find(c=>c.description==='Hielo');
   assert.deepEqual(await noticesOn('added_expense_finance',2,req.id),[['Gasto agregado · F','Persona Cuatro agregó «Hielo» a F por $120.00. Espera la autorización.',1]]);
   assert.equal((await noticesOn('added_expense',3,req.id)).length,1);assert.equal((await noticesOn('added_expense_finance',3,req.id)).length,0);
   await as(3);d=await cmd('DECIDE_CONCEPT',{concept_id:H.id,concept_version:H.version,decision:'approve',signature:'saved',reason:'Era necesario'});
   assert.deepEqual((await noticesOn('authorized_reason',2,req.id)).map(x=>x[1]),['F · Uniformes del torneo de Persona Cuatro. Motivo: Subieron los precios · Faltaban gorras','F · Uniformes del torneo de Persona Cuatro. Motivo: Era necesario']);
   await as(2);await cmd('REVIEW_RECEIPT',{receipt_id:d.concepts.find(c=>c.id===H.id).receipts[0].id,decision:'accept'});
   assert.deepEqual((await noticesOn('receipt_accepted',4,req.id)).map(x=>x[1]),['Persona Dos aceptó tu comprobante de «Playeras».','Persona Dos aceptó tu comprobante de «Hielo».']);
   // Recordatorios de la fecha límite (a «Uniformes» le falta el comprobante de las gorras).
   const t=(await sys(`select sutifinanzas_private.today()::text t0,(sutifinanzas_private.today()+1)::text t1,(sutifinanzas_private.today()+2)::text t2,
    sutifinanzas_private.date_es(sutifinanzas_private.today()) d0,sutifinanzas_private.date_es(sutifinanzas_private.today()+1) d1`))[0];
   const run=async()=>(await sys('select sutifinanzas_private.deadline_reminders() v'))[0].v;
   const reminders=async id=>(await sys(`select count(*)::int v from sutifinanzas_private.notices where requisition_id=$1 and template_key in('deadline_tomorrow','deadline_today')`,[id]))[0].v;
   const done=await sendReq('Lonas del torneo',900,[['Lona',300]]);await as(3);d=await cmd('DECIDE_REQUISITION',{id:done.id,decision:'approve',signature:'saved'});
   d=await upReceipt(done.id,d.concepts[0].id,300);const rL=d.concepts[0].receipts[0];
   await as(2);await cmd('SET_DEADLINE',{id:req.id,due_on:t.t1});await cmd('SET_DEADLINE',{id:under.id,due_on:t.t2});await cmd('SET_DEADLINE',{id:done.id,due_on:t.t0});
   assert.equal(await run(),1);assert.equal(await run(),0);
   assert.deepEqual(await noticesOn('deadline_tomorrow',4,req.id),[['Mañana vence tu fecha límite · F',`Tienes hasta mañana, ${t.d1}, para subir los comprobantes de Uniformes del torneo.`,1]]);
   assert.equal(await reminders(under.id),0);assert.equal(await reminders(done.id),0);
   // El día que vence (aquí la fecha se cambia a hoy): el segundo, una vez.
   await as(2);await cmd('SET_DEADLINE',{id:req.id,due_on:t.t0});
   assert.equal(await run(),1);assert.equal(await run(),0);
   assert.deepEqual(await noticesOn('deadline_today',4,req.id),[['Hoy vence tu fecha límite · F',`Hoy, ${t.d0}, es el último día para subir los comprobantes de Uniformes del torneo.`,1]]);
   // Una fecha nueva vuelve a tocar con ella; un comprobante devuelto también cuenta como pendiente.
   await as(2);await cmd('SET_DEADLINE',{id:under.id,due_on:t.t1});assert.equal(await run(),1);assert.equal((await noticesOn('deadline_tomorrow',4,under.id)).length,1);
   await as(2);await cmd('REVIEW_RECEIPT',{receipt_id:rL.id,decision:'return',reasons:['Falta el sello']});
   const job=(await sys(`select command from cron.job where jobname='sutifinanzas-deadline-reminders'`))[0];await sys(job.command);
   assert.equal((await noticesOn('deadline_today',4,done.id)).length,1);assert.equal(await run(),0);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.deadline_reminders'))[0].v,4);
  });
  // ── Guía del rediseño (etapa 7): reglas 5 a 8 y 10, sólo quien autoriza autoriza, y lo que ya existía sigue ──
  const upFile7=async(n,reqId,kind,name)=>{await as(n);const f=await cmd('FILE_PREPARE',{requisition_id:reqId,kind,name,mime:'application/pdf',size:100});
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":100}')`);await as(n);await cmd('FILE_READY',{file_id:f.file_id});return f.file_id;};
  const receipt7=async(owner,reqId,conceptId,total,refund)=>{const fid=await upFile7(owner,reqId,'receipt','comprobante.pdf');await as(owner);
   return cmd('SAVE_RECEIPT',{concept_id:conceptId,receipt:{kind:'ticket',total:String(total),paid_on:'2026-12-20',payment:'efectivo',refund:!!refund},file_ids:[fid]});};
  const K7={expense_type:'Material deportivo',description:'Material',budget_type:'Cotización',payment_type:'Efectivo',payment_method:'Efectivo',receipt_type:'Ticket'};
  await check('guía · reglas 5 a 8 y 10, y sólo quien autoriza autoriza: quien pide y Finanzas no tienen cómo autorizar en la pantalla y la API se los niega; 5) se autoriza aunque Finanzas no la haya revisado (se ve, no bloquea); 6) si pasa de lo programado, sólo con motivo; 7) por concepto, el motivo sólo en el que rebasa, contando lo ya autorizado; 8) al autorizar pasa al seguimiento de Finanzas, revisada o no, con la marca y el motivo; 10) el reembolso sólo con el comprobante aceptado y por lo aceptado',async()=>{
   const r1=await sendReq('Sonido para la asamblea',1000,[['Bocinas',400],['Micrófonos',500],['Cables',300]]);
   const [A,B,C]=['Bocinas','Micrófonos','Cables'].map(n=>r1.concepts.find(c=>c.description===n));
   // Quien pide y Finanzas: la pantalla no les ofrece autorizar (can.decide) y la API lo niega, por requisición y por concepto.
   for(const n of [2,4]){await as(n);assert.equal((await cmd('GET',{id:r1.id})).can.decide,false,'persona '+n);
    await denied(()=>cmd('DECIDE_REQUISITION',{id:r1.id,decision:'approve',signature:'saved',reason:'x'}),/SF_AUTHORIZE_DENIED/);
    await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:A.id,concept_version:A.version,decision:'approve',signature:'saved',reason:'x'}),/SF_AUTHORIZE_DENIED/);}
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.concepts where requisition_id=$1 and status<>'pending'`,[r1.id]))[0].v,0);
   // 5) Finanzas aún no la revisa: quien autoriza lo ve en el detalle y puede autorizar.
   await as(3);let d=await cmd('GET',{id:r1.id});assert.equal(d.can.decide,true);assert.equal(d.finance_review,null);
   // 7) Por concepto: 400 y luego 900 caben en lo programado (1000) sin motivo; el tercero llega a 1200 y sólo él pide motivo.
   d=await cmd('DECIDE_CONCEPT',{concept_id:A.id,concept_version:A.version,decision:'approve',signature:'saved'});
   d=await cmd('DECIDE_CONCEPT',{concept_id:B.id,concept_version:B.version,decision:'approve',signature:'saved'});assert.equal(d.counts.approved,2);assert.equal(d.approval_reasons.length,0);
   await denied(()=>cmd('DECIDE_CONCEPT',{concept_id:C.id,concept_version:C.version,decision:'approve',signature:'saved'}),/SF_REASON_REQUIRED/);
   d=await cmd('DECIDE_CONCEPT',{concept_id:C.id,concept_version:C.version,decision:'approve',signature:'saved',reason:'Se rentó equipo extra'});
   assert.equal(d.state,'approved');assert.deepEqual(d.approval_reasons.map(x=>[x.concept,Number(x.over)]),[['Cables',200]]);
   // 6) Toda la requisición por encima de lo programado: sin motivo no se autoriza; con motivo sí.
   const r2=await sendReq('Lona y templete',800,[['Lona',500],['Templete',600]]);
   await as(3);await denied(()=>cmd('DECIDE_REQUISITION',{id:r2.id,decision:'approve',signature:'saved'}),/SF_REASON_REQUIRED/);
   assert.equal((await cmd('GET',{id:r2.id})).state,'review');
   d=await cmd('DECIDE_REQUISITION',{id:r2.id,decision:'approve',signature:'saved',reason:'El evento no se puede mover'});assert.equal(d.state,'approved');
   // 8) Las dos pasan al seguimiento de Finanzas sin su revisión previa, con la marca y el motivo a la vista.
   await as(2);const cl=await cmd('LIST',{scope:'classify'});
   for(const id of [r1.id,r2.id]){const x=cl.find(y=>y.id===id);assert(x,'en el seguimiento de Finanzas');assert.equal(x.finance_reviewed,false);assert.equal(x.over_reason_by,'Persona Tres');}
   d=await cmd('GET',{id:r1.id});assert.equal(d.can.classify,true);assert.equal(d.finance_review,null);assert.equal(d.approval_reasons[0].reason,'Se rentó equipo extra');
   // 10) Reembolso: con el comprobante en revisión no se registra; aceptado, sí y por lo aceptado.
   d=await receipt7(4,r1.id,A.id,380,true);const rcA=d.concepts.find(c=>c.id===A.id).receipts[0];
   const f=await upFile7(2,r1.id,'attachment','reembolso.pdf');await as(2);
   const reg={concept_id:A.id,kind:'refund',method:'efectivo',recipient:'Persona Cuatro',paid_on:'2026-12-28',file_ids:[f]};
   await denied(()=>cmd('REGISTER_SETTLEMENT',reg),/SF_REFUND_NOT_READY/);
   await cmd('REVIEW_RECEIPT',{receipt_id:rcA.id,decision:'accept'});
   d=await cmd('REGISTER_SETTLEMENT',{...reg,amount:'1'});assert.deepEqual(d.followup.settlements.map(x=>[x.kind,Number(x.amount)]),[['refund',380]]);
  });
  await check('guía · las requisiciones de antes del rediseño se ven igual para quien pidió, quien autoriza y Finanzas (sin monto programado ni valor final) y continúan hasta cerrarse',async()=>{
   const old=await sys(`select q.id,m.affiliate_id aff,sutifinanzas_private.state(q.id) s,q.followup_done_at is not null fd from sutifinanzas_private.requisitions q join sutifinanzas_private.members m on m.id=q.member_id
     where q.status='submitted' and not exists(select 1 from sutifinanzas_private.requisition_plans p where p.requisition_id=q.id) order by q.created_at`);
   const who=aff=>[1,2,3,4,5,6].find(n=>uid(n)===aff);
   assert(old.length>=3,'hay requisiciones de antes');assert(old.some(x=>x.s==='closed'));
   for(const x of old)for(const n of [...new Set([who(x.aff),2,3])]){await as(n);const g=await cmd('GET',{id:x.id});
    assert.equal(g.state,x.s);assert.equal(g.planned_total==null,true);assert.equal(g.final_value,null);}
   for(const n of [...new Set(old.map(x=>who(x.aff)))]){await as(n);const mine=await cmd('LIST',{scope:'mine'});
    for(const x of old.filter(y=>who(y.aff)===n))assert(mine.some(y=>y.id===x.id&&y.state===x.s),'en Mis requisiciones');}
   // Una autorizada de antes sigue: comprobantes, aceptarlos, clasificar, reembolsos o devoluciones, terminar seguimiento → cerrada.
   let go=null,d=null;await as(2);
   // Producción no tiene requisiciones del módulo (conteo de sólo lectura, 2026-12-29); aun así se cubren los dos casos de antes:
   // seguimiento abierto (sigue el camino nuevo completo) y seguimiento ya terminado con la regla anterior (abajo).
   for(const x of old.filter(y=>!y.fd&&['approved','to_prove'].includes(y.s))){const g=await cmd('GET',{id:x.id});
    if(g.concepts.filter(c=>c.status==='approved').every(c=>!(c.change&&c.change.status==='pending'))){go=x;d=g;break;}}
   assert(go,'hay una autorizada de antes para continuar');const owner=who(go.aff);
   for(const c of d.concepts.filter(c=>c.status==='approved'&&(c.proof==='missing'||c.proof==='returned')))await receipt7(owner,go.id,c.id,c.total,false);
   await as(2);d=await cmd('GET',{id:go.id});
   for(const c of d.concepts.filter(c=>c.status==='approved'))for(const k of c.receipts.filter(k=>k.status==='in_review'))await cmd('REVIEW_RECEIPT',{receipt_id:k.id,decision:'accept'});
   d=await cmd('GET',{id:go.id});
   for(const c of d.concepts.filter(c=>c.status==='approved'&&!c.classified_at))
    d=await cmd('CLASSIFY',{concept_id:c.id,classification:{...K7,refund:c.receipts.some(k=>k.refund&&k.status==='accepted')?'Efectivo':null}});
   for(const x of d.followup.refunds.filter(x=>Number(x.pending)>0)){const f=await upFile7(2,go.id,'attachment','reembolso.pdf');await as(2);
    d=await cmd('REGISTER_SETTLEMENT',{concept_id:x.concept_id,kind:'refund',method:'efectivo',recipient:'Quien pidió',paid_on:'2026-12-28',file_ids:[f]});}
   for(const x of d.followup.returns.filter(x=>Number(x.pending)>0))d=await cmd('REGISTER_SETTLEMENT',{concept_id:x.concept_id,kind:'return',waived:true});
   assert.deepEqual(d.followup.missing,{proofs:0,classify:0,refunds:0,returns:0});assert.equal(d.can.finish_followup,true);
   d=await cmd('FINISH_FOLLOWUP',{id:go.id});assert.equal(d.state,'closed');
   await as(owner);assert.equal((await cmd('GET',{id:go.id})).state,'closed');
   await as(3);assert.equal((await cmd('GET',{id:go.id})).state,'closed');
   // Seguimiento ya terminado con la regla anterior (sólo pedía clasificar): no se vuelve a pedir terminarlo y se cierra
   // cuando Finanzas acepta el último comprobante que faltaba.
   const done=old.filter(y=>y.fd&&y.s!=='closed');
   for(const x of done){await as(2);let g=await cmd('GET',{id:x.id});assert.equal(g.can.finish_followup,false);const o=who(x.aff);
    for(const c of g.concepts.filter(c=>c.status==='approved'&&(c.proof==='missing'||c.proof==='returned')))await receipt7(o,x.id,c.id,c.total,false);
    await as(2);g=await cmd('GET',{id:x.id});
    for(const c of g.concepts.filter(c=>c.status==='approved'))for(const k of c.receipts.filter(k=>k.status==='in_review'))await cmd('REVIEW_RECEIPT',{receipt_id:k.id,decision:'accept'});
    assert.equal((await cmd('GET',{id:x.id})).state,'closed');await as(o);assert.equal((await cmd('GET',{id:x.id})).state,'closed');}
  });
  // ── Ver Requisiciones como (H-SUTIFINANZAS-VER-COMO): sólo la cuenta del propietario, por su correo ──
  const VC_FNS=[['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_avisos(','cd8da78e353de59fa36e605ef61c3337'],
   ['sutifinanzas_private.me()','sutifinanzas_private.me(','sutifinanzas_private.me_control(','40498aa13d337676b40256946c4fbfa4'],
   ['sutifinanzas_private.can_see(uuid,uuid)','sutifinanzas_private.can_see(','sutifinanzas_private.can_see_base(','61720eadc0889547be08e0eec6ef5f33'],
   ['sutifinanzas_private.state(uuid)','sutifinanzas_private.state(','sutifinanzas_private.state_seguimiento(','c730e5d344d962e5d6b3d25d92ff91d2'],
   ['sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)','sutifinanzas_private.notify(','sutifinanzas_private.notify_base(','5c048246c19e09f91b796a7b3f8359be'],
   ['sutifinanzas_private.signature_for(uuid,jsonb)','sutifinanzas_private.signature_for(','sutifinanzas_private.signature_for_base(','863d585bfeae7652f0fdd7ebb9693ed1'],
   ['sutifinanzas_private.enabled()','sutifinanzas_private.enabled(','sutifinanzas_private.enabled_base(','1fb7a6295617614a3e60c180dcf813c5']];
  const VC_HASH=VC_FNS.map(x=>x[3]);
  const VC_HELPERS=['sutifinanzas_private.view_as_owner()','sutifinanzas_private.view_as_owner_member()','sutifinanzas_private.view_as_session()','sutifinanzas_private.view_as_target()',
   'sutifinanzas_private.owner_test(uuid)','sutifinanzas_private.view_as_info()','sutifinanzas_private.view_as_command(text,jsonb)','sutifinanzas_private.view_as_hide(text,jsonb)','sutifinanzas_private.view_as_annotate(jsonb)'];
  const VC_TABLES=['view_as_settings','view_as_sessions','owner_tests','view_as_actions'];
  const vcMigration=read('supabase/migrations/20261229000100_sutifinanzas_ver_como.sql');
  const vcRecovery=read('supabase/recovery/20261229000100_sutifinanzas_ver_como.sql');
  // Huella de cada función instalada (o de su copia, con el nombre de vuelta) y sus permisos y opciones.
  const vcMd5=async(copy=false)=>{const out=[];for(const [sig,o,n] of VC_FNS)
   out.push((await sys('select md5(replace(pg_get_functiondef($1::regprocedure),$2,$3)) v',[copy?sig.replace(o,n):sig,copy?n:o,o]))[0].v);return out;};
  const vcMeta=async()=>{const out=[];for(const [sig] of VC_FNS)out.push((await sys('select proacl::text a,prosecdef s,proconfig::text c from pg_proc where oid=$1::regprocedure',[sig]))[0]);return out;};
  const mid=async n=>(await sys('select id from sutifinanzas_private.members where affiliate_id=$1',[uid(n)]))[0]?.id;
  const vcPeople=async()=>(await sys(`select jsonb_build_object('m',(select jsonb_agg(jsonb_build_object('id',id,'a',active,'s',secretariat_id,'r',can_request) order by id) from sutifinanzas_private.members),
   'g',(select jsonb_agg(member_id||':'||permission order by member_id,permission) from sutifinanzas_private.grants)) v`))[0].v;
  const vcLog=async()=>(await sys(`select action,count(*)::int n from sutifinanzas_private.view_as_actions group by 1 order by 1`)).reduce((o,x)=>(o[x.action]=x.n,o),{});
  const upFileVc=async(reqId,kind,name)=>{const f=await cmd('FILE_PREPARE',{requisition_id:reqId,kind,name,mime:'application/pdf',size:100});
   await sys(`insert into storage.objects values('sutifinanzas-requisiciones','${f.path}','{"size":100}')`);return f.file_id;};
  let vcMetaBefore,vcPeopleBefore,vcTest;
  await check('ver como migration: needs stage 6 and the exact installed definitions; the 7 functions it changes are kept byte for byte as copies; same grants and options; 4 new tables with forced RLS; browser roles cannot run the copies or the helpers nor read the tables; nobody can use it until the owner email is stored; a second run is refused',async()=>{
   assert.deepEqual(await vcMd5(),VC_HASH);vcMetaBefore=await vcMeta();vcPeopleBefore=await vcPeople();
   await db.exec('reset role');await db.exec(vcMigration);
   assert.match((await execFails(vcMigration)).message,/SF_VIEW_AS_ALREADY_APPLIED/);
   assert.deepEqual(await vcMd5(true),VC_HASH);
   for(const [i,h] of (await vcMd5()).entries())assert.notEqual(h,VC_HASH[i],VC_FNS[i][0]);
   assert.deepEqual(await vcMeta(),vcMetaBefore);
   assert.equal((await sys(`select count(*)::int v from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname=any($1) and c.relrowsecurity and c.relforcerowsecurity`,[VC_TABLES]))[0].v,4);
   for(const [sig,o,n] of VC_FNS)assert.equal((await sys(`select has_function_privilege('authenticated','${sig.replace(o,n)}','EXECUTE') v`))[0].v,false,n);
   for(const s of VC_HELPERS)assert.equal((await sys(`select has_function_privilege('authenticated','${s}','EXECUTE') v`))[0].v,false,s);
   for(const t of VC_TABLES){await as(1);await denied(()=>q(`select * from sutifinanzas_private.${t}`),/permission denied/);}
   assert.deepEqual(await sys('select owner_email,shortcut_emails from sutifinanzas_private.view_as_settings'),[{owner_email:null,shortcut_emails:[]}]);
   await as(1,'va-1');const h=await cmd('HOME');assert.equal(h.member.name,'Persona Uno');assert.equal('view_as' in h,false);
   await denied(()=>cmd('VIEW_AS_PEOPLE'),/SF_VIEW_AS_DENIED/);await denied(()=>cmd('VIEW_AS_START',{member_id:uid(203)}),/SF_VIEW_AS_DENIED/);
   assert.equal((await cmd('HOME')).member.name,'Persona Uno');
   await as(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('ver como · sólo la cuenta del propietario, reconocida por su correo (mayúsculas y espacios no importan; el nombre no cuenta): Inicio le trae el bloque con los accesos directos por nombre; la lista son las personas dadas de alta y activas menos él; cualquier otra cuenta es rechazada y nada cambia; no se puede elegir a sí mismo ni a alguien que no existe',async()=>{
   await denied(()=>sys("update sutifinanzas_private.view_as_settings set owner_email='Synthetic1@example.invalid'"),/check constraint/);
   await sys("update sutifinanzas_private.view_as_settings set owner_email='synthetic1@example.invalid',shortcut_emails=array['synthetic2@example.invalid','synthetic3@example.invalid']");
   await as(1,'va-1');let h=await cmd('HOME');
   assert.deepEqual(h.view_as,{target:null,shortcuts:[{id:uid(202),name:'Persona Dos'},{id:uid(203),name:'Persona Tres'}]});
   // El texto del botón, si se guardó, va en lugar del nombre de la ficha; vacío, se usa el nombre.
   await sys("update sutifinanzas_private.view_as_settings set shortcut_labels=array['Dos','']");await as(1,'va-1');
   assert.deepEqual((await cmd('HOME')).view_as.shortcuts,[{id:uid(202),name:'Dos'},{id:uid(203),name:'Persona Tres'}]);
   await sys("update sutifinanzas_private.view_as_settings set shortcut_labels='{}'");await as(1,'va-1');
   const list=await cmd('VIEW_AS_PEOPLE');const m4=await mid(4);assert.equal(list.find(x=>x.id===uid(203)).full_name,'Persona Tres');
   const active=(await sys(`select id from sutifinanzas_private.members m where m.active and sutifinanzas_private.eligible_affiliate(m.affiliate_id) and m.id<>'${uid(201)}'`)).map(x=>x.id);
   assert.deepEqual(list.map(x=>x.id).sort(),active.sort());for(const x of [uid(202),uid(203),m4])assert(active.includes(x));assert(!active.includes(uid(201)));assert.equal(list.find(x=>x.id===m4).name,'Persona Cuatro');assert(list.find(x=>x.id===m4).secretariat);
   await denied(()=>cmd('VIEW_AS_START',{member_id:uid(201)}),/SF_NOT_FOUND/);await denied(()=>cmd('VIEW_AS_START',{member_id:uid(999)}),/SF_NOT_FOUND/);
   // Otra cuenta, aunque se llame igual que el propietario y administre el módulo: rechazada.
   await sys(`update public.affiliates set full_name='Persona Uno' where id='${uid(2)}'`);
   for(const n of [2,3,4]){await as(n,'va-x');assert.equal('view_as' in (await cmd('HOME')),false,'persona '+n);
    for(const [a,d] of [['VIEW_AS_PEOPLE',{}],['VIEW_AS_START',{member_id:uid(203)}],['VIEW_AS_END',{}]])await denied(()=>cmd(a,d),/SF_VIEW_AS_DENIED/);}
   await sys(`update public.affiliates set full_name='Persona Dos' where id='${uid(2)}'`);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.view_as_sessions'))[0].v,0);
   // El correo de la cuenta con otras mayúsculas o espacios sigue siendo el mismo.
   await sys(`update auth.users set email='  SYNTHETIC1@Example.Invalid ' where id='${uid(1)}'`);
   await as(1,'va-1');assert(h=(await cmd('HOME')).view_as);
   await sys(`update auth.users set email='synthetic1@example.invalid' where id='${uid(1)}'`);
   await as(null);await denied(()=>cmd('VIEW_AS_PEOPLE'),/permission denied/);
   assert.deepEqual(await vcPeople(),vcPeopleBefore);assert.deepEqual(await vcLog(),{});
  });
  await check('ver como · requisición real: como quien autoriza, el propietario autoriza de verdad con los permisos y la firma guardada de esa persona; le llega el aviso a quien pidió y va al libro; el historial guarda su cuenta y lo dice a todos; el Admin sigue con su cuenta; sólo vale en su sesión; con Tomar control no hay «Ver como»; los permisos de nadie cambian',async()=>{
   const r=await sendReq('Balones de la liga',2000,[['Balones',600]]);
   await as(1,'va-1');let h=await cmd('VIEW_AS_START',{member_id:uid(203)});
   assert.equal(h.member.name,'Persona Tres');assert.deepEqual(h.member.permissions,['authorize','delete_authorized','edit_authorized','view_all']);
   assert.deepEqual(h.view_as.target,{id:uid(203),name:'Persona Tres'});
   // El Admin sigue siendo el del propietario (Persona Tres no administra).
   assert.equal((await admin('ADMIN_STATE',{screen:'sutifinanzas_permisos'})).can_manage,true);
   let g=await cmd('GET',{id:r.id});assert.equal(g.can.decide,true);
   g=await cmd('DECIDE_REQUISITION',{id:r.id,decision:'approve',signature:'saved'});assert.equal(g.state,'approved');
   const sig3=(await sys(`select signature_id v from sutifinanzas_private.members where id='${uid(203)}'`))[0].v;assert(sig3);
   assert.deepEqual((await sys('select distinct decision_signature_id v from sutifinanzas_private.concepts where requisition_id=$1',[r.id])).map(x=>x.v),[sig3]);
   const ev=(await sys(`select actor_member_id m,actor_auth_user_id a from sutifinanzas_private.events where requisition_id=$1 and actor_auth_user_id=$2`,[r.id,uid(1)]));
   assert(ev.length>0);assert(ev.every(e=>e.m===uid(203)));
   assert.equal((await noticesOn('authorized',4,r.id)).length,1);
   assert((await outbox(r.id)).length>=2);
   for(const n of [4,2]){await as(n);const hist=await cmd('HISTORY',{id:r.id});const via=hist.filter(e=>e.via);
    assert(via.length>0);assert(via.every(e=>e.via.name==='Persona Uno'&&e.via.test===false&&e.actor.name==='Persona Tres'));
    assert(hist.filter(e=>!e.via).every(e=>e.actor.name!=='Persona Tres'));}
   assert.deepEqual((await sys(`select action,requisition_id r,is_test t,target_member_id m,session_id s from sutifinanzas_private.view_as_actions where action not like 'VIEW_AS_%'`)),
    [{action:'DECIDE_REQUISITION',r:r.id,t:false,m:uid(203),s:'va-1'}]);
   // Otra sesión del propietario no lo hereda; entrar en otra sesión quita el modo de la primera.
   await as(1,'va-2');h=await cmd('HOME');assert.equal(h.member.name,'Persona Uno');assert.equal(h.view_as.target,null);
   await as(1,'va-1');assert.equal((await cmd('HOME')).member.name,'Persona Tres');
   await as(1,'va-2');assert.equal((await cmd('VIEW_AS_START',{member_id:uid(202)})).member.name,'Persona Dos');
   await as(1,'va-1');h=await cmd('HOME');assert.equal(h.member.name,'Persona Uno');assert.equal(h.view_as.target,null);
   // Tomar control manda: se ve tal cual la persona atendida, sin el bloque, y no se puede entrar.
   await sys(`insert into impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id) values('${uid(1)}','${uid(4)}','Prueba aislada',now()+interval '15 minutes','va-2')`);
   await as(1,'va-2');h=await cmd('HOME');assert.equal(h.member.name,'Persona Cuatro');assert.equal('view_as' in h,false);
   await denied(()=>cmd('VIEW_AS_START',{member_id:uid(203)}),/SF_VIEW_AS_DENIED/);
   await sys(`update impersonation_sessions set ended_at=now() where ended_at is null`);
   await as(1,'va-2');assert.equal((await cmd('HOME')).member.name,'Persona Dos');
   h=await cmd('VIEW_AS_END');assert.equal(h.member.name,'Persona Uno');assert.equal(h.view_as.target,null);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.view_as_sessions'))[0].v,0);
   assert.deepEqual(await vcLog(),{DECIDE_REQUISITION:1,VIEW_AS_END:1,VIEW_AS_START:2});
   assert.deepEqual(await vcPeople(),vcPeopleBefore);
  });
  await check('ver como · «Es de prueba»: sólo en «Ver como» y al guardar el borrador; folio PRUEBA; sus avisos sólo al propietario, con [Prueba]; no va al libro; nadie más la ve ni la cuenta (listas, detalle, historial, Inicio y los números de Finanzas), ni la persona a cuyo nombre se hizo; las acciones son las del tipo de usuario elegido; el historial dice «en modo de prueba»; se puede desmarcar mientras es borrador; para cualquier otra persona la marca se ignora',async()=>{
   const m4=await mid(4);
   const snap=async()=>{const o={};for(const n of [2,3,4]){await as(n);const h=await cmd('HOME');o[n]={counts:h.counts,todo:h.todo.map(t=>t.id)};
    o[n].mine=(await cmd('LIST')).map(x=>x.id);
    if(n!==4)o[n].pending=(await cmd('LIST',{scope:'pending'})).map(x=>x.id);
    if(n===2)for(const s of ['classify','proofs','receipts','refunds','returns'])o[n][s]=(await cmd('LIST',{scope:s})).length;}return o;};
   const before=await snap();
   await as(1,'va-t');await cmd('VIEW_AS_START',{member_id:m4});const BI=(await cmd('CATALOGS')).budget_items[0].id;
   const base={name:'Prueba de material',needed_on:'2099-06-01',budget_item_id:BI,locality:'Hermosillo',justification:'Prueba',planned_total:'1000'};
   let d=await cmd('SAVE_DRAFT',{...base,is_test:true});assert.equal(d.is_test,true);vcTest=d.id;
   assert.deepEqual(await sys('select auth_user_id a,target_member_id m from sutifinanzas_private.owner_tests where requisition_id=$1',[d.id]),[{a:uid(1),m:m4}]);
   for(const [description,price] of [['Conos',300],['Silbatos',200]])d=await cmd('SAVE_CONCEPT',{requisition_id:vcTest,description,quantity:'1',unit:'Pieza',unit_price:String(price),vat_rate:'0',no_quote:true});
   d=await cmd('SUBMIT',{id:vcTest,signature:'saved'});assert.match(d.folio,new RegExp('^PRUEBA-'+year+'-\\d+$'));assert.equal(d.is_test,true);
   // Avisos: ninguno a otra persona; los que hubo, al propietario y con [Prueba].
   const allNotices=async()=>sys(`select x.recipient_member_id m,x.title t from sutifinanzas_private.notices x where x.requisition_id=$1`,[vcTest]);
   let ns=await allNotices();assert(ns.length>0);assert(ns.every(x=>x.m===uid(201)&&x.t.startsWith('[Prueba] ')));
   assert.deepEqual((await sys(`select distinct s.auth_user_id v from sutifinanzas_private.push_deliveries p join sutifinanzas_private.notices x on x.id=p.notice_id
    join public.request_push_subscriptions s on s.id=p.subscription_id where x.requisition_id=$1`,[vcTest])).map(x=>x.v),[uid(1)]);
   assert.deepEqual(await outbox(vcTest),[]);
   // Las acciones son las del tipo elegido: como quien pide no autoriza.
   assert.equal((await cmd('GET',{id:vcTest})).can.decide,false);
   await denied(()=>cmd('DECIDE_REQUISITION',{id:vcTest,decision:'approve',signature:'saved'}),/SF_AUTHORIZE_DENIED/);
   // Nadie más: ni quien pidió, ni Finanzas, ni quien autoriza.
   for(const n of [4,2,3]){await as(n);await denied(()=>cmd('GET',{id:vcTest}),/SF_NOT_FOUND/);await denied(()=>cmd('HISTORY',{id:vcTest}),/SF_NOT_FOUND/);}
   await as(3);await denied(()=>cmd('DECIDE_REQUISITION',{id:vcTest,decision:'approve',signature:'saved'}),/SF_NOT_FOUND/);
   assert.deepEqual(await snap(),before);
   // Como quien autoriza la autoriza; el aviso de «autorizada» tampoco sale a nadie más.
   await as(1,'va-t');await cmd('VIEW_AS_START',{member_id:uid(203)});
   assert.equal((await cmd('GET',{id:vcTest})).can.decide,true);
   d=await cmd('DECIDE_REQUISITION',{id:vcTest,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');
   assert.equal((await noticesOn('authorized',4,vcTest)).length,0);
   // Como quien pide sube un comprobante con reembolso; como Finanzas lo acepta: los números de la Finanzas real no se mueven.
   await cmd('VIEW_AS_START',{member_id:m4});d=await cmd('GET',{id:vcTest});const C1=d.concepts.find(c=>c.description==='Conos');
   const fid=await upFileVc(vcTest,'receipt','comprobante.pdf');await cmd('FILE_READY',{file_id:fid});
   d=await cmd('SAVE_RECEIPT',{concept_id:C1.id,receipt:{kind:'ticket',total:'320',paid_on:'2026-12-20',payment:'efectivo',refund:true},file_ids:[fid]});
   assert.deepEqual(await snap(),before);
   await as(1,'va-t');await cmd('VIEW_AS_START',{member_id:uid(202)});d=await cmd('GET',{id:vcTest});
   const rk=d.concepts.find(c=>c.id===C1.id).receipts.find(k=>k.status==='in_review');
   d=await cmd('REVIEW_RECEIPT',{receipt_id:rk.id,decision:'accept'});
   for(const c of d.concepts.filter(c=>c.status==='approved'&&!c.classified_at))d=await cmd('CLASSIFY',{concept_id:c.id,classification:{...K7,refund:c.id===C1.id?'Efectivo':null}});
   assert(d.followup.refunds.some(x=>Number(x.pending)>0));
   assert.deepEqual(await snap(),before);await as(1,'va-t');
   ns=await allNotices();assert(ns.every(x=>x.m===uid(201)&&x.t.startsWith('[Prueba] ')));
   // El historial dice que fue el propietario en modo de prueba.
   const hist=await cmd('HISTORY',{id:vcTest});const via=hist.filter(e=>e.via);
   assert(via.length>=5);assert(via.every(e=>e.via.name==='Persona Uno'&&e.via.test===true));
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.view_as_actions where requisition_id=$1 and not is_test`,[vcTest]))[0].v,0);
   assert.deepEqual(await outbox(vcTest),[]);
   // Desmarcar mientras es borrador: vuelve a ser real y sale con folio REQ; la marca en otras llamadas se ignora.
   await cmd('VIEW_AS_START',{member_id:m4});
   let u=await cmd('SAVE_DRAFT',{...base,name:'Desmarcada',is_test:true});assert.equal(u.is_test,true);
   u=await cmd('SAVE_DRAFT',{...base,id:u.id,name:'Desmarcada',is_test:false});assert.equal(u.is_test,false);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.owner_tests where requisition_id=$1',[u.id]))[0].v,0);
   u=await cmd('SAVE_CONCEPT',{requisition_id:u.id,description:'Balón',quantity:'1',unit:'Pieza',unit_price:'100',vat_rate:'0',no_quote:true});
   u=await cmd('SUBMIT',{id:u.id,signature:'saved',is_test:true});assert.match(u.folio,new RegExp('^REQ-'+year+'-\\d+$'));assert.equal(u.is_test,false);
   // Ya enviada no se puede marcar (aunque se edite mientras sigue en revisión).
   assert.equal((await cmd('SAVE_DRAFT',{...base,id:u.id,name:'Desmarcada',is_test:true})).is_test,false);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.owner_tests where requisition_id=$1',[u.id]))[0].v,0);
   assert.equal((await noticesOn('new_requisition',3,u.id)).length,1);await as(3);assert.equal((await cmd('GET',{id:u.id})).folio,u.folio);
   await as(1,'va-t');await cmd('VIEW_AS_END');
   // Para cualquier otra persona «is_test» no existe.
   await as(2);const k=await cmd('SAVE_DRAFT',{...base,name:'Sin marca',is_test:true});assert.equal(k.is_test,false);
   assert.equal((await sys('select count(*)::int v from sutifinanzas_private.owner_tests'))[0].v,1);
   assert.deepEqual(await vcPeople(),vcPeopleBefore);
  });
  await check('ver como · firma la primera vez: quien aún no tiene firma guardada la guarda al firmar aunque pida no guardarla; con firma guardada sólo se cambia si lo pide, como hoy',async()=>{
   // Persona sintética nueva, sin firma guardada.
   await sys(`insert into auth.users(id,email,email_confirmed_at) values('${uid(7)}','synthetic7@example.invalid',now());
    insert into public.affiliates(id,auth_user_id,numero_control,full_name,affiliate_status_raw,historical_email_normalized) values('${uid(7)}','${uid(7)}','007','Persona Siete','Activo','synthetic7@example.invalid')`);
   const sec4=(await sys('select secretariat_id v from sutifinanzas_private.members where affiliate_id=$1',[uid(4)]))[0].v;
   await as(1);assert.equal((await admin('ADMIN_ADD_MEMBER',{email:'synthetic7@example.invalid',secretariat_id:sec4,can_request:true})).can_request,true);
   await as(7);assert.equal((await cmd('HOME')).member.has_signature,false);const BI=(await cmd('CATALOGS')).budget_items[0].id;
   const send=async(signature,save)=>{let d=await cmd('SAVE_DRAFT',{name:'Firma',needed_on:'2099-06-01',budget_item_id:BI,locality:'Hermosillo',justification:'Prueba',planned_total:'500'});
    d=await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Hojas',quantity:'1',unit:'Pieza',unit_price:'50',vat_rate:'0',no_quote:true});
    return cmd('SUBMIT',{id:d.id,signature,save_signature:save});};
   const saved=async()=>(await sys('select signature_id v from sutifinanzas_private.members where affiliate_id=$1',[uid(7)]))[0].v;
   await send(SIG,false);assert.equal((await cmd('HOME')).member.has_signature,true);const s1=await saved();assert(s1);
   const SIG2='data:image/png;base64,'+'iVBORw0KGgo'.repeat(21);
   await send(SIG2,false);assert.equal(await saved(),s1);
   await send(SIG2,true);assert.notEqual(await saved(),s1);
  });
  // Nombre completo en el libro (orden del propietario, 2026-12-31). La huella es la de producción ese día.
  const NC_HASH='8fc1f8828f6fb5ef8e3eea301a6d5ed0';
  const ncMigration=read('supabase/migrations/20261231000100_sutifinanzas_nombre_completo.sql');
  const ncRecovery=read('supabase/recovery/20261231000100_sutifinanzas_nombre_completo.sql');
  await check('nombre completo: the book gets the full name of the ficha in «Nombre» / «CAPTURÓ» (the requisition keeps its stored name; a ficha without full name keeps it too); needs the exact installed snapshot, kept byte for byte as a copy with the same grants; a second run is refused; its recovery restores the exact definition and removes the copy',async()=>{
   const md5=async(sig='public.sutifinanzas_sheet_snapshot(uuid)')=>(await sys('select md5(pg_get_functiondef($1::regprocedure)) v',[sig]))[0].v;
   const meta=async()=>(await sys("select proacl::text a,prosecdef s,proconfig::text c from pg_proc where oid='public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure"))[0];
   const snap=async id=>(await sys('select public.sutifinanzas_sheet_snapshot($1) v',[id]))[0].v;
   const stored=async id=>(await sys('select requester_name v from sutifinanzas_private.requisitions where id=$1',[id]))[0].v;
   assert.equal(await md5(),NC_HASH);const before=await meta();
   const [real]=await sys(`select r.id from sutifinanzas_private.requisitions r join sutifinanzas_private.members m on m.id=r.member_id
    where m.affiliate_id=$1 and r.status='submitted' and not r.is_test and r.source='native' order by r.submitted_at desc limit 1`,[uid(7)]);
   assert(real,'a submitted requisition of Persona Siete');
   // El nombre guardado es el corto del perfil (como la primera requisición real); la ficha tiene el completo.
   await sys('update sutifinanzas_private.requisitions set requester_name=$2 where id=$1',[real.id,'Siete']);
   const old=await snap(real.id);assert.equal(old.requester_name,'Siete');
   await db.exec('reset role');await db.exec(ncMigration);
   assert.match((await execFails(ncMigration)).message,/SF_NOMBRE_COMPLETO_ALREADY_APPLIED/);
   assert.equal(await sys("select md5(replace(pg_get_functiondef('sutifinanzas_private.sheet_snapshot_seguimiento(uuid)'::regprocedure),'sutifinanzas_private.sheet_snapshot_seguimiento(','public.sutifinanzas_sheet_snapshot(')) v").then(r=>r[0].v),NC_HASH);
   assert.notEqual(await md5(),NC_HASH);assert.deepEqual(await meta(),before);
   for(const r of ['anon','authenticated'])assert.equal((await sys(`select has_function_privilege('${r}','sutifinanzas_private.sheet_snapshot_seguimiento(uuid)','EXECUTE') v`))[0].v,false,r);
   const now=await snap(real.id);assert.equal(now.requester_name,'Persona Siete');
   assert.deepEqual({...now,requester_name:null},{...old,requester_name:null},'only the name changes');
   assert.equal(await stored(real.id),'Siete','the requisition keeps its stored name');
   await sys(`update public.affiliates set full_name='   ' where id='${uid(7)}'`);assert.equal((await snap(real.id)).requester_name,'Siete','no full name → the usual one');
   await sys(`update public.affiliates set full_name='Persona Siete' where id='${uid(7)}'`);
   const [test]=await sys("select id from sutifinanzas_private.requisitions where is_test limit 1");if(test)assert.equal(await snap(test.id),null,'test requisitions still never go to the book');
   await db.exec('reset role');await db.exec(ncRecovery);
   assert.match((await execFails(ncRecovery)).message,/SF_NOMBRE_COMPLETO_NOT_APPLIED/);
   assert.equal(await md5(),NC_HASH);assert.deepEqual(await meta(),before);
   assert.equal((await sys("select to_regprocedure('sutifinanzas_private.sheet_snapshot_seguimiento(uuid)') is null v"))[0].v,true);
   assert.equal((await snap(real.id)).requester_name,'Siete');
   await sys('update sutifinanzas_private.requisitions set requester_name=$2 where id=$1',[real.id,'Persona Siete']);
  });
  await check('ver como recovery (before the stage 6 recovery): the 7 functions return to their exact definitions (same grants and options); the copies and helpers go; the tables and their data stay; nobody gets the block any more; a second run is refused',async()=>{
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.view_as_actions)::int a,(select count(*) from sutifinanzas_private.owner_tests)::int t,
    (select count(*) from sutifinanzas_private.view_as_settings where owner_email is not null)::int s`))[0];
   const before=await counts();assert(before.a>0&&before.t===1&&before.s===1);
   await db.exec('reset role');await db.exec(vcRecovery);
   assert.match((await execFails(vcRecovery)).message,/SF_VIEW_AS_NOT_APPLIED/);
   assert.deepEqual(await vcMd5(),VC_HASH);assert.deepEqual(await vcMeta(),vcMetaBefore);assert.deepEqual(await counts(),before);
   for(const [sig,o,n] of VC_FNS)assert.equal((await sys(`select to_regprocedure('${sig.replace(o,n)}') is null v`))[0].v,true,n);
   for(const s of VC_HELPERS)assert.equal((await sys(`select to_regprocedure('${s}') is null v`))[0].v,true,s);
   await as(1,'va-1');const h=await cmd('HOME');assert.equal(h.member.name,'Persona Uno');assert.equal('view_as' in h,false);
   await denied(()=>cmd('VIEW_AS_PEOPLE'),/SF_ACTION_INVALID|SF_/);
   // Sin «Ver como», la de prueba es una requisición de prueba como las de siempre (la ven quienes ven todo).
   await as(3);assert.equal((await cmd('GET',{id:vcTest})).is_test,true);
  });
  await check('rediseño avisos recovery (before stage 5 recovery; stage 5 refuses to go back first): the entry returns to its exact stage 5 definition (same grants); the daily reminder is unscheduled; the copy and helpers go; sent reminders and notices keep their data; notice texts already used stay; the module keeps working as in stage 5',async()=>{
   assert.match((await execFails(segRecovery)).message,/SF_REDISENO_AVISOS_STILL_APPLIED/);
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.deadline_reminders)::int r,(select count(*) from sutifinanzas_private.notices where template_key=any($1))::int n,
    (select count(*) from sutifinanzas_private.templates where key=any($1))::int t`,[AVI_KEYS]))[0];
   const before=await counts();assert(before.r===4&&before.n>0);assert.equal(before.t,6);
   await db.exec('reset role');await db.exec(aviRecovery);
   assert.match((await execFails(aviRecovery)).message,/SF_REDISENO_AVISOS_NOT_APPLIED/);
   assert.deepEqual(await aviMd5(),AVI_MD5);assert.deepEqual(await cmdAcl(),aviAcl);assert.deepEqual(await counts(),before);
   for(const s of AVI_SIGS)assert.equal((await sys(`select to_regprocedure('${s}') is null v`))[0].v,true,s);
   assert.equal((await sys("select count(*)::int v from cron.job where jobname='sutifinanzas-deadline-reminders'"))[0].v,0);
   assert.equal((await sys("select count(*)::int v from cron.job where jobname='sutifinanzas-web-push'"))[0].v,1);
   const again=await sendReq('Después de quitar los avisos',900,[['Algo',100]]);
   assert.equal((await noticesOn('new_requisition',3,again.id)).length,1);assert.equal((await noticesOn('new_requisition_finance',2,again.id)).length,0);
  });
  await check('rediseño seguimiento recovery (before stage 4 recovery; stage 4 refuses to go back first): entry, detail, summary, state and snapshot return to their exact stage 4 definitions (same grants); the copies and helpers go; reembolsos, reintegros, their files and the closed list keep their data; notice texts already used stay; the module keeps working as in stage 4',async()=>{
   assert.match((await execFails(revRecovery)).message,/SF_REDISENO_SEGUIMIENTO_STILL_APPLIED/);
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.settlements)::int s,(select count(*) from sutifinanzas_private.settlement_files)::int f,
    (select count(*) from sutifinanzas_private.closed_before_followup)::int c,(select count(*) from sutifinanzas_private.events where action in('REFUND_REGISTERED','RETURN_REGISTERED'))::int e,
    (select count(*) from sutifinanzas_private.templates where key in('refund_registered','return_registered'))::int t`))[0];
   const before=await counts();assert(before.s>=6&&before.f>=5&&before.c>0&&before.e>=5);assert.equal(before.t,2);
   await db.exec('reset role');await db.exec(segRecovery);
   assert.match((await execFails(segRecovery)).message,/SF_REDISENO_SEGUIMIENTO_NOT_APPLIED/);
   assert.deepEqual(await segMd5(),SEG_MD5);assert.deepEqual(await cmdAcl(),segAcl);assert.deepEqual(await snapAcl(),segSnapAcl);assert.deepEqual(await counts(),before);
   for(const s of SEG_SIGS)assert.equal((await sys(`select to_regprocedure('${s}') is null v`))[0].v,true,s);
   await as(2);await denied(()=>cmd('REGISTER_SETTLEMENT',{concept_id:segReq.id}),/SF_ACTION_INVALID/);
   await denied(()=>cmd('LIST',{scope:'refunds'}),/SF_SCOPE_INVALID/);
   const d=await cmd('GET',{id:segReq.id});assert.equal(d.followup,undefined);assert.equal(d.state,'closed');assert(d.proof_deadline!==undefined);
   assert.equal((await cmd('HOME')).counts.refunds,undefined);
  });
  await check('rediseño Finanzas recovery (before stage 3 recovery; stages 2 and 3 refuse to go back first): entry, detail and summary return to their exact stage 3 definitions (same grants); the copies and the date helper go; deadlines and corrections keep their data; notice texts already used stay; the module keeps working as in stage 3',async()=>{
   assert.match((await execFails(autRecovery)).message,/SF_REDISENO_REVISA_STILL_APPLIED/);
   assert.match((await execFails(pideRecovery)).message,/SF_REDISENO_AUTORIZA_STILL_APPLIED/);
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.proof_deadlines)::int p,(select count(*) from sutifinanzas_private.correction_requests)::int c,
    (select count(*) from sutifinanzas_private.finance_reviews)::int f,(select count(*) from sutifinanzas_private.events where action in('FINANCE_REVIEWED','CORRECTION_REQUESTED','DEADLINE_SET','DEADLINE_CHANGED'))::int e,
    (select count(*) from sutifinanzas_private.templates where key=any('{finance_reviewed,correction_requested,deadline_set,deadline_changed}'))::int t`))[0];
   const before=await counts();assert(before.p>0&&before.c>0&&before.e>0);assert.equal(before.t,4);
   await db.exec('reset role');await db.exec(revRecovery);
   assert.match((await execFails(revRecovery)).message,/SF_REDISENO_REVISA_NOT_APPLIED/);
   assert.deepEqual(await revMd5(),REV_MD5);assert.deepEqual(await cmdAcl(),revAcl);assert.deepEqual(await counts(),before);
   for(const b of [...REV_COPIES,'sutifinanzas_private.date_es'])assert.equal((await sys(`select to_regproc('${b}') is null v`))[0].v,true);
   await as(2);await denied(()=>cmd('FINANCE_REVIEW',{id:revReq.id}),/SF_ACTION_INVALID/);
   const d=await cmd('GET',{id:revReq.id});assert.equal(d.proof_deadline,undefined);assert.equal(d.can.set_deadline,undefined);assert.equal(d.finance_review.by.name,'Persona Dos');
   assert.equal((await cmd('HOME')).counts.to_review,undefined);
  });
  await check('rediseño quien autoriza recovery (before stage 2 recovery): entry and detail return to their exact stage 2 definitions (same grants); the copies go; reasons and reviews keep their data; the module keeps working as in stage 2',async()=>{
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.approval_reasons)::int a,(select count(*) from sutifinanzas_private.finance_reviews)::int f,(select count(*) from sutifinanzas_private.events where action='OVER_PLANNED_APPROVED')::int e`))[0];
   const before=await counts();assert(before.a>0&&before.f>0&&before.e>0);
   await db.exec('reset role');await db.exec(autRecovery);
   assert.match((await execFails(autRecovery)).message,/SF_REDISENO_AUTORIZA_NOT_APPLIED/);
   assert.deepEqual(await autMd5(),AUT_MD5);assert.deepEqual(await cmdAcl(),autAcl);assert.deepEqual(await counts(),before);
   for(const b of AUT_COPIES)assert.equal((await sys(`select to_regproc('${b}') is null v`))[0].v,true);
   const again=await sendReq('Después de la vuelta atrás',100,[['Algo',900]]);
   await as(3);const d=await cmd('DECIDE_REQUISITION',{id:again.id,decision:'approve',signature:'saved'});assert.equal(d.state,'approved');assert.equal(d.approval_reasons,undefined);
  });
  await check('rediseño quien pide recovery: the 4 functions return to their exact previous definitions (same grants); VAT rules back to 0/8/16 % for new data while rows with another percent are kept; the new tables keep their data; the module keeps working',async()=>{
   const counts=async()=>(await sys(`select (select count(*) from sutifinanzas_private.requisition_plans)::int p,(select count(*) from sutifinanzas_private.concept_docs)::int k,
    (select count(*) from sutifinanzas_private.file_doc_types)::int t,(select count(*) from sutifinanzas_private.concepts)::int c,(select count(*) from sutifinanzas_private.concepts where vat_rate=0.11)::int o`))[0];
   const before=await counts();assert(before.o>0);
   await db.exec('reset role');await db.exec(pideRecovery);
   assert.deepEqual(await pideMd5(),PIDE_MD5);assert.deepEqual(await cmdAcl(),pideAcl);assert.deepEqual(await counts(),before);
   for(const b of BASES)assert.equal((await sys(`select to_regproc('${b}') is null v`))[0].v,true);
   assert.deepEqual(await vatRules(),[VAT_BEFORE[0],VAT_BEFORE[1]+' NOT VALID']);
   await as(4);const d=await cmd('SAVE_DRAFT',{name:'Después de la vuelta atrás',needed_on:'2099-05-01',budget_item_id:(await cmd('CATALOGS')).budget_items[0].id,locality:'Hermosillo',justification:'Sigue funcionando'});
   await denied(()=>cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Algo',quantity:'1',unit:'Pieza',unit_price:'10',vat_rate:'0.11'}),/concepts_vat_rate_check/);
   assert.equal((await cmd('SAVE_CONCEPT',{requisition_id:d.id,description:'Algo',quantity:'1',unit:'Pieza',unit_price:'10',vat_rate:'0.08'})).concepts.length,1);
  });
  await check('home card tal cual recovery: restores the exact previous definition (off, a manager attending someone sees the card again); the switch and its history are kept',async()=>{
   await as(1);await setCard(false);
   const events=(await sys(`select count(*)::int v from sutifinanzas_private.events where action like 'HOME_CARD_%'`))[0].v;
   await db.exec('reset role');await db.exec(homeTalCualRecovery);
   assert.equal(await homeSrc(),HOME_SRC_0100);
   assert.deepEqual(await sys('select shown from sutifinanzas_private.home_card'),[{shown:false}]);
   assert.equal((await sys(`select count(*)::int v from sutifinanzas_private.events where action like 'HOME_CARD_%'`))[0].v,events);
   await attend(3);assert.deepEqual(await card(),{shown:false,visible:true});await endTC();
   await as(3);assert.deepEqual(await card(),{shown:false,visible:false});
  });
  await check('home card recovery: removes only what it created; the module keeps working; history keeps the switch events',async()=>{
   await as(1);await setCard(false);
   await db.exec('reset role');await db.exec(homeRecovery);
   assert.deepEqual(await sys(`select to_regclass('sutifinanzas_private.home_card') is null t,to_regprocedure('public.sutifinanzas_home_card()') is null h,
    to_regprocedure('public.sutifinanzas_set_home_card(boolean)') is null s,(select count(*)::int from sutifinanzas_private.events where action like 'HOME_CARD_%') e`),[{t:true,h:true,s:true,e:6}]);
   await as(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('workbook delete recovery: removes the trigger and its function and restores the exact previous snapshot; queued notices and requisitions are kept',async()=>{
   const counts=await sys("select (select count(*) from sutifinanzas_private.sheet_outbox)::int o,(select count(*) from sutifinanzas_private.requisitions)::int r");
   await db.exec('reset role');await db.exec(deleteRecovery);
   assert.equal(await snapMd5(),SNAP_MD5);
   assert.deepEqual(await sys(`select to_regprocedure('sutifinanzas_private.queue_sheet_on_delete()') is null f,(select count(*)::int from pg_trigger where tgname='sutifinanzas_requisition_sheet_delete') t`),[{f:true,t:0}]);
   assert.deepEqual(await sys("select (select count(*) from sutifinanzas_private.sheet_outbox)::int o,(select count(*) from sutifinanzas_private.requisitions)::int r"),counts);
   await as(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('partida search recovery removes only what it created; the module keeps working',async()=>{
   await db.exec('reset role');await db.exec(hintsRecovery);
   assert.deepEqual(await sys(`select to_regclass('sutifinanzas_private.item_hints') is null t,to_regprocedure('public.sutifinanzas_find_items(text)') is null f,
    to_regprocedure('sutifinanzas_private.norm_words(text)') is null n,to_regprocedure('sutifinanzas_private.load_glide_hints(jsonb)') is null l`),[{t:true,f:true,n:true,l:true}]);
   await as(4);assert.equal((await cmd('HOME')).member.name,'Persona Cuatro');
  });
  await check('take-control recovery restores the exact previous definitions and removes real_member',async()=>{
   await db.exec('reset role');await db.exec(takeControlRecovery);
   assert.deepEqual((await sys(`select md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure)) me,md5(pg_get_functiondef('sutifinanzas_private.admin_screen(text)'::regprocedure)) screen,md5(pg_get_functiondef('sutifinanzas_private.admin_member()'::regprocedure)) member`))[0],tcBefore);
   assert.equal((await sys("select to_regprocedure('sutifinanzas_private.real_member()') is null v"))[0].v,true);
  });
  await check('module recovery: switches off, revokes entry points and keeps every row',async()=>{
   const counts=await sys("select (select count(*) from sutifinanzas_private.requisitions)::int r,(select count(*) from sutifinanzas_private.events)::int e");
   await db.exec('reset role');await db.exec(moduleRecovery);
   assert.deepEqual(await sys("select (select count(*) from sutifinanzas_private.requisitions)::int r,(select count(*) from sutifinanzas_private.events)::int e"),counts);
   await as(4);await denied(()=>cmd('HOME'),/permission denied/);
  });
  await check('screen recovery restores the exact previous module_visible definition',async()=>{
   await db.exec('reset role');await db.exec(screenRecovery);
   assert.equal(await val("select pg_get_functiondef('admin_support_private.module_visible(uuid,text)'::regprocedure) v"),captured.module_definition);
   assert.equal(Number(await val("select count(*) v from admin_section_definitions where module_key like 'sutifinanzas_%'")),0);
  });
  const out=path.join(root,'docs/qa/evidence/sutifinanzas-requisiciones-20261227');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'database-tests.json'),JSON.stringify({status:'PASS',environment:'isolated PostgreSQL (PGlite) · synthetic people and amounts · no network',checks},null,2)+'\n');
 }finally{await db.close();}
}
main().catch(e=>{console.error(e.stack||e.message);process.exitCode=1;});
