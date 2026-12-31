'use strict';
// H-SUTIFINANZAS-FOLIO-NOMBRE release (orden del propietario, 2026-12-31). Run only with the owner's explicit order.
//  1. Migration 20261231000100 (nombre completo): the book gets the full name of the ficha in «Nombre» / «CAPTURÓ».
//  2. Folio of the first real requisition: REQ-2026-1 → REQ-2026-747, so 2026 continues the book's numbering (the owner
//     chose 747 knowing that the last Glide row of the book also says REQ-2026-747). The 2026 counter is set to 747
//     (the next one of 2026 would be 748); on 1 January the counter starts again at REQ-2027-1, as decided on 2026-12-27.
//     The requisition is queued again for the book, which updates its own rows by their ID (folio, number and name).
// Order of the release: Edge function (release-sutifinanzas-requisiciones.js edge-update), then this script. No
// frontend changes.
//   preflight   read only: not installed nor recorded; the snapshot is exactly the one the guard expects; the
//               requisition still has its old folio and the new one is free; the counter and the queue are as expected.
//   rehearsal   ONE transaction that is ROLLED BACK: both changes, the schema_migrations row, the checks of verify and
//               the proof that no other row of the module, of cron or of schema_migrations changed.
//   apply       write, needs --confirm-apply: the same transaction, committed; then it wakes the worker and waits for the
//               book copy of the requisition (status and error code only).
//   verify      read only.
//   recovery    write, needs --confirm-recovery: supabase/recovery 20261231000100 and its schema_migrations row. It MUST
//               run before the stage 5 recovery (release-sutifinanzas-rediseno.js recovery). The folio stays as it is;
//               going back to REQ-2026-1 would be its own order.
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js. Evidence keeps counts, booleans and hashes only.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {query}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/sutifinanzas-folio-nombre-20261231');
const M={version:'20261231000100',name:'sutifinanzas_nombre_completo'};
const file='supabase/migrations/'+M.version+'_'+M.name+'.sql',recoveryFile='supabase/recovery/'+M.version+'_'+M.name+'.sql';
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const body=f=>raw(f).toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/^begin;[ \t]*$/m,'').replace(/^commit;[ \t]*$(?![\s\S]*^commit;)/m,'');
const record=()=>{const sql=body(file);assert(!sql.includes('$sfrelease$'));
 return `insert into supabase_migrations.schema_migrations(version,name,statements) values('${M.version}','${M.name}',array[$sfrelease$${sql}$sfrelease$]);`;};
const SNAP='public.sutifinanzas_sheet_snapshot(uuid)',COPY='sutifinanzas_private.sheet_snapshot_seguimiento(uuid)',HASH='8fc1f8828f6fb5ef8e3eea301a6d5ed0';
// The first real requisition of the module (made on 2026-12-31) and its folios.
const REQ='dbd1c1d0-77fb-44f8-8e7e-c2c9d1b0277a',OLD={folio:'REQ-2026-1',number:1},NEW={folio:'REQ-2026-747',number:747},YEAR=2026;
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'",list=a=>a.map(lit).join(',');
const CHANGED=['requisitions','folio_counters','events','sheet_outbox'];

const state=`select (select count(*) from supabase_migrations.schema_migrations where version='${M.version}')::int recorded,
 to_regprocedure('${COPY}') is not null copy_present,
 md5(pg_get_functiondef('${SNAP}'::regprocedure))='${HASH}' snapshot_is_baseline,
 md5(replace(pg_get_functiondef(to_regprocedure('${COPY}')),'sutifinanzas_private.sheet_snapshot_seguimiento(','public.sutifinanzas_sheet_snapshot('))='${HASH}' copy_exact,
 (select count(*) from sutifinanzas_private.requisitions where id='${REQ}' and folio='${OLD.folio}' and folio_year=${YEAR} and folio_number=${OLD.number}
   and status='submitted' and not is_test and source='native')::int old_folio,
 (select count(*) from sutifinanzas_private.requisitions where id='${REQ}' and folio='${NEW.folio}' and folio_year=${YEAR} and folio_number=${NEW.number})::int new_folio,
 (select count(*) from sutifinanzas_private.requisitions where id<>'${REQ}' and (folio='${NEW.folio}' or (folio_year=${YEAR} and folio_number>=${NEW.number} and not is_test)))::int new_folio_taken,
 (select last_number from sutifinanzas_private.folio_counters where year=${YEAR} and not test)::int counter,
 (select count(*) from sutifinanzas_private.events where requisition_id='${REQ}' and action='FOLIO_CHANGED')::int folio_events,
 (select count(*) from sutifinanzas_private.sheet_outbox where status in('pending','sending'))::int outbox_open,
 (select count(*) from sutifinanzas_private.sheet_outbox where requisition_id='${REQ}' and reason='folio')::int folio_jobs,
 (select sheet_sync_enabled from sutifinanzas_private.settings where singleton) sheet_sync_enabled`;
// What the book will receive (booleans only: names are personal data).
const snapshotCheck=`select (s.v->>'folio')='${NEW.folio}' snapshot_new_folio,(s.v->>'folio_number')::int=${NEW.number} snapshot_new_number,
 (s.v->>'requester_name')=(select btrim(a.full_name) from sutifinanzas_private.requisitions r join sutifinanzas_private.members m on m.id=r.member_id
   join public.affiliates a on a.id=m.affiliate_id where r.id='${REQ}') snapshot_full_name,
 (s.v->>'requester_name')<>(select requester_name from sutifinanzas_private.requisitions where id='${REQ}') snapshot_name_differs_from_stored,
 jsonb_array_length(s.v->'concepts')::int snapshot_concepts
 from (select public.sutifinanzas_sheet_snapshot('${REQ}') v) s`;
const folioSql=`do $sffolio$ begin
 if (select count(*) from sutifinanzas_private.requisitions where id='${REQ}' and folio='${OLD.folio}' and folio_year=${YEAR} and folio_number=${OLD.number}
   and status='submitted' and not is_test and source='native')<>1 then raise exception 'FOLIO_SOURCE_CHANGED'; end if;
 if exists(select 1 from sutifinanzas_private.requisitions where id<>'${REQ}' and (folio='${NEW.folio}' or (folio_year=${YEAR} and folio_number>=${NEW.number} and not is_test))) then
  raise exception 'FOLIO_TARGET_TAKEN'; end if;
 update sutifinanzas_private.requisitions set folio='${NEW.folio}',folio_number=${NEW.number} where id='${REQ}' and folio='${OLD.folio}';
 update sutifinanzas_private.folio_counters set last_number=greatest(last_number,${NEW.number}) where year=${YEAR} and not test;
 perform sutifinanzas_private.event('${REQ}',null,null,'FOLIO_CHANGED','admin',jsonb_build_object('folio','${OLD.folio}','folio_number',${OLD.number}),
  jsonb_build_object('folio','${NEW.folio}','folio_number',${NEW.number}),'Orden del propietario (2026-12-31): 2026 sigue la numeración del libro.');
 perform sutifinanzas_private.queue_sheet('${REQ}','folio');
end $sffolio$;`;
const digest=(t,where='true')=>`md5(coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text)::text from ${t} x where ${where}),'[]'))`;
async function fingerprintSql(){
 const tables=(await query(`select c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='sutifinanzas_private'
   and c.relkind in ('r','p') and c.relname not in (${list(CHANGED)}) order by 1`)).map(r=>r.t);
 return {tables,sql:`select ${tables.map(t=>`${digest('sutifinanzas_private.'+t)} "${t}"`).join(',')},
  ${digest('sutifinanzas_private.requisitions',`x.id<>'${REQ}'`)} other_requisitions,
  ${digest('sutifinanzas_private.folio_counters',`not (x.year=${YEAR} and not x.test)`)} other_counters,
  ${digest('sutifinanzas_private.events',`x.action<>'FOLIO_CHANGED'`)} other_events,
  ${digest('sutifinanzas_private.sheet_outbox',`x.reason<>'folio'`)} other_outbox,
  md5(coalesce((select string_agg(jobname||':'||schedule||':'||command,'|' order by jobid) from cron.job),'')) cron_jobs,
  ${digest('supabase_migrations.schema_migrations',`x.version<>'${M.version}'`)} schema_migrations`};
}
const merge=rows=>Object.assign({},...rows);
function expectApplied(s,c){
 assert.equal(s.recorded,1);assert.equal(s.copy_present,true);assert.equal(s.copy_exact,true);assert.equal(s.snapshot_is_baseline,false);
 assert.equal(s.old_folio,0);assert.equal(s.new_folio,1);assert.equal(s.new_folio_taken,0);assert(s.counter>=NEW.number,'COUNTER');assert.equal(s.folio_events,1);
 assert.equal(c.snapshot_new_folio,true);assert.equal(c.snapshot_new_number,true);assert.equal(c.snapshot_full_name,true);
}
const hashes=()=>({[M.version+'.sql']:sha(raw(file)),[M.version+'.recovery.sql']:sha(raw(recoveryFile))});
function proof(key,data){fs.mkdirSync(out,{recursive:true});const f=path.join(out,'release.json');const all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};
 all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(f,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}

async function preflight(){
 const s=(await query(state))[0];
 const ok=s.recorded===0&&s.copy_present===false&&s.snapshot_is_baseline===true&&s.old_folio===1&&s.new_folio===0&&s.new_folio_taken===0
  &&s.counter===OLD.number&&s.folio_events===0&&s.folio_jobs===0&&s.outbox_open===0&&s.sheet_sync_enabled===true;
 proof('preflight',{status:ok?'PASS':'FAIL',state:s,files:hashes()});if(!ok)process.exitCode=1;
}
async function inTransaction(commit){
 const before=await fingerprintSql();const b0=merge(await query(before.sql));
 const sql=`begin isolation level repeatable read;\n${body(file)}\n${record()}\n${folioSql}\n${state};\n${snapshotCheck};\n${before.sql};\n${commit?'commit':'rollback'};`;
 const rows=await query(sql,{write:true});const s=rows[rows.length-3],c=rows[rows.length-2],after=rows[rows.length-1];
 expectApplied(s,c);assert.equal(s.folio_jobs,1);assert.equal(c.snapshot_name_differs_from_stored,true);
 const changed=Object.keys(b0).filter(k=>b0[k]!==after[k]);assert.deepEqual(changed,[],'OTHER_ROWS_CHANGED:'+changed.join(','));
 return {state:s,snapshot:c,other_tables_compared:before.tables.length,other_rows_changed:changed.length};
}
async function rehearsal(){const r=await inTransaction(false);const s=(await query(state))[0];
 assert.deepEqual([s.recorded,s.copy_present,s.old_folio,s.counter,s.folio_events,s.folio_jobs],[0,false,1,OLD.number,0,0],'REHEARSAL_LEFT_SOMETHING');
 proof('rehearsal',{status:'PASS',...r,after_rollback:s,files:hashes()});}
async function apply(){assert(process.argv.includes('--confirm-apply'),'CONFIRM_APPLY_REQUIRED');
 const p=(await query(state))[0];assert.equal(p.snapshot_is_baseline,true,'BASELINE_CHANGED');assert.equal(p.old_folio,1,'FOLIO_SOURCE_CHANGED');
 const r=await inTransaction(true);
 await query('select public.wake_sutifinanzas_push() v',{write:true});
 let job=null;for(let i=0;i<30&&!(job&&job.status==='done');i++){await new Promise(x=>setTimeout(x,3000));
  job=(await query(`select status,attempts::int,last_error from sutifinanzas_private.sheet_outbox where requisition_id='${REQ}' and reason='folio' order by id desc limit 1`))[0];}
 proof('apply',{status:'PASS',...r,book_copy:job,files:hashes()});
 if(!job||job.status!=='done')console.error('BOOK_COPY_NOT_DONE_YET (the worker retries by itself)');}
async function verify(){const s=(await query(state))[0],c=(await query(snapshotCheck))[0];expectApplied(s,c);
 const job=(await query(`select status,attempts::int,last_error from sutifinanzas_private.sheet_outbox where requisition_id='${REQ}' and reason='folio' order by id desc limit 1`))[0];
 assert.equal(job&&job.status,'done','BOOK_COPY_NOT_DONE');proof('verify',{status:'PASS',state:s,snapshot:c,book_copy:job});}
async function recover(){assert(process.argv.includes('--confirm-recovery'),'CONFIRM_RECOVERY_REQUIRED');
 await query(`begin;\n${body(recoveryFile)}\ndelete from supabase_migrations.schema_migrations where version='${M.version}';\ncommit;`,{write:true});
 const s=(await query(state))[0];assert.equal(s.snapshot_is_baseline,true,'NOT_RESTORED');assert.equal(s.copy_present,false);assert.equal(s.recorded,0);
 proof('recovery',{status:'PASS',state:s});}

const mode=process.argv[2];
const run={preflight,rehearsal,apply,verify,recovery:recover}[mode];
if(!run){console.error('usage: node scripts/release-sutifinanzas-folio-nombre.js preflight|rehearsal|apply --confirm-apply|verify|recovery --confirm-recovery');process.exit(2);}
run().catch(e=>{console.error('FAILED',e.message);process.exit(1);});
