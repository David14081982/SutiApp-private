'use strict';
// H-SUTIFINANZAS-PRINT-REPORTS-001 release (Edge sutifinanzas: new read-only action PRINT_REPORTS).
// Owner authorized commit, push and publication on 2026-12-14. Nothing runs on its own; modes run in this order:
//   preflight     read only: tests PASS; deployed Edge equals the known production baseline; backup saved.
//   edge-compile  bundleOnly deploy of the local Edge sources (no version change).
//   edge-deploy   write: deploys index.ts + report.mjs; reads the deployed sources back.
//   edge-verify   read only: anonymous denied; LOAD unchanged; PRINT_REPORTS returns the 8 columns.
//   edge-rollback write, needs --confirm-rollback: redeploys the Edge sources saved by preflight.
// Evidence keeps counts, totals and hashes only. The Edge backup stays in ../sutifinanzas-print-reports-private (not in git).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),cp=require('child_process');
const {env}=require('./voting-consultas-db.js');
const P=require('../app/sutifinanzas-print-reports.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/sutifinanzas-print-reports');
const privateDir=process.env.SUTIFINANZAS_PRINT_PRIVATE||path.resolve(root,'../sutifinanzas-print-reports-private');
const slug='sutifinanzas',edgeNames=['index.ts','report.mjs'];
// Production baseline (Edge v21): origin/main index.ts plus the deployed report.mjs (it carries the empty-amount line that main lacks).
const baselineReport='bfee44858e05f3c431bbb8bc8a2a75308026c3a668624b09ae8986d7a4ba650e';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),lf=s=>s.replace(/\r\n/g,'\n');
const e=env(),api='https://api.supabase.com/v1/projects/'+new URL(e.SUPABASE_URL).hostname.split('.')[0];
const localSources=()=>Object.fromEntries(edgeNames.map(n=>[n,lf(fs.readFileSync(path.join(root,'supabase/functions',slug,n),'utf8'))]));
const originIndex=()=>lf(cp.execFileSync('git',['show','origin/main:supabase/functions/'+slug+'/index.ts'],{cwd:root,encoding:'utf8',maxBuffer:64<<20}));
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
async function edge(headers,payload){const t=Date.now(),r=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});const text=await r.text();let body=null;try{body=JSON.parse(text);}catch(_){}return {status:r.status,body,bytes:text.length,ms:Date.now()-t};}
function testGate(){
 for(const t of ['test-sutifinanzas.js','test-sutifinanzas-export.js','test-sutifinanzas-print-reports.js'])cp.execFileSync(process.execPath,[path.join(__dirname,t)],{cwd:root,stdio:'pipe'});
 cp.execFileSync(process.execPath,['--check',path.join(root,'supabase/functions',slug,'report.mjs')],{stdio:'pipe'});
}
async function main(){
 const mode=process.argv[2];fs.mkdirSync(privateDir,{recursive:true});
 if(mode==='preflight'){
  testGate();
  const meta=await metadata(),raw=Buffer.from(await(await management('/functions/'+slug+'/body')).arrayBuffer()),live=modules(raw),local=localSources();
  assert.equal(live['index.ts'],originIndex(),'DEPLOYED_INDEX_DIFFERS_FROM_ORIGIN_MAIN');
  assert.equal(sha(live['report.mjs']),baselineReport,'DEPLOYED_REPORT_DIFFERS_FROM_BASELINE');
  assert(!live['report.mjs'].includes('PRINT_REPORTS'),'ALREADY_DEPLOYED');
  const changed=edgeNames.filter(n=>local[n]!==live[n]);assert.deepEqual(changed,['index.ts','report.mjs'],'UNEXPECTED_EDGE_CHANGES');
  fs.writeFileSync(path.join(privateDir,'edge-body-before.bin'),raw);fs.writeFileSync(path.join(privateDir,'edge-metadata-before.json'),JSON.stringify(meta,null,2));
  proof('preflight',{status:'PASS',tests:'PASS',edge:{version:meta.version,status:meta.status,verifyJwt:meta.verify_jwt,deployedIndexEqualsOriginMain:true,deployedReportSha256:baselineReport,changedFiles:changed,backupBytes:raw.length},
   localSha256:Object.fromEntries(edgeNames.map(n=>[n,sha(local[n])]))});
  return;
 }
 if(mode==='edge-compile'){
  passed('preflight');const meta=await metadata();
  await deploy(localSources(),meta.verify_jwt,true);const after=await metadata();assert.equal(after.version,meta.version,'COMPILE_CHANGED_VERSION');
  proof('edge-compile',{status:'PASS',fingerprint:sha(JSON.stringify(localSources())),liveVersionUnchanged:after.version});return;
 }
 if(mode==='edge-deploy'){
  testGate();passed('preflight');passed('edge-compile');
  const meta=readJson(path.join(privateDir,'edge-metadata-before.json')),sources=localSources();
  const current=await metadata();assert.equal(current.version,meta.version,'EDGE_VERSION_DRIFT');
  assert.deepEqual(await deployed(),modules(fs.readFileSync(path.join(privateDir,'edge-body-before.bin'))),'EDGE_SOURCE_DRIFT');
  await deploy(sources,meta.verify_jwt,false);
  const after=await metadata();assert(after.version>meta.version,'EDGE_VERSION_NOT_ADVANCED');assert.equal(after.verify_jwt,meta.verify_jwt,'VERIFY_JWT_CHANGED');
  assert.deepEqual(await deployed(),sources,'EDGE_READBACK_MISMATCH');
  proof('edge-deploy',{status:'PASS',previousVersion:meta.version,version:after.version,verifyJwt:after.verify_jwt,changedFiles:edgeNames,readbackVerified:true,secretChanges:0});return;
 }
 if(mode==='edge-verify'){
  passed('edge-deploy');
  const anon=await fetch(e.SUPABASE_URL+'/functions/v1/'+slug,{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({action:'PRINT_REPORTS'}),signal:AbortSignal.timeout(30000)});
  await anon.body?.cancel();assert.equal(anon.status,401,'ANONYMOUS_EDGE_NOT_DENIED');
  const headers=await login();
  const bad=await edge(headers,{action:'PRINT_REPORTS',extra:1});assert.equal(bad.status,400,'EXTRA_KEYS_NOT_REJECTED');assert.equal(bad.body?.error,'REQUEST_INVALID');
  const unknown=await edge(headers,{action:'WRITE'});assert.equal(unknown.status,400,'UNKNOWN_ACTION_NOT_REJECTED');
  const load=await edge(headers,{action:'LOAD'});assert.equal(load.status,200,'LOAD_FAILED_'+load.status+'_'+(load.body?.error||''));
  const print=await edge(headers,{action:'PRINT_REPORTS'});assert.equal(print.status,200,'PRINT_FAILED_'+print.status+'_'+(print.body?.error||''));
  const rows=P.normalize(print.body),years=P.years(rows),missing=P.missingYear(rows);
  // The repository is public: evidence keeps counts, invariants and a hash of the amounts, never the amounts themselves.
  const summary={},amounts=[],cents=v=>Math.round(v*100);
  for(const s of P.STATUSES)for(const year of years){const sec=P.build(rows,P.REPORTS[0],year,s.id),par=P.build(rows,P.REPORTS[1],year,s.id);
   assert.equal(sec.total,par.total,'TOTALS_DIFFER_'+s.id+'_'+year);
   const balance=cents(sec.monthTotals.reduce((a,b)=>a+b,0)+sec.undated+sec.outside)===cents(sec.total);assert(balance,'MONTHS_DO_NOT_ADD_UP_'+s.id+'_'+year);
   amounts.push([s.id,year,P.money(sec.total),P.money(sec.undated),P.money(sec.outside),sec.monthTotals.map(P.money)]);
   summary[s.id+'_'+year]={count:sec.count,secretariats:sec.lines.length,items:par.lines.length,months:sec.columns.length,
    firstMonth:P.monthHead(sec.columns[0]).replace('\n',' '),lastMonth:P.monthHead(sec.columns[sec.columns.length-1]).replace('\n',' '),
    bothReportsSameTotal:true,monthsPlusUndatedEqualTotal:balance,hasUndated:sec.undated!==0,hasOutside:sec.outside!==0};}
  if(process.argv.includes('--show-amounts'))console.log(JSON.stringify(amounts)); // terminal only, never written to evidence
  proof('edge-verify',{status:'PASS',anonymous:401,extraKeys:400,unknownAction:400,
   load:{status:load.status,records:load.body?.records?.length,ms:load.ms},
   print:{status:print.status,rows:rows.length,bytes:print.bytes,ms:print.ms,columns:print.body.source.columns,headerRow:print.body.source.headerRow},
   years,missingYearRows:missing.count,summary,amountsSha256:sha(JSON.stringify(amounts))});
  return;
 }
 if(mode==='edge-rollback'){
  assert(process.argv.includes('--confirm-rollback'),'ROLLBACK_NEEDS_CONFIRMATION');
  const meta=readJson(path.join(privateDir,'edge-metadata-before.json')),sources=modules(fs.readFileSync(path.join(privateDir,'edge-body-before.bin')));
  await deploy(sources,meta.verify_jwt,false);assert.deepEqual(await deployed(),sources,'EDGE_ROLLBACK_READBACK');
  proof('edge-rollback',{status:'PASS',version:(await metadata()).version});return;
 }
 throw Error('MODE: preflight | edge-compile | edge-deploy | edge-verify | edge-rollback --confirm-rollback');
}
main().catch(error=>{console.error(JSON.stringify({status:'FAIL',error:error.message}));process.exit(1);});
