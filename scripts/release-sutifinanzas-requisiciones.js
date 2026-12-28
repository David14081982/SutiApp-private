'use strict';
// H-SUTIFINANZAS-REQUISICIONES-001 release (ADR-133): migrations 20261227000100 (module, switched OFF) and
// 20261227000200 (5 Admin screens), Edge sutifinanzas-requisiciones. Run only with the owner's approval.
//   preflight     read only: nothing installed yet, versions free, module_visible / permission check at the
//                 baseline the screen migration guards, push + cron + vault dependencies present.
//   rehearsal     ONE transaction that is ROLLED BACK: both migrations, then the checks of db-verify plus the
//                 proof that no existing row changed (except the 5 new Admin sections, 1 bucket, 1 cron job).
//   db-apply      write: both migrations + their schema_migrations rows in one REPEATABLE READ transaction.
//   db-verify     read only: installed and switched off, 31/38 catalog rows, 5 sections, private bucket, the
//                 command refuses no session, a non-member sees no card, the Admin command denies a non-admin.
//   grants        write, needs --confirm-grants --sql=<local file OUTSIDE the repo>: the owner's initial grants.
//   edge-deploy   write: deploys index.ts + sheet.mjs (verify_jwt false: every route validates its own caller).
//   edge-verify   read only: the deployed function answers its own JSON refusal without a session.
//   db-recovery   write, needs --confirm-recovery: supabase/recovery 200 then 100.
// Take control (migration 20261227000300, owner order 2026-12-27). --people=<local grants file OUTSIDE the repo>:
// the operator is the «manage, review» person; the attended are the «capture_other» and the «authorize» persons.
//   tc-rehearsal  ONE rolled-back transaction: migration + checks with a temporary take-control session.
//   tc-apply      write: migration + schema_migrations row; no existing SutiApp row may change.
//   tc-verify     the same checks in a rolled-back transaction (the temporary session never persists).
//   tc-recovery   write, needs --confirm-recovery: supabase/recovery/20261227000300.
// Partida search (migration 20261227000400, owner order 2026-12-27 «A + B + D»). --file=<history extract OUTSIDE the
// repo: pairs [concepto, clave] read from the «Finanzas» workbook, sheet «Gasto por secretaría»>, --people as above.
//   hints-rehearsal  ONE rolled-back transaction: migration + history load + searches as the «manage, review» person.
//   hints-apply      write: migration + history load + schema_migrations row; no existing row may change.
//   hints-verify     read only: the same searches in a rolled-back read-only transaction.
//   hints-recovery   write, needs --confirm-recovery: supabase/recovery/20261227000400 (drops the loaded history).
// Workbook delete (migration 20261227000500, owner order 2026-12-27 «SÍ hazlo y aplícalo en producción»).
//   del-rehearsal    ONE rolled-back transaction: migration + a synthetic sent requisition deleted and recovered.
//   del-apply        write: migration + schema_migrations row; no existing row may change.
//   del-verify       the same synthetic check in a rolled-back transaction (nothing persists).
//   del-recovery     write, needs --confirm-recovery: supabase/recovery/20261227000500.
//   edge-update      write: redeploys index.ts + sheet.mjs over the existing function; its version must increase.
// Switching on (owner order 2026-12-27 «activa ya que se puedan registrar y visualizar las nuevas requisiciones …
// conectar todo esto al libro»). --people as above; the switch is pressed with the «manage, review» person's account.
//   switch-on        write: Admin command ADMIN_SET_ENABLED {enabled:true} (event MODULE_ENABLED) + workbook copy on
//                    (event SHEET_SYNC_ENABLED); the Google secret must exist (name only); no existing SutiApp row changes.
//   switch-off       write, needs --confirm-switch-off: the same two switches back off (events MODULE_DISABLED / SHEET_SYNC_DISABLED).
// Requesters (owner order 2026-12-27 «da de alta a los 27 solicitantes de Glide con su secretaría … el correo de SutiApp es el
// correcto»). --file=<local list OUTSIDE the repo: [{email (SutiApp login), secretariat_id}]>, --people as above. Admin commands
// ADMIN_ADD_MEMBER (new) / ADMIN_UPDATE_MEMBER (already a member with another secretaría or without «Pide gastos») with the
// «manage, review» person's account, all in ONE transaction: every person or none.
//   requesters-rehearsal  the same transaction, ROLLED BACK.
//   requesters-apply      write: committed; no existing SutiApp row and no permission may change.
// «Mostrar en Inicio» (migration 20261228000100, owner order 2026-12-28 «AGREGA SÓLO EL INTERRUPTOR «Mostrar en Inicio» en
// Admin › SUTIFINANZAS › Permisos»). --people as above. Only new objects; the switch starts ON (nothing changes on apply).
//   home-rehearsal   ONE rolled-back transaction: migration + the switch turned off and read as manager, authorizer,
//                    operator attending the authorizer (Tomar control) and a non-member.
//   home-apply       write: migration + schema_migrations row; no existing row may change; the switch stays ON.
//   home-verify      the same checks in a rolled-back transaction (nothing persists).
//   home-recovery    write, needs --confirm-recovery: supabase/recovery/20261228000100.
// «Mostrar en Inicio» tal cual con Tomar control (migration 20261228000200, owner order 2026-12-28 «Opción B»: with Tomar
// control the card shows exactly what the attended person sees). --people as above. Replaces only public.sutifinanzas_home_card
// (guarded by the exact source of 20261228000100); the switch keeps its current value.
//   tal-rehearsal    ONE rolled-back transaction: migration + the switch turned off and read as operator, manager, authorizer,
//                    a non-member, the operator attending the authorizer and the manager; then on, attending the authorizer.
//   tal-apply        write: migration + schema_migrations row; no existing row may change (the switch value included).
//   tal-verify       the same checks in a rolled-back transaction (nothing persists).
//   tal-recovery     write, needs --confirm-recovery: supabase/recovery/20261228000200 (exact previous definition).
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts and hashes only.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query,env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/sutifinanzas-requisiciones-20261227');
const M1={version:'20261227000100',name:'sutifinanzas_requisiciones'},M2={version:'20261227000200',name:'sutifinanzas_admin_screens'};
const M3={version:'20261227000300',name:'sutifinanzas_tomar_control'};
const M4={version:'20261227000400',name:'sutifinanzas_busqueda_partidas'};
const M5={version:'20261227000500',name:'sutifinanzas_borrado_en_libro'},SNAP_BASE='de296d44936d2cb1cf2c0db761c0ad00';
const M6={version:'20261228000100',name:'sutifinanzas_mostrar_en_inicio'};
const M7={version:'20261228000200',name:'sutifinanzas_inicio_tal_cual'},HOME_SRC_0100='7b74f5a4826c190302b9e9cffe856e01';
const TC_BASE={me:'f7dacb2b623a6102f8b3fee5fae0ddf7',screen:'c6390e3dfeea3f76b4c665b15f59cfb3',member:'3110f9742600351b23f7dfd8682d0df6'};
const file=m=>'supabase/migrations/'+m.version+'_'+m.name+'.sql',recovery=m=>'supabase/recovery/'+m.version+'_'+m.name+'.sql';
const slug='sutifinanzas-requisiciones',edgeFiles=['index.ts','sheet.mjs'];
const SECTIONS=['admin_sutifinanzas_usuarios','admin_sutifinanzas_permisos','admin_sutifinanzas_notificaciones','admin_sutifinanzas_secretarias','admin_sutifinanzas_claves'];
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):null;};
// The migration's own begin;/commit; lines are removed: the release wraps everything in one transaction.
const body=f=>raw(f).toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/^begin;[ \t]*$/m,'').replace(/^commit;[ \t]*$(?![\s\S]*^commit;)/m,'');
const record=m=>{const sql=body(file(m));assert(!sql.includes('$sfrelease$'));
 return `insert into supabase_migrations.schema_migrations(version,name,statements) values('${m.version}','${m.name}',array[$sfrelease$${sql}$sfrelease$]);`;};
const digest=(t,where='true')=>`md5(coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text)::text from ${t} x where ${where}),'[]'))`;
const keys=SECTIONS.map(lit).join(',');
// Existing rows that must not change (new rows of this release are excluded by key).
const fingerprint=`select ${digest('public.admin_section_definitions',`x.section_key not in (${keys})`)} sections,
 (select count(*) from public.admin_section_definitions where section_key in (${keys}))::int new_sections,
 ${digest('public.admin_section_responsibilities')} responsibilities,${digest('public.admin_assignments')} assignments,
 ${digest('public.admin_roles')} roles,${digest('public.admin_role_permissions')} role_permissions,${digest('public.request_push_config')} push_config,
 (select count(*) from public.request_push_subscriptions)::int push_subscriptions,(select count(*) from public.affiliates)::int affiliates,
 ${digest('storage.buckets',`x.id<>'sutifinanzas-requisiciones'`)} buckets,(select count(*) from storage.buckets where id='sutifinanzas-requisiciones')::int new_bucket,
 md5(coalesce((select string_agg(jobname||':'||schedule||':'||command,'|' order by jobid) from cron.job where jobname<>'sutifinanzas-web-push'),'')) cron_jobs,
 (select count(*) from cron.job where jobname='sutifinanzas-web-push')::int new_cron`;
const state=`select to_regnamespace('sutifinanzas_private') is not null schema_exists,
 to_regprocedure('public.sutifinanzas_command(text,jsonb)') is not null command_exists,
 (select count(*) from supabase_migrations.schema_migrations where version in ('${M1.version}','${M2.version}'))::int recorded,
 (select count(*) from public.admin_section_definitions where section_key in (${keys}))::int sections,
 md5(pg_get_functiondef('admin_support_private.module_visible(uuid,text)'::regprocedure)) module_visible_md5`;
const BASE={module_visible_md5:'e424706e689b02c32e76334041ba61cb',permission_check_md5:'0d01cf823d0232a4d4cefbebfa4bce18'};
const NOBODY='00000000-0000-0000-0000-00000000f001';
// Checks run inside the transaction (rehearsal) or in a read-only one (db-verify). Each refusal is caught in SQL.
const checks=`select (select to_jsonb(s) from (select enabled,sheet_sync_enabled from sutifinanzas_private.settings where singleton) s) settings,
 (select count(*) from sutifinanzas_private.secretariats)::int secretariats,(select count(*) from sutifinanzas_private.budget_items)::int budget_items,
 (select count(*) from sutifinanzas_private.members)::int members,(select count(*) from sutifinanzas_private.grants)::int grants,
 (select count(*) from sutifinanzas_private.requisitions)::int requisitions,
 (select public from storage.buckets where id='sutifinanzas-requisiciones') bucket_public,
 (select count(*) from public.admin_section_definitions where section_key in (${keys}))::int sections,
 (select count(*) from supabase_migrations.schema_migrations where version in ('${M1.version}','${M2.version}'))::int recorded,
 has_function_privilege('anon','public.sutifinanzas_command(text,jsonb)','execute') anon_can_execute,
 has_schema_privilege('authenticated','sutifinanzas_private','usage') authenticated_schema_usage;
 do $sfcheck$ declare r jsonb; begin
  begin perform public.sutifinanzas_command('HOME','{}'); raise exception 'NO_SESSION_ALLOWED'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{"sub":"${NOBODY}","role":"authenticated"}',true);perform set_config('request.jwt.claim.sub','${NOBODY}',true);
  r:=public.sutifinanzas_command('HOME','{}'); if r->'member'<>'null'::jsonb then raise exception 'NON_MEMBER_SEES_CARD'; end if;
  begin perform public.sutifinanzas_admin_command('ADMIN_STATE','{"screen":"sutifinanzas_usuarios"}'); raise exception 'NON_ADMIN_ALLOWED'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','',true);perform set_config('request.jwt.claim.sub','',true);
 end $sfcheck$;
 select true refusals_ok;`;
function expectInstalled(c,{members=0,grants=0}={}){
 assert.deepEqual(c.settings,{enabled:false,sheet_sync_enabled:false},'MUST_START_SWITCHED_OFF');
 assert.equal(c.secretariats,31);assert.equal(c.budget_items,38);assert.equal(c.requisitions,0);
 assert.equal(c.members,members);assert.equal(c.grants,grants);
 assert.equal(c.bucket_public,false,'BUCKET_MUST_BE_PRIVATE');assert.equal(c.sections,5);
 assert.equal(c.anon_can_execute,false);assert.equal(c.authenticated_schema_usage,false);
}
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json');const all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};
 all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
const hashes=()=>({m1Sha256:sha(raw(file(M1))),m2Sha256:sha(raw(file(M2))),r1Sha256:sha(raw(recovery(M1))),r2Sha256:sha(raw(recovery(M2))),
 edgeSha256:Object.fromEntries(edgeFiles.map(f=>[f,sha(raw('supabase/functions/'+slug+'/'+f))]))});
async function management(url,init={}){assert(e.SUPABASE_ACCESS_TOKEN,'ACCESS_TOKEN_REQUIRED');
 const r=await fetch(api+url,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers}});return {status:r.status,json:await r.json().catch(()=>null)};}
function compareFingerprints(a,b){
 for(const k of ['sections','responsibilities','assignments','roles','role_permissions','push_config','push_subscriptions','affiliates','buckets','cron_jobs'])assert.equal(b[k],a[k],'EXISTING_ROWS_CHANGED:'+k);
 assert.deepEqual([a.new_sections,a.new_bucket,a.new_cron],[0,0,0]);assert.deepEqual([b.new_sections,b.new_bucket,b.new_cron],[5,1,1]);
}

// Three people by their permission set in the local grants file (emails never leave this process).
function tcPeople(){
 const f=arg('people');assert(f&&fs.existsSync(f),'PEOPLE_REQUIRED');const rel=path.relative(root,path.resolve(f));
 assert(rel.startsWith('..')||rel.startsWith('.tmp'+path.sep),'PEOPLE_MUST_STAY_OUT_OF_GIT');
 const ppl=[...fs.readFileSync(f,'utf8').matchAll(/"email":"([^"]+)","perms":\[([^\]]*)\]/g)].map(m=>({email:m[1],perms:m[2].replace(/"/g,'').split(',')}));
 const by=fn=>{const r=ppl.filter(fn);assert.equal(r.length,1,'PEOPLE_AMBIGUOUS');return r[0].email;};
 return {operator:by(p=>p.perms.join(',')==='manage,review'),manager:by(p=>p.perms.includes('capture_other')),authorizer:by(p=>p.perms.includes('authorize'))};
}
const SCREENS=['sutifinanzas_usuarios','sutifinanzas_permisos','sutifinanzas_notificaciones','sutifinanzas_secretarias','sutifinanzas_claves'];
const tcHash=`select md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure)) me,md5(pg_get_functiondef('sutifinanzas_private.admin_screen(text)'::regprocedure)) screen,md5(pg_get_functiondef('sutifinanzas_private.admin_member()'::regprocedure)) member,to_regprocedure('sutifinanzas_private.real_member()') is not null real_member`;
// As the operator: attend the manager, then the authorizer, then no session. Returns one row per case; the temporary
// session lives only inside the caller's transaction, which is always rolled back.
function tcChecks(p){
 const user=e=>`(select u.id from auth.users u where lower(u.email)=lower(${lit(e)}))`,aff=e=>`(select a.id from public.affiliates a where a.auth_user_id=${user(e)} and not a.is_archived)`;
 const member=e=>`(select m.id from sutifinanzas_private.members m where m.affiliate_id=${aff(e)})`;
 const row=(who,expect)=>`select '${who}' who,(public.sutifinanzas_command('HOME','{}')->'member'->>'id')::uuid=${expect} sees_as_expected,
  sutifinanzas_private.admin_member()=${expect} admin_as_expected,${SCREENS.map(s=>`sutifinanzas_private.admin_screen('${s}')`).join('::int+')}::int screens;`;
 const open=e=>`insert into public.impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id)
  values(${user(p.operator)},${aff(e)},'Ensayo de publicación SUTIFINANZAS',now()+interval '10 minutes','sf-release-check');`;
 const close=`update public.impersonation_sessions set ended_at=now() where actor_auth_session_id='sf-release-check' and ended_at is null;`;
 // SutiApp allows one open session per operator: a real open one is set aside only inside this rolled-back transaction.
 return `select set_config('request.jwt.claims',jsonb_build_object('sub',${user(p.operator)},'role','authenticated','session_id','sf-release-check')::text,true),set_config('request.jwt.claim.sub',${user(p.operator)}::text,true);
  update public.impersonation_sessions set ended_at=now() where actor_real_auth_user_id=${user(p.operator)} and ended_at is null;
  ${open(p.manager)}${row('manager',member(p.manager))}${close}
  ${open(p.authorizer)}${row('authorizer',member(p.authorizer))}${close}
  ${row('operator',member(p.operator))}
  select (select enabled from sutifinanzas_private.settings where singleton) module_enabled;`;
}
function tcExpect(rows){
 const r=Object.fromEntries(rows.filter(x=>x.who).map(x=>[x.who,x]));
 assert.equal(rows.find(x=>'module_enabled' in x).module_enabled,false,'MODULE_MUST_STAY_OFF');
 assert.deepEqual([r.manager.sees_as_expected,r.manager.admin_as_expected,r.manager.screens],[true,true,5],'ATTENDED_MANAGER');
 assert.deepEqual([r.authorizer.sees_as_expected,r.authorizer.admin_as_expected,r.authorizer.screens],[true,true,0],'ATTENDED_AUTHORIZER');
 assert.deepEqual([r.operator.sees_as_expected,r.operator.admin_as_expected,r.operator.screens],[true,true,5],'OPERATOR_UNCHANGED');
 return {attendedManager:{seesTheirCard:true,adminAsThem:true,adminScreens:5},attendedAuthorizer:{seesTheirCard:true,adminAsThem:true,adminScreens:0},
  operatorWithoutSession:{ownCard:true,adminScreens:5},moduleStillOff:true};
}
// Partida search. The extract keeps real concept texts, so it must stay outside git; evidence keeps counts only.
function hintsData(){
 const f=arg('file');assert(f&&fs.existsSync(f),'FILE_REQUIRED');const rel=path.relative(root,path.resolve(f));
 assert(rel.startsWith('..')||rel.startsWith('.tmp'+path.sep),'FILE_MUST_STAY_OUT_OF_GIT');
 const pairs=JSON.parse(fs.readFileSync(f,'utf8')).pairs;assert(Array.isArray(pairs)&&pairs.length>0,'FILE_EMPTY');
 for(const p of pairs)assert(Array.isArray(p)&&typeof p[0]==='string'&&Number.isInteger(p[1]),'FILE_INVALID');
 const json=JSON.stringify(pairs);assert(!json.includes('$sfhints$'));
 return {json,pairs:pairs.length,claves:new Set(pairs.map(p=>p[1])).size};
}
const hintsState=`select to_regclass('sutifinanzas_private.item_hints') is not null applied,(select count(*) from supabase_migrations.schema_migrations where version='${M4.version}')::int recorded`;
// Module rows that must not change (the history table is new and excluded).
const hintsFp=`select md5(concat_ws('|',${['budget_items','secretariats','choices','members','grants','settings'].map(t=>digest('sutifinanzas_private.'+t)).join(',')})) module_catalogs,
 (select count(*) from sutifinanzas_private.requisitions)::int requisitions,(select count(*) from sutifinanzas_private.concepts)::int concepts,(select count(*) from sutifinanzas_private.events)::int events,
 md5(pg_get_functiondef('public.sutifinanzas_command(text,jsonb)'::regprocedure)) command_md5,md5(pg_get_functiondef('sutifinanzas_private.me()'::regprocedure)) me_md5`;
function hintsChecks(p){
 const user=e=>`(select u.id from auth.users u where lower(u.email)=lower(${lit(e)}))`,item=c=>`(select id from sutifinanzas_private.budget_items where clave=${c} order by id limit 1)`;
 const top=t=>`((public.sutifinanzas_find_items(${lit(t)})->0->>'id')::int)`;
 return `select set_config('request.jwt.claims',jsonb_build_object('sub',${user(p.operator)},'role','authenticated','session_id','sf-release-check')::text,true),set_config('request.jwt.claim.sub',${user(p.operator)}::text,true);
  select (select count(*) from sutifinanzas_private.item_hints)::int hint_rows,(select coalesce(sum(uses),0) from sutifinanzas_private.item_hints)::int hint_uses,
  (select count(distinct budget_item_id) from sutifinanzas_private.item_hints)::int hint_items,
  ${top('hojas blancas')}=${item(18)} hojas_papeleria,${top('sillas')}=${item(12)} sillas_mobiliario,jsonb_array_length(public.sutifinanzas_find_items('de la')) stopwords_only,
  (select bool_and((select array_agg(k order by k) from jsonb_object_keys(x) k)=array['id','score']) from jsonb_array_elements(public.sutifinanzas_find_items('hojas')) x) only_numbers,
  has_table_privilege('authenticated','sutifinanzas_private.item_hints','select') authenticated_reads_history,has_function_privilege('anon','public.sutifinanzas_find_items(text)','execute') anon_can_search,
  has_function_privilege('authenticated','sutifinanzas_private.load_glide_hints(jsonb)','execute') authenticated_can_load,(select enabled from sutifinanzas_private.settings where singleton) module_enabled;`;
}
function hintsExpect(rows,d){
 const r=rows.find(x=>'hint_rows' in x);assert(r,'NO_CHECK_ROW');
 assert.deepEqual({uses:r.hint_uses,items:r.hint_items,hojas:r.hojas_papeleria,sillas:r.sillas_mobiliario,stop:r.stopwords_only,numbers:r.only_numbers,
  reads:r.authenticated_reads_history,anon:r.anon_can_search,load:r.authenticated_can_load,enabled:r.module_enabled},
  {uses:d.pairs,items:d.claves,hojas:true,sillas:true,stop:0,numbers:true,reads:false,anon:false,load:false,enabled:false},'HINTS_CHECKS');
 return {historyRows:r.hint_rows,historyConcepts:r.hint_uses,partidasWithHistory:r.hint_items,hojasBlancasSuggestsPapeleria:true,sillasSuggestsMobiliario:true,
  browserGetsOnlyPartidaNumbers:true,browserCannotReadOrLoadHistory:true,moduleStillOff:true};
}

// Workbook delete. A synthetic sent requisition (folio of year 2099, never real) lives only inside a transaction that is
// always rolled back: deleting it must queue «deleted» with a «deleted» snapshot; recovering it must queue «restored».
const delState=`select to_regprocedure('sutifinanzas_private.queue_sheet_on_delete()') is not null fn,(select count(*) from pg_trigger where tgname='sutifinanzas_requisition_sheet_delete')::int trg,
 (select count(*) from supabase_migrations.schema_migrations where version='${M5.version}')::int recorded,md5(pg_get_functiondef('public.sutifinanzas_sheet_snapshot(uuid)'::regprocedure)) snap_md5,
 (select count(*) from sutifinanzas_private.sheet_outbox)::int outbox`;
const SIM='00000000-0000-4000-8000-00000000f5e1';
const delChecks=`select count(*)::int sim_exists from sutifinanzas_private.requisitions where id='${SIM}' or folio='REQ-2099-999999';
 insert into sutifinanzas_private.requisitions(id,source,folio,folio_year,folio_number,status,name,submitted_at) values('${SIM}','native','REQ-2099-999999',2099,999999,'submitted','Ensayo de publicación',now());
 update sutifinanzas_private.requisitions set status='deleted',deleted_from='submitted' where id='${SIM}';
 select public.sutifinanzas_sheet_snapshot('${SIM}')->>'state' deleted_state,public.sutifinanzas_sheet_snapshot('${SIM}')->>'folio' deleted_folio;
 update sutifinanzas_private.requisitions set status='submitted',deleted_from=null where id='${SIM}';
 select (select array_agg(reason order by id) from sutifinanzas_private.sheet_outbox where requisition_id='${SIM}') reasons,public.sutifinanzas_sheet_snapshot('${SIM}')->>'state' restored_state,
  has_function_privilege('authenticated','sutifinanzas_private.queue_sheet_on_delete()','execute') authenticated_can_queue,has_function_privilege('anon','sutifinanzas_private.queue_sheet_on_delete()','execute') anon_can_queue,
  has_function_privilege('authenticated','public.sutifinanzas_sheet_snapshot(uuid)','execute') authenticated_can_snapshot,
  (select to_jsonb(s) from (select enabled,sheet_sync_enabled from sutifinanzas_private.settings where singleton) s) settings;`;
function delExpect(rows){
 const a=rows.find(x=>'sim_exists' in x),b=rows.find(x=>'deleted_state' in x),c=rows.find(x=>'reasons' in x);assert(a&&b&&c,'NO_CHECK_ROW');
 assert.equal(a.sim_exists,0,'SYNTHETIC_ID_IN_USE');
 assert.deepEqual({state:b.deleted_state,folio:b.deleted_folio,reasons:c.reasons,restored:c.restored_state!=='deleted'&&c.restored_state!==null,q:c.authenticated_can_queue,a:c.anon_can_queue,s:c.authenticated_can_snapshot},
  {state:'deleted',folio:'REQ-2099-999999',reasons:['deleted','restored'],restored:true,q:false,a:false,s:false},'DELETE_CHECKS');
 return {deletingQueuesDeleted:true,deletedSnapshotState:'deleted',recoveringQueuesRestored:true,browserCannotQueueOrRead:true,settingsDuringCheck:c.settings};
}

// «Mostrar en Inicio». The checks turn the switch off with the «manage, review» person's account and read the card as each
// person, always inside a transaction that is rolled back (a real open Tomar control session is set aside only there).
const homeState=`select to_regclass('sutifinanzas_private.home_card') is not null tbl,to_regprocedure('public.sutifinanzas_home_card()') is not null fn,
 to_regprocedure('public.sutifinanzas_set_home_card(boolean)') is not null setfn,(select count(*) from supabase_migrations.schema_migrations where version='${M6.version}')::int recorded,
 (select count(*) from sutifinanzas_private.events where action like 'HOME_CARD_%')::int events`;
function homeChecks(p){
 const user=e=>`(select u.id from auth.users u where lower(u.email)=lower(${lit(e)}))`,aff=e=>`(select a.id from public.affiliates a where a.auth_user_id=${user(e)} and not a.is_archived)`;
 const as=(id,session)=>`select set_config('request.jwt.claims',jsonb_build_object('sub',${id},'role','authenticated','session_id','${session}')::text,true),set_config('request.jwt.claim.sub',(${id})::text,true);`;
 const read=k=>`select '${k}' who,public.sutifinanzas_home_card() card;`;
 return `${as(user(p.operator),'sf-release-check')}${read('operator_on')}
  ${as(user(p.authorizer),'sf-release-check')}${read('authorizer_on')}
  ${as(user(p.operator),'sf-release-check')}select public.sutifinanzas_set_home_card(false) set_off;${read('operator_off')}
  ${as(user(p.manager),'sf-release-check')}${read('manager_off')}
  ${as(user(p.authorizer),'sf-release-check')}${read('authorizer_off')}
  ${as(`'${NOBODY}'::uuid`,'sf-release-check')}${read('nobody_off')}
  ${as(user(p.operator),'sf-release-check')}
  update public.impersonation_sessions set ended_at=now() where actor_real_auth_user_id=${user(p.operator)} and ended_at is null;
  insert into public.impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id)
   values(${user(p.operator)},${aff(p.authorizer)},'Ensayo de publicación SUTIFINANZAS',now()+interval '10 minutes','sf-release-check');
  ${read('operator_attending_authorizer_off')}
  select has_table_privilege('authenticated','sutifinanzas_private.home_card','select') authenticated_reads_table,
   has_function_privilege('anon','public.sutifinanzas_home_card()','execute') anon_reads,has_function_privilege('anon','public.sutifinanzas_set_home_card(boolean)','execute') anon_switches,
   (select count(*) from sutifinanzas_private.events where action='HOME_CARD_HIDDEN')::int hidden_events;`;
}
const hiddenCount=`select count(*)::int n from sutifinanzas_private.events where action='HOME_CARD_HIDDEN'`;
function homeExpect(rows,hiddenBefore){
 const c=Object.fromEntries(rows.filter(x=>x.who).map(x=>[x.who,x.card])),s=rows.find(x=>'set_off' in x),g=rows.find(x=>'authenticated_reads_table' in x);assert(s&&g,'NO_CHECK_ROW');
 assert.deepEqual(c,{operator_on:{shown:true,visible:true},authorizer_on:{shown:true,visible:true},operator_off:{shown:false,visible:true},manager_off:{shown:false,visible:true},
  authorizer_off:{shown:false,visible:false},nobody_off:{shown:false,visible:false},operator_attending_authorizer_off:{shown:false,visible:true}},'HOME_CARD_CHECKS');
 assert.deepEqual(s.set_off,{shown:false});assert.deepEqual([g.authenticated_reads_table,g.anon_reads,g.anon_switches],[false,false,false],'HOME_CARD_GRANTS');
 assert.equal(g.hidden_events,hiddenBefore+1,'HOME_CARD_EVENT');
 return {onEveryoneSees:true,offManagerSees:true,offAuthorizerHidden:true,offNonMemberHidden:true,offTomarControlByManagerSeesAttended:true,switchRecordedInHistory:true,
  browserCannotReadTable:true,anonCannotReadOrSwitch:true};
}

// «Mostrar en Inicio» tal cual: state of the card reader and everything around it that must not change.
const talState=`select md5(p.prosrc) src,p.proacl::text acl,p.prosecdef secdef,p.provolatile vol,p.proconfig::text cfg,
 md5(pg_get_functiondef('public.sutifinanzas_set_home_card(boolean)'::regprocedure)) setter,
 (select to_jsonb(h) from (select shown,version,updated_at,updated_by from sutifinanzas_private.home_card where singleton) h) card,
 (select count(*) from sutifinanzas_private.events where action like 'HOME_CARD_%')::int events,
 (select count(*) from supabase_migrations.schema_migrations where version='${M7.version}')::int recorded
 from pg_proc p where p.oid='public.sutifinanzas_home_card()'::regprocedure`;
function talChecks(p){
 const user=e=>`(select u.id from auth.users u where lower(u.email)=lower(${lit(e)}))`,aff=e=>`(select a.id from public.affiliates a where a.auth_user_id=${user(e)} and not a.is_archived)`;
 const as=(id,session)=>`select set_config('request.jwt.claims',jsonb_build_object('sub',${id},'role','authenticated','session_id','${session}')::text,true),set_config('request.jwt.claim.sub',(${id})::text,true);`;
 const read=k=>`select '${k}' who,public.sutifinanzas_home_card() card;`;
 const end=`update public.impersonation_sessions set ended_at=now() where actor_real_auth_user_id=${user(p.operator)} and ended_at is null;`;
 const attend=e=>`${end}insert into public.impersonation_sessions(actor_real_auth_user_id,usuario_contexto_affiliate_id,reason,expires_at,actor_auth_session_id)
   values(${user(p.operator)},${aff(e)},'Ensayo de publicación SUTIFINANZAS',now()+interval '10 minutes','sf-release-check');`;
 return `${as(user(p.operator),'sf-release-check')}select public.sutifinanzas_set_home_card(false) set_off;${read('operator_off')}
  ${as(user(p.manager),'sf-release-check')}${read('manager_off')}
  ${as(user(p.authorizer),'sf-release-check')}${read('authorizer_off')}
  ${as(`'${NOBODY}'::uuid`,'sf-release-check')}${read('nobody_off')}
  ${as(user(p.operator),'sf-release-check')}${attend(p.authorizer)}${read('operator_attending_authorizer_off')}
  select public.get_effective_affiliate_id()=${aff(p.authorizer)} and jsonb_typeof(public.sutifinanzas_command('HOME','{}')->'member')='object' attended_module_ok;
  ${attend(p.manager)}${read('operator_attending_manager_off')}
  ${end}select public.sutifinanzas_set_home_card(true) set_on;
  ${attend(p.authorizer)}${read('operator_attending_authorizer_on')}
  ${end}select has_function_privilege('anon','public.sutifinanzas_home_card()','execute') anon_reads,
   has_function_privilege('authenticated','public.sutifinanzas_home_card()','execute') authenticated_reads;`;
}
function talExpect(rows){
 const c=Object.fromEntries(rows.filter(x=>x.who).map(x=>[x.who,x.card])),t=rows.find(x=>'attended_module_ok' in x),g=rows.find(x=>'anon_reads' in x);
 assert(t&&g&&rows.find(x=>'set_off' in x)&&rows.find(x=>'set_on' in x),'NO_CHECK_ROW');
 const off=v=>({shown:false,visible:v});
 assert.deepEqual(c,{operator_off:off(true),manager_off:off(true),authorizer_off:off(false),nobody_off:off(false),
  operator_attending_authorizer_off:off(false),operator_attending_manager_off:off(true),operator_attending_authorizer_on:{shown:true,visible:true}},'TAL_CUAL_CHECKS');
 assert.equal(t.attended_module_ok,true,'ATTENDED_MODULE');assert.deepEqual([g.anon_reads,g.authenticated_reads],[false,true],'HOME_CARD_GRANTS');
 return {offManagerSees:true,offAuthorizerHidden:true,offNonMemberHidden:true,offAttendingAuthorizerHidden:true,offAttendingManagerSees:true,
  onAttendingAuthorizerSees:true,moduleStillActsAsAttended:true,anonCannotRead:true};
}

function requestersData(){
 const f=arg('file');assert(f&&fs.existsSync(f),'FILE_REQUIRED');const rel=path.relative(root,path.resolve(f));
 assert(rel.startsWith('..')||rel.startsWith('.tmp'+path.sep),'FILE_MUST_STAY_OUT_OF_GIT');
 const people=JSON.parse(fs.readFileSync(f,'utf8')).people;assert(Array.isArray(people)&&people.length>0,'FILE_EMPTY');
 for(const p of people)assert(typeof p.email==='string'&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)&&Number.isInteger(p.secretariat_id),'FILE_INVALID');
 assert.equal(new Set(people.map(p=>p.email.toLowerCase())).size,people.length,'FILE_REPEATS_EMAIL');
 const json=JSON.stringify(people.map(p=>({email:p.email,secretariat_id:p.secretariat_id})));assert(!json.includes('$sfreq$'));
 return {json,count:people.length};
}
function requestersSql(p,d,end){
 const user=`(select u.id from auth.users u where lower(u.email)=lower(${lit(p.operator)}))`;
 return `begin isolation level repeatable read;${fingerprint};
  select set_config('request.jwt.claims',jsonb_build_object('sub',${user},'role','authenticated','session_id','sf-release-requesters')::text,true),set_config('request.jwt.claim.sub',${user}::text,true);
  create temp table sf_requesters(email text,sec integer,result jsonb) on commit drop;
  do $sfreqdo$ declare x jsonb;r jsonb; begin
   for x in select * from jsonb_array_elements($sfreq$${d.json}$sfreq$::jsonb) loop
    r:=public.sutifinanzas_admin_command('ADMIN_ADD_MEMBER',jsonb_build_object('email',x->>'email','secretariat_id',(x->>'secretariat_id')::integer,'can_request',true));
    if r ? 'already' and ((r->'secretariat'->>'id')::integer is distinct from (x->>'secretariat_id')::integer or not (r->>'can_request')::boolean) then
     r:=public.sutifinanzas_admin_command('ADMIN_UPDATE_MEMBER',jsonb_build_object('member_id',r->>'id','secretariat_id',(x->>'secretariat_id')::integer,'can_request',true))||'{"already":true,"updated":true}'::jsonb;
    end if;
    insert into sf_requesters values(x->>'email',(x->>'secretariat_id')::integer,r);
   end loop;
  end $sfreqdo$;
  select count(*)::int requesters,count(*) filter(where not result ? 'already')::int added,count(*) filter(where result ? 'updated')::int updated,
   count(*) filter(where result ? 'already' and not result ? 'updated')::int unchanged,
   bool_and((result->>'can_request')::boolean) all_can_request,bool_and((result->'secretariat'->>'id')::integer=sec) all_secretariat_ok,
   bool_and((result->>'eligible')::boolean and (result->>'active')::boolean) all_active,count(distinct result->>'id')::int distinct_members from sf_requesters;
  select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true);
  ${fingerprint};
  select (select count(*) from sutifinanzas_private.members where active)::int members_after,
   (select count(*) from sutifinanzas_private.members where active and can_request and secretariat_id is not null)::int can_request_after,(select count(*) from sutifinanzas_private.grants)::int grants_after;
  ${end};`;
}

async function main(){
 const mode=process.argv[2];
 if(mode==='preflight'){
  const s=(await query(state))[0];
  assert.deepEqual(s,{schema_exists:false,command_exists:false,recorded:0,sections:0,module_visible_md5:BASE.module_visible_md5},'ALREADY_INSTALLED_OR_BASELINE_CHANGED');
  const d=(await query(`select (select md5(pg_get_constraintdef(oid)) from pg_constraint where conrelid='public.admin_assignments'::regclass and conname='admin_assignments_permissions_check') permission_check_md5,
   to_regclass('public.request_push_config') is not null push_config,(select count(*) from vault.decrypted_secrets where name in ('request_push_edge_url','request_push_worker_key'))::int vault,
   (select count(*) from pg_extension where extname in ('pg_cron','pg_net'))::int extensions,(select count(*) from storage.buckets where id='sutifinanzas-requisiciones')::int bucket`))[0];
  assert.deepEqual(d,{permission_check_md5:BASE.permission_check_md5,push_config:true,vault:2,extensions:2,bucket:0},'DEPENDENCIES');
  proof(mode,{status:'PASS',...hashes(),fingerprint:(await query(fingerprint))[0]});return;
 }
 if(mode==='rehearsal'){
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${body(file(M1))}\n${body(file(M2))}\n${fingerprint};${checks}rollback;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r);assert.equal(fp.length,2);compareFingerprints(fp[0],fp[1]);
  const c=rows.find(r=>'secretariats' in r);expectInstalled({...c,recorded:0});assert(rows.some(r=>r.refusals_ok));
  assert.equal((await query(state))[0].schema_exists,false,'ROLLBACK_FAILED');
  proof(mode,{status:'PASS',rolledBack:true,...hashes(),existingRowsUnchanged:true,newRows:{sections:5,bucket:1,cronJob:1},
   catalogs:{secretariats:c.secretariats,budgetItems:c.budget_items},switchedOff:true,bucketPrivate:true,refusals:['no session','non-member home','non-admin admin state']});return;
 }
 if(mode==='db-apply'){
  const s=(await query(state))[0];assert.equal(s.schema_exists,false,'ALREADY_INSTALLED');assert.equal(s.recorded,0);
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${body(file(M1))}\n${record(M1)}\n${body(file(M2))}\n${record(M2)}\n${fingerprint};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r);assert.equal(fp.length,2);compareFingerprints(fp[0],fp[1]);
  const s2=(await query(state))[0];assert.equal(s2.schema_exists,true);assert.equal(s2.recorded,2);assert.equal(s2.sections,5);
  proof(mode,{status:'PASS',...hashes(),existingRowsUnchanged:true,recorded:[M1.version,M2.version]});return;
 }
 if(mode==='db-verify'){
  const rows=await query(`begin read only;${checks}rollback;`);
  const c=rows.find(r=>'secretariats' in r);const g=Number(arg('grants')||0),m=Number(arg('members')||0);
  expectInstalled(c,{members:m,grants:g});assert.equal(c.recorded,2);assert(rows.some(r=>r.refusals_ok));
  const perms=await query(`select permission,count(*)::int n from sutifinanzas_private.grants group by permission order by permission`);
  proof(mode+(g?'-after-grants':''),{status:'PASS',switchedOff:true,catalogs:{secretariats:c.secretariats,budgetItems:c.budget_items},members:c.members,grants:c.grants,
   grantsByPermission:Object.fromEntries(perms.map(p=>[p.permission,p.n])),bucketPrivate:true,anonExecute:false,refusals:['no session','non-member home','non-admin admin state']});return;
 }
 if(mode==='grants'){
  assert(process.argv.includes('--confirm-grants'),'GRANTS_NEED_--confirm-grants');
  const f=arg('sql');assert(f&&fs.existsSync(f),'SQL_REQUIRED');const rel=path.relative(root,path.resolve(f));
  assert(rel.startsWith('..')||rel.startsWith('.tmp'+path.sep),'SQL_MUST_STAY_OUT_OF_GIT');
  const before=(await query(fingerprint))[0];
  await query(fs.readFileSync(f,'utf8'),{write:true});
  const after=(await query(fingerprint))[0];for(const k of Object.keys(before))assert.equal(after[k],before[k],'EXISTING_ROWS_CHANGED:'+k);
  const n=(await query(`select (select count(*) from sutifinanzas_private.members where active)::int members,(select count(*) from sutifinanzas_private.grants)::int grants,
   (select count(*) from sutifinanzas_private.members where secretariat_id is not null or can_request)::int with_request`))[0];
  proof(mode,{status:'PASS',...n,existingRowsUnchanged:true});return;
 }
 if(mode==='edge-deploy'){
  const before=await management('/functions/'+slug);assert(before.status===404,'FUNCTION_ALREADY_EXISTS_OR_TOKEN_INVALID:'+before.status);
  const form=new FormData();form.append('metadata',JSON.stringify({name:slug,slug,entrypoint_path:'index.ts',verify_jwt:false}));
  for(const f of edgeFiles)form.append('file',new Blob([raw('supabase/functions/'+slug+'/'+f).toString('utf8').replace(/\r\n/g,'\n')],{type:'application/typescript'}),f);
  const r=await management('/functions/deploy?slug='+slug,{method:'POST',body:form});
  assert(r.status>=200&&r.status<300,'DEPLOY_HTTP_'+r.status);assert.equal(r.json.status,'ACTIVE');assert.equal(r.json.verify_jwt,false);
  proof(mode,{status:'PASS',...hashes(),version:r.json.version,verifyJwt:r.json.verify_jwt});return;
 }
 if(mode==='edge-verify'){
  const r=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers:{'Content-Type':'application/json',apikey:e.SUPABASE_PUBLISHABLE_KEY},body:'{"action":"UPLOAD_URL"}'});
  const j=await r.json().catch(()=>null);assert(r.status===401||r.status===403,'EXPECTED_REFUSAL_GOT_'+r.status);assert(j&&typeof j.error==='string','OWN_JSON_REFUSAL');
  proof(mode,{status:'PASS',refusalWithoutSession:r.status});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M2)).toString('utf8'),{write:true});await query(raw(recovery(M1)).toString('utf8'),{write:true});
  proof(mode,{status:'PASS',r1Sha256:sha(raw(recovery(M1))),r2Sha256:sha(raw(recovery(M2)))});return;
 }
 if(mode==='tc-rehearsal'||mode==='tc-verify'){
  const p=tcPeople(),h=(await query(tcHash))[0];
  if(mode==='tc-rehearsal')assert.deepEqual(h,{...TC_BASE,real_member:false},'TC_BASELINE_CHANGED_OR_APPLIED');else assert.equal(h.real_member,true,'TC_NOT_APPLIED');
  const before=(await query(fingerprint))[0];
  const rows=await query(`begin;${mode==='tc-rehearsal'?body(file(M3)):''}\n${tcChecks(p)}rollback;`,{write:true});
  assert.deepEqual((await query(fingerprint))[0],before,'EXISTING_ROWS_CHANGED');
  assert.equal((await query(`select count(*)::int n from public.impersonation_sessions where actor_auth_session_id='sf-release-check'`))[0].n,0,'TEMP_SESSION_PERSISTED');
  proof(mode,{status:'PASS',rolledBack:true,m3Sha256:sha(raw(file(M3))),r3Sha256:sha(raw(recovery(M3))),...tcExpect(rows),temporarySessionPersisted:false});return;
 }
 if(mode==='tc-apply'){
  assert.deepEqual((await query(tcHash))[0],{...TC_BASE,real_member:false},'TC_BASELINE_CHANGED_OR_APPLIED');
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${body(file(M3))}\n${record(M3)}\n${fingerprint};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r);assert.equal(fp.length,2);assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');
  const h=(await query(tcHash))[0];assert.equal(h.real_member,true);assert.notEqual(h.me,TC_BASE.me);
  assert.equal((await query(`select count(*)::int n from supabase_migrations.schema_migrations where version='${M3.version}'`))[0].n,1);
  assert.equal((await query(`select has_function_privilege('authenticated','sutifinanzas_private.real_member()','execute') v`))[0].v,false);
  proof(mode,{status:'PASS',m3Sha256:sha(raw(file(M3))),existingRowsUnchanged:true,recorded:M3.version});return;
 }
 if(mode==='tc-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M3)).toString('utf8'),{write:true});
  assert.deepEqual((await query(tcHash))[0],{...TC_BASE,real_member:false});
  proof(mode,{status:'PASS',r3Sha256:sha(raw(recovery(M3)))});return;
 }
 if(mode==='hints-rehearsal'||mode==='hints-verify'){
  const p=tcPeople(),d=hintsData(),st=(await query(hintsState))[0];
  if(mode==='hints-rehearsal')assert.deepEqual(st,{applied:false,recorded:0},'HINTS_ALREADY_APPLIED');else assert.deepEqual(st,{applied:true,recorded:1},'HINTS_NOT_APPLIED');
  const before=[(await query(fingerprint))[0],(await query(hintsFp))[0]];
  const sql=mode==='hints-rehearsal'?`begin;${body(file(M4))}\nselect sutifinanzas_private.load_glide_hints($sfhints$${d.json}$sfhints$::jsonb) load;\n${hintsChecks(p)}rollback;`:`begin;${hintsChecks(p)}rollback;`;
  const rows=await query(sql,{write:mode==='hints-rehearsal'});
  assert.deepEqual([(await query(fingerprint))[0],(await query(hintsFp))[0]],before,'EXISTING_ROWS_CHANGED');
  const load=rows.find(x=>'load' in x);if(mode==='hints-rehearsal')assert.equal(load.load.pairs,d.pairs);
  proof(mode,{status:'PASS',rolledBack:true,m4Sha256:sha(raw(file(M4))),r4Sha256:sha(raw(recovery(M4))),sourcePairs:d.pairs,...(load?{load:load.load}:{}),...hintsExpect(rows,d)});return;
 }
 if(mode==='hints-apply'){
  const p=tcPeople(),d=hintsData();assert.deepEqual((await query(hintsState))[0],{applied:false,recorded:0},'HINTS_ALREADY_APPLIED');
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${hintsFp};${body(file(M4))}\nselect sutifinanzas_private.load_glide_hints($sfhints$${d.json}$sfhints$::jsonb) load;\n${record(M4)}\n${fingerprint};${hintsFp};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r),mf=rows.filter(r=>'module_catalogs' in r);assert.equal(fp.length,2);assert.equal(mf.length,2);
  assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');assert.deepEqual(mf[1],mf[0],'MODULE_ROWS_CHANGED');
  const load=rows.find(x=>'load' in x).load;assert.equal(load.pairs,d.pairs);
  assert.deepEqual((await query(hintsState))[0],{applied:true,recorded:1});
  const check=await query(`begin;${hintsChecks(p)}rollback;`);
  proof(mode,{status:'PASS',m4Sha256:sha(raw(file(M4))),existingRowsUnchanged:true,recorded:M4.version,sourcePairs:d.pairs,load,...hintsExpect(check,d)});return;
 }
 if(mode==='hints-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M4)).toString('utf8'),{write:true});
  assert.equal((await query(hintsState))[0].applied,false);
  proof(mode,{status:'PASS',r4Sha256:sha(raw(recovery(M4)))});return;
 }
 if(mode==='del-rehearsal'||mode==='del-verify'){
  const st=(await query(delState))[0];
  if(mode==='del-rehearsal')assert.deepEqual({fn:st.fn,trg:st.trg,recorded:st.recorded,snap:st.snap_md5},{fn:false,trg:0,recorded:0,snap:SNAP_BASE},'DELETE_ALREADY_APPLIED_OR_BASELINE_CHANGED');
  else assert.deepEqual({fn:st.fn,trg:st.trg,recorded:st.recorded},{fn:true,trg:1,recorded:1},'DELETE_NOT_APPLIED');
  const before=[(await query(fingerprint))[0],(await query(hintsFp))[0]];
  const rows=await query(`begin;${mode==='del-rehearsal'?body(file(M5)):''}\n${delChecks}rollback;`,{write:true});
  assert.deepEqual([(await query(fingerprint))[0],(await query(hintsFp))[0]],before,'EXISTING_ROWS_CHANGED');
  assert.deepEqual((await query(delState))[0],st,'ROLLBACK_FAILED');
  proof(mode,{status:'PASS',rolledBack:true,m5Sha256:sha(raw(file(M5))),r5Sha256:sha(raw(recovery(M5))),outboxRowsBefore:st.outbox,outboxRowsAfter:st.outbox,...delExpect(rows)});return;
 }
 if(mode==='del-apply'){
  const st=(await query(delState))[0];assert.deepEqual({fn:st.fn,trg:st.trg,recorded:st.recorded,snap:st.snap_md5},{fn:false,trg:0,recorded:0,snap:SNAP_BASE},'DELETE_ALREADY_APPLIED_OR_BASELINE_CHANGED');
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${hintsFp};${body(file(M5))}\n${record(M5)}\n${fingerprint};${hintsFp};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r),mf=rows.filter(r=>'module_catalogs' in r);assert.equal(fp.length,2);assert.equal(mf.length,2);
  assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');assert.deepEqual(mf[1],mf[0],'MODULE_ROWS_CHANGED');
  const s2=(await query(delState))[0];assert.deepEqual({fn:s2.fn,trg:s2.trg,recorded:s2.recorded,outbox:s2.outbox},{fn:true,trg:1,recorded:1,outbox:st.outbox});assert.notEqual(s2.snap_md5,SNAP_BASE);
  const check=await query(`begin;${delChecks}rollback;`,{write:true});
  assert.deepEqual((await query(delState))[0],s2,'ROLLBACK_FAILED');
  proof(mode,{status:'PASS',m5Sha256:sha(raw(file(M5))),existingRowsUnchanged:true,recorded:M5.version,snapshotMd5Before:SNAP_BASE,snapshotMd5After:s2.snap_md5,...delExpect(check)});return;
 }
 if(mode==='del-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M5)).toString('utf8'),{write:true});
  const st=(await query(delState))[0];assert.deepEqual({fn:st.fn,trg:st.trg,snap:st.snap_md5},{fn:false,trg:0,snap:SNAP_BASE});
  proof(mode,{status:'PASS',r5Sha256:sha(raw(recovery(M5)))});return;
 }
 if(mode==='edge-update'){
  const before=await management('/functions/'+slug);assert(before.status===200&&before.json&&before.json.version,'FUNCTION_MISSING_OR_TOKEN_INVALID:'+before.status);
  const form=new FormData();form.append('metadata',JSON.stringify({name:slug,slug,entrypoint_path:'index.ts',verify_jwt:false}));
  for(const f of edgeFiles)form.append('file',new Blob([raw('supabase/functions/'+slug+'/'+f).toString('utf8').replace(/\r\n/g,'\n')],{type:'application/typescript'}),f);
  const r=await management('/functions/deploy?slug='+slug,{method:'POST',body:form});
  assert(r.status>=200&&r.status<300,'DEPLOY_HTTP_'+r.status);assert.equal(r.json.status,'ACTIVE');assert.equal(r.json.verify_jwt,false);assert(r.json.version>before.json.version,'VERSION_NOT_INCREASED');
  proof(mode,{status:'PASS',edgeSha256:hashes().edgeSha256,previousVersion:before.json.version,version:r.json.version,verifyJwt:r.json.verify_jwt});return;
 }
 if(mode==='switch-on'||mode==='switch-off'){
  const on=mode==='switch-on';if(!on)assert(process.argv.includes('--confirm-switch-off'),'SWITCH_OFF_NEEDS_--confirm-switch-off');
  const p=tcPeople(),user=`(select u.id from auth.users u where lower(u.email)=lower(${lit(p.operator)}))`;
  const settings=`select (select to_jsonb(s) from (select enabled,sheet_sync_enabled from sutifinanzas_private.settings where singleton) s) settings,
   (select count(*) from sutifinanzas_private.events where category='admin' and action in('MODULE_ENABLED','MODULE_DISABLED','SHEET_SYNC_ENABLED','SHEET_SYNC_DISABLED'))::int switch_events,
   (select count(*) from sutifinanzas_private.sheet_outbox where status in('pending','sending'))::int outbox_pending`;
  const st=(await query(settings))[0];
  assert.deepEqual(st.settings,{enabled:!on,sheet_sync_enabled:!on},on?'NOT_BOTH_OFF':'NOT_BOTH_ON');
  if(on){
   const d=(await query(delState))[0];assert.deepEqual({fn:d.fn,trg:d.trg,recorded:d.recorded},{fn:true,trg:1,recorded:1},'DELETE_MIGRATION_REQUIRED');
   const secrets=await management('/secrets');assert(secrets.status===200&&Array.isArray(secrets.json),'SECRETS_HTTP_'+secrets.status);
   assert(secrets.json.some(x=>x.name==='SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON'),'GOOGLE_SECRET_MISSING');
   const fn=await management('/functions/'+slug);assert(fn.status===200&&fn.json.version>=2&&fn.json.status==='ACTIVE','EDGE_VERSION_2_REQUIRED');
  }
  const note=on?'Encendido por orden del propietario (2026-12-27)':'Apagado por recuperación (orden del propietario)';
  const rows=await query(`begin isolation level repeatable read;${fingerprint};
   select set_config('request.jwt.claims',jsonb_build_object('sub',${user},'role','authenticated','session_id','sf-release-switch')::text,true),set_config('request.jwt.claim.sub',${user}::text,true);
   select public.sutifinanzas_admin_command('ADMIN_SET_ENABLED',jsonb_build_object('enabled',${on})) switch_result;
   do $sfswitch$ begin
    update sutifinanzas_private.settings set sheet_sync_enabled=${on},version=version+1,updated_at=now(),updated_by=auth.uid() where singleton and sheet_sync_enabled=${!on};
    if not found then raise exception 'SHEET_SWITCH_NOT_CHANGED'; end if;
    perform sutifinanzas_private.event(null,null,sutifinanzas_private.admin_member(),'${on?'SHEET_SYNC_ENABLED':'SHEET_SYNC_DISABLED'}','admin',
     jsonb_build_object('sheet_sync_enabled',${!on}),jsonb_build_object('sheet_sync_enabled',${on}),${lit(note)});
   end $sfswitch$;
   select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true);
   ${fingerprint};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r);assert.equal(fp.length,2);assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');
  assert.deepEqual(rows.find(r=>'switch_result' in r).switch_result,{enabled:on});
  const after=(await query(settings))[0];
  assert.deepEqual(after.settings,{enabled:on,sheet_sync_enabled:on});assert.equal(after.switch_events,st.switch_events+2);
  // As the switching person and as nobody: the card follows the module; a non-member still sees nothing.
  const view=await query(`begin;select set_config('request.jwt.claims',jsonb_build_object('sub',${user},'role','authenticated','session_id','sf-release-check')::text,true),set_config('request.jwt.claim.sub',${user}::text,true);
   select (public.sutifinanzas_command('HOME','{}')->'member') is not null and (public.sutifinanzas_command('HOME','{}')->'member')<>'null'::jsonb operator_card;
   select set_config('request.jwt.claims','{"sub":"${NOBODY}","role":"authenticated"}',true),set_config('request.jwt.claim.sub','${NOBODY}',true);
   select (public.sutifinanzas_command('HOME','{}')->'member')='null'::jsonb nobody_without_card;rollback;`,{write:true});
  const card=view.find(r=>'operator_card' in r).operator_card,nobody=view.find(r=>'nobody_without_card' in r).nobody_without_card;
  assert.equal(card,true,'OPERATOR_CARD');assert.equal(nobody,true,'NON_MEMBER_SEES_CARD');
  proof(mode,{status:'PASS',settingsBefore:st.settings,settingsAfter:after.settings,eventsAdded:2,existingRowsUnchanged:true,outboxPending:after.outbox_pending,
   managerCardVisible:card,nonMemberSeesNoCard:nobody,...(on?{googleSecretPresent:true,edgeVersionAtLeast:2}:{})});return;
 }
 if(mode==='requesters-rehearsal'||mode==='requesters-apply'){
  const p=tcPeople(),d=requestersData(),apply=mode==='requesters-apply';
  const count=`select (select count(*) from sutifinanzas_private.members where active)::int members,(select count(*) from sutifinanzas_private.grants)::int grants,(select enabled from sutifinanzas_private.settings where singleton) enabled`;
  const before=(await query(count))[0];
  const rows=await query(requestersSql(p,d,apply?'commit':'rollback'),{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r);assert.equal(fp.length,2);assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');
  const r=rows.find(x=>'requesters' in x),a=rows.find(x=>'members_after' in x);assert(r&&a,'NO_CHECK_ROW');
  assert.equal(r.requesters,d.count);assert.equal(r.distinct_members,d.count,'TWO_ROWS_SAME_PERSON');
  assert.deepEqual([r.all_can_request,r.all_secretariat_ok,r.all_active],[true,true,true],'REQUESTERS_STATE');
  assert.equal(a.members_after,before.members+r.added);assert.equal(a.grants_after,before.grants,'GRANTS_CHANGED');
  const after=(await query(count))[0];
  assert.equal(after.members,apply?before.members+r.added:before.members,apply?'NOT_COMMITTED':'ROLLBACK_FAILED');
  proof(mode,{status:'PASS',rolledBack:!apply,requesters:r.requesters,added:r.added,updated:r.updated,unchanged:r.unchanged,allCanRequest:true,allSecretariatAsListed:true,
   allActive:true,membersBefore:before.members,membersAfter:a.members_after,canRequestAfter:a.can_request_after,grantsUnchanged:true,existingRowsUnchanged:true,moduleEnabled:before.enabled});return;
 }
 if(mode==='home-rehearsal'||mode==='home-verify'){
  const p=tcPeople(),st=(await query(homeState))[0];
  if(mode==='home-rehearsal')assert.deepEqual({tbl:st.tbl,fn:st.fn,setfn:st.setfn,recorded:st.recorded},{tbl:false,fn:false,setfn:false,recorded:0},'HOME_CARD_ALREADY_APPLIED');
  else assert.deepEqual({tbl:st.tbl,fn:st.fn,setfn:st.setfn,recorded:st.recorded},{tbl:true,fn:true,setfn:true,recorded:1},'HOME_CARD_NOT_APPLIED');
  const shownBefore=mode==='home-verify'?(await query(`select shown from sutifinanzas_private.home_card where singleton`))[0].shown:true;
  assert.equal(shownBefore,true,'HOME_CARD_MUST_BE_ON_TO_CHECK');
  const hidden=(await query(hiddenCount))[0].n;
  const rows=await query(`begin;${mode==='home-rehearsal'?body(file(M6)):''}\n${homeChecks(p)}rollback;`,{write:true});
  assert.deepEqual((await query(homeState))[0],st,'ROLLBACK_FAILED');
  assert.equal((await query(`select count(*)::int n from public.impersonation_sessions where actor_auth_session_id='sf-release-check'`))[0].n,0,'TEMP_SESSION_PERSISTED');
  proof(mode,{status:'PASS',rolledBack:true,m6Sha256:sha(raw(file(M6))),r6Sha256:sha(raw(recovery(M6))),...homeExpect(rows,hidden),temporarySessionPersisted:false,switchAfter:'on'});return;
 }
 if(mode==='home-apply'){
  const st=(await query(homeState))[0];assert.deepEqual({tbl:st.tbl,fn:st.fn,setfn:st.setfn,recorded:st.recorded},{tbl:false,fn:false,setfn:false,recorded:0},'HOME_CARD_ALREADY_APPLIED');
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${hintsFp};${body(file(M6))}\n${record(M6)}\n${fingerprint};${hintsFp};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r),mf=rows.filter(r=>'module_catalogs' in r);assert.equal(fp.length,2);assert.equal(mf.length,2);
  assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');assert.deepEqual(mf[1],mf[0],'MODULE_ROWS_CHANGED');
  const s2=(await query(homeState))[0];assert.deepEqual(s2,{tbl:true,fn:true,setfn:true,recorded:1,events:st.events});
  assert.deepEqual((await query(`select shown,version from sutifinanzas_private.home_card where singleton`))[0],{shown:true,version:1},'SWITCH_NOT_ON');
  proof(mode,{status:'PASS',m6Sha256:sha(raw(file(M6))),existingRowsUnchanged:true,moduleRowsUnchanged:true,recorded:M6.version,switchAfter:'on'});return;
 }
 if(mode==='home-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M6)).toString('utf8'),{write:true});
  const st=(await query(homeState))[0];assert.deepEqual({tbl:st.tbl,fn:st.fn,setfn:st.setfn},{tbl:false,fn:false,setfn:false});
  proof(mode,{status:'PASS',r6Sha256:sha(raw(recovery(M6)))});return;
 }
 if(mode==='tal-rehearsal'||mode==='tal-verify'){
  const p=tcPeople(),st=(await query(talState))[0];
  if(mode==='tal-rehearsal')assert.deepEqual([st.src,st.recorded],[HOME_SRC_0100,0],'TAL_CUAL_ALREADY_APPLIED_OR_CHANGED');
  else{assert.notEqual(st.src,HOME_SRC_0100,'TAL_CUAL_NOT_APPLIED');assert.equal(st.recorded,1,'TAL_CUAL_NOT_RECORDED');}
  const rows=await query(`begin;${mode==='tal-rehearsal'?body(file(M7)):''}\n${talChecks(p)}rollback;`,{write:true});
  assert.deepEqual((await query(talState))[0],st,'ROLLBACK_FAILED');
  assert.equal((await query(`select count(*)::int n from public.impersonation_sessions where actor_auth_session_id='sf-release-check'`))[0].n,0,'TEMP_SESSION_PERSISTED');
  proof(mode,{status:'PASS',rolledBack:true,m7Sha256:sha(raw(file(M7))),r7Sha256:sha(raw(recovery(M7))),...talExpect(rows),temporarySessionPersisted:false,switchKept:st.card.shown?'on':'off'});return;
 }
 if(mode==='tal-apply'){
  const st=(await query(talState))[0];assert.deepEqual([st.src,st.recorded],[HOME_SRC_0100,0],'TAL_CUAL_ALREADY_APPLIED_OR_CHANGED');
  const rows=await query(`begin isolation level repeatable read;${fingerprint};${hintsFp};${body(file(M7))}\n${record(M7)}\n${fingerprint};${hintsFp};commit;`,{write:true});
  const fp=rows.filter(r=>'cron_jobs' in r),mf=rows.filter(r=>'module_catalogs' in r);assert.equal(fp.length,2);assert.equal(mf.length,2);
  assert.deepEqual(fp[1],fp[0],'EXISTING_ROWS_CHANGED');assert.deepEqual(mf[1],mf[0],'MODULE_ROWS_CHANGED');
  const s2=(await query(talState))[0];assert.notEqual(s2.src,HOME_SRC_0100,'TAL_CUAL_NOT_APPLIED');
  assert.deepEqual({...s2,src:st.src,recorded:0},st,'SWITCH_OR_GRANTS_CHANGED');assert.equal(s2.recorded,1);
  proof(mode,{status:'PASS',m7Sha256:sha(raw(file(M7))),existingRowsUnchanged:true,moduleRowsUnchanged:true,switchAndGrantsUnchanged:true,recorded:M7.version,switchKept:st.card.shown?'on':'off'});return;
 }
 if(mode==='tal-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  await query(raw(recovery(M7)).toString('utf8'),{write:true});
  assert.equal((await query(talState))[0].src,HOME_SRC_0100,'RECOVERY_DEFINITION');
  proof(mode,{status:'PASS',r7Sha256:sha(raw(recovery(M7)))});return;
 }
 throw Error('MODE: preflight | rehearsal | db-apply | db-verify | grants | edge-deploy | edge-verify | db-recovery | tc-rehearsal | tc-apply | tc-verify | tc-recovery | hints-rehearsal | hints-apply | hints-verify | hints-recovery | del-rehearsal | del-apply | del-verify | del-recovery | edge-update | switch-on | switch-off | requesters-rehearsal | requesters-apply | home-rehearsal | home-apply | home-verify | home-recovery | tal-rehearsal | tal-apply | tal-verify | tal-recovery');
}
main().catch(x=>{console.error(x.message);process.exitCode=1;});
