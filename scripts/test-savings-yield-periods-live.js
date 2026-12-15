'use strict';
// H-SAVINGS-YIELD-PERIODS-001 real browser check on the deployed app, READ ONLY: login as the authorized admin test account,
// Admin > Ahorro > Personas, open the first people one by one and read the red card's yield lines.
// Every table write and every Edge call is blocked (a blocked write fails the run); the app's background financial read is skipped.
// Usage: node scripts/test-savings-yield-periods-live.js <base-url>. The evidence keeps checks and counts only (no names,
// Folios or amounts); no screenshot is saved because the page shows real people.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-yield-periods');
const base=process.argv[2],VERSION='2026121502',LIMIT=8;
const report={status:'FAIL',base,checks:[],blocked:[],browserErrors:[],opened:0,withPeriods:0,withHistoricalLine:0,withPendingSemester:0,totalOnly:0,noLines:0,previewCalls:0,previewFailures:0};
let browser,stage='setup';
async function main(){try{
 assert(/^https?:\/\//.test(base||''),'USAGE');
 const e=env();browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',x=>report.browserErrors.push(x.message.slice(0,200)));
 page.on('response',r=>{if(/\/rest\/v1\/rpc\/get_admin_savings_publication_account_preview$/.test(new URL(r.url()).pathname)&&r.request().method()==='POST'){report.previewCalls++;if(!r.ok())report.previewFailures++;}});
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();
  if(/\/functions\/v1\/financial-legacy$/.test(u.pathname)&&m!=='OPTIONS'){report.skippedBackgroundReads=(report.skippedBackgroundReads||0)+1;return route.abort();}
  if(/\/functions\/v1\//.test(u.pathname)&&m!=='OPTIONS'){report.blocked.push('edge:'+u.pathname.split('/').pop());return route.abort();}
  if(/\/rest\/v1\//.test(u.pathname)&&!/\/rpc\//.test(u.pathname)&&!['GET','HEAD','OPTIONS'].includes(m)){report.blocked.push('rest:'+m);return route.abort();}
  if(/\/rest\/v1\/rpc\/(admin_|service_)/.test(u.pathname)){report.blocked.push('rpc:'+u.pathname.split('/').pop());return route.abort();}
  return route.continue();});
 stage='open';await page.goto(base,{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('script[src*="app/bundle.js"]').getAttribute('src'),'app/bundle.js?v='+VERSION);report.checks.push('La página publicada carga la versión '+VERSION);
 stage='login';await page.locator('input[type=email]').fill(e.H005_TEST_EMAIL);await page.locator('input[type=password]').fill(e.H005_TEST_PASSWORD);await page.locator('button[type=submit]').click();
 await page.waitForFunction(()=>window.AffiliateAuth?.getState().phase==='authenticated',null,{timeout:90000});
 stage='admin_savings';await page.locator('[data-app-tab="admin"]').click();await page.locator('[data-admin-desktop-sidebar]').waitFor();
 const dismiss=page.getByRole('button',{name:'Ahora no',exact:true});if(await dismiss.isVisible())await dismiss.click();
 const group=page.locator('[data-admin-sidebar-group="savings"]');if(await group.getAttribute('aria-expanded')==='false')await group.click();
 await page.locator('[data-admin-sidebar-module="savings"]').click();await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 stage='people';await page.getByRole('tab',{name:'Personas',exact:true}).click();
 const rows=page.locator('.svp-person[data-savings-person-id]');await rows.first().waitFor({timeout:90000});
 const count=Math.min(LIMIT,await rows.count());
 for(let i=0;i<count;i++){
  stage='person_'+i;const row=rows.nth(i),id=await row.getAttribute('data-savings-person-id');
  await row.click();const hero=page.locator('#savings-person-'+id+' .svp-hero');await hero.waitFor({timeout:90000});
  await page.waitForFunction(id=>{const h=document.querySelector('#savings-person-'+id+' .svp-hero');return h&&h.textContent.includes('SALDO ACTUAL');},id);
  const card=(await hero.innerText()).replace(/\s+/g,' ').trim();report.opened++;
  assert.equal(card.includes('Rendimiento incluido'),false,'old label still shown');
  const mode=await hero.locator('[data-savings-yield-periods]').getAttribute('data-savings-yield-periods').catch(()=>null);
  if(mode==='periods'){report.withPeriods++;assert.ok(card.includes('RENDIMIENTOS POR PERIODO'));
   if(card.includes('Rendimiento al 30 jun 2026'))report.withHistoricalLine++;
   if(/Rendimiento jul–dic 2026 Se calcula al cierre del semestre PENDIENTE/.test(card))report.withPendingSemester++;}
  else if(mode==='total')report.totalOnly++;else report.noLines++;
  await row.click();await hero.waitFor({state:'detached'});
 }
 assert.ok(report.withHistoricalLine>0&&report.withPendingSemester>0,'at least one card shows the 30 jun 2026 line and the pending semester');
 report.checks.push('La tarjeta roja muestra «RENDIMIENTOS POR PERIODO»: «Rendimiento al 30 jun 2026» y «Rendimiento jul–dic 2026 · PENDIENTE»');
 report.checks.push('«Rendimiento incluido» ya no aparece en ninguna de las fichas abiertas');
 assert.equal(report.previewFailures,0,'the saver projection was read without errors');assert.ok(report.previewCalls>=report.opened);
 assert.deepEqual(report.blocked,[],'A_WRITE_WAS_ATTEMPTED');assert.deepEqual(report.browserErrors,[]);
 report.checks.push('Sólo lectura: ninguna escritura, ningún error en la página');
 report.status='PASS';await context.close();
}catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,300)};process.exitCode=1;}
finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser-published.json'),JSON.stringify({at:new Date().toISOString(),...report},null,2)+'\n');console.log(JSON.stringify(report));}}
main();
