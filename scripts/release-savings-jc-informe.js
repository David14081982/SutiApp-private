'use strict';
// H-SAVINGS-JC-INFORME-001 release: hoja «Informe Ahorro» (last sheet) of the Reporte JC Excel
// (migration 20261217000100_savings_jc_informe + Edge savings-jc-report). Run only with the owner's approval.
//   preflight      read only: the private file reads cleanly (titles C–M, Folios, amounts), the new objects and the
//                  migration version are free, and the Folios given in --included each have exactly one imported
//                  withdrawal after 05-07-2026 equal to the file's column L.
//   rehearsal      ONE transaction that is ROLLED BACK: migration + history load, then the admin reports are read and
//                  the Excel is built locally with the Edge's own build(). Checks the sheet and writes the preview
//                  Excel and the list of red Folios to the PRIVATE folder (real names and amounts never go to git).
//   db-apply       write: migration + schema_migrations row, one transaction; no existing row may change.
//   load-history   write, needs --confirm-load: loads the private file (C–M) and the --included withdrawals.
//   db-verify      read only: as the admin test account the reader returns the history; a user without permission
//                  is denied; the Excel built locally from production data passes the same checks as the rehearsal.
//   edge-deploy    write: saves the deployed Edge body to the private folder, then deploys index.ts (verify_jwt).
//   edge-verify    read only: the admin test account downloads the Excel from the deployed Edge; «Informe Ahorro» must
//                  equal, cell by cell, the sheet built locally from the same data.
//   db-recovery    write, needs --confirm-recovery: supabase/recovery/20261217000100_savings_jc_informe.sql.
//   edge-rollback  write, needs --confirm-rollback --from=<git revision>: redeploys index.ts of that revision.
// Common: --file=<private copy of «Para informe Ahorro.xlsx», outside the repo> --included=<Folios whose withdrawal the file already counts in L>
// Env: SUTIAPP_ENV_FILE / SUTIAPP_PG_DIR as in voting-consultas-db.js; JC_INFORME_PRIVATE (outside the repo).
// Evidence keeps counts and hashes only (no names, Folios or amounts).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {execFileSync}=require('child_process');
const {stripTypeScriptTypes}=require('node:module');
const {query,body,env}=require('./voting-consultas-db.js');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-informe');
const privateDir=process.env.JC_INFORME_PRIVATE||path.resolve(root,'../jc-informe-private');
const version='20261217000100',name='savings_jc_informe',slug='savings-jc-report';
const migrationPath='supabase/migrations/'+version+'_'+name+'.sql',recoveryPath='supabase/recovery/'+version+'_'+name+'.sql';
const edgePath='supabase/functions/'+slug+'/index.ts';
const COLS=['C','D','E','F','G','H','I','J','K','L','M'];
const raw=f=>fs.readFileSync(path.join(root,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const cents=n=>Math.round(Number(n)*100);
const arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):null;};
const counts=`select (select count(*) from public.savings_transactions)::int tx,(select count(*) from public.savings_participants)::int part,
 (select count(*) from public.savings_enrollments)::int enrollments,(select count(*) from public.savings_jc_withdrawal_entries)::int jc_withdrawals,
 (select count(*) from public.savings_requests)::int requests,
 (select md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by id),'')) from public.savings_transactions t) tx_md5`;
const state=`select to_regclass('savings_jc_private.informe_history_set') is not null set_table,
 to_regclass('savings_jc_private.informe_history_rows') is not null rows_table,
 to_regprocedure('public.get_admin_savings_jc_informe()') is not null reader,
 (select count(*) from supabase_migrations.schema_migrations where version='${version}')::int recorded`;
function proof(key,data){fs.mkdirSync(out,{recursive:true});const file=path.join(out,'release.json');const all=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};all[key]={...data,at:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');console.log(JSON.stringify({[key]:all[key]},null,1));}
function privatePath(f){fs.mkdirSync(privateDir,{recursive:true});assert(!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');return path.join(privateDir,f);}
async function adminUid(){const r=await query(`select id::text from auth.users where lower(email)=lower(${lit(e.H005_TEST_EMAIL)})`);assert.equal(r.length,1);return r[0].id;}
const claims=uid=>`set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';set local request.jwt.claim.sub='${uid}';`;
const noClaims=`set local request.jwt.claims='';set local request.jwt.claim.sub='';`;
const edgeBuild=()=>{const code=stripTypeScriptTypes(raw(edgePath).toString('utf8').replace(/^import .*;\r?\n/gm,'').split('Deno.serve(')[0]);
 return new Function('ExcelJS','Deno',code+'\nreturn build;')(ExcelJS,{env:{get:()=>''}});};

// The owner's file: titles in row 1 (A «Folio», B «Nombre agremiado», C–M), one Folio per row, numbers only in C–M.
async function readFile(){
 const file=arg('file');assert(file&&fs.existsSync(file),'FILE_REQUIRED');assert(!path.resolve(file).startsWith(root),'FILE_MUST_BE_OUTSIDE_REPO');
 const buf=fs.readFileSync(file),wb=new ExcelJS.Workbook();await wb.xlsx.load(buf);
 assert.equal(wb.worksheets.length,1,'ONE_SHEET_EXPECTED');const ws=wb.worksheets[0];
 const text=c=>{const v=ws.getCell(c).value;return v==null?'':String(typeof v==='object'&&v.richText?v.richText.map(x=>x.text).join(''):v).trim();};
 assert.equal(text('A1'),'Folio');assert.equal(text('B1'),'Nombre agremiado');
 const headers=Object.fromEntries(COLS.map(k=>[k,text(k+'1')]));assert(Object.values(headers).every(Boolean),'TITLE_MISSING');
 const rows=[],seen=new Set();
 for(let r=2;r<=ws.rowCount;r++){
  const a=ws.getCell('A'+r).value;if(a==null||a==='')continue;
  const folio=String(a).trim();assert(/^\d{1,10}$/.test(folio)&&!seen.has(folio),'FOLIO_INVALID_ROW_'+r);seen.add(folio);
  const cells={};
  for(const k of COLS){const v=ws.getCell(k+r).value;if(v==null||v==='')continue;
   assert(typeof v==='number'&&Number.isFinite(v),'AMOUNT_INVALID_'+k+r);cells[k]=cents(v)/100;}
  assert(typeof cells.M==='number','M_REQUIRED_ROW_'+r);rows.push({folio,source_row:r,cells});
 }
 assert(rows.length>0,'NO_ROWS');
 return {name:path.basename(file,path.extname(file)),sha256:sha(buf),headers,rows};
}
// --included: each Folio must have exactly one IMPORTED withdrawal counted in the Retiros column (after 05-07) whose
// amount equals the file's L; its ref is stored so the sheet does not subtract it twice.
async function includedRefs(file){
 const folios=(arg('included')||'').split(',').map(s=>s.trim()).filter(Boolean),refs={};
 for(const f of folios){
  const row=file.rows.find(r=>r.folio===f);assert(row&&typeof row.cells.L==='number','INCLUDED_NOT_IN_FILE');
  const w=(await query(`select v from public.savings_participants p,jsonb_array_elements(savings_jc_private.report(p.id)->'withdrawals') v
   where p.legacy_folio=${lit(f)} and p.data_classification='CANONICAL' and v->>'origen'='IMPORT' and v->>'aplica'='COLUMN'`)).map(x=>x.v)
   .filter(v=>cents(v.monto)===cents(row.cells.L));
  assert.equal(w.length,1,'INCLUDED_WITHDRAWAL_NOT_UNIQUE');refs[f]=[w[0].ref];
 }
 return refs;
}
function loadSql(file,refs,uid){
 const data=file.rows.map(r=>({folio:r.folio,source_row:r.source_row,cells:r.cells,included_refs:refs[r.folio]||[]}));
 const json=JSON.stringify(data);assert(!json.includes('$informe$'));
 return `insert into savings_jc_private.informe_history_set(headers,source_name,source_sha256,row_count,loaded_by)
  values(${lit(JSON.stringify(file.headers))}::jsonb,${lit(file.name)},${lit(file.sha256)},${file.rows.length},${lit(uid)}::uuid);
 insert into savings_jc_private.informe_history_rows(folio,source_row,cells,included_refs)
  select x.folio,x.source_row,x.cells,x.included_refs from jsonb_to_recordset($informe$${json}$informe$::jsonb) x(folio text,source_row integer,cells jsonb,included_refs text[]);`;
}
// Builds the Excel with the Edge's build() and checks the «Informe Ahorro» sheet against the file and the report.
async function check(file,report,informe){
 const {wb}=edgeBuild()(report,informe),buf=await wb.xlsx.writeBuffer(),w=new ExcelJS.Workbook();await w.xlsx.load(buf);
 assert.deepEqual(w.worksheets.map(s=>s.name),['Ahorro','Retiro','Notas','Monto a Ahorrar','Informe Ahorro'],'SHEET_ORDER');
 const plain=edgeBuild()(report,null),pb=await plain.wb.xlsx.writeBuffer(),pw=new ExcelJS.Workbook();await pw.xlsx.load(pb);
 for(const n of ['Ahorro','Retiro','Notas','Monto a Ahorrar']){
  const a=[],b=[];w.getWorksheet(n).eachRow((r,i)=>a.push(i+':'+JSON.stringify(r.values)));pw.getWorksheet(n).eachRow((r,i)=>b.push(i+':'+JSON.stringify(r.values)));
  assert.deepEqual(a,b,'OTHER_SHEET_CHANGED_'+n);
 }
 const ws=w.getWorksheet('Informe Ahorro'),byFolio=new Map(file.rows.map(r=>[r.folio,r])),people=new Map(report.people.map(p=>[p.folio,p]));
 const titles=[];for(let c=1;c<=ws.columnCount;c++)titles.push(String(ws.getCell(2,c).value||''));
 assert.deepEqual(titles.slice(0,13),['Folio','Nombre agremiado',...COLS.map(k=>file.headers[k])],'TITLES_A_M');
 const blocks=(titles.length-13)/5;assert(Number.isInteger(blocks)&&blocks>=1,'BLOCKS');
 const red=[],gray=[];let identical=0,rows=0,inL=0;
 const included=new Map(informe.rows.filter(r=>r.included.length).map(r=>[r.folio,r.included.length]));
 for(let r=3;r<=report.people.length+2;r++){
  rows++;const folio=String(ws.getCell(r,1).value),p=people.get(folio),h=byFolio.get(folio);assert(p,'UNKNOWN_FOLIO');
  assert.equal(ws.getCell(r,2).value,p.nombre.trim(),'NAME');
  if(h){COLS.forEach((k,j)=>{const v=ws.getCell(r,3+j).value;assert.equal(v==null?null:cents(v),k in h.cells?cents(h.cells[k]):null,'A_M_IDENTICAL');});identical++;}
  else{assert.equal(cents(ws.getCell(r,13).value),cents(p.inicial),'GRAY_M');assert.equal(ws.getCell(r,13).fill?.fgColor?.argb,'FFEDEDED','GRAY_FILL');gray.push(folio);}
  const last=ws.getCell(r,13+blocks*5),res=cents(last.value.result??0); // the file stores <v>0</v>; ExcelJS reads it back as no result
  if(res!==cents(p.saldo)){assert.equal(last.fill?.fgColor?.argb,'FFFFC7CE','RED_FILL');red.push({folio,saldoInforme:res/100,saldoSutiApp:Number(p.saldo)});}
  else assert.notEqual(last.fill?.fgColor?.argb,'FFFFC7CE','NOT_RED');
  // A withdrawal already in the file's L: its Retiros note says so (once per included item) and it is not subtracted.
  let notes=0;for(let b=0;b<blocks;b++){const n=ws.getCell(r,15+b*5).note;const t=n==null?'':typeof n==='string'?n:(n.texts||[]).map(x=>x.text).join('');notes+=(t.match(/ya incluido en la columna L/g)||[]).length;}
  assert.equal(notes,included.get(folio)||0,'INCLUDED_NOTE');if(notes)inL++;
 }
 assert.equal(inL,[...included.keys()].filter(f=>people.has(f)).length,'INCLUDED_NOT_SKIPPED');
 assert.equal(rows,report.people.length);
 return {buf,summary:{people:rows,historyRows:file.rows.length,historyMatched:identical,historyNotInReport:file.rows.filter(r=>!people.has(r.folio)).length,
  systemM_gray:gray.length,blocks,lastSaldoEqualsSutiApp:rows-red.length,lastSaldoRed:red.length,includedInL_notSubtracted:inL,otherSheetsUnchanged:true,sheetOrder:'Informe Ahorro last'},red,titles:titles.slice(13)};
}
async function management(url,init={}){const r=await fetch(api+url,{...init,headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN,...init.headers}});assert(r.ok,'MANAGEMENT_HTTP_'+r.status);return r.json();}
function form(source){const f=new FormData();f.append('metadata',JSON.stringify({name:slug,slug,entrypoint_path:'index.ts',verify_jwt:true}));
 f.append('file',new Blob([source.replace(/\r\n/g,'\n')],{type:'application/typescript'}),'index.ts');return f;}

async function main(){
 const mode=process.argv[2];
 if(mode==='preflight'){
  const file=await readFile(),s=(await query(state))[0];
  assert.deepEqual(s,{set_table:false,rows_table:false,reader:false,recorded:0},'ALREADY_INSTALLED_OR_VERSION_TAKEN');
  const refs=await includedRefs(file);
  proof(mode,{status:'PASS',migrationSha256:sha(raw(migrationPath)),recoverySha256:sha(raw(recoveryPath)),edgeSha256:sha(raw(edgePath)),
   fileSha256:file.sha256,fileRows:file.rows.length,titlesC_M:COLS.length,includedFolios:Object.keys(refs).length,rowCounts:(await query(counts))[0]});return;
 }
 if(mode==='rehearsal'||mode==='db-verify'){
  const file=await readFile(),uid=await adminUid(),before=(await query(counts))[0];
  let rows;
  if(mode==='rehearsal'){
   const s=(await query(state))[0];assert.equal(s.reader,false,'ALREADY_INSTALLED');
   const refs=await includedRefs(file);
   rows=await query(`begin;${body(migrationPath)}
    ${loadSql(file,refs,uid)}
    ${claims(uid)}select public.get_admin_savings_jc_amount_report() report,public.get_admin_savings_jc_informe() informe;
    ${noClaims}
    rollback;`,{write:true});
  }else{
   const s=(await query(state))[0];assert.equal(s.reader,true,'NOT_INSTALLED');
   rows=await query(`begin;${claims(uid)}select public.get_admin_savings_jc_amount_report() report,public.get_admin_savings_jc_informe() informe;rollback;`);
  }
  const {report,informe}=rows.find(x=>x.report);
  let denied;try{await query(`begin;${mode==='rehearsal'?body(migrationPath):''}${claims('00000000-0000-0000-0000-000000000001')}select public.get_admin_savings_jc_informe() r;rollback;`,{write:mode==='rehearsal'});}catch(x){denied=x.message;}
  assert.equal(denied,'SAVINGS_REPORT_DENIED');
  assert.deepEqual((await query(counts))[0],before,'ROWS_CHANGED');
  assert.equal(informe.rows.length,file.rows.length);
  if(mode==='rehearsal')assert.equal(informe.rows.filter(r=>r.included.length).length,(arg('included')||'').split(',').filter(Boolean).length,'INCLUDED_NOT_RESOLVED');
  const {buf,summary,red,titles}=await check(file,report,informe);
  fs.writeFileSync(privatePath(`Reporte_JC_Ahorro_${mode}_${report.today}.xlsx`),Buffer.from(buf));
  fs.writeFileSync(privatePath(`saldo-en-rojo-${mode}.json`),JSON.stringify(red,null,1));
  proof(mode,{status:'PASS',migrationSha256:sha(raw(migrationPath)),edgeSha256:sha(raw(edgePath)),rolledBack:mode==='rehearsal',
   rowCountsUnchanged:true,deniedWithoutPermission:denied,blockTitles:titles,...summary});return;
 }
 if(mode==='db-apply'){
  const sql=body(migrationPath);assert(!/\$jcinforme\$/.test(sql));
  const s=(await query(state))[0];assert.deepEqual(s,{set_table:false,rows_table:false,reader:false,recorded:0},'ALREADY_INSTALLED_OR_VERSION_TAKEN');
  const rows=await query(`begin;${counts} ;${sql}
   insert into supabase_migrations.schema_migrations(version,name,statements) values('${version}','${name}',array[$jcinforme$${sql}$jcinforme$]);
   ${counts} ;commit;`,{write:true});
  const c=rows.filter(r=>'tx_md5' in r);assert.equal(c.length,2);assert.deepEqual(c[1],c[0],'ROWS_CHANGED');
  const s2=(await query(state))[0];assert.deepEqual(s2,{set_table:true,rows_table:true,reader:true,recorded:1});
  proof(mode,{status:'PASS',migrationSha256:sha(raw(migrationPath)),rowCountsUnchanged:true});return;
 }
 if(mode==='load-history'){
  assert(process.argv.includes('--confirm-load'),'LOAD_NEEDS_--confirm-load');
  const file=await readFile(),uid=await adminUid(),refs=await includedRefs(file);
  const s=(await query(state))[0];assert.equal(s.reader,true,'NOT_INSTALLED');
  assert.equal((await query('select count(*)::int n from savings_jc_private.informe_history_set'))[0].n,0,'HISTORY_ALREADY_LOADED');
  const before=(await query(counts))[0];
  await query(`begin;${loadSql(file,refs,uid)}commit;`,{write:true});
  assert.deepEqual((await query(counts))[0],before,'ROWS_CHANGED');
  const n=(await query('select count(*)::int n,count(*) filter(where cardinality(included_refs)>0)::int inc from savings_jc_private.informe_history_rows'))[0];
  assert.equal(n.n,file.rows.length);
  proof(mode,{status:'PASS',fileSha256:file.sha256,rows:n.n,rowsWithIncludedWithdrawal:n.inc});return;
 }
 if(mode==='edge-deploy'){
  const before=await management('/functions/'+slug);
  const backup=await fetch(api+'/functions/'+slug+'/body',{headers:{Authorization:'Bearer '+e.SUPABASE_ACCESS_TOKEN}});assert(backup.ok,'EDGE_BACKUP_FAILED');
  fs.writeFileSync(privatePath('edge-before-deploy-v'+before.version+'.bundle'),Buffer.from(await backup.arrayBuffer()));
  const r=await management('/functions/deploy?slug='+slug,{method:'POST',body:form(raw(edgePath).toString('utf8'))});
  assert.equal(r.status,'ACTIVE');assert.equal(r.verify_jwt,true);
  proof(mode,{status:'PASS',edgeSha256:sha(raw(edgePath)),previousVersion:before.version,version:r.version,verifyJwt:r.verify_jwt});return;
 }
 if(mode==='edge-verify'){
  // Read only: the admin test account downloads the Excel from the deployed Edge (as the app does) and the sheet
  // «Informe Ahorro» must equal, cell by cell (value, formula, note, fill), the one built locally from the data read
  // right after. Row 1 (legend with the generation time) is skipped. The Excel is kept only in the private folder.
  const file=await readFile();
  const login=await fetch(e.SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({email:e.H005_TEST_EMAIL,password:e.H005_TEST_PASSWORD})});
  assert(login.ok,'LOGIN_HTTP_'+login.status);const token=(await login.json()).access_token;
  const t0=Date.now(),res=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',body:'{}',
   headers:{Authorization:'Bearer '+token,apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json',Origin:'https://sutiapp.com'}});
  assert.equal(res.status,200,'EDGE_HTTP_'+res.status);
  const live=Buffer.from(await res.arrayBuffer()),ms=Date.now()-t0;
  assert.match(res.headers.get('content-disposition')||'',/Reporte_JC_Ahorro_\d{4}-\d{2}-\d{2}\.xlsx/);
  const uid=await adminUid();
  const {report,informe}=(await query(`begin;${claims(uid)}select public.get_admin_savings_jc_amount_report() report,public.get_admin_savings_jc_informe() informe;rollback;`)).find(x=>x.report);
  const {buf,summary,red}=await check(file,report,informe);
  const sheet=async b=>{const w=new ExcelJS.Workbook();await w.xlsx.load(b);return w;};
  const lw=await sheet(live),bw=await sheet(Buffer.from(buf));
  assert.deepEqual(lw.worksheets.map(s=>s.name),['Ahorro','Retiro','Notas','Monto a Ahorrar','Informe Ahorro'],'LIVE_SHEET_ORDER');
  const cells=ws=>{const a=[];ws.eachRow({includeEmpty:false},(row,i)=>{if(i<2)return;row.eachCell({includeEmpty:false},c=>{const n=c.note;
   a.push(c.address+'='+JSON.stringify(c.value)+'|'+(n==null?'':typeof n==='string'?n:(n.texts||[]).map(x=>x.text).join(''))+'|'+(c.fill?.fgColor?.argb||''));});});return a;};
  const a=cells(lw.getWorksheet('Informe Ahorro')),b=cells(bw.getWorksheet('Informe Ahorro'));
  assert.equal(a.length,b.length,'LIVE_CELL_COUNT');assert.deepEqual(a,b,'LIVE_SHEET_DIFFERS');
  fs.writeFileSync(privatePath(`Reporte_JC_Ahorro_en_vivo_${report.today}.xlsx`),live);
  fs.writeFileSync(privatePath('saldo-en-rojo-en-vivo.json'),JSON.stringify(red,null,1));
  proof(mode,{status:'PASS',edgeSha256:sha(raw(edgePath)),downloadMs:ms,bytes:live.length,liveEqualsLocalBuild:true,cellsCompared:a.length,...summary});return;
 }
 if(mode==='db-recovery'){
  assert(process.argv.includes('--confirm-recovery'),'RECOVERY_NEEDS_--confirm-recovery');
  const before=(await query(counts))[0];
  await query('begin;'+body(recoveryPath)+'delete from supabase_migrations.schema_migrations where version='+lit(version)+';commit;',{write:true});
  assert.deepEqual((await query(counts))[0],before,'DATA_CHANGED_BY_RECOVERY');
  assert.deepEqual((await query(state))[0],{set_table:false,rows_table:false,reader:false,recorded:0},'NOT_REMOVED');
  proof(mode,{status:'PASS',recoverySha256:sha(raw(recoveryPath)),rowCountsUnchanged:true});return;
 }
 if(mode==='edge-rollback'){
  assert(process.argv.includes('--confirm-rollback'),'ROLLBACK_NEEDS_--confirm-rollback');const from=arg('from');assert(from,'ROLLBACK_NEEDS_--from');
  const source=execFileSync('git',['show',from+':'+edgePath],{cwd:root,encoding:'utf8'});
  const r=await management('/functions/deploy?slug='+slug,{method:'POST',body:form(source)});
  assert.equal(r.status,'ACTIVE');assert.equal(r.verify_jwt,true);
  proof(mode,{status:'PASS',from,edgeSha256:sha(Buffer.from(source)),version:r.version});return;
 }
 throw Error('MODE: preflight | rehearsal | db-apply | load-history --confirm-load | db-verify | edge-deploy | edge-verify | db-recovery --confirm-recovery | edge-rollback --confirm-rollback --from=REV');
}
main().catch(error=>{console.error('FAIL',error.message);process.exit(1);});
