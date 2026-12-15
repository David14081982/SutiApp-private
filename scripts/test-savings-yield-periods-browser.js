'use strict';
// H-SAVINGS-YIELD-PERIODS-001: yield shown by period (red card in Personas, publication preview, saver screen).
// Real components with an isolated synthetic server: no network, no real data, display only.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-yield-periods');
const react=['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js'];
const panelFiles=['app/icons.jsx','app/savings-period-breakdown.jsx','app/savings-panel-reference.jsx','app/savings-panel-repository.js','app/savings-withdrawal-history-repository.js','app/savings-certification-admin.jsx','app/savings-runtime-admin.jsx','app/savings-bulk-admin.jsx','app/savings-individual-withdrawal-repository.js','app/savings-individual-withdrawal.jsx','app/savings-rh-repository.js','app/savings-rh-report.jsx','app/document-generation-design.js','app/document-generation-repository.js','app/screens-admin-document-generation.jsx','app/savings-panel-admin.jsx'];
const saverFiles=['app/icons.jsx','app/savings-period-breakdown.jsx','app/savings-request-form.jsx','app/screens-savings.jsx'];
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const sources=[...new Set([...panelFiles,...saverFiles])];
const report={status:'FAIL',data:'SYNTHETIC_ONLY',network:'BLOCKED',sourceHashes:Object.fromEntries(sources.map(f=>[f,sha(read(f))])),checks:[],browserErrors:[],networkAttempts:[],unexpected:[]};
let browser,stage='setup';
const text=async loc=>(await loc.innerText()).replace(/\s+/g,' ').trim();

// Synthetic projections shaped like savings_canonical_user_projection (annual + period_balances).
const HIST=[{year:'2026',label:'2026 - Enero a junio',closed:true,capital:4000,yield:300},{year:'2025',label:'2025',closed:true,capital:2000,yield:100}];
const S2_OPEN={year:'2026-S2',label:'2026 - Julio a diciembre',closed:false,capital:2100,yield:null};
const yieldRow=(origin_key,remaining)=>({component:'YIELD',origin_key,remaining,remaining_before_unallocated:remaining,recognized:remaining,withdrawn:0,adjustments:0});
const capRow=(origin_key,remaining)=>({component:'CAPITAL',origin_key,remaining,remaining_before_unallocated:remaining,recognized:remaining,withdrawn:0,adjustments:0});
const PEOPLE=[
 {id:'p-hist',folio:'9101',nombre:'PRUEBA HISTORICO',balance:{capital:94684.8,yield_amount:5315.2,total:100000},
  projection:{annual:[S2_OPEN,...HIST],period_balances:{periods:[capRow('OPENING',90000),capRow('2026-S2',4684.8),yieldRow('OPENING',5315.2)]}}},
 {id:'p-paid',folio:'9102',nombre:'PRUEBA ABONADO',balance:{capital:10000,yield_amount:900,total:10900},
  projection:{annual:[{year:'2027-S1',label:'2027 - Enero a junio',closed:false,capital:600,yield:null},{year:'2026-S2',label:'2026 - Julio a diciembre',closed:true,capital:2100,yield:400},...HIST],
   period_balances:{periods:[capRow('OPENING',7300),capRow('2026-S2',2100),capRow('2027-S1',600),yieldRow('OPENING',500),yieldRow('2026-S2',400)]}}},
 {id:'p-none',folio:'9103',nombre:'PRUEBA SIN RENDIMIENTO',balance:{capital:3000,yield_amount:120,total:3120},
  projection:{annual:[{year:'2026-S2',label:'2026 - Julio a diciembre',closed:true,capital:900,yield:0},...HIST],period_balances:{periods:[capRow('OPENING',2100),capRow('2026-S2',900),yieldRow('OPENING',120)]}}},
 {id:'p-new',folio:'9104',nombre:'PRUEBA NUEVO',balance:{capital:1500,yield_amount:0,total:1500},
  projection:{annual:[S2_OPEN],period_balances:{periods:[capRow('2026-S2',1500)]}}},
 {id:'p-open',folio:'9105',nombre:'PRUEBA POR CONCILIAR',balance:{capital:800,yield_amount:50,total:850},
  projection:{annual:[S2_OPEN,...HIST],period_balances:{periods:[capRow('OPENING',800),{...yieldRow('OPENING',null),remaining_before_unallocated:80},{...yieldRow('UNALLOCATED_WITHDRAWAL',-30)}]}}},
 {id:'p-fail',folio:'9106',nombre:'PRUEBA SIN PROYECCION',balance:{capital:700,yield_amount:70,total:770},projection:'FAIL'},
 {id:'p-zero',folio:'9107',nombre:'PRUEBA SIN SALDO',balance:null,projection:null}];
const EXPECTED={
 'p-hist':[['Rendimiento al 30 jun 2026','$5,315.20'],['Rendimiento jul–dic 2026 Se calcula al cierre del semestre','PENDIENTE']],
 'p-paid':[['Rendimiento al 30 jun 2026','$500.00'],['Rendimiento jul–dic 2026 Abonado al cierre del semestre','$400.00'],['Rendimiento ene–jun 2027 Se calcula al cierre del semestre','PENDIENTE']],
 'p-none':[['Rendimiento al 30 jun 2026','$120.00'],['Rendimiento jul–dic 2026 Sin rendimiento en este periodo','$0.00']],
 'p-new':[['Rendimiento jul–dic 2026 Se calcula al cierre del semestre','PENDIENTE']]};

async function newPage(width){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('pageerror',e=>report.browserErrors.push(e.message));
 await context.route('**/*',route=>{if(!/^https?:/.test(route.request().url()))return route.continue();report.networkAttempts.push(route.request().resourceType());return route.abort();});
 await page.setContent('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}html,body,#root{width:100%;min-height:100%}</style></head><body><div id="root"></div></body></html>');
 for(const f of react)await page.addScriptTag({content:read(f)});
 return {context,page};
}

async function mountPanel(width){
 const {context,page}=await newPage(width);
 await page.evaluate(PEOPLE=>{
  const clone=x=>structuredClone(x);
  const S=window.qa={calls:[],unexpected:[],people:PEOPLE};
  const person=p=>({id:p.id,participant_id:p.id,folio:p.folio,nombre:p.nombre,estado:'ahorrando',aporte:300,proceso:'1',saldo:p.balance?p.balance.total:null,ultimo:'2026-11-30',prox:'2026-12-15',certified:true});
  const find=id=>{const p=S.people.find(p=>p.id===id);if(!p)throw Error('SAVINGS_NOT_FOUND');return p;};
  function handle(name,a){
   if(name==='get_admin_savings_workspace_summary')return {today:'2026-12-15',publication_mode:'PUBLISHED',kpis:{total:0,activos:S.people.length,padron:S.people.length,afiliados:S.people.length,current_supported:true},attention:{pending_receipts:0,receipt_conflicts:0,request_count:0,pending_decisions:0,awaiting_delivery:0,periods:[]},collection_status:{}};
   if(name==='get_admin_savings_workspace_people'){const rows=S.people.filter(p=>!a.p_search||(p.nombre+' '+p.folio).toLowerCase().includes(a.p_search.toLowerCase())).map(person);return {rows:rows.slice(a.p_offset,a.p_offset+a.p_limit),total:rows.length,offset:a.p_offset,limit:a.p_limit};}
   if(name==='get_admin_savings_workspace_person'){const p=find(a.p_participant_id);return {today:'2026-12-15',person:person(p),record_id:null,balance:clone(p.balance),last_received:'2026-11-30',next_expected:{date:'2026-12-15',amount:300},pending:{count:0,contributions:[]},history:[],history_total:0,history_offset:0,history_limit:10};}
   if(name==='get_admin_savings_publication_account_preview'){const p=find(a.p_participant_id);if(p.projection==='FAIL')throw Error('SAVINGS_EXACT_IDENTITY_REQUIRED');return p.projection&&{...clone(p.projection),balances:p.balance&&{...clone(p.balance),yield:p.balance.yield_amount},enrollment:{current_contribution_amount:300},admin_preview:true};}
   if(name==='get_admin_savings_publication_status')return {mode:'PUBLISHED',total:2,pending:0,ready:true,can_publish:false,version:1,fingerprint:'qa',rows:[{participant_id:'p-paid',folio:'9102',ready:true},{participant_id:'p-open',folio:'9105',ready:true}]};
   S.unexpected.push(name);throw Error(/^get_/.test(name)?'QA_NOT_MOCKED':'UNEXPECTED_RPC_'+name);
  }
  window.AffiliateAuth={getState:()=>({session:{user:{id:'qa-actor'}},affiliate:{id:'qa-affiliate'}}),subscribe:()=>()=>{}};
  window.AdminRepository={getState:()=>({assignment:'qa-admin'}),subscribe:()=>()=>{}};
  window.SutiSupabase={getClient:()=>({rpc:(name,args={})=>{let signal;return {abortSignal(value){signal=value;return this;},then(resolve,reject){
    S.calls.push({name,args:clone(args)});let data,error;try{data=handle(name,args);}catch(e){error={message:e.message};}
    return new Promise((yes,no)=>setTimeout(()=>{if(signal?.aborted)return no(new DOMException('Aborted','AbortError'));yes(error?{error}:{data:clone(data)});},10)).then(resolve,reject);}};},
   functions:{invoke:async name=>{S.unexpected.push('edge:'+name);return {data:null,error:{message:'UNEXPECTED_EDGE'}};}}})};
  window.qaRoot=ReactDOM.createRoot(document.getElementById('root'));
 },PEOPLE);
 for(const f of panelFiles)await page.addScriptTag({content:f==='app/screens-admin-document-generation.jsx'?Babel.transform(read(f),{presets:['react'],sourceType:'script'}).code:read(f)});
 return {context,page};
}
const personRow=(page,name)=>page.locator('.svp-person[data-savings-person-id]').filter({hasText:name});
async function openPersons(page){
 await page.evaluate(()=>qaRoot.render(React.createElement(window.SavingsPanelAdmin,{key:'qa',app:{admin:{has:()=>false}},onBack:()=>{}})));
 await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 await page.getByRole('tab',{name:'Personas',exact:true}).click();await page.getByText(PEOPLE.length+' persona(s) en esta consulta').waitFor();
}
async function openPerson(page,p){
 await personRow(page,p.nombre).click();
 await page.locator('#savings-person-'+p.id+' .svp-hero').waitFor();
 return page.locator('#savings-person-'+p.id+' .svp-hero');
}
async function lines(hero){
 return hero.locator('.svp-yl-r').evaluateAll(rows=>rows.map(r=>[r.querySelector(':scope>span').innerText.replace(/\s+/g,' ').trim(),r.querySelector(':scope>b').innerText.trim()]));
}

async function unit(page){
 stage='unit';
 const r=await page.evaluate(()=>{
  const L=window.SavingsYieldBreakdown.lines,y=(k,v)=>({component:'YIELD',origin_key:k,remaining:v});
  const S2={year:'2026-S2',closed:false,yield:null},H={year:'2026',closed:true,yield:1};
  return {
   noTotal:L({annual:[],period_balances:{periods:[]}},null),
   noProjection:L(null,10),
   today:L({annual:[S2,H],period_balances:{periods:[y('OPENING',10.1)]}},10.1),
   rounding:L({annual:[{year:'2026-S2',closed:true,yield:0.2},H],period_balances:{periods:[y('OPENING',0.1),y('2026-S2',0.2)]}},0.3),
   mismatch:L({annual:[S2,H],period_balances:{periods:[y('OPENING',10)]}},10.5),
   creditOnPending:L({annual:[S2,H],period_balances:{periods:[y('OPENING',10),y('2026-S2',5)]}},15),
   unlisted:L({annual:[S2,H],period_balances:{periods:[y('OPENING',10),y('2025-S2',5)]}},15),
   nullRemaining:L({annual:[S2,H],period_balances:{periods:[y('OPENING',null)]}},10),
   frozen:Object.isFrozen(window.SavingsYieldBreakdown)};
 });
 assert.equal(r.noTotal,null);
 assert.deepEqual([r.noProjection.ok,r.noProjection.reason],[false,'UNAVAILABLE']);
 assert.deepEqual(r.today.lines.map(l=>[l.label,l.amount,l.state]),[['Rendimiento al 30 jun 2026',10.1,'CREDITED'],['Rendimiento jul–dic 2026',null,'PENDING']]);
 assert.equal(r.rounding.ok,true,'0.1 + 0.2 adds up to 0.3 in cents');
 for(const k of ['mismatch','creditOnPending','unlisted','nullRemaining'])assert.deepEqual([r[k].ok,r[k].reason],[false,'UNRECONCILED'],k);
 assert.equal(r.frozen,true);
 report.checks.push('El desglose solo se ofrece si suma al centavo el rendimiento del saldo; si no, se muestra el total sin inventar periodos');
}

async function panel(width){
 const {context,page}=await mountPanel(width);
 try{
  if(width===1440)await unit(page);
  stage='panel_'+width;await openPersons(page);
  for(const p of PEOPLE.filter(p=>EXPECTED[p.id])){
   const hero=await openPerson(page,p);
   assert.deepEqual(await lines(hero),EXPECTED[p.id],p.nombre);
   assert.equal(await hero.locator('.svp-yl-h').innerText(),'RENDIMIENTOS POR PERIODO');
   assert.equal(await hero.getByText('Los rendimientos abonados ya están sumados en el saldo actual.').count(),p.id==='p-new'?0:1,p.nombre+' note');
   if(width===1440&&p.id==='p-hist'){await hero.scrollIntoViewIfNeeded();await hero.screenshot({path:path.join(out,'card-today-1440.png')});}
   if(width===1440&&p.id==='p-paid'){await hero.scrollIntoViewIfNeeded();await hero.screenshot({path:path.join(out,'card-credited-1440.png')});}
   if(width===390&&p.id==='p-hist'){await hero.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'card-today-390.png')});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal scroll');
    const box=await hero.boundingBox();for(const r of await hero.locator('.svp-yl-r>b').all()){const b=await r.boundingBox();assert.ok(b.x+b.width<=box.x+box.width,'amount inside the card');}}
   assert.equal(await hero.innerText().then(t=>t.includes('Rendimiento incluido')),false);
   assert.match(await text(hero),/^SALDO ACTUAL \$[\d,.]+ Capital \$[\d,.]+/);
  }
  if(width===1440){
   let hero=await openPerson(page,PEOPLE.find(p=>p.id==='p-open'));
   assert.deepEqual(await lines(hero),[['Rendimiento total Desglose por periodo pendiente de conciliar','$50.00']]);
   hero=await openPerson(page,PEOPLE.find(p=>p.id==='p-fail'));
   assert.deepEqual(await lines(hero),[['Rendimiento total','$70.00']]);
   assert.equal(await page.locator('#savings-person-p-fail [role=alert]').count(),0,'a failed breakdown does not block the person');
   hero=await openPerson(page,PEOPLE.find(p=>p.id==='p-zero'));
   assert.equal(await hero.locator('.svp-yl').count(),0,'no confirmed balance, no yield lines');
   report.checks.push('Tarjeta roja: «Rendimiento al 30 jun 2026», cada semestre en su línea (abonado, sin rendimiento o «PENDIENTE»), y «Rendimiento incluido» ya no aparece');
   report.checks.push('Si el desglose no cuadra o no se puede leer, la tarjeta muestra «Rendimiento total» y la ficha sigue funcionando');
  }else report.checks.push('En teléfono (390) las líneas caben en la tarjeta sin desplazamiento horizontal');
  if(width===1440){
   stage='publication';
   await page.evaluate(()=>qaRoot.render(React.createElement(window.SavingsRuntimeAdmin,{tab:'publicacion',app:{admin:{has:()=>false}},onSaved:()=>{}})));
   await page.locator('summary',{hasText:'Comprobar pendientes y preparar la publicación'}).click();
   await page.getByRole('button',{name:'Comprobar importes · 9102',exact:true}).click();
   await page.getByText('Importes que verá el ahorrador · Folio 9102').waitFor();await page.getByText('Rendimiento ene–jun 2027').waitFor();
   const card=page.locator('h3',{hasText:'Importes que verá el ahorrador'}).locator('..');
   const t=await text(card);
   for(const s of ['Rendimiento al 30 jun 2026 $500.00','Rendimiento jul–dic 2026 $400.00','Rendimiento ene–jun 2027 Pendiente · se calcula al cierre del semestre'])assert.ok(t.includes(s),s+' in '+t);
   assert.equal(t.includes('Rendimiento incluido'),false);
   await card.screenshot({path:path.join(out,'publication-preview-1440.png')});
   await page.getByRole('button',{name:'Comprobar importes · 9105',exact:true}).click();
   await page.getByText('Importes que verá el ahorrador · Folio 9105').waitFor();
   await page.getByText('Rendimiento total · desglose por periodo pendiente de conciliar').waitFor();
   report.checks.push('La vista previa «Importes que verá el ahorrador» muestra las mismas líneas por periodo');
  }
  assert.deepEqual(await page.evaluate(()=>qa.unexpected),[]);
 }finally{await context.close();}
}

async function saver(){
 stage='saver';
 const {context,page}=await newPage(390);
 try{
  for(const f of saverFiles)await page.addScriptTag({content:read(f)});
  await page.evaluate(()=>{
   window.dashboard={participant:{id:'p'},balances:{capital:94684.8,yield_amount:5315.2,total:100000,available:100000},
    annual:[{year:'2026-S2',label:'2026 - Julio a diciembre',subtotal_label:'Subtotal registrado',capital:2100,yield:null,closed:false,period_state:'RECORDED'},
     {year:'2026',label:'2026 - Enero a junio',subtotal_label:'Subtotal a junio 2026',capital:4000,yield:300,closed:true,period_state:'CLOSED'}],
    period_balances:null,enrollment:{status:'Ahorrando',current_contribution_amount:300,frequency:'BIWEEKLY',enrollment_started_at:'2025-01-15'},history:[],withdrawals:[],actions:{},write_capabilities:{requests:false,beneficiaries:false}};
   window.SavingsRepository={getSelfIdentityKey:()=>'qa',getJoinContext:async()=>({can_join:false,upcoming:[]})};
   window.useSavingsStore=()=>({state:()=>({self:dashboard,selfPhase:'ready'}),loadSelf:async()=>{}});
   window.useSavingsBeneficiaries=()=>({phase:'ready',data:{beneficiaries:[]}});
   window.SavingsJoinAccess=()=>null;
   window.SavingsBalanceReadModel={select:s=>({status:'ready',value:s.self.balances.total,label:'$100,000.00'})};
   ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(SavingsScreen,{app:{back:()=>{}}}));
  });
  const open=page.locator('[data-savings-year="2026-S2"]'),closed=page.locator('[data-savings-year="2026"]');
  await open.waitFor();
  assert.equal(await open.locator('[data-savings-year-yield]').innerText(),'Se calcula al cierre del semestre');
  assert.equal(await open.locator('[data-savings-year-yield]').evaluate(b=>getComputedStyle(b).color),'rgb(154, 104, 19)');
  assert.equal(await closed.locator('[data-savings-year-yield]').innerText(),'$300.00');
  assert.equal(await open.getByText('—',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal scroll');
  await open.scrollIntoViewIfNeeded();await open.screenshot({path:path.join(out,'saver-current-semester-390.png')});
  report.checks.push('Pantalla del ahorrador: el semestre en curso dice «Se calcula al cierre del semestre» en vez de «—»; los periodos cerrados no cambian');
 }finally{await context.close();}
}

async function main(){try{
 fs.mkdirSync(out,{recursive:true});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 await panel(1440);await panel(390);await saver();
 assert.deepEqual(report.browserErrors,[]);assert.deepEqual(report.networkAttempts,[]);
 report.status='PASS';
}catch(error){report.failure={stage,message:error.message.split('Call log:')[0]};process.exitCode=1;}
finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({status:report.status,failure:report.failure,checks:report.checks.length,browserErrors:report.browserErrors,networkAttempts:report.networkAttempts.length}));}}
main();
