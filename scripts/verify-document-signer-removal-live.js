'use strict';
// H-DOCUMENT-SIGNER-REMOVAL-001 authenticated read-only publication check on https://sutiapp.com/.
// Every write is blocked at the network layer (REMOVE_SIGNER included): the check opens «Eliminar firmante»,
// reads the confirmation and cancels. Evidence keeps counts only (no names, tokens or document contents);
// screenshots of real data go to ../signer-removal-private, never to git.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.SUTIAPP_PLAYWRIGHT_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/document-signer-removal');
const privateDir=process.env.SIGNER_REMOVAL_PRIVATE||path.resolve(root,'../signer-removal-private');
const target='https://sutiapp.com/',version=/sutiapp-v(\d+)/.exec(fs.readFileSync(path.join(root,'sw.js'),'utf8'))[1];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),expectedBundle=sha(fs.readFileSync(path.join(root,'app/bundle.js')));
const report={status:'FAIL',target,checkedAt:new Date().toISOString(),version,writesAllowed:0,realDataInGit:false,viewports:[],blocked:[]};
const safe=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v)?v:'UNKNOWN';
let stage='init';
async function main(){
 let browser;
 try{
  const e=env(),supabase=new URL(e.SUPABASE_URL).origin;
  stage='published';
  const html=await(await fetch(target,{cache:'no-store'})).text();assert.equal(/src="(app\/bundle\.js\?v=[^"]+)"/.exec(html)?.[1],'app/bundle.js?v='+version,'PUBLISHED_VERSION_MISMATCH');
  const bundle=Buffer.from(await(await fetch(target+'app/bundle.js?v='+version,{cache:'no-store'})).arrayBuffer());assert.equal(sha(bundle),expectedBundle,'PUBLISHED_BUNDLE_MISMATCH');
  assert((await(await fetch(target+'sw.js?v='+version,{cache:'no-store'})).text()).includes('sutiapp-v'+version),'PUBLISHED_WORKER_MISMATCH');
  report.bundleSha256=expectedBundle;
  stage='login';
  const auth=await fetch(supabase+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:e.H005_TEST_EMAIL,password:e.H005_TEST_PASSWORD})});
  assert(auth.ok,'CONTROLLED_AUTH_FAILED');const session=await auth.json();
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-first-run','--disable-extensions']});
  fs.mkdirSync(privateDir,{recursive:true});
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(30000);
   const v={width,status:'FAIL'};report.viewports.push(v);let pageErrors=0,mutations=0;page.on('pageerror',()=>pageErrors++);
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),method=req.method();
    if(['GET','HEAD','OPTIONS'].includes(method))return route.continue();
    let body={};try{body=req.postDataJSON()||{};}catch(_){}
    if(url.origin===supabase&&url.pathname==='/auth/v1/token'&&url.searchParams.get('grant_type')==='refresh_token')return route.continue();
    if(url.origin===supabase&&url.pathname.startsWith('/rest/v1/rpc/')){
     const fn=url.pathname.split('/').pop();
     if(fn==='document_generation_command'){if(['DASHBOARD','LIST'].includes(body.p_action))return route.continue();mutations++;report.blocked.push({width,op:'document:'+safe(body.p_action)});return route.fulfill({status:403,contentType:'application/json',body:'{"message":"READ_ONLY_VERIFICATION"}'});}
     if(/^(get|list)_/.test(fn))return route.continue();
    }
    if(url.origin===supabase&&url.pathname==='/functions/v1/document-generation'&&['ASSET_ACCESS','LAYOUT_SYSTEM','LAYOUT_MANIFEST'].includes(body.action))return route.continue();
    if(url.origin===supabase&&url.pathname.startsWith('/storage/v1/object/sign/'))return route.continue();
    report.blocked.push({width,op:safe(url.pathname.split('/').pop())+(body.action?':'+safe(body.action):'')});
    return route.fulfill({status:403,contentType:'application/json',body:'{"message":"READ_ONLY_VERIFICATION"}'});
   });
   try{
    stage='session_'+width;await page.goto(target,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.SutiSupabase?.isConfigured());
    assert(await page.evaluate(async t=>!(await window.SutiSupabase.getClient().auth.setSession(t)).error,{access_token:session.access_token,refresh_token:session.refresh_token}),'BROWSER_SESSION_UNAVAILABLE');
    await page.waitForFunction(()=>window.AffiliateAuth?.getState().phase==='authenticated',null,{timeout:60000});
    stage='navigate_'+width;
    const later=page.getByRole('button',{name:'Ahora no',exact:true});if(await later.isVisible().catch(()=>false))await later.click();
    const module=page.locator('[data-admin-module="document_generation"]'),screen=page.locator('[data-admin-view="document_generation"]');
    if(!await screen.isVisible().catch(()=>false)&&!await module.isVisible().catch(()=>false)){
     const admin=page.getByRole('button',{name:'Admin',exact:true});if(await admin.isVisible().catch(()=>false))await admin.click();
     else{const shortcut=page.getByRole('button',{name:'Ir al Panel Administrativo',exact:true});if(await shortcut.isVisible().catch(()=>false))await shortcut.click();}
    }
    await page.waitForFunction(()=>['[data-admin-module="document_generation"]','[data-admin-view="document_generation"]'].some(s=>[...document.querySelectorAll(s)].some(n=>n.getClientRects().length)));
    if(!await screen.isVisible())await module.click();await screen.locator('h1').waitFor();
    stage='signers_'+width;
    await page.getByRole('navigation',{name:'Secciones'}).getByRole('button',{name:/^Firmantes/}).click();
    const cards=page.locator('.df-fi');await cards.first().waitFor();v.signerCards=await cards.count();
    await cards.first().getByRole('button',{name:'Editar',exact:true}).click();
    const editor=page.getByRole('dialog',{name:'Editar firmante',exact:true});await editor.waitFor();
    const remove=editor.getByRole('button',{name:'Eliminar firmante',exact:true});await remove.waitFor();v.removeButtonEnabled=await remove.isEnabled();assert(v.removeButtonEnabled,'REMOVE_BUTTON_DISABLED');
    v.editorActionsInsideViewport=await editor.locator('.df-ov__f button').evaluateAll(ns=>ns.every(n=>{const r=n.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));assert(v.editorActionsInsideViewport,'EDITOR_ACTIONS_OUTSIDE_VIEWPORT');
    await page.screenshot({path:path.join(privateDir,'live-editor-'+width+'.png')});
    stage='confirm_'+width;await remove.click();
    const confirm=page.getByRole('dialog',{name:'Eliminar firmante',exact:true});await confirm.waitFor();
    v.affectedDocuments=await confirm.locator('.df-chip').count();v.emptyDocumentWarning=await confirm.locator('.df-alert--warn').count()>0;
    assert.match(await confirm.locator('.df-alert--info').innerText(),/Los PDF ya emitidos no cambian/);
    v.confirmActionsInsideViewport=await confirm.locator('.df-ov__f button').evaluateAll(ns=>ns.every(n=>{const r=n.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));assert(v.confirmActionsInsideViewport,'CONFIRM_ACTIONS_OUTSIDE_VIEWPORT');
    await page.screenshot({path:path.join(privateDir,'live-confirm-'+width+'.png')});
    stage='cancel_'+width;await confirm.getByRole('button',{name:'Cancelar',exact:true}).click();await editor.waitFor();
    await editor.getByRole('button',{name:'Cancelar',exact:true}).click();await editor.waitFor({state:'detached'});
    assert.equal(await cards.count(),v.signerCards,'SIGNER_CARDS_CHANGED');
    stage='configuration_'+width;await page.getByRole('navigation',{name:'Secciones'}).getByRole('button',{name:/^Firmas por programa/}).click();
    v.programCards=await page.locator('.df-pr').count();assert(v.programCards>0,'PROGRAM_CARDS_MISSING');
    assert.equal(mutations,0,'UNEXPECTED_MUTATION');assert.equal(pageErrors,0,'BROWSER_ERRORS');v.pageErrors=0;v.mutationAttempts=0;v.status='PASS';
   }finally{await context.close();}
  }
  report.status='PASS';
 }catch(error){const first=String(error.message||'').split('\n')[0];report.failure={stage,code:/^[A-Z][A-Z0-9_]+$/.test(first)?first:'LIVE_CHECK_FAILED',detail:first.slice(0,160)};process.exitCode=1;}
 finally{if(browser)await browser.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'live-browser.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,1));}
}
main();
