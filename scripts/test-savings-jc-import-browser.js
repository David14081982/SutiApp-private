'use strict';
// H-SAVINGS-JC-IMPORT-001: real Savings panel + Reporte JC «Importar» with an isolated synthetic server.
// No network, no real data. The server's own logic is proven on the private replica (test-savings-jc-import-replica.js).
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto'),os=require('os');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-import');
const files=['app/icons.jsx','app/savings-panel-reference.jsx','app/savings-panel-repository.js','app/savings-withdrawal-history-repository.js','app/savings-certification-admin.jsx','app/savings-runtime-admin.jsx','app/savings-bulk-admin.jsx','app/savings-access-admin.jsx','app/savings-individual-withdrawal-repository.js','app/savings-individual-withdrawal.jsx','app/savings-rh-repository.js','app/savings-rh-report.jsx','app/savings-jc-repository.js','app/savings-jc-import.js','app/savings-jc-grid.jsx','app/document-generation-design.js','app/document-generation-repository.js','app/screens-admin-document-generation.jsx','app/savings-panel-admin.jsx'];
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const report={status:'FAIL',data:'SYNTHETIC_ONLY',network:'BLOCKED',sourceHashes:Object.fromEntries(files.map(f=>[f,sha(read(f))])),checks:[],viewports:{},browserErrors:[],networkAttempts:[],unexpectedCalls:[]};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let browser,stage='setup';

async function mount(width,canEdit=true){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>report.browserErrors.push(e.message));
 await context.route('**/*',route=>{if(!/^https?:/.test(route.request().url()))return route.continue();report.networkAttempts.push(route.request().resourceType());return route.abort();});
 await page.setContent('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}::-webkit-scrollbar{width:0;height:0}html,body,#root{width:100%;min-height:100%}</style></head><body><div id="root"></div></body></html>');
 // ExcelJS is preloaded: the page has no base URL for the lazy loader and the network is blocked.
 for(const f of ['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js','app/vendor/exceljs-4.4.0/exceljs.min.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(canEdit=>{
  const clone=x=>structuredClone(x),round=x=>Math.round(x*100)/100;
  const S=window.qaServer={canEdit,effect:0,today:'2026-12-07',calls:[],unexpected:[],batches:[],keys:new Set(),applied:0,
   directory:{'5555':'PEREZ LOPEZ ANA'},timeoutAbove:0,down:false,dropAfterCommit:false,refuse:{}};
  const dates=['2026-11-05','2026-11-15','2026-11-30','2026-12-05'];
  const rules={'2026-11-05':{PROCESS_1:false,PROCESS_3:false,JUB:true},'2026-11-15':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-11-30':{PROCESS_1:true,PROCESS_3:true,JUB:false},'2026-12-05':{PROCESS_1:false,PROCESS_3:false,JUB:true}};
  const people=[
   {pid:'p1',folio:'4944',nombre:'ACOSTA CAMPOS LEONEL',proceso:'1',categoria:'BASE',inicial:23819.64,celdas:{'2026-11-15':300,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p2',folio:'5465',nombre:'AGUILAR GOMEZ KAREN',proceso:'3',categoria:'EVENTUALES',inicial:2465.76,celdas:{'2026-11-15':200,'2026-11-30':300},ajustes:0,reviewed:false},
   {pid:'p3',folio:'7001',nombre:'BELTRAN RUIZ JUAN',proceso:'JUB',categoria:'JUBILADOS_PENSIONADOS',inicial:1000,celdas:{'2026-11-05':500},ajustes:-50,reviewed:false},
   // A negative «Saldo inicial» as in production (5 people): unchanged it is not an error; another negative value is.
   {pid:'p5',folio:'7002',nombre:'CASTRO NIEVES ROSA',proceso:'3',categoria:'EVENTUALES',inicial:-250.4,celdas:{},ajustes:0,reviewed:false},
   {pid:'p4',folio:'0123',nombre:'ZAMORA LEON ANA',proceso:'1',categoria:'SUPLENTES_FIJOS',inicial:100,celdas:{},ajustes:0,reviewed:false}];
  for(let i=0;i<40;i++)people.push({pid:'q'+i,folio:String(8000+i),nombre:'PERSONA DE PRUEBA '+String(i).padStart(2,'0'),proceso:'1',categoria:'BASE',inicial:500,celdas:{},ajustes:0,reviewed:false});
  const find=pid=>people.find(p=>p.pid===pid);
  const row=p=>({...clone(p),retiros:0,saldo:round(p.inicial+Object.values(p.celdas).reduce((a,b)=>a+b,0)+p.ajustes)});
  const bad=(code,extra)=>{throw Object.assign(Error(code),extra||{});};
  const PROC={'1':'PROCESS_1','3':'PROCESS_3',JUB:'JUB'};
  function handle(name,a){
   if(name==='get_admin_savings_workspace_summary')return {today:'2026-12-07',publication_mode:'PUBLISHED',kpis:{total:0,activos:44,padron:44,afiliados:44,current_summary:true,as_of:'2026-12-07',prox:'2026-12-15',porRecibir:0,altas:0,bajas:0,cobranza:{fecha:'2026-11-30',esperado:0,recibido:0}}};
   if(name==='get_admin_savings_jc_grid')return {today:S.today,start_on:'2026-07-05',generated_at:new Date().toISOString(),dates,people:people.map(row),withdrawals:[],can_edit:S.canEdit,date_rules:rules,capture_effect:round(S.effect)};
   if(name==='lookup_admin_savings_jc_folios'){if(!S.canEdit)bad('SAVINGS_JC_EDIT_DENIED');
    return a.p_folios.map(f=>({folio:f,estado:S.directory[f]?'NOT_ENROLLED':'NOT_FOUND',nombre:S.directory[f]||null}));}
   if(name==='apply_admin_savings_jc_import'){
    if(!S.canEdit)bad('SAVINGS_JC_EDIT_DENIED');
    const list=a.p_changes;S.batches.push(clone(list));
    if(S.down)bad('TypeError: Failed to fetch');
    if(S.timeoutAbove&&list.length>S.timeoutAbove)bad('canceling statement due to statement timeout',{code:'57014'});
    const results=list.map((c,i)=>{
     if(!/^[0-9a-f-]{36}$/.test(c.key))return {i,status:'ERROR',code:'SAVINGS_JC_IMPORT_INVALID'};
     if(S.keys.has(c.key))return {i,status:'APPLIED',code:null};
     const p=find(c.pid);if(!p)return {i,status:'ERROR',code:'SAVINGS_JC_PARTICIPANT_INVALID'};
     if(S.refuse[c.pid])return {i,status:'ERROR',code:S.refuse[c.pid]};
     const cur=c.col==='inicial'?p.inicial:(p.celdas[c.col]||0);
     if(round(cur)===c.amount)return {i,status:'UNCHANGED',code:null};
     if(c.col!=='inicial'&&PROC[p.proceso]&&rules[c.col][PROC[p.proceso]]!==true&&!cur)return {i,status:'ERROR',code:'SAVINGS_JC_IMPORT_PROCESS_DATE'};
     S.effect+=c.amount-cur;if(c.col==='inicial')p.inicial=c.amount;else if(c.amount)p.celdas[c.col]=c.amount;else delete p.celdas[c.col];
     S.keys.add(c.key);S.applied++;return {i,status:'APPLIED',code:null};
    });
    // The batch was saved but its answer never arrived.
    if(S.dropAfterCommit){S.dropAfterCommit=false;bad('TypeError: Failed to fetch');}
    return {results,capture_effect:round(S.effect)};
   }
   S.unexpected.push(name);bad(/^get_/.test(name)?'QA_NOT_MOCKED':'UNEXPECTED_RPC_'+name);
  }
  window.qaPeople=()=>clone(people);
  window.AffiliateAuth={getState:()=>({session:{user:{id:'qa-actor'}},affiliate:{id:'qa-affiliate'}}),subscribe:()=>()=>{}};
  window.AdminRepository={getState:()=>({assignment:'qa-admin'}),subscribe:()=>()=>{}};
  window.SutiSupabase={getClient:()=>({rpc:(name,args={})=>{return {abortSignal(){return this;},then(resolve,reject){
    S.calls.push({name,args:clone(args)});
    return new Promise(done=>setTimeout(done,20)).then(()=>{let data,error;try{data=handle(name,args);}catch(e){error={message:e.message,code:e.code||''};}return error?{error}:{data:clone(data)};}).then(resolve,reject);}};},
   functions:{invoke:async name=>{S.unexpected.push('edge:'+name);return {error:{message:'UNEXPECTED_EDGE'}};}}})};
  window.qaRoot=ReactDOM.createRoot(document.getElementById('root'));
  window.qaMount=()=>qaRoot.render(React.createElement(window.SavingsPanelAdmin,{key:'qa',app:{admin:{has:()=>false}},onBack:()=>{}}));
 },canEdit);
 for(const f of files)await page.addScriptTag({content:f.endsWith('.jsx')?Babel.transform(read(f),{presets:['react'],sourceType:'script'}).code:read(f)});
 await page.evaluate(()=>qaMount());await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();
 await page.locator('[data-savings-jc-grid] table tbody tr[data-pid]').first().waitFor();
 return {context,page};
}
const calls=(page,name)=>page.evaluate(n=>qaServer.calls.filter(c=>c.name===n),name);
const text=async loc=>(await loc.textContent()).replace(/\s+/g,' ').trim();
const rowsOf=loc=>loc.locator('tbody tr').evaluateAll(r=>r.map(x=>[...x.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim())));
async function upload(page,buffer,name='Reporte JC corregido.xlsx'){
 await page.locator('[data-jc-import-file]').setInputFiles({name,mimeType:XLSX,buffer:Buffer.from(buffer)});
 await page.waitForFunction(()=>{const s=document.querySelector('[data-jc-import]');return s&&s.dataset.jcImport!=='reading';});
 return page.locator('[data-jc-import]');
}
async function downloadTemplate(page){
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-jc-template]').click()]);
 const file=path.join(os.tmpdir(),'jc-template-'+process.pid+'.xlsx');await download.saveAs(file);
 const buffer=fs.readFileSync(file);fs.unlinkSync(file);return {name:download.suggestedFilename(),buffer};
}
async function book(buffer){const wb=new ExcelJS.Workbook();await wb.xlsx.load(buffer);return wb;}
const valuesOf=ws=>{const n=ws.getRow(1).cellCount,rows=[];ws.eachRow({includeEmpty:false},r=>{const v=[];for(let c=1;c<=n;c++){const x=r.getCell(c).value;v.push(x==null?null:x);}rows.push(v);});return rows;};
const applyAndWait=async page=>{await page.getByRole('button',{name:'Aplicar',exact:true}).click();
 await page.waitForFunction(()=>['done','interrupted'].includes(document.querySelector('[data-jc-import]')?.dataset.jcImport),null,{timeout:30000});};

async function main(){try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});

 stage='desktop';{
  const {context,page}=await mount(1440),checks=[];
  try{
   // ---------------------------------------------------------- template
   stage='template';
   assert.equal(await page.locator('[data-jc-template]').textContent(),'Descargar plantilla');assert.equal(await page.locator('[data-jc-import-open]').textContent(),'Importar');
   const tpl=await downloadTemplate(page);
   assert.equal(tpl.name,'Plantilla_Reporte_JC_2026-12-07.xlsx');
   const twb=await book(tpl.buffer),tws=twb.getWorksheet('Ahorro');
   assert.deepEqual(twb.worksheets.map(w=>w.name),['Ahorro']);
   const tv=valuesOf(tws);
   assert.deepEqual(tv[0],['Folio','Saldo inicial (julio 2026)','05-11-2026','15-11-2026','30-11-2026','05-12-2026']);
   assert.equal(tv.length,46);
   assert.deepEqual(tv[1],['0123',100,null,0,0,null]);
   assert.equal(tws.getCell('A2').numFmt,'@');
   assert.deepEqual(tv[2],['4944',23819.64,null,300,300,null]);
   assert.deepEqual(tv[3],['5465',2465.76,null,200,300,null]);
   assert.deepEqual(tv[4],['7001',1000,500,null,null,0]);
   assert.deepEqual(tv[5],['7002',-250.4,null,0,0,null]);
   assert.equal(tws.getCell('C2').fill.fgColor.argb,'FFE3E7EE');assert.notEqual(tws.getCell('D2').fill?.fgColor?.argb,'FFE3E7EE');
   assert.equal((await calls(page,'apply_admin_savings_jc_import')).length,0);
   checks.push('«Descargar plantilla» genera Folio + «Saldo inicial (julio 2026)» + fechas desde el reporte, sin nombre; folios como texto (conserva el 0 inicial); fechas que no le tocan al proceso vacías y en gris');

   // ---------------------------------------------------------- unchanged template
   stage='unchanged';
   let panel=await upload(page,tpl.buffer,tpl.name);
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'0');assert.equal(await text(panel.locator('[data-jc-import-kpi=people]')),'0');
   assert.equal(await text(panel.locator('[data-jc-import-kpi=delta]')),'$0.00');
   assert.equal(await panel.locator('[data-jc-import-none]').count(),1);
   assert.equal(await page.getByRole('button',{name:'Aplicar',exact:true}).isDisabled(),true);
   assert.equal(await panel.locator('[data-jc-import-rejected]').count(),0);
   await page.getByRole('button',{name:'Cancelar',exact:true}).click();await panel.waitFor({state:'detached'});
   assert.equal((await calls(page,'apply_admin_savings_jc_import')).length,0);
   checks.push('Subir la plantilla sin cambios (incluye un saldo inicial negativo, como los 5 de producción): «0» montos, «0» personas, $0.00, «No hay cambios» y nada en «no se importa»; «Aplicar» deshabilitado; Cancelar no escribe nada');

   // ---------------------------------------------------------- corrected file (every rule)
   stage='corrected';
   const wb=await book(tpl.buffer),ws=wb.getWorksheet('Ahorro');
   wb.addWorksheet('Notas').getCell('A1').value='Hoja sin folio';
   const head=ws.getRow(1),extra=['Nombre agremiado','Columna X','15-06-2026','15-12-2026','06-11-2026'];
   extra.forEach((t,i)=>{head.getCell(7+i).value=t;});
   const byFolio=f=>{let r=null;ws.eachRow((row,n)=>{if(n>1&&String(row.getCell(1).value)===f)r=row;});return r;};
   byFolio('4944').getCell(4).value=450;byFolio('4944').getCell(2).value=24000;byFolio('4944').getCell(7).value='NOMBRE EQUIVOCADO';
   byFolio('4944').getCell(9).value=999;byFolio('4944').getCell(10).value=999;byFolio('4944').getCell(11).value=999;byFolio('4944').getCell(8).value='x';
   byFolio('5465').getCell(5).value='$1,200.50';byFolio('5465').getCell(3).value=50;
   byFolio('7001').getCell(3).value=500;
   byFolio('7002').getCell(2).value=-260;
   const z=byFolio('0123');z.getCell(1).value=123;z.getCell(2).value=150;
   byFolio('8000').getCell(4).value='abc';byFolio('8000').getCell(5).value=-5;byFolio('8000').getCell(2).value=1.234;
   const last=ws.rowCount;
   ws.getRow(last+1).values=['5555',10];ws.getRow(last+2).values=['6666',10];ws.getRow(last+3).values=['8001',700];
   ws.getRow(last+4).values=[null,77];
   const total=ws.getRow(last+5);total.getCell(7).value='TOTAL';total.getCell(2).value=99999;
   const corrected=await wb.xlsx.writeBuffer();
   panel=await upload(page,corrected);
   assert.match(await text(panel.locator('header')),/^Importar · Reporte JC corregido\.xlsx ?Hoja «Ahorro» · 49 renglón\(es\) con datos$/);
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'4');assert.equal(await text(panel.locator('[data-jc-import-kpi=people]')),'3');
   assert.equal(await text(panel.locator('[data-jc-import-kpi=delta]')),'+$1,280.86');
   const changes=await rowsOf(panel.locator('[data-jc-import-changes]'));
   assert.deepEqual(changes,[
    ['0123','ZAMORA LEON ANA','1','SUPLENTES_FIJOS','Saldo inicial: $100.00 → $150.00','$100.00 → $150.00'],
    ['4944','ACOSTA CAMPOS LEONEL','1','BASE','Saldo inicial: $23,819.64 → $24,000.0015-11-2026: 300 → 450','$24,419.64 → $24,750.00'],
    ['5465','AGUILAR GOMEZ KAREN','3','EVENTUALES','30-11-2026: 300 → 1,200.5','$2,965.76 → $3,866.26']]);
   const rejected=await rowsOf(panel.locator('[data-jc-import-rejected]'));
   const reasons=rejected.map(r=>r.slice(1).join(' | '));
   for(const expected of ['— | — | Nombre agremiado | Se toma del sistema','— | — | Columna X | Columna desconocida','— | — | 15-06-2026 | Anterior al 05-07-2026: ya está dentro del saldo inicial',
    '— | — | 15-12-2026 | Fecha futura','— | — | 06-11-2026 | No es una fecha de descuento del reporte',
    '5465 | AGUILAR GOMEZ KAREN | 05-11-2026 | Fecha que no le corresponde a su proceso (Proceso 3)',
    '8000 | PERSONA DE PRUEBA 00 | Saldo inicial (julio 2026) | Más de 2 decimales','8000 | PERSONA DE PRUEBA 00 | 15-11-2026 | Texto en lugar de importe','8000 | PERSONA DE PRUEBA 00 | 30-11-2026 | Importe negativo','7002 | CASTRO NIEVES ROSA | Saldo inicial (julio 2026) | Importe negativo',
    '5555 | PEREZ LOPEZ ANA | Folio | Está en Afiliados pero no está inscrito en el ahorro','6666 | — | Folio | El folio no existe','— | — | Folio | Renglón sin folio'])
    assert(reasons.includes(expected),'missing: '+expected+'\n'+reasons.join('\n'));
   assert.equal(reasons.filter(r=>/^8001 \| PERSONA DE PRUEBA 01 \| Folio \| Folio repetido en el archivo \(renglones \d+, \d+\)$/.test(r)).length,2);
   assert(!reasons.some(r=>/TOTAL|99999/.test(r)),'TOTAL row ignored');
   assert(!(await text(panel)).includes('NOMBRE EQUIVOCADO'),'name always from the system');
   assert.deepEqual((await calls(page,'lookup_admin_savings_jc_folios')).map(c=>c.args.p_folios.sort()),[['5555','6666']]);
   assert.equal((await calls(page,'apply_admin_savings_jc_import')).length,0);
   await page.screenshot({path:path.join(out,'import-review-1440.png'),fullPage:false});
   checks.push('Resumen único: montos, personas y diferencia total; por persona Folio, Nombre, Proceso y Tipo del sistema (nunca del archivo), qué cambia y saldo hoy → nuevo; folio sin el 0 inicial se reconoce');
   checks.push('No se importa y se lista con su renglón: folio inexistente, inscrito sólo en Afiliados (con su nombre), folio repetido, renglón sin folio, texto, negativo, más de 2 decimales, fecha fuera del proceso, columnas desconocidas, anteriores al 05-07-2026, futuras o que no son fecha de descuento; Nombre/Proceso/Tipo/Saldo se toman del sistema; la fila TOTAL y las hojas sin folio se ignoran');

   // ---------------------------------------------------------- apply
   stage='apply';
   const gridCalls=(await calls(page,'get_admin_savings_jc_grid')).length;
   await applyAndWait(page);
   assert.match(await text(panel.locator('[data-jc-import-done]')),/^Listo: se aplicaron 4 montos de 3 persona\(s\) en \d+\.\d s\.$/);
   const ap=await calls(page,'apply_admin_savings_jc_import');assert.equal(ap.length,1);
   const sent=ap[0].args.p_changes;assert.deepEqual(sent.map(c=>[c.pid,c.col,c.amount]),[['p4','inicial',150],['p1','inicial',24000],['p1','2026-11-15',450],['p2','2026-11-30',1200.5]]);
   assert(sent.every(c=>UUID.test(c.key)));assert.equal(new Set(sent.map(c=>c.key)).size,4);
   assert((await calls(page,'get_admin_savings_jc_grid')).length>gridCalls,'table reloaded after applying');
   assert.equal(await text(page.locator('[data-cell="p1|2026-11-15"]')),'450');assert.equal(await text(page.locator('[data-cell="p1|inicial"]')),'$24,000.00');
   assert.equal(await text(page.locator('[data-jc-kpi=effect]')),'$1,280.86');
   await page.screenshot({path:path.join(out,'import-done-1440.png'),fullPage:false});
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();await panel.waitFor({state:'detached'});
   checks.push('«Aplicar» envía sólo los 4 montos que cambian, cada uno con su clave única; la tabla se recarga con los valores nuevos y «Cambio por capturas» refleja la diferencia');

   // ---------------------------------------------------------- same file again
   stage='again';
   panel=await upload(page,corrected);
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'0');assert.equal(await panel.locator('[data-jc-import-none]').count(),1);
   await page.getByRole('button',{name:'Cancelar',exact:true}).click();await panel.waitFor({state:'detached'});
   assert.equal((await calls(page,'apply_admin_savings_jc_import')).length,1);
   checks.push('Subir otra vez el mismo archivo: 0 cambios, no se duplica nada');

   // ---------------------------------------------------------- 40 people: batches, time limit, lost answer
   stage='batches';
   // A fresh template: the first one still holds the values before the last import (uploading it would revert them).
   const tpl2=await downloadTemplate(page);
   const many=await book(tpl2.buffer),mws=many.getWorksheet('Ahorro');
   mws.eachRow((row,n)=>{if(n>1&&/^80\d\d$/.test(String(row.getCell(1).value)))row.getCell(2).value=600;});
   const manyBuf=await many.xlsx.writeBuffer();
   await page.evaluate(()=>{qaServer.timeoutAbove=10;qaServer.batches=[];});
   panel=await upload(page,manyBuf,'cuarenta.xlsx');
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'40');assert.equal(await text(panel.locator('[data-jc-import-kpi=delta]')),'+$4,000.00');
   // The 3rd accepted batch is saved but its answer is lost: the retry must not apply it twice.
   await page.evaluate(()=>{let n=0;const push=qaServer.batches.push.bind(qaServer.batches);qaServer.batches.push=x=>{if(x.length<=10&&++n===3)qaServer.dropAfterCommit=true;return push(x);};});
   await applyAndWait(page);
   assert.match(await text(panel.locator('[data-jc-import-done]')),/^Listo: se aplicaron 40 montos de 40 persona\(s\)/);
   const batches=await page.evaluate(()=>qaServer.batches);
   assert.deepEqual(batches.map(b=>b.length),[20,10,10,10,10,10]);
   const keyOf=new Map();batches.flat().forEach(c=>{if(keyOf.has(c.pid))assert.equal(keyOf.get(c.pid),c.key,'same key on every retry');keyOf.set(c.pid,c.key);});
   assert.equal(await page.evaluate(()=>qaServer.applied),44);
   assert.equal(await text(page.locator('[data-jc-kpi=effect]')),'$5,280.86');
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   checks.push('40 personas: lotes de 20; al pasar el límite de tiempo el lote se parte (10); si se pierde la respuesta de un lote ya guardado, el reintento usa las mismas claves y no aplica dos veces');

   // ---------------------------------------------------------- interrupted + Reintentar, and a refused amount
   stage='interrupted';
   const third=await book((await downloadTemplate(page)).buffer),tw=third.getWorksheet('Ahorro');
   tw.eachRow((row,n)=>{const f=String(row.getCell(1).value);if(n>1&&/^80[0-2]\d$/.test(f))row.getCell(2).value=650;});
   await page.evaluate(()=>{qaServer.timeoutAbove=0;qaServer.down=true;qaServer.batches=[];qaServer.refuse={q5:'SAVINGS_JC_ENROLLMENT_REQUIRED'};});
   panel=await upload(page,await third.xlsx.writeBuffer(),'interrumpido.xlsx');
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'30');
   await applyAndWait(page);
   assert.equal(await panel.getAttribute('data-jc-import'),'interrupted');
   assert.match(await text(panel.getByRole('alert')),/^Se interrumpió la importación: se procesaron 0 de 30 montos\. Lo aplicado ya quedó guardado\./);
   assert.equal(await page.evaluate(()=>qaServer.batches.length),3);
   await page.evaluate(()=>{qaServer.down=false;});
   await page.getByRole('button',{name:'Reintentar',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('[data-jc-import]')?.dataset.jcImport==='done',null,{timeout:30000});
   assert.match(await text(panel.locator('[data-jc-import-done]')),/^Listo: se aplicaron 29 montos de 29 persona\(s\)/);
   assert.deepEqual(await rowsOf(panel.locator('[data-jc-import-errors]')),[['8005','PERSONA DE PRUEBA 05','Saldo inicial','La persona no tiene plan de ahorro para esa fecha.']]);
   const keys=new Map();(await page.evaluate(()=>qaServer.batches)).flat().forEach(c=>{if(keys.has(c.pid))assert.equal(keys.get(c.pid),c.key);keys.set(c.pid,c.key);});
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   checks.push('Sin conexión: reintenta 2 veces y muestra «Se interrumpió… Lo aplicado ya quedó guardado» con «Reintentar»; al reintentar termina con las mismas claves; un monto que el servidor rechaza se lista con su motivo y los demás se aplican');

   // ---------------------------------------------------------- invalid files
   stage='invalid_files';
   panel=await upload(page,Buffer.from('no es un excel'),'texto.xlsx');
   assert.equal(await text(panel.getByRole('alert')),'No se pudo leer el archivo. Debe ser un Excel (.xlsx).');
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   const nofolio=new ExcelJS.Workbook();nofolio.addWorksheet('Hoja1').addRow(['Nombre','15-11-2026']);
   panel=await upload(page,await nofolio.xlsx.writeBuffer(),'sin-folio.xlsx');
   assert.equal(await text(panel.getByRole('alert')),'El archivo no tiene la columna «Folio».');
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   checks.push('Archivo que no es Excel o sin columna «Folio»: mensaje claro, nada se escribe');
   report.unexpectedCalls.push(...await page.evaluate(()=>qaServer.unexpected.filter(n=>!/^get_admin_savings_(reconciliation|access)/.test(n))));
   report.viewports[1440]={status:'PASS',checks};
  }finally{await context.close();}
 }

 // ------------------------------------------------------------------ without savings.approve + savings.write
 stage='read_only';{
  const {context,page}=await mount(1440,false);
  try{
   assert.equal(await page.locator('[data-jc-template],[data-jc-import-open],[data-jc-import-file]').count(),0);
   report.checks.push('Sin savings.approve + savings.write no aparecen «Descargar plantilla» ni «Importar» (el servidor además lo rechaza: SAVINGS_JC_EDIT_DENIED)');
  }finally{await context.close();}
 }

 // ------------------------------------------------------------------ phone
 stage='phone';{
  const {context,page}=await mount(390);
  try{
   const tpl=await downloadTemplate(page);const wb=await book(tpl.buffer),ws=wb.getWorksheet('Ahorro');ws.getCell('B3').value=24100;
   const panel=await upload(page,await wb.xlsx.writeBuffer());
   assert.equal(await text(panel.locator('[data-jc-import-kpi=changes]')),'1');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no page overflow');
   await page.screenshot({path:path.join(out,'import-390.png'),fullPage:false});
   report.viewports[390]={status:'PASS',checks:['En teléfono el resumen se lee dentro de su recuadro sin desbordar la página']};
  }finally{await context.close();}
 }
 assert.deepEqual(report.browserErrors,[]);assert.deepEqual(report.networkAttempts,[]);assert.deepEqual(report.unexpectedCalls,[]);report.status='PASS';
 }catch(error){report.failure={stage,message:error.message.split('Call log:')[0]};process.exitCode=1;}
 finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({status:report.status,failure:report.failure,viewports:report.viewports,browserErrors:report.browserErrors,network:report.networkAttempts.length,unexpected:report.unexpectedCalls},null,1));}}
main();
