'use strict';
// H-SUTIFINANZAS-VER-COMO release: migration 20261229000100 («Ver Requisiciones como»). Run only with the owner's
// explicit order. Order of the release: database (this script), then the frontend version. No Edge function changes.
//   preflight   read only: not installed nor recorded; the 7 definitions the migration replaces are exactly the ones its
//               guard expects; the private settings file exists and each address in it belongs to one active member.
//   rehearsal   ONE transaction that is ROLLED BACK: the migration, its schema_migrations row, the settings, the checks of
//               verify and the proof that no existing row of the module, of cron or of schema_migrations changed.
//   apply       write, needs --confirm-apply: the same transaction, committed.
//   verify      read only: recorded; 7 exact copies; 4 new tables with forced RLS and no browser grant; the entry refuses a
//               call without a session; a non-member sees no card and is refused «Ver como»; the owner gets the block.
//   recovery    write, needs --confirm-recovery: supabase/recovery 20261229000100 and its schema_migrations row, in one
//               transaction. It MUST run before the stage 6 recovery (release-sutifinanzas-rediseno.js recovery), which
//               restores the entry from its own copy.
// Settings: the owner address and the shortcut buttons are personal data, so they never enter the repository. They are
// read from a git-ignored JSON file (default .tmp/sutifinanzas/ver-como.json, or SUTIFINANZAS_VER_COMO_FILE):
//   {"owner_email":"…","shortcuts":[{"email":"…","label":"…"}, …]}
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts and hashes only.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/sutifinanzas-ver-como-20261229');
const M={version:'20261229000100',name:'sutifinanzas_ver_como'};
const file='supabase/migrations/'+M.version+'_'+M.name+'.sql',recoveryFile='supabase/recovery/'+M.version+'_'+M.name+'.sql';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// The files' own begin;/commit; lines are removed: the release wraps everything in one transaction.
const body=f=>raw(f).toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/^begin;[ \t]*$/m,'').replace(/^commit;[ \t]*$(?![\s\S]*^commit;)/m,'');
const record=()=>{const sql=body(file);assert(!sql.includes('$sfrelease$'));
 return `insert into supabase_migrations.schema_migrations(version,name,statements) values('${M.version}','${M.name}',array[$sfrelease$${sql}$sfrelease$]);`;};
// [installed function, its name, the name of its copy, the hash the guard expects]
const FNS=[['public.sutifinanzas_command(text,jsonb)','public.sutifinanzas_command(','sutifinanzas_private.command_avisos(','cd8da78e353de59fa36e605ef61c3337'],
 ['sutifinanzas_private.me()','sutifinanzas_private.me(','sutifinanzas_private.me_control(','40498aa13d337676b40256946c4fbfa4'],
 ['sutifinanzas_private.can_see(uuid,uuid)','sutifinanzas_private.can_see(','sutifinanzas_private.can_see_base(','61720eadc0889547be08e0eec6ef5f33'],
 ['sutifinanzas_private.state(uuid)','sutifinanzas_private.state(','sutifinanzas_private.state_seguimiento(','c730e5d344d962e5d6b3d25d92ff91d2'],
 ['sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)','sutifinanzas_private.notify(','sutifinanzas_private.notify_base(','5c048246c19e09f91b796a7b3f8359be'],
 ['sutifinanzas_private.signature_for(uuid,jsonb)','sutifinanzas_private.signature_for(','sutifinanzas_private.signature_for_base(','863d585bfeae7652f0fdd7ebb9693ed1'],
 ['sutifinanzas_private.enabled()','sutifinanzas_private.enabled(','sutifinanzas_private.enabled_base(','1fb7a6295617614a3e60c180dcf813c5']];
const COPIES=FNS.map(([sig,o,n])=>sig.replace(o,n));
const HELPERS=['sutifinanzas_private.view_as_owner()','sutifinanzas_private.view_as_owner_member()','sutifinanzas_private.view_as_session()',
 'sutifinanzas_private.view_as_target()','sutifinanzas_private.owner_test(uuid)','sutifinanzas_private.view_as_info()',
 'sutifinanzas_private.view_as_command(text,jsonb)','sutifinanzas_private.view_as_hide(text,jsonb)','sutifinanzas_private.view_as_annotate(jsonb)'];
const NEW_TABLES=['view_as_settings','view_as_sessions','owner_tests','view_as_actions'];
const NOBODY='00000000-0000-0000-0000-00000000f001',CHECK_SESSION='sf-release-check';
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'",list=a=>a.map(lit).join(',');
const md5=sig=>`md5(pg_get_functiondef(${lit(sig)}::regprocedure))`;
const norm=e=>String(e||'').trim().toLowerCase();

// The private settings (never printed, never written to the evidence).
function settings(){
 const f=process.env.SUTIFINANZAS_VER_COMO_FILE||path.join(root,'.tmp/sutifinanzas/ver-como.json');
 assert(fs.existsSync(f),'SETTINGS_FILE_MISSING');
 const s=JSON.parse(fs.readFileSync(f,'utf8'));const owner=norm(s.owner_email);
 const shortcuts=(s.shortcuts||[]).map(x=>({email:norm(x.email),label:String(x.label||'').trim()}));
 assert(/^[^@\s]+@[^@\s]+$/.test(owner),'SETTINGS_OWNER_INVALID');assert(shortcuts.length<=4,'SETTINGS_TOO_MANY_SHORTCUTS');
 for(const x of shortcuts){assert(/^[^@\s]+@[^@\s]+$/.test(x.email),'SETTINGS_SHORTCUT_INVALID');assert(x.label.length<=40,'SETTINGS_LABEL_TOO_LONG');assert(x.email!==owner,'SETTINGS_SHORTCUT_IS_OWNER');}
 assert.equal(new Set(shortcuts.map(x=>x.email)).size,shortcuts.length,'SETTINGS_SHORTCUT_REPEATED');
 return {owner,shortcuts};
}
// How many active, eligible members each address resolves to (exactly one each is required).
const resolveSql=s=>`select (select count(*) from auth.users u join public.affiliates a on a.auth_user_id=u.id and not a.is_archived
  join sutifinanzas_private.members m on m.affiliate_id=a.id and m.active and sutifinanzas_private.eligible_affiliate(a.id) where lower(btrim(u.email))=${lit(s.owner)})::int owner_found,
 (select coalesce(array_agg(n order by o),'{}') from (select o,(select count(*) from auth.users u join public.affiliates a on a.auth_user_id=u.id and not a.is_archived
  join sutifinanzas_private.members m on m.affiliate_id=a.id and m.active and sutifinanzas_private.eligible_affiliate(a.id) where lower(btrim(u.email))=e)::int n
  from unnest(array[${s.shortcuts.length?list(s.shortcuts.map(x=>x.email)):"''"}]::text[]) with ordinality t(e,o) where e<>'') z) shortcuts_found`;
const configureSql=s=>`update sutifinanzas_private.view_as_settings set owner_email=${lit(s.owner)},
 shortcut_emails=array[${list(s.shortcuts.map(x=>x.email))}]::text[],shortcut_labels=array[${list(s.shortcuts.map(x=>x.label))}]::text[],updated_at=now() where singleton;`;
const baseline=`select ${FNS.map(([sig],i)=>`${md5(sig)} f${i}`).join(',')}`;
const presence=`select (select count(*) from supabase_migrations.schema_migrations where version='${M.version}')::int recorded,
 (select count(*) from unnest(array[${list(COPIES)}]) s where to_regprocedure(s) is not null)::int copies,
 (select count(*) from unnest(array[${list(HELPERS)}]) s where to_regprocedure(s) is not null)::int helpers,
 (select count(*) from unnest(array[${list(NEW_TABLES)}]) t where to_regclass('sutifinanzas_private.'||t) is not null)::int new_tables`;
const counts=`select (select count(*) from sutifinanzas_private.members)::int members,(select count(*) from sutifinanzas_private.requisitions)::int requisitions,
 (select count(*) from sutifinanzas_private.requisitions where is_test)::int test_requisitions,(select count(*) from sutifinanzas_private.events)::int events`;
const digest=(t,where='true')=>`md5(coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text)::text from ${t} x where ${where}),'[]'))`;
async function fingerprintSql(){
 const tables=(await query(`select c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private'
   and c.relkind in ('r','p') and c.relname not in (${list(NEW_TABLES)}) order by 1`)).map(r=>r.t);
 return {tables,sql:`select ${tables.map(t=>`${digest('sutifinanzas_private.'+t)} "${t}"`).join(',')},
  md5(coalesce((select string_agg(jobname||':'||schedule||':'||command,'|' order by jobid) from cron.job),'')) cron_jobs,
  ${digest('supabase_migrations.schema_migrations',`x.version<>'${M.version}'`)} schema_migrations`};
}
// Checks after the migration and the settings (inside the rehearsal transaction, or read only in verify).
const checks=n=>`select (select count(*) from supabase_migrations.schema_migrations where version='${M.version}')::int recorded,
 (${FNS.map(([sig,o,c,h])=>`(md5(replace(pg_get_functiondef(${lit(sig.replace(o,c))}::regprocedure),${lit(c)},${lit(o)}))=${lit(h)})::int`).join('+')})::int exact_copies,
 (${FNS.map(([sig,,,h])=>`(${md5(sig)}<>${lit(h)})::int`).join('+')})::int replaced,
 (select count(*) from unnest(array[${list(HELPERS)}]) s where to_regprocedure(s) is not null)::int helpers,
 (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in (${list(NEW_TABLES)})
   and c.relrowsecurity and c.relforcerowsecurity)::int new_tables_forced_rls,
 (select count(*) from unnest(array[${list(NEW_TABLES)}]) t cross join unnest(array['anon','authenticated']) r(role)
   where has_table_privilege(r.role,'sutifinanzas_private.'||t,'select,insert,update,delete'))::int browser_table_grants,
 (select count(*) from unnest(array[${list([...COPIES,...HELPERS])}]) s cross join unnest(array['anon','authenticated']) r(role)
   where has_function_privilege(r.role,s,'execute'))::int browser_function_grants,
 has_function_privilege('anon','public.sutifinanzas_command(text,jsonb)','execute') anon_can_execute,
 has_function_privilege('authenticated','public.sutifinanzas_command(text,jsonb)','execute') authenticated_can_execute,
 (select owner_email is not null from sutifinanzas_private.view_as_settings where singleton) owner_set,
 (select cardinality(shortcut_emails) from sutifinanzas_private.view_as_settings where singleton)::int shortcuts,
 sutifinanzas_private.view_as_owner_member() is not null owner_member_found,
 (select count(*) from sutifinanzas_private.view_as_sessions)::int sessions,(select count(*) from sutifinanzas_private.owner_tests)::int owner_tests;
 do $sfcheck$ declare r jsonb;v_owner uuid; begin
  begin perform public.sutifinanzas_command('HOME','{}'); raise exception 'NO_SESSION_ALLOWED'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{"sub":"${NOBODY}","role":"authenticated","session_id":"${CHECK_SESSION}"}',true);
  r:=public.sutifinanzas_command('HOME','{}'); if r->'member'<>'null'::jsonb or r ? 'view_as' then raise exception 'NON_MEMBER_SEES_CARD'; end if;
  begin perform public.sutifinanzas_command('VIEW_AS_PEOPLE','{}'); raise exception 'NON_OWNER_VIEW_AS_ALLOWED'; exception when insufficient_privilege then null; end;
  select u.id into v_owner from auth.users u join sutifinanzas_private.view_as_settings s on lower(btrim(u.email))=s.owner_email where s.singleton;
  if v_owner is null then raise exception 'OWNER_ACCOUNT_NOT_FOUND'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'role','authenticated','session_id','${CHECK_SESSION}')::text,true);
  r:=public.sutifinanzas_command('HOME','{}');
  if r->'view_as' is null or r#>'{view_as,target}'<>'null'::jsonb or jsonb_array_length(r#>'{view_as,shortcuts}')<>${n} then raise exception 'OWNER_BLOCK_MISSING'; end if;
  perform set_config('request.jwt.claims','',true);
 end $sfcheck$;
 select true refusals_ok;`;
function expectInstalled(c,n){
 assert.equal(c.recorded,1);assert.equal(c.exact_copies,7);assert.equal(c.replaced,7);assert.equal(c.helpers,HELPERS.length);
 assert.equal(c.new_tables_forced_rls,4);assert.equal(c.browser_table_grants,0);assert.equal(c.browser_function_grants,0);
 assert.equal(c.anon_can_execute,false);assert.equal(c.authenticated_can_execute,true);
 assert.equal(c.owner_set,true);assert.equal(c.shortcuts,n);assert.equal(c.owner_member_found,true);assert.equal(c.refusals_ok,true);
}
const hashes=()=>({[M.version+'.sql']:sha(raw(file)),[M.version+'.recovery.sql']:sha(raw(recoveryFile))});
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json');const all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};
 all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
const merge=rows=>Object.assign({},...rows);
const guardsOk=b=>Object.fromEntries(FNS.map(([sig,,,h],i)=>[sig,b['f'+i]===h]));
async function resolved(s){const r=(await query(resolveSql(s)))[0];const ok=r.owner_found===1&&r.shortcuts_found.length===s.shortcuts.length&&r.shortcuts_found.every(n=>n===1);
 return {ok,owner_found:r.owner_found,shortcuts_found:r.shortcuts_found};}

async function preflight(){
 const s=settings();const b=(await query(baseline))[0],p=(await query(presence))[0],n=(await query(counts))[0],r=await resolved(s);
 const guards=guardsOk(b);const ok=Object.values(guards).every(Boolean)&&p.recorded===0&&p.copies===0&&p.helpers===0&&p.new_tables===0&&r.ok;
 proof('preflight',{status:ok?'PASS':'FAIL',guards,presence:p,counts:n,settings:{shortcuts:s.shortcuts.length,labels:s.shortcuts.filter(x=>x.label).length,...r},files:hashes()});
 if(!ok)process.exitCode=1;
}
async function inTransaction(commit){
 const s=settings();const r=await resolved(s);assert(r.ok,'SETTINGS_NOT_RESOLVED');
 const before=await fingerprintSql();const b0=merge(await query(before.sql));
 const sql=`begin isolation level repeatable read;\n${body(file)}\n${record()}\n${configureSql(s)}\n${checks(s.shortcuts.length)}\n${before.sql};\n${commit?'commit':'rollback'};`;
 const rows=await query(sql,{write:true});const c=merge(rows.slice(0,-1)),after=rows[rows.length-1];
 expectInstalled(c,s.shortcuts.length);
 const changed=Object.keys(b0).filter(k=>b0[k]!==after[k]);assert.deepEqual(changed,[],'EXISTING_ROWS_CHANGED:'+changed.join(','));
 return {checks:c,existing_tables_compared:before.tables.length,existing_rows_changed:changed.length};
}
async function rehearsal(){const r=await inTransaction(false);const p=(await query(presence))[0];
 assert.deepEqual([p.recorded,p.copies,p.helpers,p.new_tables],[0,0,0,0],'REHEARSAL_LEFT_SOMETHING');
 proof('rehearsal',{status:'PASS',...r,after_rollback:p,files:hashes()});}
async function apply(){assert(process.argv.includes('--confirm-apply'),'CONFIRM_APPLY_REQUIRED');
 const b=(await query(baseline))[0];for(const [sig,ok] of Object.entries(guardsOk(b)))assert(ok,'BASELINE_CHANGED:'+sig);
 proof('apply',{status:'PASS',...await inTransaction(true),files:hashes()});}
async function verify(){const s=settings();const rows=await query('begin read only;\n'+checks(s.shortcuts.length)+'\nrollback;');const c=merge(rows);expectInstalled(c,s.shortcuts.length);
 proof('verify',{status:'PASS',checks:c,counts:(await query(counts))[0]});}
async function recover(){assert(process.argv.includes('--confirm-recovery'),'CONFIRM_RECOVERY_REQUIRED');
 await query(`begin;\n${body(recoveryFile)}\ndelete from supabase_migrations.schema_migrations where version='${M.version}';\ncommit;`,{write:true});
 const b=(await query(baseline))[0],p=(await query(presence))[0];const guards=guardsOk(b);
 assert(Object.values(guards).every(Boolean),'NOT_RESTORED');assert.equal(p.recorded,0);assert.equal(p.copies,0);assert.equal(p.helpers,0);
 proof('recovery',{status:'PASS',guards,presence:p});}

const mode=process.argv[2];
const run={preflight,rehearsal,apply,verify,recovery:recover}[mode];
if(!run){console.error('usage: node scripts/release-sutifinanzas-ver-como.js preflight|rehearsal|apply --confirm-apply|verify|recovery --confirm-recovery');process.exit(2);}
run().catch(e=>{console.error('FAILED',e.message);process.exit(1);});
