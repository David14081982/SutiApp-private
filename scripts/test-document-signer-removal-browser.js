'use strict';
// H-DOCUMENT-SIGNER-REMOVAL-001. Synthetic admin UI in a real browser. No production network.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core'),Babel=require(process.env.BABEL_STANDALONE_PATH||'C:/tmp/babel-standalone-7.29.0.min.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/document-signer-removal'),file='app/screens-admin-document-generation.jsx',source=fs.readFileSync(path.join(root,file),'utf8');
const compile=s=>Babel.transform(s,{presets:['react'],sourceType:'script'}).code;
const result={status:'FAIL',syntheticOnly:true,sourceHashes:{[file]:crypto.createHash('sha256').update(source).digest('hex')},externalRequests:[],pageErrors:[],viewports:{}};
let browser;
async function main(){try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>result.pageErrors.push(e.message));
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!=='http://127.0.0.1'){if(/^https?:/.test(u.protocol)){result.externalRequests.push(u.origin);return route.abort();}return route.continue();}if(u.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body style="margin:0"><div id="root"></div></body></html>'});return route.abort();});
  await page.goto('http://127.0.0.1/fixture');for(const f of ['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js','app/document-generation-design.js'])await page.addScriptTag({content:fs.readFileSync(path.join(root,f),'utf8')});
  await page.evaluate(()=>{
   // Synthetic roster mirroring the reported case: "Uno" is the only signer of Farmacia and Donativos.
   const people=[['uno','Firmante Uno','Cargo uno'],['dos','Firmante Dos','Cargo dos'],['tres','Firmante Tres','Cargo tres']].map(([id,full_name,title])=>({id,person_id:'person-'+id,version:1,full_name,title,asset_id:null,valid_from:'2020-01-01',valid_until:null,enabled:true}));
   const template={id:'letterhead',name:'Membrete sintético',active:true,version:1,asset_id:null,valid_from:'2020-01-01',margins:{top:34,bottom:28,left:22,right:22},page_size:{width:612,height:792}};
   const scopes=[['membership','MEMBERSHIP_APPROVAL',['uno','dos','tres']],['auto','PROGRAM_FINANCING_APPROVAL',['dos','uno']],['farma','PROGRAM_FINANCING_APPROVAL',['uno']],['donativos','PROGRAM_FINANCING_APPROVAL',['uno']],['caja','SAVINGS_WITHDRAWAL_APPROVAL',['dos','tres']]];
   window.qaBase={templates:[template],signers:people,signer_versions:people.map(({asset_id,...v})=>v),programs:['auto','farma','donativos'],
    configurations:scopes.map(([program,document_type,ids])=>({id:program+'-config',program,document_type,template_id:template.id,follow_active:false,valid_from:'2020-01-01',valid_until:null,signers:ids.map(id=>({version_id:id,role:'Autoriza'}))})),
    layout_assignments:scopes.map(([program,document_type])=>({id:program+'-assignment',program,document_type,fund_key:'',layout_id:program+'-layout',layout_name:'Diseño '+program,layout_version:1,template_id:template.id,template_name:template.name,template_version:1})),
    permissions:Object.fromEntries(['read','retry','config.read','templates.write','signers.write','signatures.read','signatures.write','config.write'].map(k=>[k,true]))};
   window.qaRoot=ReactDOM.createRoot(document.getElementById('root'));
   window.qaMount=(permissions={})=>{
    window.qaDashboard=structuredClone(qaBase);Object.assign(qaDashboard.permissions,permissions);window.qaCalls=[];window.qaFail=null;
    window.DocumentGenerationRepository={context:()=> 'qa',dashboard:async()=>structuredClone(qaDashboard),list:async()=>[],asset:async()=>({url:'about:blank'}),
     command:async(action,data)=>{qaCalls.push({action,data:structuredClone(data)});if(qaFail){const e=Error(qaFail);qaFail=null;throw e;}
      if(action!=='REMOVE_SIGNER')throw Error('UNEXPECTED_ACTION');const person=qaDashboard.signers.find(s=>s.id===data.id).person_id;qaDashboard.signers=qaDashboard.signers.filter(s=>s.person_id!==person);
      qaDashboard.configurations=qaDashboard.configurations.map(c=>({...c,signers:c.signers.filter(x=>'person-'+x.version_id!==person)}));return {id:data.id};}};
    window.DocumentLayoutRepository={request:async(action,payload)=>{qaCalls.push({action,data:structuredClone(payload)});if(action!=='LAYOUT_CONFIGURE')throw Error('UNEXPECTED_ACTION');const c=qaDashboard.configurations.find(x=>x.program===payload.program&&x.document_type===payload.document_type);c.signers=payload.signers;return {id:payload.id};}};
    qaRoot.render(React.createElement(window.AdminDocumentGeneration,{key:Math.random(),app:{},onBack:()=>{}}));
   };
  });
  await page.addScriptTag({content:compile(source)});
  const calls=()=>page.evaluate(()=>qaCalls);
  const openEditor=async name=>{await page.getByRole('button',{name:/^Firmantes/}).click();await page.locator('.df-fi').filter({hasText:name}).getByRole('button',{name:'Editar',exact:true}).click();const editor=page.getByRole('dialog',{name:'Editar firmante',exact:true});await editor.waitFor();return editor;};
  await page.evaluate(()=>qaMount());
  let editor=await openEditor('Firmante Uno');const remove=editor.getByRole('button',{name:'Eliminar firmante',exact:true});assert.equal(await remove.isEnabled(),true);
  fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'editor-'+width+'.png')});
  await remove.click();let confirm=page.getByRole('dialog',{name:'Eliminar firmante',exact:true});await confirm.waitFor();
  const chips=await confirm.locator('.df-chip').allTextContents();
  assert.deepEqual(chips.sort(),['Autos · Financiamiento autorizado','Donativos · Financiamiento autorizado','Farmacia · Financiamiento autorizado','Membresías · Solicitud de membresía autorizada']);
  const warn=await confirm.locator('.df-alert--warn').innerText();assert.match(warn,/sin firmantes/);assert.match(warn,/Farmacia · Financiamiento autorizado/);assert.match(warn,/Donativos · Financiamiento autorizado/);assert.doesNotMatch(warn,/Autos|Membresías/);
  assert.match(await confirm.locator('.df-alert--info').innerText(),/Los PDF ya emitidos no cambian/);
  fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'confirm-'+width+'.png')});
  // Cancel returns to the editor without any write.
  await confirm.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('dialog',{name:'Editar firmante',exact:true}).waitFor();assert.deepEqual(await calls(),[]);
  // A backend refusal stays visible in the confirmation; the retry succeeds.
  await page.getByRole('dialog',{name:'Editar firmante',exact:true}).getByRole('button',{name:'Eliminar firmante',exact:true}).click();confirm=page.getByRole('dialog',{name:'Eliminar firmante',exact:true});await confirm.waitFor();
  await page.evaluate(()=>{qaFail='DOCUMENT_SIGNER_CHANGED';});await confirm.getByRole('button',{name:'Eliminar firmante',exact:true}).click();
  await confirm.getByRole('alert').waitFor();assert.match(await confirm.getByRole('alert').innerText(),/El firmante cambió mientras lo revisabas/);
  await confirm.getByRole('button',{name:'Eliminar firmante',exact:true}).click();await confirm.waitFor({state:'detached'});
  assert.deepEqual((await calls()).map(c=>[c.action,c.data]),[['REMOVE_SIGNER',{id:'uno'}],['REMOVE_SIGNER',{id:'uno'}]]);
  await page.locator('.df-fi').filter({hasText:'Firmante Dos'}).waitFor();assert.equal(await page.locator('.df-fi').filter({hasText:'Firmante Uno'}).count(),0);assert.equal(await page.locator('.df-fi').count(),2);
  await page.screenshot({path:path.join(out,'after-'+width+'.png')});
  // A document left with no signers can still be configured and saved (any number of signers).
  await page.getByRole('button',{name:/^Firmas por programa/}).click();const farma=page.locator('.df-pr').filter({has:page.locator('.df-pr__n',{hasText:/^Farmacia$/})});
  assert.equal(await farma.locator('.df-pr__name').count(),0);await farma.getByRole('button',{name:'Configurar',exact:true}).click();
  const config=page.getByRole('dialog',{name:/^Configurar · Farmacia/});await config.waitFor();assert.equal(await config.locator('.df-ord__row').count(),0);
  for(const label of ['Vista previa','Guardar configuración'])assert.equal(await config.getByRole('button',{name:label,exact:true}).isEnabled(),true,label);
  await page.evaluate(()=>{qaCalls=[];});await config.getByRole('button',{name:'Guardar configuración',exact:true}).click();await config.waitFor({state:'detached'});
  const saved=await calls();assert.equal(saved.length,1);assert.equal(saved[0].action,'LAYOUT_CONFIGURE');assert.equal(saved[0].data.program,'farma');assert.deepEqual(saved[0].data.signers,[]);
  // Without configuration write the removal is offered but disabled; a new signer has no removal.
  await page.evaluate(()=>qaMount({'config.write':false}));editor=await openEditor('Firmante Dos');assert.equal(await editor.getByRole('button',{name:'Eliminar firmante',exact:true}).isDisabled(),true);
  await editor.getByRole('button',{name:'Cancelar',exact:true}).click();await page.evaluate(()=>qaMount());await page.getByRole('button',{name:/^Firmantes/}).click();await page.getByRole('button',{name:'Agregar firmante',exact:true}).click();
  const created=page.getByRole('dialog',{name:'Nuevo firmante',exact:true});await created.waitFor();assert.equal(await created.getByRole('button',{name:'Eliminar firmante',exact:true}).count(),0);
  result.viewports[width]={status:'PASS',confirmationListsDocuments:4,zeroSignerWarning:['Farmacia','Donativos'],cancelWritesNothing:true,errorVisibleThenRetry:true,cardRemoved:true,zeroSignerConfigurationSaves:true,permissionGate:true,newSignerHasNoRemoval:true};
  await context.close();
 }
 assert.equal(result.externalRequests.length,0);assert.equal(result.pageErrors.length,0);result.status='PASS';
 }catch(e){result.failure=e.stack;process.exitCode=1;}finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status:result.status,viewports:Object.keys(result.viewports),failure:result.failure?.split('\n').slice(0,4).join('\n')},null,1));}}
main();
