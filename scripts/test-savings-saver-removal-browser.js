'use strict';
// H-SAVINGS-SAVER-REMOVAL-001: real Savings panel + «Eliminar de Ahorro» with an isolated synthetic server.
// No network, no real data. The server's own logic is proven on the private replica
// (test-savings-saver-removal-replica.js) and the Edge function offline (test-savings-saver-removal-edge.mjs).
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-saver-removal');
const files=['app/icons.jsx','app/savings-panel-reference.jsx','app/savings-panel-repository.js','app/savings-withdrawal-history-repository.js','app/savings-certification-admin.jsx','app/savings-runtime-admin.jsx','app/savings-bulk-admin.jsx','app/savings-individual-withdrawal-repository.js','app/savings-individual-withdrawal.jsx','app/savings-rh-repository.js','app/savings-rh-report.jsx','app/document-generation-design.js','app/document-generation-repository.js','app/screens-admin-document-generation.jsx','app/savings-panel-admin.jsx'];
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const report={status:'FAIL',data:'SYNTHETIC_ONLY',network:'BLOCKED',sourceHashes:Object.fromEntries(files.map(f=>[f,sha(read(f))])),checks:[],viewports:{},browserErrors:[],networkAttempts:[],unexpected:[]};
let browser,stage='setup';

async function mount(width){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('pageerror',e=>report.browserErrors.push(e.message));
 await context.route('**/*',route=>{if(!/^https?:/.test(route.request().url()))return route.continue();report.networkAttempts.push(route.request().resourceType());return route.abort();});
 await page.setContent('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}html,body,#root{width:100%;min-height:100%}</style></head><body><div id="root"></div></body></html>');
 for(const f of ['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{
  const clone=x=>structuredClone(x);
  // Synthetic people. The Edge outcome of each one is chosen by the test.
  const S=window.qa={calls:[],edge:[],unexpected:[],hold:null,outcome:{},people:[
   {id:'p-free',folio:'9001',nombre:'PRUEBA LIBRE UNO',balance:{capital:1300,yield_amount:150,total:1450,held:0,available:1450}},
   {id:'p-loan',folio:'9002',nombre:'PRUEBA CON PRESTAMO',balance:{capital:800,yield_amount:20,total:820,held:0,available:820}},
   {id:'p-down',folio:'9003',nombre:'PRUEBA HOJA CAIDA',balance:{capital:100,yield_amount:0,total:100,held:0,available:100}},
   {id:'p-none',folio:'9004',nombre:'PRUEBA SIN SALDO',balance:null},
   {id:'p-gone',folio:'9005',nombre:'PRUEBA YA ELIMINADA',balance:{capital:50,yield_amount:0,total:50,held:0,available:50}},
   {id:'p-deny',folio:'9006',nombre:'PRUEBA SIN PERMISO',balance:{capital:60,yield_amount:0,total:60,held:0,available:60}},
   {id:'p-lost',folio:'9007',nombre:'PRUEBA RESPUESTA PERDIDA',balance:{capital:70,yield_amount:0,total:70,held:0,available:70}}]};
  const person=p=>({id:p.id,participant_id:p.id,folio:p.folio,nombre:p.nombre,estado:'ahorrando',aporte:300,proceso:'1',saldo:p.balance?p.balance.total:null,ultimo:'2026-11-30',prox:'2026-12-15',certified:true});
  const find=id=>{const p=S.people.find(p=>p.id===id);if(!p)throw Error('SAVINGS_REMOVAL_NOT_FOUND');return p;};
  function handle(name,a){
   if(name==='get_admin_savings_workspace_summary')return {today:'2026-12-15',publication_mode:'PUBLISHED',kpis:{total:S.people.reduce((t,p)=>t+(p.balance?p.balance.total:0),0),activos:S.people.length,padron:S.people.length,afiliados:S.people.length,current_summary:true,as_of:'2026-12-15',prox:'2026-12-15',porRecibir:0,altas:0,bajas:0,cobranza:{fecha:'2026-11-30',esperado:0,recibido:0}},attention:{pending_receipts:0,receipt_conflicts:0,request_count:0,periods:[]}};
   if(name==='get_admin_savings_workspace_people'){const rows=S.people.filter(p=>!a.p_search||(p.nombre+' '+p.folio).toLowerCase().includes(a.p_search.toLowerCase())).map(person);return {rows:rows.slice(a.p_offset,a.p_offset+a.p_limit),total:rows.length,offset:a.p_offset,limit:a.p_limit};}
   if(name==='get_admin_savings_workspace_person'){const p=find(a.p_participant_id);return {today:'2026-12-15',person:person(p),record_id:null,balance:clone(p.balance),last_received:'2026-11-30',next_expected:{date:'2026-12-15',amount:300},pending:{count:0,conflict_count:0},history:[],history_total:0};}
   // The red card also reads the saver projection (yield by period); none here, so it shows the total.
   if(name==='get_admin_savings_publication_account_preview'){find(a.p_participant_id);return null;}
   S.unexpected.push(name);throw Error(/^get_/.test(name)?'QA_NOT_MOCKED':'UNEXPECTED_RPC_'+name);
  }
  const reply=(status,body)=>({data:null,error:{message:'Edge Function returned a non-2xx status code',context:new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}})}});
  async function edge(name,body){
   S.edge.push({name,body:clone(body)});
   if(name!=='savings-saver-removal'){S.unexpected.push('edge:'+name);return reply(500,{error:'UNEXPECTED_EDGE'});}
   if(S.hold)await S.hold;
   const p=S.people.find(p=>p.id===body.participant_id),kind=S.outcome[body.participant_id]||'ok';
   if(!p)return reply(409,{error:'SAVINGS_REMOVAL_NOT_FOUND'});
   if(kind==='loan')return reply(409,{error:'SAVINGS_REMOVAL_ACTIVE_LOAN',loans:[{id:'P-77',fund:'FONDO SUTI',status:'AL CORRIENTE'},{id:'P-78',fund:'FONDO CAJA',status:'SALDO ATRASADO'}]});
   if(kind==='down')return reply(409,{error:'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE'});
   if(kind==='deny')return reply(403,{error:'SAVINGS_READ_DENIED'});
   if(kind==='gone'){S.people=S.people.filter(x=>x!==p);return reply(409,{error:'SAVINGS_REMOVAL_NOT_FOUND'});}
   S.people=S.people.filter(x=>x!==p);
   // The removal was saved but its answer never arrived (supabase-js FunctionsFetchError has no Response).
   if(kind==='lost')return {data:null,error:{message:'Failed to send a request to the Edge Function',context:new TypeError('Failed to fetch')}};
   return {data:{data:{removed:true,participant_id:p.id,folio:p.folio,archive_id:'qa-archive',rows:12,balance:p.balance?p.balance.total:null}},error:null};
  }
  window.AffiliateAuth={getState:()=>({session:{user:{id:'qa-actor'}},affiliate:{id:'qa-affiliate'}}),subscribe:()=>()=>{}};
  window.AdminRepository={getState:()=>({assignment:'qa-admin'}),subscribe:()=>()=>{}};
  window.SutiSupabase={getClient:()=>({rpc:(name,args={})=>{let signal;return {abortSignal(value){signal=value;return this;},then(resolve,reject){
    S.calls.push({name,args:clone(args)});let data,error;try{data=handle(name,args);}catch(e){error={message:e.message};}
    return new Promise((yes,no)=>setTimeout(()=>{if(signal?.aborted)return no(new DOMException('Aborted','AbortError'));yes(error?{error}:{data:clone(data)});},10)).then(resolve,reject);}};},
   functions:{invoke:(name,{body})=>edge(name,body)}})};
  window.qaRoot=ReactDOM.createRoot(document.getElementById('root'));
  window.qaMount=()=>qaRoot.render(React.createElement(window.SavingsPanelAdmin,{key:'qa',app:{admin:{has:()=>false}},onBack:()=>{}}));
 });
 for(const f of files)await page.addScriptTag({content:f==='app/screens-admin-document-generation.jsx'?Babel.transform(read(f),{presets:['react'],sourceType:'script'}).code:read(f)});
 await page.evaluate(()=>qaMount());await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 await page.getByRole('tab',{name:'Personas',exact:true}).click();await page.getByText('7 persona(s) en esta consulta').waitFor();
 return {context,page};
}
const personRow=(page,name)=>page.locator('.svp-person[data-savings-person-id]').filter({hasText:name});
const dialog=page=>page.locator('dialog.svp-modal[open]');
const calls=(page,name)=>page.evaluate(name=>qa.calls.filter(c=>c.name===name).length,name);
async function openPerson(page,name){
 await personRow(page,name).click();
 await page.locator('.svp-inline-detail').getByRole('button',{name:'Eliminar de Ahorro',exact:true}).waitFor();
}
async function askRemoval(page){
 await page.locator('.svp-inline-detail').getByRole('button',{name:'Eliminar de Ahorro',exact:true}).click();await dialog(page).waitFor();
}
const text=async loc=>(await loc.innerText()).replace(/\s+/g,' ').trim();

async function desktop(){
 const width=1440,{context,page}=await mount(width),checks=[];
 try{
  stage='button_'+width;
  assert.equal(await page.getByRole('button',{name:'Eliminar de Ahorro',exact:true}).count(),0,'no button on the closed list');
  await openPerson(page,'PRUEBA LIBRE UNO');
  const detail=page.locator('.svp-inline-detail');
  const order=await detail.evaluate(el=>[...el.querySelectorAll('summary, button')].map(n=>n.textContent.trim()).filter(Boolean));
  assert.equal(order.at(-1),'Eliminar de Ahorro','the button is the last control of the person detail');
  assert.equal(await page.evaluate(()=>qa.edge.length),0);
  await detail.getByRole('button',{name:'Eliminar de Ahorro',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(out,'person-button-1440.png'),fullPage:false});
  checks.push('El botón «Eliminar de Ahorro» aparece al final de la ficha de la persona y abrirla no elimina nada');

  stage='cancel_'+width;
  await askRemoval(page);
  assert.equal(await text(dialog(page).locator('h2')),'Eliminar de Ahorro');
  const paragraphs=await dialog(page).locator('.svp-remove-confirm > p:not([role])').allInnerTexts();
  assert.deepEqual(paragraphs.map(s=>s.replace(/\s+/g,' ').trim()),[
   'Se eliminará a PRUEBA LIBRE UNO, folio 9001, de la base de ahorradores junto con su saldo de $1,450.00.',
   'Dejará de aparecer en Ahorro, en el Reporte JC y en los totales. Seguirá siendo usuario de la SutiApp.']);
  assert.deepEqual(await dialog(page).locator('.svp-actions button').allInnerTexts(),['Cancelar','Sí, eliminar']);
  await page.screenshot({path:path.join(out,'confirm-1440.png'),fullPage:false});
  await dialog(page).getByRole('button',{name:'Cancelar',exact:true}).click();await dialog(page).waitFor({state:'detached'});
  await askRemoval(page);await page.keyboard.press('Escape');await dialog(page).waitFor({state:'detached'});
  await askRemoval(page);await dialog(page).getByRole('button',{name:'Cerrar',exact:true}).click();await dialog(page).waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>qa.edge.length),0);
  checks.push('El aviso dice nombre, folio y saldo; «Cancelar», la tecla Esc y la × cierran sin eliminar');

  stage='remove_'+width;
  const peopleBefore=await calls(page,'get_admin_savings_workspace_people'),summaryBefore=await calls(page,'get_admin_savings_workspace_summary');
  await page.evaluate(()=>{qa.hold=new Promise(r=>{qa.release=r;});});
  await askRemoval(page);
  const confirm=dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true});
  await confirm.evaluate(b=>{b.click();b.click();});
  await dialog(page).getByRole('button',{name:'Eliminando…',exact:true}).waitFor();
  assert.equal(await dialog(page).getByRole('button',{name:'Cancelar',exact:true}).isDisabled(),true);
  assert.equal(await dialog(page).getByRole('button',{name:'Eliminando…',exact:true}).isDisabled(),true);
  await page.keyboard.press('Escape');assert.equal(await dialog(page).count(),1,'cannot be closed while removing');
  await page.evaluate(()=>{const r=qa.release;qa.hold=null;r();});
  await dialog(page).waitFor({state:'detached'});
  await page.getByRole('status').filter({hasText:'Se eliminó a PRUEBA LIBRE UNO (folio 9001) de Ahorro.'}).waitFor();
  await page.getByText('6 persona(s) en esta consulta').waitFor();
  assert.equal(await personRow(page,'PRUEBA LIBRE UNO').count(),0);
  assert.equal(await page.locator('.svp-inline-detail').count(),0,'the removed person detail is closed');
  assert.deepEqual(await page.evaluate(()=>qa.edge),[{name:'savings-saver-removal',body:{participant_id:'p-free'}}]);
  assert.ok(await calls(page,'get_admin_savings_workspace_people')>peopleBefore,'list reloaded');
  assert.ok(await calls(page,'get_admin_savings_workspace_summary')>summaryBefore,'totals reloaded');
  await page.screenshot({path:path.join(out,'removed-1440.png'),fullPage:false});
  checks.push('«Sí, eliminar» manda una sola orden aunque se pulse dos veces, muestra «Eliminando…», no se puede cerrar a medias y al terminar la persona sale de la lista y se actualizan los totales');

  stage='loan_'+width;
  await page.evaluate(()=>{qa.outcome['p-loan']='loan';});
  await openPerson(page,'PRUEBA CON PRESTAMO');await askRemoval(page);
  await dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true}).click();
  const alert=dialog(page).getByRole('alert');await alert.waitFor();
  assert.equal(await text(alert),'No se puede eliminar: PRUEBA CON PRESTAMO tiene un préstamo activo (ID P-77 · FONDO SUTI · al corriente; ID P-78 · FONDO CAJA · saldo atrasado). Primero debe quedar liquidado.');
  await page.screenshot({path:path.join(out,'active-loan-1440.png'),fullPage:false});
  await dialog(page).getByRole('button',{name:'Cancelar',exact:true}).click();await dialog(page).waitFor({state:'detached'});
  assert.equal(await personRow(page,'PRUEBA CON PRESTAMO').count(),1);
  checks.push('Con un préstamo activo no se elimina: el aviso dice el ID, el fondo y el estado del préstamo y la persona sigue en la lista');

  stage='sheet_down_'+width;
  await page.evaluate(()=>{qa.outcome['p-down']='down';});
  await openPerson(page,'PRUEBA HOJA CAIDA');await askRemoval(page);
  await dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true}).click();await dialog(page).getByRole('alert').waitFor();
  assert.equal(await text(dialog(page).getByRole('alert')),'No se pudo revisar si tiene préstamos activos, así que no se eliminó nada. Vuelve a intentar en unos minutos.');
  await page.keyboard.press('Escape');await dialog(page).waitFor({state:'detached'});
  assert.equal(await personRow(page,'PRUEBA HOJA CAIDA').count(),1);
  checks.push('Si no se puede leer la hoja de préstamos no se elimina y se pide intentar más tarde');

  stage='permission_'+width;
  await page.evaluate(()=>{qa.outcome['p-deny']='deny';});
  await openPerson(page,'PRUEBA SIN PERMISO');await askRemoval(page);
  await dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true}).click();await dialog(page).getByRole('alert').waitFor();
  assert.equal(await text(dialog(page).getByRole('alert')),'Tu cuenta no tiene permiso para realizar esta acción.');
  await page.keyboard.press('Escape');await dialog(page).waitFor({state:'detached'});
  checks.push('Sin permiso de Ahorro el servidor lo rechaza y se explica');

  stage='no_balance_'+width;
  await openPerson(page,'PRUEBA SIN SALDO');await askRemoval(page);
  assert.equal(await text(dialog(page).locator('.svp-remove-confirm > p').first()),'Se eliminará a PRUEBA SIN SALDO, folio 9004, de la base de ahorradores junto con su saldo.');
  await page.keyboard.press('Escape');await dialog(page).waitFor({state:'detached'});
  checks.push('Sin saldo confirmado el aviso no inventa un importe');

  stage='gone_'+width;
  await page.evaluate(()=>{qa.outcome['p-gone']='gone';});
  await openPerson(page,'PRUEBA YA ELIMINADA');await askRemoval(page);
  await dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true}).click();await dialog(page).waitFor({state:'detached'});
  await page.getByRole('status').filter({hasText:'Esa persona ya no estaba en Ahorro. La lista se actualizó.'}).waitFor();
  await page.getByText('5 persona(s) en esta consulta').waitFor();
  checks.push('Si otra persona ya la había eliminado, se avisa y la lista se actualiza');

  stage='lost_answer_'+width;
  await page.evaluate(()=>{qa.outcome['p-lost']='lost';});
  await openPerson(page,'PRUEBA RESPUESTA PERDIDA');await askRemoval(page);
  await dialog(page).getByRole('button',{name:'Sí, eliminar',exact:true}).click();await dialog(page).waitFor({state:'detached'});
  await page.getByRole('status').filter({hasText:'No se pudo confirmar la eliminación de PRUEBA RESPUESTA PERDIDA. La lista se actualizó: si sigue apareciendo, vuelve a intentar.'}).waitFor();
  await page.getByText('4 persona(s) en esta consulta').waitFor();
  assert.equal(await personRow(page,'PRUEBA RESPUESTA PERDIDA').count(),0);
  checks.push('Si la respuesta se pierde no se afirma nada: se recarga la lista para ver el resultado real');

  stage='notice_clears_'+width;
  await personRow(page,'PRUEBA CON PRESTAMO').click();
  assert.equal(await page.getByRole('status').filter({hasText:'No se pudo confirmar'}).count(),0);
  checks.push('El aviso de resultado se quita al abrir otra persona');

  assert.deepEqual(await page.evaluate(()=>qa.unexpected),[]);
  report.viewports[width]={status:'PASS',checks};
 }finally{await context.close();}
}

async function phone(){
 const width=390,{context,page}=await mount(width);
 try{
  stage='phone';
  await openPerson(page,'PRUEBA LIBRE UNO');
  const button=page.locator('.svp-inline-detail').getByRole('button',{name:'Eliminar de Ahorro',exact:true});await button.scrollIntoViewIfNeeded();
  await askRemoval(page);
  const box=await dialog(page).boundingBox(),actions=await dialog(page).locator('.svp-actions').boundingBox();
  assert.ok(box.x>=0&&box.x+box.width<=width+0.5,'dialog fits the phone width');
  assert.ok(actions.y+actions.height<=900,'both buttons are visible without scrolling');
  assert.ok(box.height<450,'the confirmation is compact, not a full-height sheet');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal scroll');
  await page.screenshot({path:path.join(out,'confirm-390.png'),fullPage:false});
  assert.deepEqual(await page.evaluate(()=>qa.unexpected),[]);
  report.viewports[width]={status:'PASS',checks:['En teléfono el aviso cabe en la pantalla y sus dos botones se ven sin desplazar']};
 }finally{await context.close();}
}

async function main(){try{
 fs.mkdirSync(out,{recursive:true});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 await desktop();await phone();
 assert.deepEqual(report.browserErrors,[]);assert.deepEqual(report.networkAttempts,[]);
 report.checks=Object.values(report.viewports).flatMap(v=>v.checks);report.status='PASS';
}catch(error){report.failure={stage,message:error.message.split('Call log:')[0]};process.exitCode=1;}
finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({status:report.status,failure:report.failure,checks:report.checks.length,browserErrors:report.browserErrors,networkAttempts:report.networkAttempts.length}));}}
main();
