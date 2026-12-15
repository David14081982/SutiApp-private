'use strict';
// H-SAVINGS-SAVER-REMOVAL-001 real browser check on the deployed app, READ ONLY: login as the authorized admin test account,
// Admin > Ahorro > Personas, open the first person, «Eliminar de Ahorro» opens the warning, «Cancelar» closes it.
// «Sí, eliminar» is never pressed and every call to the removal service or any table write is blocked (a blocked call fails the run).
// Usage: node scripts/test-savings-saver-removal-live.js <base-url>. The evidence keeps checks and timings only (no names,
// Folios or amounts); no screenshot is saved because the page shows real people.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-saver-removal');
const base=process.argv[2],VERSION='2026121501';
const report={status:'FAIL',base,checks:[],blocked:[],browserErrors:[]};
let browser,stage='setup';
async function main(){try{
 assert(/^https?:\/\//.test(base||''),'USAGE');
 const e=env();browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',x=>report.browserErrors.push(x.message.slice(0,200)));
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();
  if(/\/functions\/v1\/savings-saver-removal$/.test(u.pathname)&&m!=='OPTIONS'){report.blocked.push('savings-saver-removal');return route.abort();}
  // The app's own background financial read at login is not part of this check; it is skipped, not counted as a write.
  if(/\/functions\/v1\/financial-legacy$/.test(u.pathname)&&m!=='OPTIONS'){report.skippedBackgroundReads=(report.skippedBackgroundReads||0)+1;return route.abort();}
  if(/\/rest\/v1\//.test(u.pathname)&&!/\/rpc\//.test(u.pathname)&&!['GET','HEAD','OPTIONS'].includes(m)){report.blocked.push('rest:'+m);return route.abort();}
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
 const first=page.locator('.svp-person[data-savings-person-id]').first();await first.waitFor({timeout:90000});
 report.peopleListed=(await page.locator('.svp-totals span').first().textContent()).replace(/[^0-9]/g,'')|0;
 stage='person';const t0=Date.now();await first.click();
 const button=page.locator('.svp-inline-detail').getByRole('button',{name:'Eliminar de Ahorro',exact:true});await button.waitFor({timeout:90000});
 report.detailMs=Date.now()-t0;report.checks.push('La ficha de la persona muestra «Eliminar de Ahorro» al final');
 stage='dialog';await button.click();const dialog=page.locator('dialog.svp-modal[open]');await dialog.waitFor();
 const lines=(await dialog.locator('.svp-remove-confirm > p').allInnerTexts()).map(s=>s.replace(/\s+/g,' ').trim());
 assert.match(lines[0],/^Se eliminará a .+, folio .+, de la base de ahorradores junto con su saldo( de \$[\d,]+\.\d{2})?\.$/);
 assert.equal(lines[1],'Dejará de aparecer en Ahorro, en el Reporte JC y en los totales. Seguirá siendo usuario de la SutiApp.');
 assert.deepEqual(await dialog.locator('.svp-actions button').allInnerTexts(),['Cancelar','Sí, eliminar']);
 report.checks.push('El aviso dice nombre, folio y saldo, con «Cancelar» y «Sí, eliminar»');
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await dialog.waitFor({state:'detached'});
 report.checks.push('«Cancelar» cierra el aviso sin eliminar a nadie');
 assert.deepEqual(report.blocked,[],'A_WRITE_WAS_ATTEMPTED');assert.deepEqual(report.browserErrors,[]);
 report.status='PASS';await context.close();
}catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,300)};process.exitCode=1;}
finally{await browser?.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser-published.json'),JSON.stringify({at:new Date().toISOString(),...report},null,2)+'\n');console.log(JSON.stringify(report));}}
main();
