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
