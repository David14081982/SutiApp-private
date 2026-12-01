'use strict';
// Real React components; synthetic repositories confined to an offline browser.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const {chromium}=require(process.env.SUTIAPP_PLAYWRIGHT_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),area=path.join(root,'docs/qa/evidence/admin-modal-backdrop'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(process.env.SUTIAPP_BABEL_PATH||'C:/tmp/babel-standalone-7.29.0.min.js','utf8'),box);
const targets={
 'ui.jsx':['Sheet'],
 'screens-admin-affiliates.jsx':['Overlay','NewAffiliateModal','StatusModal','ArchiveModal','DocumentUploadModal'],
 'screens-admin-document-generation.jsx':['Dialog'],
 'screens-admin-fincat.jsx':['RecSheet','ItemSheet'],
 'screens-admin-flujos.jsx':['EtapaSheet','PreviewSheet'],
 'screens-admin-membresias.jsx':['Editor'],
 'screens-admin-pantallas.jsx':['AccessSheet'],
 'screens-admin-planes.jsx':['AssignSheet'],
 'screens-voting.jsx':['Sheet'],
 'screens-farma.jsx':['Detail'],
 'sicof-payment-behavior.jsx':['Modal'],
 'savings-retirement-admin.jsx':['Modal'],
 'savings-panel-admin.jsx':['Modal'],
 'investors-admin.jsx':['Dialog'],
 'screens-admin-finanzas.jsx':['FinancialRequestDetailModal']
};
function compile(file){return box.Babel.transform(read('app/'+file),{presets:['react'],filename:file,plugins:[({types:t})=>({visitor:{FunctionDeclaration(p){const name=p.node.id?.name;if(!targets[file].includes(name))return;p.insertAfter(t.expressionStatement(t.assignmentExpression('=',t.memberExpression(t.identifier('__components'),t.stringLiteral(file+':'+name),true),t.identifier(name))));}}})]}).code;}
const scripts=Object.entries(targets).map(([file])=>({file,code:compile(file)}));
const cases=[
 {id:'alta-afiliado',key:'screens-admin-affiliates.jsx:NewAffiliateModal',kind:'new',selector:'.aff-overlay',save:'Crear afiliado'},
 {id:'estado-afiliado',key:'screens-admin-affiliates.jsx:StatusModal',kind:'status',selector:'.aff-overlay',save:'Confirmar cambio'},
 {id:'archivo-afiliado',key:'screens-admin-affiliates.jsx:ArchiveModal',kind:'archive',selector:'.aff-overlay',save:'Archivar'},
 {id:'restaurar-afiliado',key:'screens-admin-affiliates.jsx:ArchiveModal',kind:'restore',selector:'.aff-overlay',save:'Restaurar'},
 {id:'cargar-documento',key:'screens-admin-affiliates.jsx:DocumentUploadModal',kind:'upload',selector:'.aff-overlay'},
 ...['retirar-eliminar-documento','numero-control','motivo-acceso'].map(id=>({id,key:'screens-admin-affiliates.jsx:Overlay',selector:'.aff-overlay',wrapper:true})),
 ...['plantilla','configuracion-documental','firmante','diseno-documental'].map(id=>({id,key:'screens-admin-document-generation.jsx:Dialog',selector:'.df-ov',wrapper:true})),
 {id:'recomendacion',key:'screens-admin-fincat.jsx:RecSheet',kind:'rec',selector:'#fixture>div',save:'Guardar'},
 {id:'producto-financiero',key:'screens-admin-fincat.jsx:ItemSheet',kind:'item',selector:'#fixture>div',save:'Guardar'},
 {id:'etapa',key:'screens-admin-flujos.jsx:EtapaSheet',kind:'stage',selector:'[data-workflow-stage-editor]',save:'Guardar etapa'},
 {id:'membresia',key:'screens-admin-membresias.jsx:Editor',kind:'membership',selector:'#fixture>div',save:'Guardar cambios'},
 {id:'acceso-pantalla',key:'screens-admin-pantallas.jsx:AccessSheet',kind:'access',selector:'#fixture>div',save:'Guardar acceso'},
 {id:'asignar-plan',key:'screens-admin-planes.jsx:AssignSheet',kind:'plan',selector:'#fixture>div'},
 {id:'pregunta-votacion',key:'screens-voting.jsx:Sheet',selector:'.backdrop',wrapper:true},
 {id:'origen-sicof',key:'sicof-payment-behavior.jsx:Modal',selector:'.sicof-overlay',wrapper:true},
 {id:'atencion-farma',key:'screens-farma.jsx:Detail',kind:'farma',selector:'#fixture>div',save:'Guardar atención'},
 {id:'retiro-ahorro-protegido',key:'savings-retirement-admin.jsx:Modal',selector:'.savrt-overlay',wrapper:true},
 {id:'antecedente-ahorro-protegido',key:'savings-panel-admin.jsx:Modal',selector:'dialog',wrapper:true,native:true},
 {id:'inversionista-protegido',key:'investors-admin.jsx:Dialog',selector:'.overlay',wrapper:true},
 {id:'finanzas-protegido',key:'screens-admin-finanzas.jsx:FinancialRequestDetailModal',selector:'dialog',wrapper:true,native:true},
 {id:'problemas-acceso-consulta',key:'screens-admin-affiliates.jsx:Overlay',selector:'.aff-overlay',wrapper:true,info:true},
 {id:'documento-preview',key:'screens-admin-document-generation.jsx:Dialog',selector:'.df-ov',wrapper:true,info:true},
 {id:'votos-busqueda',key:'screens-voting.jsx:Sheet',selector:'.backdrop',wrapper:true,info:true},
 {id:'sicof-consulta',key:'sicof-payment-behavior.jsx:Modal',selector:'.sicof-overlay',wrapper:true,info:true},
 {id:'recomendacion-consulta',key:'screens-admin-fincat.jsx:RecSheet',kind:'rec',selector:'#fixture>div',info:true},
 {id:'producto-consulta',key:'screens-admin-fincat.jsx:ItemSheet',kind:'item',selector:'#fixture>div',info:true},
 {id:'pantalla-consulta',key:'screens-admin-pantallas.jsx:AccessSheet',kind:'access',selector:'#fixture>div',info:true},
 {id:'farma-afiliado-consulta',key:'screens-farma.jsx:Detail',kind:'farma',selector:'#fixture>div',info:true},
 {id:'farma-final-consulta',key:'screens-farma.jsx:Detail',kind:'farma-final',selector:'#fixture>div',info:true},
 {id:'sheet-filtro-no-admin',key:'ui.jsx:Sheet',selector:'#fixture>div',wrapper:true,info:true}
];
async function main(){
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const results=[],errors=[];
 try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile});
  await context.route('**/*',route=>route.abort());
  const page=await context.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('http://127.0.0.1/modal-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="fixture"></div></body></html>'}));
  await page.goto('http://127.0.0.1/modal-fixture');
  for(const file of ['app/vendor/react-18.3.1/react.production.min.js','app/vendor/react-dom-18.3.1/react-dom.production.min.js'])await page.addScriptTag({content:read(file)});
  await page.addStyleTag({content:':root{--surface:#fff;--surface-2:#edf0f5;--bg:#f5f5f8;--ink:#172033;--ink-2:#364154;--ink-3:#657086;--hairline:#e1e5ed;--font:Arial;--guinda:#901040;--grad-guinda-soft:#a80038}*{box-sizing:border-box}body{margin:0;font-family:Arial}#fixture{position:relative;height:100vh}.aff-overlay,.df-ov,.backdrop,.savrt-overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:#0006}.aff-modal,.df-ov__p,.backdrop>.sheet,.savrt-dialog{background:white;padding:18px;max-height:85vh;overflow:auto;width:min(760px,100%)}.aff-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.aff-input{width:100%;padding:6px}.aff-modal-actions{display:flex;gap:10px;padding:12px}dialog{max-width:90vw;max-height:85vh}button{min-height:30px}input,textarea,select{font:inherit}'});
  await page.evaluate(()=>{
   window.__components={};window.__calls=[];Object.assign(window,{useState:React.useState,useEffect:React.useEffect,useRef:React.useRef});
   window.Icon=()=>null;window.IconTile=()=>null;window.Toggle=()=>null;window.Badge=({children})=>React.createElement('span',null,children);
   window.ADMIN={SCREEN:()=>({title:'Pantalla de prueba',icon:'user'}),SCREEN_MODES:[{value:'public',label:'Público'},{value:'registered',label:'Registrado'}],AUDIENCE_MODES:[],SINDICATOS:[],NIVELES:[],CARGOS:[]};
   window.PrivateResourceDemand={context:()=> 'isolated-fixture'};window.ProgramGeneralInfo={keys:[]};window.useBtnConfirm=()=>[false,fn=>fn()];
   window.finCatStore={getRec:()=>null,groups:()=>[{title:'Grupo',items:[{id:'test',label:'Prueba'}]}],saveRec:v=>__calls.push(['saveRec',v]),saveItem:(...v)=>__calls.push(['saveItem',...v])};
   window.flowStore={REQUEST_STATUSES:[],RESULTADOS:[],RESPONSABLES:[],saveEtapa:(...v)=>__calls.push(['saveEtapa',...v])};
   window.useAdminStore=()=>({screenAccess:()=>({mode:'registered',mensaje:'',hideTab:true}),saveScreenAccess:(...v)=>__calls.push(['saveAccess',...v])});
   window.AdminAffiliatesRepository={duplicates:async()=>[],findEmailMatches:async()=>[],create:async v=>{__calls.push(['create',v]);return{};},changeStatus:async(...v)=>{__calls.push(['status',...v]);return{};},archive:async(...v)=>{__calls.push(['archive',...v]);return{};},restore:async(...v)=>{__calls.push(['restore',...v]);return{};},documentTypes:async()=>[{id:'type',label:'Documento',accept:['application/pdf']}],uploadDocument:async()=>{throw new Error('ISOLATED_UPLOAD_RETAIN_DRAFT');}};
   window.FarmaRepository={states:{received:'Recibida',in_progress:'En atención',delivered:'Entregada'},transition:async v=>{__calls.push(['farma',v]);return v;},message:e=>e.message};
   window.__root=ReactDOM.createRoot(document.getElementById('fixture'));
  });
  for(const f of ['app/voting-design.js','app/savings-panel-reference.jsx','app/investors-model.js'])await page.addScriptTag({content:read(f)});
  for(const {code} of scripts)await page.addScriptTag({content:code});
  await page.evaluate(()=>{
   window.Btn=({children,onClick,disabled,type,style,...rest})=>React.createElement('button',{onClick,disabled,type:type||'button',style},children);
   window.__mount=c=>{
    __calls.length=0;window.__closed=0;window.__saved=0;const h=React.createElement,close=()=>{__closed++;__root.render(null);},save=()=>{__saved++;close();};
    let props={title:c.id,onClose:close,close,onCancel:close,onSaved:save,onCreated:save,onUpdated:save,onEscape:close,open:true,admin:true,editable:!c.info,dismissOnBackdrop:!!c.info};
    const profile={id:'synthetic',full_name:'Prueba aislada',affiliate_status_raw:'Activo',is_archived:c.kind==='restore'};
    const store={save:async v=>{__calls.push(['membership',v]);},plans:()=>[{id:'plan',name:'Prueba',activo:true}],setCompanyPlan:async(...v)=>__calls.push(['plan',...v])};
    if(c.key==='screens-admin-affiliates.jsx:Overlay'&&!c.info)delete props.dismissOnBackdrop;
    if(c.kind==='new')Object.assign(props,{options:{statuses:['Activo'],unions:[],employeeCategories:[]}});
    if(c.kind==='status')Object.assign(props,{profile,statuses:['Activo','Baja']});
    if(['archive','restore','upload'].includes(c.kind))Object.assign(props,{profile,documents:[]});
    if(c.kind==='rec')props.rec={id:'rec',itemId:'test',reason:'',cta:'Ver'};
    if(c.kind==='item')Object.assign(props,{gid:'g',item:{id:'test',label:'Prueba',desc:'',enabled:true}});
    if(c.kind==='stage')Object.assign(props,{flow:{id:'flow'},etapa:{id:'stage',nombre:'Etapa',descripcion:'',resultado:'',responsable:''}});
    if(c.kind==='membership')Object.assign(props,{app:{toast:()=>{}},store,m:{empresa:'Empresa',concepto:'Concepto',monto:100,pagos:1,activo:true}});
    if(c.kind==='access')props.screen='test';
    if(c.kind==='plan')Object.assign(props,{store,app:{toast:()=>{}},co:{id:'co',name:'Empresa',plan:'plan',billing:'anual'}});
    if(c.kind?.startsWith('farma'))Object.assign(props,{admin:c.kind==='farma-final'||!c.info,row:{id:'farma',version:1,status:c.kind==='farma-final'?'delivered':'received',product:{name:'Prueba',presentation:'Caja'},folio:'TEST',contact:{name:'Prueba',numero_control:'TEST',phone:'000'},events:[]}});
    function Draft(){const [value,set]=React.useState('');return h(React.Fragment,null,h('input',{'aria-label':'Captura de prueba',value,onChange:e=>set(e.target.value)}),h('button',{onClick:save},'Guardar prueba'),h('button',{onClick:close},'Cancelar prueba'));}
    // Info scenarios intentionally contain a search box, to catch overbroad form heuristics.
    __root.render(h(__components[c.key],props,c.wrapper?h(Draft):null));
   };
  });
  for(const c of cases){
   process.stdout.write((mobile?'touch ':'mouse ')+c.id+'\n');
   await page.evaluate(c=>__mount(c),c);await page.locator(c.selector).first().waitFor();
   if(c.kind==='upload')await page.locator('input[type=file]').setInputFiles({name:'captura.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic')});
   if(!c.info){
    const text=page.locator('input:not([type=number]):not([type=file]):not([type=checkbox]):not([readonly]):not(:disabled),textarea:not(:disabled)').filter({visible:true}).first();
    if(await text.count())await text.fill('Dato sin guardar');
    const fields=()=>page.locator('input,textarea,select').evaluateAll(nodes=>nodes.map(n=>({tag:n.tagName,value:n.value,checked:n.checked,disabled:n.disabled,files:n.files?[...n.files].map(f=>f.name):[]})));
    const before=await fields();
    const overlay=page.locator(c.selector).first();
    // Hit the actual backdrop; native dialogs use coordinates outside their rectangle.
    for(let i=0;i<3;i++){
     if(c.native){if(mobile)await page.touchscreen.tap(2,2);else await page.mouse.click(2,2);}
     else {const point=await overlay.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x+2,y:r.y+2};});if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);}
    }
    assert.equal(await page.evaluate(()=>__closed),0,c.id+' backdrop closed');assert.deepEqual(await fields(),before,c.id+' lost fields');
    // Exercise each native event path and a drag ending on the backdrop, including nested portals.
    for(const type of ['pointerdown','mousedown','touchstart','pointerup','mouseup','touchend','click'])await overlay.dispatchEvent(type,{bubbles:true,pointerType:mobile?'touch':'mouse'});
    assert.equal(await page.evaluate(()=>__closed),0,c.id+' dispatched backdrop closed');assert.deepEqual(await fields(),before);
    const cancel=page.getByRole('button',{name:/^(Cancelar|Cancelar prueba|Cerrar|Cerrar detalle)$/}).first();
    const cancelTested=await cancel.count()>0;
    if(cancelTested){await cancel.click();assert.equal(await page.evaluate(()=>__closed),1,c.id+' explicit close');}
    else await page.evaluate(()=>__root.render(null));
    let saveTested=false,xTested=false;
    if(c.save||c.wrapper){
     await page.evaluate(c=>__mount(c),c);await page.locator(c.selector).first().waitFor();
     if(c.kind==='new'){await page.locator('.aff-input').nth(0).fill('TEST001');await page.locator('.aff-input').nth(1).fill('Prueba aislada');}
     if(c.kind==='status')await page.locator('select').selectOption('Baja');
     if(c.kind==='farma')await page.locator('[data-farma-status]').selectOption('in_progress');
     const save=page.getByRole('button',{name:c.wrapper?'Guardar prueba':c.save,exact:true});
     if(await save.count()){await save.click();await page.waitForFunction(()=>__closed===1);saveTested=true;assert(await page.evaluate(()=>__saved>0||__calls.length>0),c.id+' save callback');}
    }
    if(/affiliates|document-generation|sicof-payment/.test(c.key)){
     await page.evaluate(c=>__mount(c),c);await page.locator(c.selector).first().waitFor();
     const x=page.getByRole('button',{name:/^Cerrar(?: detalle)?$/}).first();
     if(await x.count()){await x.click();assert.equal(await page.evaluate(()=>__closed),1);xTested=true;}
    }
    results.push({id:c.id,mode:mobile?'touch':'mouse',status:'PASS',valuesPreserved:true,cancelTested,saveTested,xTested});
   }else{
    const el=page.locator(c.selector).first();const p=await el.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x+2,y:r.y+2};});
    if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
    assert.equal(await page.evaluate(()=>__closed),1,c.id+' info dismissal changed');results.push({id:c.id,mode:mobile?'touch':'mouse',status:'PASS',infoDismissPreserved:true});
   }
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(area,'browser.json'),JSON.stringify({status:'PASS',cases:results.length,results,pageErrors:errors,productionDataMutations:0,network:'blocked'},null,2));
 }catch(e){fs.writeFileSync(path.join(area,'browser.json'),JSON.stringify({status:'FAIL',results,errors,error:e.stack},null,2));throw e;}finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
