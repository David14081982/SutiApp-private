'use strict';
// H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 real browser check on the deployed app, READ ONLY: login as the authorized
// admin test account, Admin > Ahorro > Reporte JC, open the «Retiros» window of one folio. Nothing is typed or
// clicked inside the window and every writer is blocked (a blocked write fails the run).
//   pending   : the folio has an approved app request: the window shows «¿Seguirá ahorrando?», exactly one
//               «Marcar entregado» button, and the loan check (Edge savings-jc-loans) answers 200.
//   delivered : after `deliver`, the same window has no «Marcar entregado» button and the same rows.
// Usage: node scripts/test-savings-jc-withdrawal-delivery-live.js <pending|delivered> <base-url> <folio> <private-folder-outside-repo>
// The screenshot and the request ref are private (real names and amounts): they stay in the private folder.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-withdrawal-delivery');
const [mode,base,folio,privateDir]=process.argv.slice(2);
const VERSION='2026121604';
const report={status:'FAIL',mode,base,checks:[],blockedWrites:[],browserErrors:[]};
let browser,stage='setup';
async function main(){try{
 assert(['pending','delivered'].includes(mode)&&/^https?:\/\//.test(base||'')&&/^\d+$/.test(folio||''),'USAGE');
 assert(privateDir&&!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');fs.mkdirSync(privateDir,{recursive:true});
 const memo=path.join(privateDir,'entrega-en-vivo.json');
 const e=env();browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',x=>report.browserErrors.push(x.message.slice(0,200)));
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();
  if(/\/functions\/v1\//.test(u.pathname)){const fn=u.pathname.split('/').pop();if(fn==='financial-legacy'&&m!=='OPTIONS'){report.blockedWrites.push({endpoint:fn});return route.abort();}}
  if(/\/rpc\/(apply_admin_savings_jc_import|save_admin_savings_jc_|admin_)/.test(u.pathname)){report.blockedWrites.push({endpoint:u.pathname.split('/').pop(),method:m});return route.abort();}
  if(/\/rest\/v1\//.test(u.pathname)&&!/\/rpc\//.test(u.pathname)&&!['GET','HEAD','OPTIONS'].includes(m)){report.blockedWrites.push({endpoint:u.pathname.split('/').pop(),method:m});return route.abort();}
  return route.continue();});
 stage='open';await page.goto(base,{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('script[src*="app/bundle.js"]').getAttribute('src'),'app/bundle.js?v='+VERSION);
 report.checks.push('The deployed page loads bundle v'+VERSION);
 stage='login';await page.locator('input[type=email]').fill(e.H005_TEST_EMAIL);await page.locator('input[type=password]').fill(e.H005_TEST_PASSWORD);await page.locator('button[type=submit]').click();
 await page.waitForFunction(()=>window.AffiliateAuth?.getState().phase==='authenticated',null,{timeout:90000});
 stage='admin_savings';await page.locator('[data-app-tab="admin"]').click();await page.locator('[data-admin-desktop-sidebar]').waitFor();
 const dismiss=page.getByRole('button',{name:'Ahora no',exact:true});if(await dismiss.isVisible())await dismiss.click();
 const group=page.locator('[data-admin-sidebar-group="savings"]');if(await group.getAttribute('aria-expanded')==='false')await group.click();
 await page.locator('[data-admin-sidebar-module="savings"]').click();await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 stage='grid';await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();
 await page.locator('[data-savings-jc-grid] tbody tr[data-pid]').first().waitFor({timeout:90000});
 await page.getByRole('textbox',{name:'Buscar por folio o nombre'}).fill(folio);
 const row=page.locator('[data-savings-jc-grid] tbody tr[data-pid]').filter({has:page.locator('th.jc-folio',{hasText:new RegExp('^'+folio+'$')})});
 assert.equal(await row.count(),1,'FOLIO_ROW');
 stage='open_detail';
 const loans=page.waitForResponse(r=>/\/functions\/v1\/savings-jc-loans$/.test(new URL(r.url()).pathname)&&r.request().method()==='POST',{timeout:60000});
 await row.locator('td.jc-ret').click();
 const dialog=page.locator('[data-savings-jc-grid] dialog[data-jc-withdrawals]');await dialog.waitFor();
 const loanStatus=(await loans).status();assert.equal(loanStatus,200,'LOAN_CHECK_STATUS');
 await page.waitForTimeout(500);
 const info=await dialog.evaluate(d=>{const r=d.getBoundingClientRect();return {modal:d.matches(':modal'),width:Math.round(r.width),
  head:[...d.querySelectorAll('.svp-jc-wrow.is-head span')].map(s=>s.textContent),rows:d.querySelectorAll('[data-withdrawal]:not([data-withdrawal="new"])').length,
  deliver:[...d.querySelectorAll('[data-jc-deliver]')].map(b=>({ref:b.getAttribute('data-jc-deliver'),text:b.textContent,row:b.closest('[data-withdrawal]')?.getAttribute('data-withdrawal')})),
  loanUnavailable:!!d.querySelector('[data-jc-loan="unavailable"]'),note:/lo registra como entregado/.test(d.textContent)};});
 assert(info.modal&&info.width>=900&&info.width<=960,JSON.stringify({modal:info.modal,width:info.width}));
 assert(info.head.includes('¿Seguirá ahorrando?'),'CONTINUE_HEADER');assert(info.note,'DELIVERED_NOTE');assert(!info.loanUnavailable,'LOAN_CHECK_UNAVAILABLE');
 report.detail={modal:true,width:info.width,withdrawalRows:info.rows,deliverButtons:info.deliver.length,loanCheckStatus:loanStatus};
 report.checks.push('The Retiros window is a modal of '+info.width+' px with «¿Seguirá ahorrando?» and the «registra como entregado» note');
 report.checks.push('The loan check (Edge savings-jc-loans) answers 200 and no «unavailable» notice is shown');
 if(mode==='pending'){
  assert.equal(info.deliver.length,1,'ONE_DELIVER_BUTTON');const b=info.deliver[0];
  assert(b.text==='Marcar entregado'&&b.ref===b.row&&/^APP:/.test(b.ref),'DELIVER_BUTTON_ROW');
  const fixed=await dialog.locator(`[data-withdrawal="${b.ref}"] [data-jc-continua]`).first().evaluate(x=>({tag:x.tagName,value:x.getAttribute('data-jc-continua')}));
  report.detail.pendingContinue=fixed;
  fs.writeFileSync(memo,JSON.stringify({ref:b.ref,rows:info.rows},null,2));
  report.checks.push('Exactly one «Marcar entregado» button, on the approved app request row (not clicked)');
 }else{
  assert.equal(info.deliver.length,0,'NO_DELIVER_BUTTON');
  const prev=JSON.parse(fs.readFileSync(memo,'utf8'));
  assert.equal(info.rows,prev.rows,'SAME_ROWS');
  assert.equal(await dialog.locator(`[data-withdrawal="${prev.ref}"]`).count(),1,'DELIVERED_ROW_PRESENT');
  report.checks.push('After the delivery the same row is still listed and no «Marcar entregado» button is left');
 }
 await page.screenshot({path:path.join(privateDir,'retiros-'+mode+'-en-vivo.png'),fullPage:false});
 stage='close';await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 assert.deepEqual(report.browserErrors,[]);
 assert.deepEqual(report.blockedWrites.filter(w=>w.endpoint!=='financial-legacy'),[],'UNEXPECTED_WRITE');
 report.status='PASS';await context.close();
 }catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,400)};process.exitCode=1;}
 finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'live-'+(mode||'unknown')+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,1));}}
main();
