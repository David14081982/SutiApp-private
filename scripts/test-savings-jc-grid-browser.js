'use strict';
// H-SAVINGS-JC-EDITABLE-001: real Savings panel + Reporte JC grid with an isolated synthetic server. No network, no real data.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-capture');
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
  const S=window.qaServer={canEdit:true,delay:150,fail:null,effect:0,today:'2026-12-07',calls:[],unexpected:[],
   // Overdue-loan warning (H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001): p2 has an overdue loan; p4's lookup fails.
   loans:{p2:{loans:[{id:'P-77',fund:'FONDO A',status:'SALDO ATRASADO'}],overdue:true}},loanFail:['p4']};
  const dates=['2026-11-05','2026-11-15','2026-11-30','2026-12-05'];
  const rules={'2026-11-05':{PROCESS_1:false,PROCESS_3:false,JUB:true},'2026-11-15':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-11-30':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-12-05':{PROCESS_1:false,PROCESS_3:false,JUB:true}};
  const people=[
   {pid:'p4',folio:'9999',nombre:'ZAMORA LEON ANA',proceso:'1',categoria:'B',inicial:100,celdas:{},ajustes:0,reviewed:false},
   {pid:'p2',folio:'5465',nombre:'AGUILAR GOMEZ KAREN',proceso:'3',categoria:'C',inicial:2465.76,celdas:{'2026-11-15':200,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p1',folio:'4944',nombre:'ACOSTA CAMPOS LEONEL',proceso:'1',categoria:'B',inicial:23819.64,celdas:{'2026-11-15':300,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p3',folio:'7001',nombre:'BELTRAN RUIZ JUAN',proceso:'JUB',categoria:null,inicial:1000,celdas:{'2026-11-05':500},ajustes:-50,reviewed:true}];
  const w=(pid,origen,ref,fecha,monto,aplica,estado,categoria,editable)=>({origen,folio:people.find(p=>p.pid===pid).folio,proceso:people.find(p=>p.pid===pid).proceso,nombre:people.find(p=>p.pid===pid).nombre,fecha,categoria,continua:'SI',monto,estado,aplica,ref,pid,editable,motivo:null,baja:null});
  const wd=[w('p2','IMPORT','IMPORT:11111111-1111-4111-8111-111111111111','2026-08-18',1500,'COLUMN','Completado','Parcial',true),
   w('p2','APP','APP:22222222-2222-4222-8222-222222222222','2026-09-02',1000,'COLUMN','Completado','Parcial',true),
   // Approved in the app, not delivered: editable so it can be delivered from the window.
   w('p2','APP','APP:33333333-3333-4333-8333-333333333333','2026-11-13',5900,'PENDING','Aprobado, sin entregar','Parcial',true),
   w('p4','IMPORT','IMPORT:44444444-4444-4444-8444-444444444444','2026-10-10',300,'COLUMN','Completado','Completo',true),
   // June-close delivery (before 05-07-2026): already inside «Saldo inicial», so the Retiros column stays at $0.00.
   w('p1','IMPORT','IMPORT:55555555-5555-4555-8555-555555555555','2026-07-01',3698.64,'INITIAL','Completado','Completo',true)];
  const find=pid=>people.find(p=>p.pid===pid);
  const row=p=>{const retiros=round(wd.filter(x=>x.pid===p.pid&&x.aplica==='COLUMN').reduce((a,x)=>a+x.monto,0));return {...clone(p),retiros,saldo:round(p.inicial+Object.values(p.celdas).reduce((a,b)=>a+b,0)-retiros+p.ajustes)};};
  const result=pid=>({person:row(find(pid)),withdrawals:clone(wd.filter(x=>x.pid===pid)),capture_effect:round(S.effect),today:S.today});
  S.saldo=pid=>row(find(pid)).saldo;
  const bad=code=>{throw Error(code);};
  function handle(name,a){
   if(name==='get_admin_savings_workspace_summary')return {today:'2026-12-07',publication_mode:'PUBLISHED',kpis:{total:26135.4,activos:3,padron:4,afiliados:4,current_summary:true,as_of:'2026-12-07',prox:'2026-12-15',porRecibir:0,altas:0,bajas:0,cobranza:{fecha:'2026-11-30',esperado:0,recibido:0}}};
   if(name==='get_admin_savings_jc_grid')return {today:S.today,start_on:'2026-07-05',generated_at:new Date().toISOString(),dates,people:people.map(row),withdrawals:clone(wd.filter(x=>x.aplica!=='HIDDEN')),can_edit:S.canEdit,date_rules:rules,capture_effect:round(S.effect)};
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
     if(!('p_continue_saving' in a)||!('p_reason' in a))bad('QA_OLD_SIGNATURE');
     if(a.p_amount>0&&a.p_category==='Completo'&&typeof a.p_continue_saving!=='boolean')bad('SAVINGS_JC_CONTINUE_REQUIRED');
     if(a.p_amount>0&&a.p_category==='Extraordinario'&&!(a.p_reason&&a.p_reason.trim().length>=3))bad('SAVINGS_JC_REASON_REQUIRED');
     const keeps=['Parcial','Extraordinario'].includes(a.p_category),cont=keeps?true:a.p_continue_saving;
     // «Completo» + «No» from 05-07-2026 ends the saving from the next day; corrections never undo it.
     const closes=x=>a.p_amount>0&&a.p_category==='Completo'&&cont===false&&a.p_date>='2026-07-05'&&!(x&&x.aplica!=='PENDING'&&x.categoria==='Completo'&&x.continua==='NO');
     const mark=(x,before)=>{x.continua=cont===true?'SI':cont===false?'NO':x.continua;x.motivo=a.p_category==='Extraordinario'?a.p_reason.trim():null;if(closes(before))x.baja='2026-12-08';};
     if(a.p_ref==null){if(!a.p_amount)return result(p.pid);const ref='ADMIN:'+[8,4,4,4,12].map(n=>Math.random().toString(16).slice(2,2+n).padEnd(n,'0')).join('-');const x=w(p.pid,'ADMIN',ref,a.p_date,a.p_amount,a.p_date<'2026-07-05'?'INITIAL':'COLUMN','Completado',a.p_category,true);mark(x,null);wd.push(x);S.effect-=a.p_amount;return {...result(p.pid),ref};}
     const x=wd.find(v=>v.ref===a.p_ref&&v.pid===p.pid);if(!x)bad('SAVINGS_JC_WITHDRAWAL_NOT_FOUND');if(!x.editable)bad('SAVINGS_JC_WITHDRAWAL_READONLY');
     const before={...x};
     if(x.aplica==='PENDING'){if(!a.p_amount)bad('SAVINGS_JC_AMOUNT_INVALID');x.estado='Completado';}else S.effect-=a.p_amount-x.monto;
     x.monto=a.p_amount;x.fecha=a.p_date;x.categoria=a.p_category;mark(x,before);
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
   functions:{invoke:async(name,options)=>{S.calls.push({name:'edge:'+name,args:options&&options.body?clone(options.body):null});
    if(name==='savings-jc-loans'){await new Promise(r=>setTimeout(r,60));const pid=options.body.participant_id;
     if(S.loanFail.includes(pid))return {error:{message:'Edge 409',context:{clone:()=>({json:async()=>({error:'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE'})})}}};
     return {data:{data:clone(S.loans[pid]||{loans:[],overdue:false})}};}
    if(name!=='savings-jc-report'){S.unexpected.push('edge:'+name);return {error:{message:'UNEXPECTED_EDGE'}};}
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

async function main(){try{
 stage='static';
 const panel=read('app/savings-panel-admin.jsx');
 assert.match(panel,/const SHOW_LEGACY_REVIEW=false;/);
 assert.match(panel,/h\(window\.SavingsCertificationAdmin,\{\.\.\.financialProps,version:revision,app,onSaved:saved,sourceReview:SHOW_LEGACY_REVIEW\}\)/);
 const cert=read('app/savings-certification-admin.jsx');
 for(const gate of ["sourceReview&&!data.native&&h(React.Fragment,null,h(Fila,{label:'Saldo reconocido del archivo'","sourceReview&&sourceUpdate&&sourceUpdate.pending","sourceReview&&allowed&&!adjust","sourceReview&&adjust&&","!sourceReview?h('p'"])assert(cert.includes(gate),gate);
 for(const title of ['Auditoría y antecedentes','Auditoría y solicitudes anteriores','Certificación y publicación','Consultar evidencia original'])
  assert.match(panel,new RegExp('SHOW_LEGACY_REVIEW&&(d\\.record_id&&)?h\\(RecordSection,\\{title:\''+title+'\''),title);
 report.checks.push('Antecedentes, revisión de lo importado y certificación (saldo del archivo, descuentos nuevos del archivo, confirmar o corregir el saldo certificado) quedan ocultos; importes programados, recibos y proyección se conservan; código y datos intactos');
 // Real scrollbars (Playwright hides them by default); the page mirrors SutiApp.html's global rule that hides the rest.
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,ignoreDefaultArgs:['--hide-scrollbars']});

 // ------------------------------------------------------------------ desktop: full editing flow
 stage='desktop';{
  const {context,page}=await mount(1440),checks=[];
  try{
   assert.deepEqual(await page.getByRole('tab').allTextContents(),['Resumen','Personas','Atención','Programa','Reporte RH','Historial','Reporte JC']);
   assert.equal((await calls(page,'get_admin_savings_jc_grid')).length,0);
   const narrow=await page.evaluate(()=>document.querySelector('.svp-body').getBoundingClientRect().width);assert(narrow<=1120,String(narrow));
   await openGrid(page);
   assert.equal((await calls(page,'get_admin_savings_jc_grid')).length,1);
   assert.deepEqual(await page.locator('tbody tr[data-pid]').evaluateAll(r=>r.map(x=>x.dataset.pid)),['p1','p2','p3','p4']);
   assert.deepEqual(await page.locator('.svp-jc-table thead th').allTextContents(),['Folio','Nombre','Proceso','Tipo','Saldo (HOY)','Saldo inicial','05-11','15-11','30-11','05-12','Retiros','Ajustes','Revisado']);
   assert.equal(await text(page.locator('[data-jc-kpi=total]')),'$26,135.40');assert.equal(await text(page.locator('[data-jc-kpi=effect]')),'$0.00');assert.equal(await text(page.locator('[data-jc-kpi=reviewed]')),'1 de 4');
   checks.push('Pestaña «Reporte JC» junto a las existentes; carga al abrirla; columnas, orden por nombre y KPIs del programa');
   // Owner request 2026-12-08: the pink badge counts only withdrawals subtracted in the Retiros column; the ones already
   // inside «Saldo inicial» are gray and the undelivered ones yellow, so «$0.00» never sits next to a pink badge.
   const badges=pid=>page.locator('tr[data-pid='+pid+'] td.jc-ret [data-jc-badge]').evaluateAll(b=>b.map(x=>x.dataset.jcBadge+':'+x.textContent));
   assert.deepEqual(await badges('p1'),['INITIAL:1']);assert.deepEqual(await badges('p2'),['COLUMN:2','PENDING:1']);
   assert.deepEqual(await badges('p3'),[]);assert.deepEqual(await badges('p4'),['COLUMN:1']);
   assert.equal(await text(page.locator('tr[data-pid=p1] td.jc-ret')),'$0.001');
   assert.match(await page.locator('tr[data-pid=p1] td.jc-ret').getAttribute('aria-label'),/\$0\.00\. 1 retiro ya incluido en el saldo inicial$/);
   assert.match(await page.locator('tr[data-pid=p2] td.jc-ret').getAttribute('aria-label'),/2 retiros restados en esta columna, 1 retiro sin entregar \(no se descuenta\)$/);
   const badgeBg=sel=>page.locator(sel).first().evaluate(e=>getComputedStyle(e).backgroundColor);
   assert.deepEqual([await badgeBg('[data-jc-badge=COLUMN]'),await badgeBg('[data-jc-badge=INITIAL]'),await badgeBg('[data-jc-badge=PENDING]')],['rgb(252, 232, 237)','rgb(238, 241, 246)','rgb(253, 242, 220)']);
   assert.match(await text(page.locator('.svp-jc-legend')),/Retiros restados en la columna Retiros.*Retiros ya incluidos en el saldo inicial \(no se restan otra vez\).*Retiros sin entregar \(no se descuentan\)/);
   await page.locator('tr[data-pid=p1] td.jc-ret').click();
   const panelI=page.locator('[data-jc-withdrawals=p1]');await panelI.waitFor();
   assert.match(await text(panelI.locator('[data-withdrawal="IMPORT:55555555-5555-4555-8555-555555555555"]')),/Ya incluido en saldo inicial/);
   // Owner request 2026-12-16: the detail is a floating window centered over the table, not a block below it.
   const floatI=await panelI.evaluate(d=>{const r=d.getBoundingClientRect();return {tag:d.tagName,modal:d.matches(':modal'),cx:Math.round(r.left+r.width/2),top:r.top,bottom:r.bottom,width:r.width,
    title:document.activeElement===d.querySelector('h3'),inert:!document.querySelector('[data-savings-jc-grid] table').contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};});
   assert.deepEqual({tag:floatI.tag,modal:floatI.modal,cx:floatI.cx,title:floatI.title,inert:floatI.inert},{tag:'DIALOG',modal:true,cx:720,title:true,inert:true},JSON.stringify(floatI));
   assert(floatI.top>0&&floatI.bottom<900&&floatI.width>=700&&floatI.width<=940,JSON.stringify(floatI));
   await panelI.locator('[data-withdrawal]').first().waitFor();await page.waitForFunction(()=>qaServer.calls.some(c=>c.name==='edge:savings-jc-loans'));
   assert.equal(await panelI.locator('[data-jc-loan]').count(),0,'no loans, no warning');
   await page.keyboard.press('Escape');await panelI.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('tr[data-pid=p1] td.jc-ret')),true);
   checks.push('Retiros: burbuja rosa solo para lo restado en la columna; gris = ya incluido en el saldo inicial; amarilla = sin entregar; la celda sigue abriendo el detalle');
   checks.push('El detalle de Retiros es una ventana flotante centrada sobre la tabla (fondo oscurecido); Esc la cierra y el foco vuelve a la celda');
   // Owner request 2026-12-07: the JC tab uses the full module width and its table shows both scrollbars with a mouse.
   const wide=await page.evaluate(()=>({body:document.querySelector('.svp-body').getBoundingClientRect().width,box:document.querySelector('.svp-jc-scroll').getBoundingClientRect().width}));
   assert(wide.body>1300&&wide.box>1300,JSON.stringify(wide));
   const bars=await page.evaluate(()=>{const s=document.querySelector('.svp-jc-scroll'),t=s.querySelector('table'),keep=[t.style.minWidth,s.style.maxHeight];t.style.minWidth='3000px';s.style.maxHeight='120px';
    const r={horizontal:s.offsetHeight-s.clientHeight-2,vertical:s.offsetWidth-s.clientWidth-2};t.style.minWidth=keep[0];s.style.maxHeight=keep[1];return r;});
   assert(bars.horizontal>=12&&bars.vertical>=12,JSON.stringify(bars));
   report.layout={otherTabsBodyWidth:Math.round(narrow),jcBodyWidth:Math.round(wide.body),scrollbarPx:bars};
   checks.push('«Reporte JC» usa todo el ancho del módulo (las demás pestañas conservan su columna de 1,120 px) y la tabla muestra barras de desplazamiento horizontal y vertical');
   assert.match(await cell(page,'p1','2026-11-05').getAttribute('class'),/is-locked/);assert.equal(await text(cell(page,'p1','2026-11-05')),'—');
   assert.match(await cell(page,'p3','2026-11-15').getAttribute('class'),/is-locked/);assert.equal(await text(cell(page,'p3','2026-11-05')),'500');
   await cell(page,'p1','2026-11-05').click();assert.equal(await page.locator('.jc-cell input').count(),0);
   const negative=page.locator('tr[data-pid=p4] td.jc-strong');assert.equal(await text(negative),'−$200.00');assert.match(await negative.getAttribute('class'),/is-negative/);
   assert.equal(await negative.evaluate(e=>getComputedStyle(e).color),'rgb(180, 21, 43)');
   checks.push('Fechas fuera del proceso en gris y no editables (1/3: días 15 y 30; JUB: día 5); saldo negativo en rojo');
   const scroller=page.locator('.svp-jc-scroll'),folio=page.locator('tr[data-pid=p1] th.jc-folio'),name=page.locator('tr[data-pid=p1] td.jc-name');
   const f0=await folio.boundingBox(),n0=await name.boundingBox();await scroller.evaluate(e=>{e.style.maxWidth='620px';e.scrollLeft=600;});
   const f1=await folio.boundingBox(),n1=await name.boundingBox();assert(Math.abs(f0.x-f1.x)<1&&Math.abs(n0.x-n1.x)<1,'sticky folio/nombre');
   await scroller.evaluate(e=>{e.scrollLeft=0;e.style.maxWidth='';});
   checks.push('Folio y Nombre fijos al desplazar horizontalmente');

   stage='desktop_enter';
   await cell(page,'p1','2026-11-15').click();
   const input=cell(page,'p1','2026-11-15').locator('input');await input.waitFor();
   assert.equal(await input.inputValue(),'300');assert.deepEqual(await input.evaluate(e=>[e.selectionStart,e.selectionEnd]),[0,3]);
   await page.keyboard.type('450');await page.keyboard.press('Enter');
   await cell(page,'p2','2026-11-15').locator('input').waitFor();
   assert.equal(await cell(page,'p2','2026-11-15').locator('input').inputValue(),'200');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p1|2026-11-15"]').className));
   assert.equal(await text(cell(page,'p1','2026-11-15')),'450✓');
   let c=await calls(page,'save_admin_savings_jc_cell');assert.equal(c.length,1);
   assert.deepEqual({...c[0].args,p_client_action_id:'x'},{p_participant_id:'p1',p_date:'2026-11-15',p_amount:450,p_client_action_id:'x'});assert.match(c[0].args.p_client_action_id,UUID);
   assert.equal(await text(page.locator('tr[data-pid=p1] td.jc-strong')),'$24,569.64');assert.equal(await text(page.locator('[data-jc-kpi=effect]')),'$150.00');assert.equal(await text(page.locator('[data-jc-kpi=total]')),'$26,285.40');
   assert.match(await text(page.locator('.svp-jc-status')),/^Guardado · \d+\.\d s$/);
   checks.push('Clic, escribir y Enter: guarda sin diálogos, baja a la siguiente fila, marca ✓ y actualiza saldo, total y «Cambio por capturas»');

   stage='desktop_tab_esc';
   await page.keyboard.type('250');await page.keyboard.press('Tab');
   await cell(page,'p2','2026-11-30').locator('input').waitFor();
   await page.keyboard.type('999');await page.keyboard.press('Escape');
   await page.waitForFunction(()=>!document.querySelector('.jc-cell input'));
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.cell),'p2|2026-11-30');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p2|2026-11-15"]').className));
   assert.equal(await text(cell(page,'p2','2026-11-15')),'250✓');
   assert.equal(await text(cell(page,'p2','2026-11-30')),'300');
   c=await calls(page,'save_admin_savings_jc_cell');assert.equal(c.length,2);assert.equal(c[1].args.p_amount,250);assert.equal(c[1].args.p_date,'2026-11-15');
   checks.push('Tab guarda y avanza a la derecha; Esc cancela sin guardar y deja el foco en la celda');

   stage='desktop_invalid';
   await cell(page,'p1','2026-11-30').click();await page.keyboard.type('abc');await page.keyboard.press('Enter');
   await page.waitForFunction(()=>/is-error/.test(document.querySelector('[data-cell="p1|2026-11-30"]').className));
   assert.match(await text(page.locator('.svp-jc-status')),/Folio 4944 · 30-11: importe no válido/);
   assert.equal((await calls(page,'save_admin_savings_jc_cell')).length,2);await page.keyboard.press('Escape');
   for(const typed of ['-5','1.234']){await cell(page,'p1','2026-11-30').click();await page.keyboard.type(typed);await page.keyboard.press('Enter');await page.keyboard.press('Escape');}
   assert.equal((await calls(page,'save_admin_savings_jc_cell')).length,2);stage='desktop_invalid_money';
   await cell(page,'p1','2026-11-30').click();await page.keyboard.type('$1,200.50');await page.keyboard.press('Enter');await page.keyboard.press('Escape');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p1|2026-11-30"]').className));
   assert.equal(await text(cell(page,'p1','2026-11-30')),'1,200.5✓');
   assert.equal((await calls(page,'save_admin_savings_jc_cell')).at(-1).args.p_amount,1200.5);
   stage='desktop_invalid_server';await page.evaluate(()=>{qaServer.fail='SAVINGS_JC_EDIT_DENIED';});
   await cell(page,'p1','inicial').click();await page.keyboard.type('24000');await page.keyboard.press('Enter');await page.keyboard.press('Escape');
   await page.waitForFunction(()=>/is-error/.test(document.querySelector('[data-cell="p1|inicial"]').className));
   assert.equal(await cell(page,'p1','inicial').getAttribute('title'),'Sin permiso para editar.');assert.match(await text(page.getByRole('alert')),/Saldo inicial: Sin permiso para editar\./);
   assert.equal(await cell(page,'p1','inicial').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(252, 232, 237)');
   stage='desktop_invalid_retry';await cell(page,'p1','inicial').click();await page.keyboard.type('24000');await page.keyboard.press('Enter');await page.keyboard.press('Escape');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p1|inicial"]').className));
   assert.equal(await text(cell(page,'p1','inicial')),'$24,000.00✓');
   assert.equal((await calls(page,'save_admin_savings_jc_opening')).at(-1).args.p_amount,24000);
   checks.push('Datos inválidos (texto, negativos, más de 2 decimales) se marcan en rojo sin llamar al servidor; «$1,200.50» se acepta; un rechazo del servidor deja la celda en rojo con mensaje corto y se puede reintentar; «Saldo inicial» editable');

   stage='desktop_withdrawals';
   await page.locator('tr[data-pid=p2] td.jc-ret').click();
   const panelW=page.locator('[data-jc-withdrawals=p2]');await panelW.waitFor();
   assert.equal(await text(page.locator('tr[data-pid=p2] td.jc-ret')),'−$2,500.0021');
   // H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001: overdue loan is only a warning.
   await panelW.locator('[data-jc-loan=overdue]').waitFor();
   assert.equal(await text(panelW.locator('[data-jc-loan=overdue]')),'Tiene un préstamo con saldo atrasado (préstamo P-77 · FONDO A). Puedes registrar el retiro de todos modos.');
   assert.deepEqual((await calls(page,'edge:savings-jc-loans')).at(-1).args,{participant_id:'p2'});
   assert.deepEqual(await panelW.locator('.svp-jc-wrow.is-head span').allTextContents(),['Fecha','Importe','Tipo','¿Seguirá ahorrando?','Estado / dónde se descuenta']);
   const pending=panelW.locator('[data-withdrawal="APP:33333333-3333-4333-8333-333333333333"]');
   assert.match(await text(pending),/Aprobado, sin entregar.*No se descuenta \(sin entregar\)/);
   assert.equal(await pending.locator('input[type=date]').inputValue(),'2026-12-07','an undelivered request proposes today');
   assert.equal(await pending.getByRole('button',{name:'Marcar entregado'}).count(),1);
   const before=(await calls(page,'save_admin_savings_jc_withdrawal')).length;
   await pending.locator('input[inputmode]').click();await panelW.locator('h3').click();
   await page.waitForTimeout(250);assert.equal((await calls(page,'save_admin_savings_jc_withdrawal')).length,before,'leaving an undelivered row never delivers it');
   const imp=panelW.locator('[data-withdrawal="IMPORT:11111111-1111-4111-8111-111111111111"]');
   assert.equal(await text(imp.locator('[data-jc-continua]')),'Sí','Parcial keeps saving');
   await imp.locator('input[inputmode]').fill('1800');await imp.locator('input[inputmode]').press('Enter');
   await page.waitForFunction(()=>document.querySelector('tr[data-pid=p2] td.jc-ret').textContent.startsWith('−$2,800.00'));
   let wc=await calls(page,'save_admin_savings_jc_withdrawal');
   assert.deepEqual({...wc[0].args,p_client_action_id:'x'},{p_participant_id:'p2',p_ref:'IMPORT:11111111-1111-4111-8111-111111111111',p_date:'2026-08-18',p_amount:1800,p_category:'Parcial',p_continue_saving:true,p_reason:null,p_client_action_id:'x'});
   const app=panelW.locator('[data-withdrawal="APP:22222222-2222-4222-8222-222222222222"]');
   await app.locator('select').first().selectOption('Extraordinario');
   await app.locator('input.jc-reason').waitFor();await page.waitForTimeout(250);
   assert.equal((await calls(page,'save_admin_savings_jc_withdrawal')).length,1,'Extraordinario waits for its reason');
   await app.locator('input.jc-reason').press('Enter');assert.match(await text(app),/Escribe el motivo del retiro extraordinario\./);
   await app.locator('input.jc-reason').fill('Gastos médicos');await app.locator('input.jc-reason').press('Enter');
   await page.waitForFunction(()=>qaServer.calls.filter(c=>c.name==='save_admin_savings_jc_withdrawal').length===2);
   const ex=(await calls(page,'save_admin_savings_jc_withdrawal'))[1].args;
   assert.deepEqual([ex.p_category,ex.p_reason,ex.p_continue_saving],['Extraordinario','Gastos médicos',true]);
   await app.locator('input[inputmode]').fill('0');await app.locator('input[inputmode]').press('Enter');
   await app.waitFor({state:'detached'});
   await page.waitForFunction(()=>document.querySelector('tr[data-pid=p2] td.jc-ret').textContent==='−$1,800.0011');
   const fresh=panelW.locator('[data-withdrawal=new]');
   await fresh.locator('input[type=date]').fill('2026-11-20');await fresh.locator('input[inputmode]').fill('700');await fresh.locator('input[inputmode]').press('Enter');
   await page.waitForFunction(()=>document.querySelector('tr[data-pid=p2] td.jc-ret').textContent==='−$2,500.0021');
   wc=await calls(page,'save_admin_savings_jc_withdrawal');
   assert.deepEqual({...wc.at(-1).args,p_client_action_id:'x'},{p_participant_id:'p2',p_ref:null,p_date:'2026-11-20',p_amount:700,p_category:'Parcial',p_continue_saving:true,p_reason:null,p_client_action_id:'x'});
   assert.equal(await panelW.locator('[data-withdrawal^="ADMIN:"]').count(),1);assert.equal(await fresh.locator('input[inputmode]').inputValue(),'');
   await fresh.locator('input[inputmode]').fill('50');await fresh.locator('input[inputmode]').press('Enter');
   assert.match(await text(fresh),/Escribe la fecha y el importe\./);
   await fresh.locator('input[type=date]').fill('2027-01-10');await fresh.locator('input[inputmode]').press('Enter');assert.match(await text(fresh),/Fecha no válida\./);
   assert.equal((await calls(page,'save_admin_savings_jc_withdrawal')).length,wc.length);
   await fresh.locator('input[inputmode]').press('Escape');
   assert.equal(await panelW.evaluate(d=>d.open&&d.matches(':modal')),true,'Esc inside a row only undoes that row');
   assert.equal(await fresh.locator('input[inputmode]').inputValue(),'');
   checks.push('Retiros en línea: importe y tipo se guardan con Enter; Extraordinario pide motivo; $0 quita el duplicado; fila vacía al final agrega uno nuevo; fechas futuras rechazadas');

   stage='desktop_withdrawals_complete';
   // «Completo» proposes the whole balance and needs «¿Seguirá ahorrando?»; «No» ends the saving from tomorrow.
   const saldo2=await page.evaluate(()=>qaServer.saldo('p2'));
   await fresh.locator('input[type=date]').fill('2026-12-06');await fresh.locator('select').first().selectOption('Completo');
   assert.equal(await fresh.locator('input[inputmode]').inputValue(),saldo2.toFixed(2));
   await fresh.locator('input[inputmode]').press('Enter');assert.match(await text(fresh),/Elige si seguirá ahorrando\./);
   assert.equal((await calls(page,'save_admin_savings_jc_withdrawal')).length,wc.length,'Completo without the answer is not sent');
   await fresh.locator('select[aria-label="¿Seguirá ahorrando?"]').selectOption('NO');
   assert.match(await text(fresh),/Al guardar, deja de ahorrar a partir de mañana/);
   await fresh.locator('input[inputmode]').press('Enter');
   await page.waitForFunction(n=>qaServer.calls.filter(c=>c.name==='save_admin_savings_jc_withdrawal').length===n,wc.length+1);
   wc=await calls(page,'save_admin_savings_jc_withdrawal');
   assert.deepEqual({...wc.at(-1).args,p_client_action_id:'x'},{p_participant_id:'p2',p_ref:null,p_date:'2026-12-06',p_amount:saldo2,p_category:'Completo',p_continue_saving:false,p_reason:null,p_client_action_id:'x'});
   const closed=panelW.locator('[data-withdrawal^="ADMIN:"]').filter({has:page.locator('[data-jc-baja]')});await closed.waitFor();
   assert.equal(await text(closed.locator('[data-jc-baja]')),'Baja del ahorro desde 08-12-2026');
   // A later correction never reactivates: the window says so and keeps the baja.
   await closed.locator('select[aria-label="¿Seguirá ahorrando?"]').selectOption('SI');
   await page.waitForFunction(n=>qaServer.calls.filter(c=>c.name==='save_admin_savings_jc_withdrawal').length===n,wc.length+1);
   assert.equal((await calls(page,'save_admin_savings_jc_withdrawal')).at(-1).args.p_continue_saving,true);
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-jc-withdrawals=p2] .jc-whint')].some(e=>/no la reactiva/.test(e.textContent)));
   assert.equal(await closed.locator('[data-jc-baja]').count(),1);
   checks.push('«Completo» propone todo el saldo y exige «¿Seguirá ahorrando?»; con «No» avisa y muestra «Baja del ahorro desde …»; corregir después no la reactiva y lo avisa');

   stage='desktop_withdrawals_deliver';
   wc=await calls(page,'save_admin_savings_jc_withdrawal');
   assert.match(await text(pending),/El importe es mayor que el saldo/);
   await pending.getByRole('button',{name:'Marcar entregado'}).click();
   await page.waitForFunction(n=>qaServer.calls.filter(c=>c.name==='save_admin_savings_jc_withdrawal').length===n,wc.length+1);
   assert.deepEqual({...(await calls(page,'save_admin_savings_jc_withdrawal')).at(-1).args,p_client_action_id:'x'},
    {p_participant_id:'p2',p_ref:'APP:33333333-3333-4333-8333-333333333333',p_date:'2026-12-07',p_amount:5900,p_category:'Parcial',p_continue_saving:true,p_reason:null,p_client_action_id:'x'});
   await pending.getByRole('button',{name:'Marcar entregado'}).waitFor({state:'detached'});
   assert.match(await text(pending),/Completado.*Columna Retiros/);
   await panelW.locator('[data-jc-negative]').waitFor();assert.match(await text(panelW.locator('[data-jc-negative]')),/^El saldo de esta persona es negativo: −\$5,900\.00\.$/);
   assert.deepEqual(await badges('p2'),['COLUMN:4']);
   checks.push('Una solicitud aprobada en la app se entrega con «Marcar entregado» (fecha de hoy propuesta y editable); salir de su fila nunca la entrega; pasa a la columna Retiros');
   checks.push('Avisos sin bloquear: préstamo con saldo atrasado, importe mayor que el saldo y saldo negativo');
   await page.screenshot({path:path.join(out,'withdrawals-1440.png'),fullPage:false});
   await panelW.getByRole('button',{name:'Cerrar'}).click();await panelW.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('tr[data-pid=p2] td.jc-ret')),true);
   await page.locator('tr[data-pid=p4] td.jc-ret').click();const panel4=page.locator('[data-jc-withdrawals=p4]');await panel4.waitFor();
   await panel4.locator('[data-jc-loan=unavailable]').waitFor();
   assert.equal(await text(panel4.locator('[data-jc-loan=unavailable]')),'No se pudo revisar en este momento si tiene préstamos atrasados.');
   assert.equal(await panel4.locator('[data-withdrawal="IMPORT:44444444-4444-4444-8444-444444444444"] input').count()>0,true,'the warning never blocks editing');
   await page.keyboard.press('Escape');await panel4.waitFor({state:'detached'});
   checks.push('Dentro de la ventana flotante, Esc en una fila solo deshace esa fila; «Cerrar» la cierra y regresa a la celda de Retiros');

   stage='desktop_reviewed_filters';
   await page.getByRole('checkbox',{name:'Revisado: ACOSTA CAMPOS LEONEL'}).check();
   await page.waitForFunction(()=>qaServer.calls.some(c=>c.name==='save_admin_savings_jc_reviewed'));
   assert.deepEqual({...(await calls(page,'save_admin_savings_jc_reviewed'))[0].args,p_client_action_id:'x'},{p_participant_id:'p1',p_reviewed:true,p_client_action_id:'x'});
   assert.equal(await text(page.locator('[data-jc-kpi=reviewed]')),'2 de 4');
   await page.getByRole('textbox',{name:'Buscar por folio o nombre'}).fill('zamora');
   assert.deepEqual(await page.locator('tbody tr[data-pid]').evaluateAll(r=>r.map(x=>x.dataset.pid)),['p4']);assert.match(await cells(page.locator('tfoot')),/Totales 1 persona\(s\)/);
   await page.getByRole('textbox',{name:'Buscar por folio o nombre'}).fill('');await page.getByRole('combobox',{name:'Proceso'}).selectOption('JUB');
   assert.deepEqual(await page.locator('tbody tr[data-pid]').evaluateAll(r=>r.map(x=>x.dataset.pid)),['p3']);
   assert.match(await cells(page.locator('tfoot')),/\$1,450\.00 \$1,000\.00 500 0 0 0 \$0\.00 −\$50\.00 1$/);
   await page.getByRole('combobox',{name:'Proceso'}).selectOption('all');
   checks.push('Revisado por persona («X de N revisados»); búsqueda por folio o nombre, filtro por proceso y fila de Totales de lo visible');

   stage='desktop_download';
   const download=page.waitForEvent('download');await page.locator('[data-savings-jc-report]').click();
   await page.waitForFunction(()=>document.querySelector('[data-savings-jc-report]').textContent==='Generando…');
   const file=await download;assert.match(file.suggestedFilename(),/^Reporte_JC_Ahorro_\d{4}-\d{2}-\d{2}\.xlsx$/);
   await page.waitForFunction(()=>document.querySelector('[data-savings-jc-report]').textContent==='Descargar Excel');
   assert.equal((await calls(page,'edge:savings-jc-report')).length,1);
   checks.push('«Descargar Excel» dentro de la pestaña descarga el Excel actual del servidor');

   stage='desktop_program';
   await page.getByRole('tab',{name:'Programa',exact:true}).click();await page.getByText('Accesos al programa',{exact:true}).waitFor();
   for(const hidden of ['Auditoría y solicitudes anteriores','Certificación y publicación','Consultar evidencia original'])assert.equal(await page.getByText(hidden,{exact:true}).count(),0,hidden);
   await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();await page.locator('tbody tr[data-pid]').first().waitFor();
   checks.push('Programa ya no muestra antecedentes, certificación ni evidencia original; «Accesos al programa» se conserva');
   await page.screenshot({path:path.join(out,'grid-1440.png'),fullPage:false});

   stage='readonly';
   await page.evaluate(()=>{qaServer.canEdit=false;});await page.getByRole('button',{name:'Actualizar'}).click();
   await page.waitForFunction(()=>!document.querySelector('.jc-cell.is-editable'));
   await cell(page,'p1','2026-11-15').click();assert.equal(await page.locator('.jc-cell input').count(),0);
   assert.equal(await page.getByRole('checkbox',{name:'Revisado: ACOSTA CAMPOS LEONEL'}).isDisabled(),true);
   await page.locator('tr[data-pid=p2] td.jc-ret').click();await page.locator('[data-jc-withdrawals=p2]').waitFor();
   assert.equal(await page.locator('[data-jc-withdrawals=p2] input,[data-jc-withdrawals=p2] select').count(),0);
   checks.push('Con solo «savings.reports» se consulta todo, sin celdas editables, sin Revisado y retiros de solo lectura');
   assert.equal((await calls(page,'edge:savings-jc-loans')).filter(c=>c.args.participant_id==='p2').length>=1,true);
   report.unexpectedCalls.push(...await page.evaluate(()=>qaServer.unexpected.filter(n=>!/^get_admin_savings_(reconciliation|access)/.test(n))));
   report.viewports[1440]={status:'PASS',checks};
  }finally{await context.close();}
 }

 // ------------------------------------------------------------------ phone: layout only
 stage='phone';{
  const {context,page}=await mount(390);
  try{
   await openGrid(page);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no page overflow');
   assert(await page.locator('.svp-jc-scroll').evaluate(e=>e.scrollWidth>e.clientWidth),'grid scrolls inside its box');
   await cell(page,'p1','2026-11-15').click();await page.keyboard.type('320');await page.keyboard.press('Enter');
   await page.waitForFunction(()=>/is-ok/.test(document.querySelector('[data-cell="p1|2026-11-15"]').className));await page.keyboard.press('Escape');
   await page.screenshot({path:path.join(out,'grid-390.png'),fullPage:false});
   await page.locator('tr[data-pid=p2] td.jc-ret').click();
   const panelP=page.locator('[data-jc-withdrawals=p2]');await panelP.waitFor();
   const floatP=await panelP.evaluate(d=>{const r=d.getBoundingClientRect();return {modal:d.matches(':modal'),left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:d.scrollWidth>d.clientWidth+1};});
   assert(floatP.modal&&floatP.left>=0&&floatP.right<=390&&floatP.top>=0&&floatP.bottom<=900&&!floatP.overflow,JSON.stringify(floatP));
   await page.screenshot({path:path.join(out,'withdrawals-390.png'),fullPage:false});
   await panelP.getByRole('button',{name:'Cerrar'}).click();await panelP.waitFor({state:'detached'});
   report.viewports[390]={status:'PASS',checks:['En teléfono la cuadrícula se desplaza dentro de su recuadro sin desbordar la página; la captura funciona igual','En teléfono la ventana flotante de Retiros cabe en la pantalla, sin desbordes']};
  }finally{await context.close();}
 }
 assert.deepEqual(report.browserErrors,[]);assert.deepEqual(report.networkAttempts,[]);assert.deepEqual(report.unexpectedCalls,[]);report.status='PASS';
 }catch(error){report.failure={stage,message:error.message.split('Call log:')[0]};process.exitCode=1;}
 finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({status:report.status,failure:report.failure,viewports:report.viewports,browserErrors:report.browserErrors,network:report.networkAttempts.length,unexpected:report.unexpectedCalls},null,1));}}
main();
