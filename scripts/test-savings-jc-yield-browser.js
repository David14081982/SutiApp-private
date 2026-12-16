'use strict';
// H-SAVINGS-JC-YIELD-001: real Savings panel + Reporte JC grid with the «Rendimientos jul–dic 2026» column.
// Isolated synthetic server (same harness as test-savings-jc-grid-browser.js). No network, no real data.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-yield');
const files=['app/icons.jsx','app/savings-panel-reference.jsx','app/savings-panel-repository.js','app/savings-withdrawal-history-repository.js','app/savings-certification-admin.jsx','app/savings-runtime-admin.jsx','app/savings-bulk-admin.jsx','app/savings-access-admin.jsx','app/savings-individual-withdrawal-repository.js','app/savings-individual-withdrawal.jsx','app/savings-rh-repository.js','app/savings-rh-report.jsx','app/savings-jc-repository.js','app/savings-jc-import.js','app/savings-jc-grid.jsx','app/document-generation-design.js','app/document-generation-repository.js','app/screens-admin-document-generation.jsx','app/savings-panel-admin.jsx'];
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const report={status:'FAIL',data:'SYNTHETIC_ONLY',network:'BLOCKED',sourceHashes:Object.fromEntries(files.map(f=>[f,sha(read(f))])),checks:[],viewports:{},browserErrors:[],networkAttempts:[],unexpectedCalls:[]};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
let browser,stage='setup';

async function mount(width){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('pageerror',e=>report.browserErrors.push(e.message));
 await context.route('**/*',route=>{if(!/^https?:/.test(route.request().url()))return route.continue();report.networkAttempts.push(route.request().resourceType());return route.abort();});
 await page.setContent('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}::-webkit-scrollbar{width:0;height:0}html,body,#root{width:100%;min-height:100%}</style></head><body><div id="root"></div></body></html>');
 for(const f of ['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{
  const clone=x=>structuredClone(x),round=x=>Math.round(x*100)/100;
  const S=window.qaServer={canEdit:true,delay:150,fail:null,effect:0,today:'2026-12-07',calls:[],unexpected:[]};
  const dates=['2026-11-05','2026-11-15','2026-11-30','2026-12-05'];
  const rules={'2026-11-05':{PROCESS_1:false,PROCESS_3:false,JUB:true},'2026-11-15':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-11-30':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-12-05':{PROCESS_1:false,PROCESS_3:false,JUB:true}};
  const people=[
   {pid:'p4',folio:'9999',nombre:'ZAMORA LEON ANA',proceso:'1',categoria:'B',inicial:100,celdas:{},ajustes:0,reviewed:false},
   {pid:'p2',folio:'5465',nombre:'AGUILAR GOMEZ KAREN',proceso:'3',categoria:'C',inicial:2465.76,celdas:{'2026-11-15':200,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p1',folio:'4944',nombre:'ACOSTA CAMPOS LEONEL',proceso:'1',categoria:'B',inicial:23819.64,celdas:{'2026-11-15':300,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p3',folio:'7001',nombre:'BELTRAN RUIZ JUAN',proceso:'JUB',categoria:null,inicial:1000,celdas:{'2026-11-05':500},ajustes:-50,reviewed:true}];
  const w=(pid,origen,ref,fecha,monto,aplica,estado,categoria,editable)=>({origen,folio:people.find(p=>p.pid===pid).folio,proceso:people.find(p=>p.pid===pid).proceso,nombre:people.find(p=>p.pid===pid).nombre,fecha,categoria,continua:'SI',monto,estado,aplica,ref,pid,editable});
  const wd=[w('p2','IMPORT','IMPORT:11111111-1111-4111-8111-111111111111','2026-08-18',1500,'COLUMN','Completado','Parcial',true),
   w('p2','APP','APP:22222222-2222-4222-8222-222222222222','2026-09-02',1000,'COLUMN','Completado','Parcial',true),
   w('p2','APP','APP:33333333-3333-4333-8333-333333333333','2026-11-13',5900,'PENDING','Aprobado, sin entregar','Parcial',false),
   w('p4','IMPORT','IMPORT:44444444-4444-4444-8444-444444444444','2026-10-10',300,'COLUMN','Completado','Completo',true),
   // June-close delivery (before 05-07-2026): already inside «Saldo inicial», so the Retiros column stays at $0.00.
   w('p1','IMPORT','IMPORT:55555555-5555-4555-8555-555555555555','2026-07-01',3698.64,'INITIAL','Completado','Completo',true)];
  const find=pid=>people.find(p=>p.pid===pid);
  const yields=[{key:'2026-S2',label:'jul–dic 2026'}],rend={p1:{'2026-S2':512.3},p2:{'2026-S2':0}};
  const row=p=>{const retiros=round(wd.filter(x=>x.pid===p.pid&&x.aplica==='COLUMN').reduce((a,x)=>a+x.monto,0)),rend_periodos=clone(rend[p.pid]||{}),rendimientos=round(Object.values(rend_periodos).reduce((a,b)=>a+b,0));
   return {...clone(p),retiros,rendimientos,rend_periodos,saldo:round(p.inicial+Object.values(p.celdas).reduce((a,b)=>a+b,0)+rendimientos-retiros+p.ajustes)};};
  const result=pid=>({person:row(find(pid)),withdrawals:clone(wd.filter(x=>x.pid===pid)),capture_effect:round(S.effect),today:S.today});
  const bad=code=>{throw Error(code);};
  function handle(name,a){
   if(name==='get_admin_savings_workspace_summary')return {today:'2026-12-07',publication_mode:'PUBLISHED',kpis:{total:26135.4,activos:3,padron:4,afiliados:4,current_summary:true,as_of:'2026-12-07',prox:'2026-12-15',porRecibir:0,altas:0,bajas:0,cobranza:{fecha:'2026-11-30',esperado:0,recibido:0}}};
   if(name==='get_admin_savings_jc_grid')return {today:S.today,start_on:'2026-07-05',generated_at:new Date().toISOString(),dates,yields:S.yields===false?undefined:yields,people:people.map(row),withdrawals:clone(wd.filter(x=>x.aplica!=='HIDDEN')),can_edit:S.canEdit,date_rules:rules,capture_effect:round(S.effect)};
   if(/^save_admin_savings_jc_/.test(name)){
    if(!S.canEdit)bad('SAVINGS_JC_EDIT_DENIED');if(S.fail){const f=S.fail;S.fail=null;bad(f);}
    if(!UUIDV.test(a.p_client_action_id))bad('SAVINGS_JC_INVALID');
    const p=find(a.p_participant_id);if(!p)bad('SAVINGS_JC_PARTICIPANT_INVALID');
    if(name==='save_admin_savings_jc_reviewed'){p.reviewed=a.p_reviewed;return {participant_id:p.pid,reviewed:p.reviewed};}
    if(typeof a.p_amount!=='number'||a.p_amount<0||Math.round(a.p_amount*100)!==a.p_amount*100)bad('SAVINGS_JC_AMOUNT_INVALID');
    if(name==='save_admin_savings_jc_cell'){if(!dates.includes(a.p_date))bad('SAVINGS_JC_DATE_INVALID');const before=p.celdas[a.p_date]||0;if(a.p_amount)p.celdas[a.p_date]=a.p_amount;else delete p.celdas[a.p_date];S.effect+=a.p_amount-before;return result(p.pid);}
    if(name==='save_admin_savings_jc_opening'){S.effect+=a.p_amount-p.inicial;p.inicial=a.p_amount;return result(p.pid);}
    if(name==='save_admin_savings_jc_withdrawal'){
     if(!a.p_date||a.p_date>S.today)bad('SAVINGS_JC_DATE_INVALID');
     if(a.p_ref==null){if(!a.p_amount)return result(p.pid);const ref='ADMIN:'+[8,4,4,4,12].map(n=>Math.random().toString(16).slice(2,2+n).padEnd(n,'0')).join('-');wd.push(w(p.pid,'ADMIN',ref,a.p_date,a.p_amount,a.p_date<'2026-07-05'?'INITIAL':'COLUMN','Completado',a.p_category,true));S.effect-=a.p_amount;return {...result(p.pid),ref};}
     const x=wd.find(v=>v.ref===a.p_ref&&v.pid===p.pid);if(!x)bad('SAVINGS_JC_WITHDRAWAL_NOT_FOUND');if(!x.editable)bad('SAVINGS_JC_WITHDRAWAL_READONLY');
     S.effect-=a.p_amount-x.monto;x.monto=a.p_amount;x.fecha=a.p_date;x.categoria=a.p_category;
     if(a.p_amount===0)wd.splice(wd.indexOf(x),1);else x.aplica=a.p_date<'2026-07-05'?'INITIAL':'COLUMN';
     return {...result(p.pid),ref:a.p_ref};
    }
   }
   S.unexpected.push(name);bad(/^get_/.test(name)?'QA_NOT_MOCKED':'UNEXPECTED_RPC_'+name);
  }
  const UUIDV=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  window.AffiliateAuth={getState:()=>({session:{user:{id:'qa-actor'}},affiliate:{id:'qa-affiliate'}}),subscribe:()=>()=>{}};
  window.AdminRepository={getState:()=>({assignment:'qa-admin'}),subscribe:()=>()=>{}};
  window.SutiSupabase={getClient:()=>({rpc:(name,args={})=>{let signal;return {abortSignal(value){signal=value;return this;},then(resolve,reject){
    S.calls.push({name,args:clone(args)});const write=/^save_/.test(name);
    return new Promise(done=>setTimeout(done,write?S.delay:20)).then(()=>{let data,error;try{data=handle(name,args);}catch(e){error={message:e.message};}return error?{error}:{data:clone(data)};}).then(resolve,reject);}};},
   functions:{invoke:async(name)=>{S.calls.push({name:'edge:'+name});if(name!=='savings-jc-report'){S.unexpected.push('edge:'+name);return {error:{message:'UNEXPECTED_EDGE'}};}
    await new Promise(r=>setTimeout(r,300));return {data:new Blob([new Uint8Array([80,75,3,4]),'synthetic-xlsx-body'],{type:'application/octet-stream'})};}}})};
  window.qaRoot=ReactDOM.createRoot(document.getElementById('root'));
  window.qaMount=()=>qaRoot.render(React.createElement(window.SavingsPanelAdmin,{key:'qa',app:{admin:{has:()=>false}},onBack:()=>{}}));
 });
 for(const f of files)await page.addScriptTag({content:f.endsWith('.jsx')?Babel.transform(read(f),{presets:['react'],sourceType:'script'}).code:read(f)});
 await page.evaluate(()=>qaMount());await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 return {context,page};
}
const cell=(page,pid,col)=>page.locator(`[data-cell="${pid}|${col}"]`);
const calls=(page,name)=>page.evaluate(n=>qaServer.calls.filter(c=>c.name===n),name);
const text=async loc=>(await loc.textContent()).replace(/\s+/g,' ').trim(),cells=async loc=>(await loc.innerText()).replace(/\s+/g,' ').trim();
async function openGrid(page){
 await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();
 await page.locator('[data-savings-jc-grid] table tbody tr[data-pid]').first().waitFor();
}
const headers=page=>page.locator('[data-savings-jc-grid] thead th').evaluateAll(t=>t.map(x=>x.textContent.trim()));
const yieldCell=(page,pid)=>page.locator(`tr[data-pid="${pid}"] td[data-jc-yield="2026-S2"]`);
async function main(){try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,ignoreDefaultArgs:['--hide-scrollbars']});

 // ------------------------------------------------------------------ desktop
 stage='desktop';{
  const {context,page}=await mount(1440),checks=[];
  try{
   await openGrid(page);
   const head=await headers(page);
   const at=head.indexOf('Rendimientos jul–dic 2026');
   assert(at>0,'yield header');assert.equal(head[at+1],'Retiros');assert.equal(head[at-1],'05-12','after the last date');
   checks.push('La columna «Rendimientos jul–dic 2026» aparece después de la última fecha y antes de Retiros');
   assert.equal(await text(yieldCell(page,'p1')),'$512.30');
   assert.equal(await text(yieldCell(page,'p2')),'$0.00');
   assert.equal(await text(yieldCell(page,'p3')),'Pendiente');assert.equal(await text(yieldCell(page,'p4')),'Pendiente');
   assert.match(await yieldCell(page,'p3').getAttribute('class'),/is-pending/);
   assert.equal(await yieldCell(page,'p3').getAttribute('title'),'Se calcula al cierre del semestre');
   checks.push('Cada persona muestra su rendimiento abonado, $0.00 si el semestre cerró sin rendimiento o «Pendiente» si todavía no se calcula');
   const footer=await page.locator('[data-savings-jc-grid] tfoot td').evaluateAll(t=>t.map(x=>x.textContent.trim()));
   assert(footer.includes('$512.30'),'total of the column');
   // Saldo (HOY) of the credited person includes the yield: 23,819.64 + 600 + 512.30.
   assert.equal(await text(page.locator('tr[data-pid="p1"] td.jc-strong')),'$24,931.94');
   checks.push('El total de la columna suma solo lo abonado y el Saldo (HOY) ya lo incluye');
   assert.match(await text(page.locator('.svp-jc-legend')),/Pendiente\s*Rendimiento del semestre que todavía no se calcula/);
   // Read-only: clicking the yield cell never opens an editor.
   await yieldCell(page,'p1').click();assert.equal(await page.locator('.jc-cell input').count(),0);
   assert.equal(await yieldCell(page,'p1').getAttribute('tabindex'),null);
   checks.push('La columna es de solo lectura: el rendimiento lo calcula el sistema');
   // A capture on another column keeps the yield cell (the server's row carries it).
   await cell(page,'p1','2026-11-30').click();await page.keyboard.type('350');await page.keyboard.press('Enter');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p1|2026-11-30"]').className));await page.keyboard.press('Escape');
   assert.equal(await text(yieldCell(page,'p1')),'$512.30');
   assert.equal(await text(page.locator('tr[data-pid="p1"] td.jc-strong')),'$24,981.94');
   checks.push('Al capturar una fecha la fila se reemplaza con la respuesta del servidor y el rendimiento se conserva');
   // Search narrows the total to the visible people.
   await page.getByLabel('Buscar por folio o nombre').fill('AGUILAR');
   await page.waitForFunction(()=>document.querySelectorAll('[data-savings-jc-grid] tbody tr[data-pid]').length===1);
   assert((await page.locator('[data-savings-jc-grid] tfoot td').evaluateAll(t=>t.map(x=>x.textContent.trim()))).includes('$0.00'));
   await page.getByLabel('Buscar por folio o nombre').fill('');
   await page.locator('.svp-jc-scroll').evaluate(e=>{const th=e.querySelector('[data-jc-yield-head]');e.scrollLeft=th.offsetLeft-420;});
   await page.locator('[data-savings-jc-grid]').screenshot({path:path.join(out,'grid-yield-1440.png')});
   // Previous payload (no «yields»): no column, no legend entry, same table as before.
   await page.evaluate(()=>{qaServer.yields=false;});await page.getByRole('button',{name:'Actualizar'}).click();
   await page.waitForFunction(()=>!document.querySelector('[data-jc-yield-head]'));
   assert.equal(await page.locator('td[data-jc-yield]').count(),0);
   assert.doesNotMatch(await text(page.locator('.svp-jc-legend')),/Pendiente/);
   checks.push('Sin semestres en la respuesta la tabla queda exactamente como antes');
   report.unexpectedCalls.push(...await page.evaluate(()=>qaServer.unexpected.filter(n=>!/^get_admin_savings_(reconciliation|access)/.test(n))));
   report.viewports[1440]={status:'PASS',checks};
  }finally{await context.close();}
 }

 // ------------------------------------------------------------------ phone
 stage='phone';{
  const {context,page}=await mount(390);
  try{
   await openGrid(page);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no page overflow');
   await page.locator('.svp-jc-scroll').evaluate(e=>{const th=e.querySelector('[data-jc-yield-head]');e.scrollLeft=th.offsetLeft-200;});
   assert.equal(await text(yieldCell(page,'p3')),'Pendiente');
   await page.screenshot({path:path.join(out,'grid-yield-390.png'),fullPage:false});
   report.viewports[390]={status:'PASS',checks:['En teléfono la columna se alcanza desplazando la cuadrícula dentro de su recuadro, sin desbordar la página']};
  }finally{await context.close();}
 }
 assert.deepEqual(report.browserErrors,[]);assert.deepEqual(report.networkAttempts,[]);assert.deepEqual(report.unexpectedCalls,[]);report.status='PASS';
 }catch(error){report.failure={stage,message:error.message.split('Call log:')[0]};process.exitCode=1;}
 finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({status:report.status,failure:report.failure,viewports:report.viewports,browserErrors:report.browserErrors,network:report.networkAttempts.length,unexpected:report.unexpectedCalls},null,1));}}
main();
