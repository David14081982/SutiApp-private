'use strict';
// H-SUTIFINANZAS-REDISENO release (ADR-134): migrations 20261228000300 … 20261228000700 (Requisiciones redesign,
// stages 2 to 6). Run only with the owner's explicit order. Order of the release: database, then the Edge function
// (scripts/release-sutifinanzas-requisiciones.js edge-update), then the frontend version.
//   preflight   read only: none of the 5 is installed or recorded; every definition they guard is exactly the one the
//               guards expect; the new template keys and the daily reminder job are free; module counts. The new
//               tables may already exist only after a recovery (it keeps them with their data; the migrations reuse them).
//   rehearsal   ONE transaction that is ROLLED BACK: the 5 migrations and their schema_migrations rows, the checks of
//               verify, and the proof that no existing row of the module, of cron or of schema_migrations changed.
//   apply       write, needs --confirm-apply: the same transaction, committed.
//   verify      read only: recorded, the 11 new tables with forced RLS and no browser grant, the entry refuses a call
//               without a session and a non-member sees no card, 12 new templates, the reminder job at 15:00 UTC.
//   recovery    write, needs --confirm-recovery: supabase/recovery 700, 600, 500, 400, 300 and the 5 schema_migrations
//               rows, in one transaction; the entry returns to the exact definition it had before.
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts and hashes only.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/sutifinanzas-rediseno-20261229');
const M=[['20261228000300','sutifinanzas_rediseno_pide'],['20261228000400','sutifinanzas_rediseno_autoriza'],['20261228000500','sutifinanzas_rediseno_revisa'],
 ['20261228000600','sutifinanzas_rediseno_seguimiento'],['20261228000700','sutifinanzas_rediseno_avisos']].map(([version,name])=>({version,name}));
const file=m=>'supabase/migrations/'+m.version+'_'+m.name+'.sql',recovery=m=>'supabase/recovery/'+m.version+'_'+m.name+'.sql';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// The files' own begin;/commit; lines are removed: the release wraps everything in one transaction.
const body=f=>raw(f).toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/^begin;[ \t]*$/m,'').replace(/^commit;[ \t]*$(?![\s\S]*^commit;)/m,'');
const record=m=>{const sql=body(file(m));assert(!sql.includes('$sfrelease$'));
 return `insert into supabase_migrations.schema_migrations(version,name,statements) values('${m.version}','${m.name}',array[$sfrelease$${sql}$sfrelease$]);`;};
const versions=M.map(m=>`'${m.version}'`).join(',');
// What the guards of the 5 migrations expect to find (installed definitions; the entry before stage 2).
const GUARDED={command:['public.sutifinanzas_command(text,jsonb)','705e48289bcac8131f02d6c372dba9b3'],
 summary:['sutifinanzas_private.summary_json(uuid,uuid)','bffbd9473e4344d0328ab309c4b111d2'],
 concept:['sutifinanzas_private.concept_json(uuid,uuid)','19ed6cd30707cb9ea0d0b3206f9f5586'],
 files:['sutifinanzas_private.files_json(text,uuid)','cb49d9dcff197ec5f578e23c1e7ab6e3'],
 detail:['sutifinanzas_private.detail_json(uuid,uuid)','33398fde8e306b1b4a30a1b6102aaae3'],
 state:['sutifinanzas_private.state(uuid)','9a7009c9e69e8c21398133e57852a0f2'],
 snapshot:['public.sutifinanzas_sheet_snapshot(uuid)','a126bba9677ccdbecb2e978c930630f8'],
 notify:['sutifinanzas_private.notify(text,uuid,uuid,uuid[],jsonb,uuid)','5c048246c19e09f91b796a7b3f8359be']};
const VAT={concepts:['concepts_vat_rate_check','CHECK ((vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16])))'],
 change_requests:['change_requests_new_vat_rate_check','CHECK (((new_vat_rate IS NULL) OR (new_vat_rate = ANY (ARRAY[(0)::numeric, 0.08, 0.16]))))']};
const NEW_TABLES=['requisition_plans','concept_docs','file_doc_types','approval_reasons','finance_reviews','proof_deadlines','correction_requests',
 'closed_before_followup','settlements','settlement_files','deadline_reminders'];
const NEW_TEMPLATES=['finance_reviewed','correction_requested','deadline_set','deadline_changed','refund_registered','return_registered',
 'new_requisition_finance','authorized_reason','receipt_accepted','added_expense_finance','deadline_tomorrow','deadline_today'];
const COPIES=['sutifinanzas_private.command_base(text,jsonb)','sutifinanzas_private.command_pide(text,jsonb)','sutifinanzas_private.command_autoriza(text,jsonb)',
 'sutifinanzas_private.command_revisa(text,jsonb)','sutifinanzas_private.command_seguimiento(text,jsonb)'];
const JOB='sutifinanzas-deadline-reminders',NOBODY='00000000-0000-0000-0000-00000000f001';
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'",list=a=>a.map(lit).join(',');
const md5=sig=>`md5(pg_get_functiondef(${lit(sig)}::regprocedure))`;
const baseline=`select ${Object.entries(GUARDED).map(([k,[sig]])=>`${md5(sig)} ${k}`).join(',')},
 ${Object.entries(VAT).map(([t,[c]])=>`(select pg_get_constraintdef(oid) from pg_constraint where conrelid='sutifinanzas_private.${t}'::regclass and conname=${lit(c)}) vat_${t}`).join(',')}`;
const presence=`select (select count(*) from supabase_migrations.schema_migrations where version in (${versions}))::int recorded,
 (select count(*) from unnest(array[${list(COPIES)}]) s where to_regprocedure(s) is not null)::int copies,
 (select count(*) from unnest(array[${list(NEW_TABLES)}]) t where to_regclass('sutifinanzas_private.'||t) is not null)::int new_tables,
 (select count(*) from sutifinanzas_private.templates where key in (${list(NEW_TEMPLATES)}))::int new_templates,
 (select count(*) from cron.job where jobname=${lit(JOB)})::int reminder_job,
 to_regnamespace('cron') is not null cron_available`;
const counts=`select (select count(*) from sutifinanzas_private.members)::int members,
 (select count(*) from sutifinanzas_private.requisitions)::int requisitions,
 (select count(*) from sutifinanzas_private.requisitions where status='submitted')::int submitted,
 (select count(*) from sutifinanzas_private.requisitions where status='submitted' and followup_done_at is not null)::int followup_done,
 (select count(*) from sutifinanzas_private.concepts)::int concepts,(select count(*) from sutifinanzas_private.receipts)::int receipts`;
// Existing rows that must not change: every table the module had before (all of its rows), the cron jobs other than the
// new one and the schema_migrations rows other than the 5 new ones. New template keys are excluded by key.
const digest=(t,where='true')=>`md5(coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text)::text from ${t} x where ${where}),'[]'))`;
async function fingerprintSql(){
 const tables=(await query(`select c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private'
   and c.relkind in ('r','p') and c.relname not in (${list(NEW_TABLES)}) order by 1`)).map(r=>r.t);
 return {tables,sql:`select ${tables.map(t=>`${digest('sutifinanzas_private.'+t,t==='templates'?`x.key not in (${list(NEW_TEMPLATES)})`:'true')} "${t}"`).join(',')},
  md5(coalesce((select string_agg(jobname||':'||schedule||':'||command,'|' order by jobid) from cron.job where jobname<>${lit(JOB)}),'')) cron_jobs,
  ${digest('supabase_migrations.schema_migrations',`x.version not in (${versions})`)} schema_migrations`};
}
// Checks after the 5 migrations (inside the rehearsal transaction, or read only in verify). Each refusal is caught in SQL.
const checks=`select (select count(*) from supabase_migrations.schema_migrations where version in (${versions}))::int recorded,
 (select count(*) from unnest(array[${list(COPIES)}]) s where to_regprocedure(s) is not null)::int copies,
 (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private' and c.relname in (${list(NEW_TABLES)})
   and c.relrowsecurity and c.relforcerowsecurity)::int new_tables_forced_rls,
 (select count(*) from unnest(array[${list(NEW_TABLES)}]) t cross join unnest(array['anon','authenticated']) r(role)
   where has_table_privilege(r.role,'sutifinanzas_private.'||t,'select,insert,update,delete'))::int browser_table_grants,
 (select count(*) from sutifinanzas_private.templates where key in (${list(NEW_TEMPLATES)}))::int new_templates,
 (select schedule from cron.job where jobname=${lit(JOB)}) reminder_schedule,
 has_function_privilege('anon','public.sutifinanzas_command(text,jsonb)','execute') anon_can_execute,
 ${md5(GUARDED.command[0])} entry_md5,
 ${Object.entries(VAT).map(([t,[c]])=>`(select pg_get_constraintdef(oid) from pg_constraint where conrelid='sutifinanzas_private.${t}'::regclass and conname=${lit(c)}) vat_${t}`).join(',')};
 do $sfcheck$ declare r jsonb; begin
  begin perform public.sutifinanzas_command('HOME','{}'); raise exception 'NO_SESSION_ALLOWED'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{"sub":"${NOBODY}","role":"authenticated"}',true);perform set_config('request.jwt.claim.sub','${NOBODY}',true);
  r:=public.sutifinanzas_command('HOME','{}'); if r->'member'<>'null'::jsonb then raise exception 'NON_MEMBER_SEES_CARD'; end if;
  perform set_config('request.jwt.claims','',true);perform set_config('request.jwt.claim.sub','',true);
 end $sfcheck$;
 select true refusals_ok;`;
function expectInstalled(c){
 assert.equal(c.recorded,5);assert.equal(c.copies,5);assert.equal(c.new_tables_forced_rls,NEW_TABLES.length);assert.equal(c.browser_table_grants,0);
 assert.equal(c.new_templates,NEW_TEMPLATES.length);assert.equal(c.reminder_schedule,'0 15 * * *');assert.equal(c.anon_can_execute,false);
 assert.equal(c.refusals_ok,true);assert.notEqual(c.entry_md5,GUARDED.command[1]);
 assert.equal(c.vat_concepts,'CHECK (((vat_rate >= (0)::numeric) AND (vat_rate < (1)::numeric)))');
}
const hashes=()=>Object.fromEntries(M.flatMap(m=>[[m.version+'.sql',sha(raw(file(m)))],[m.version+'.recovery.sql',sha(raw(recovery(m)))]]));
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json');const all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};
 all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
const merge=rows=>Object.assign({},...rows);

async function preflight(){
 const b=(await query(baseline))[0],p=(await query(presence))[0],n=(await query(counts))[0];
 const guards=Object.fromEntries(Object.entries(GUARDED).map(([k,[,want]])=>[k,b[k]===want]));
 for(const [t,[,want]] of Object.entries(VAT))guards['vat_'+t]=b['vat_'+t]===want;
 const ok=Object.values(guards).every(Boolean)&&p.recorded===0&&p.copies===0&&p.new_templates===0&&p.reminder_job===0&&p.cron_available;
 proof('preflight',{status:ok?'PASS':'FAIL',guards,presence:p,counts:n,files:hashes()});if(!ok)process.exitCode=1;
}
async function inTransaction(commit){
 const before=await fingerprintSql();const b0=merge(await query(before.sql));
 const steps=M.map(m=>body(file(m))+'\n'+record(m)).join('\n');
 const sql=`begin isolation level repeatable read;\n${steps}\n${checks}\n${before.sql};\n${commit?'commit':'rollback'};`;
 const rows=await query(sql,{write:true});const c=merge(rows.slice(0,-1)),after=rows[rows.length-1];
 expectInstalled(c);
 const changed=Object.keys(b0).filter(k=>b0[k]!==after[k]);assert.deepEqual(changed,[],'EXISTING_ROWS_CHANGED:'+changed.join(','));
 return {checks:c,existing_tables_compared:before.tables.length,existing_rows_changed:changed.length};
}
async function rehearsal(){const r=await inTransaction(false);const p=(await query(presence))[0];
 assert.deepEqual([p.recorded,p.copies,p.new_tables,p.new_templates,p.reminder_job],[0,0,0,0,0],'REHEARSAL_LEFT_SOMETHING');
 proof('rehearsal',{status:'PASS',...r,after_rollback:p,files:hashes()});}
async function apply(){assert(process.argv.includes('--confirm-apply'),'CONFIRM_APPLY_REQUIRED');
 const b=(await query(baseline))[0];for(const [k,[,want]] of Object.entries(GUARDED))assert.equal(b[k],want,'BASELINE_CHANGED:'+k);
 proof('apply',{status:'PASS',...await inTransaction(true),files:hashes()});}
async function verify(){const rows=await query('begin read only;\n'+checks+'\nrollback;');const c=merge(rows);expectInstalled(c);
 proof('verify',{status:'PASS',checks:c,counts:(await query(counts))[0]});}
async function recover(){assert(process.argv.includes('--confirm-recovery'),'CONFIRM_RECOVERY_REQUIRED');
 const steps=[...M].reverse().map(m=>body(recovery(m))).join('\n');
 await query(`begin;\n${steps}\ndelete from supabase_migrations.schema_migrations where version in (${versions});\ncommit;`,{write:true});
 const b=(await query(baseline))[0],p=(await query(presence))[0];
 assert.equal(b.command,GUARDED.command[1],'ENTRY_NOT_RESTORED');assert.equal(p.recorded,0);assert.equal(p.copies,0);assert.equal(p.reminder_job,0);
 proof('recovery',{status:'PASS',baseline:Object.fromEntries(Object.entries(GUARDED).map(([k,[,want]])=>[k,b[k]===want])),presence:p});}

const mode=process.argv[2];
const run={preflight,rehearsal,apply,verify,recovery:recover}[mode];
if(!run){console.error('usage: node scripts/release-sutifinanzas-rediseno.js preflight|rehearsal|apply --confirm-apply|verify|recovery --confirm-recovery');process.exit(2);}
run().catch(e=>{console.error('FAILED',e.message);process.exit(1);});
