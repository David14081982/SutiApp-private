'use strict';
// H-SAVINGS-JC-WITHDRAWALS-FLOAT-001 real browser check on the deployed app, READ ONLY: login as the authorized admin
// test account, Admin > Ahorro > Reporte JC, open the «Retiros» detail of one folio. It must be a floating modal
// window centered over the table; Esc closes it and focus returns to the cell. Nothing is typed and every writer
// is blocked (a blocked write fails the run).
// Usage: node scripts/test-savings-jc-withdrawals-float-live.js <base-url> <folio> <private-folder-outside-repo>
// The screenshot shows real names and amounts: it is saved only to the private folder. The evidence keeps booleans and sizes.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-capture');
const [base,folio,privateDir]=process.argv.slice(2);
const VERSION='2026121603';
const report={status:'FAIL',base,checks:[],blockedWrites:[],browserErrors:[]};
let browser,stage='setup';
async function main(){try{
 assert(/^https?:\/\//.test(base||'')&&/^\d+$/.test(folio||''),'USAGE');
 assert(privateDir&&!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');fs.mkdirSync(privateDir,{recursive:true});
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
 stage='open_detail';const cellRet=row.locator('td.jc-ret');await cellRet.click();
 const dialog=page.locator('[data-savings-jc-grid] dialog[data-jc-withdrawals]');await dialog.waitFor();
 const info=await dialog.evaluate(d=>{const r=d.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return {modal:d.matches(':modal'),centerX:Math.round(r.left+r.width/2),top:Math.round(r.top),bottom:Math.round(r.bottom),width:Math.round(r.width),
   insideDialog:d.contains(hit),rows:d.querySelectorAll('[data-withdrawal]').length,titleFocused:document.activeElement===d.querySelector('h3')};});
 assert(info.modal&&Math.abs(info.centerX-720)<=2&&info.top>0&&info.bottom<1000&&info.width>=700&&info.width<=780&&info.insideDialog&&info.titleFocused,JSON.stringify(info));
 assert(info.rows>=1,'NO_WITHDRAWAL_ROWS');
 report.detail={modal:info.modal,centered:true,width:info.width,withdrawalRows:info.rows};
 await page.screenshot({path:path.join(privateDir,'retiros-flotante-en-vivo.png'),fullPage:false});
 report.checks.push('Clicking the Retiros cell opens a floating modal window centered over the table, with the title focused');
 stage='close';await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 assert.equal(await cellRet.evaluate(c=>document.activeElement===c),true,'FOCUS_BACK');
 report.checks.push('Esc closes it and focus returns to the Retiros cell');
 assert.deepEqual(report.browserErrors,[]);
 assert.deepEqual(report.blockedWrites.filter(w=>w.endpoint!=='financial-legacy'),[],'UNEXPECTED_WRITE');
 report.status='PASS';await context.close();
 }catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,400)};process.exitCode=1;}
 finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'withdrawals-float-live.json'),JSON.stringify({...report,base:report.base},null,2)+'\n');console.log(JSON.stringify(report,null,1));}}
main();
