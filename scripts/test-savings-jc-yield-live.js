'use strict';
// H-SAVINGS-JC-YIELD-001 real browser check on the deployed app, READ ONLY: login as the authorized admin test account,
// Admin > Ahorro > Reporte JC. The grid shows «Rendimientos jul–dic 2026»; «Descargar Excel» gives the same column and
// every row adds up to «Saldo (HOY)» to the cent. Every writer is blocked (a blocked write fails the run).
// Usage: node scripts/test-savings-jc-yield-live.js <local|published> <base-url> <private-folder-outside-repo>
// The Excel holds real folios and amounts: it is saved only to the private folder, checked and deleted.
// The evidence keeps counts and timings only.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-yield');
const [mode,base,privateDir]=process.argv.slice(2);
const VERSION='2026121503',HEADER='Rendimientos jul–dic 2026';
const report={status:'FAIL',mode,base,checks:[],blockedWrites:[],edgeCalls:[],browserErrors:[]};
let browser,stage='setup';
const cents=n=>Math.round(Number(n)*100);
// A saved formula keeps its result; ExcelJS drops a result of 0 when it reads the file back.
const plain=v=>(v&&typeof v==='object'&&'formula' in v)?(v.result??0):v;
async function main(){try{
 assert(['local','published'].includes(mode)&&/^https?:\/\//.test(base||''),'USAGE');
 assert(privateDir&&!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');fs.mkdirSync(privateDir,{recursive:true});
 const e=env();browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block',acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',x=>report.browserErrors.push(x.message.slice(0,200)));
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();
  if(/\/functions\/v1\//.test(u.pathname)){const fn=u.pathname.split('/').pop();report.edgeCalls.push(fn);if(fn==='financial-legacy'&&m!=='OPTIONS'){report.blockedWrites.push({endpoint:fn});return route.abort();}}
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
 stage='grid';const g0=Date.now();await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();
 await page.locator('[data-savings-jc-grid] tbody tr[data-pid]').first().waitFor({timeout:90000});
 const head=await page.locator('[data-savings-jc-grid] thead th').evaluateAll(t=>t.map(x=>x.textContent.trim()));
 const at=head.indexOf(HEADER);assert(at>0,'YIELD_HEADER');assert.equal(head[at+1],'Retiros');
 const cells=await page.locator('[data-savings-jc-grid] td[data-jc-yield="2026-S2"]').evaluateAll(t=>t.map(x=>x.textContent.trim()));
 const people=await page.locator('[data-savings-jc-grid] tbody tr[data-pid]').count();
 assert.equal(cells.length,people);
 report.grid={people,ms:Date.now()-g0,yieldPending:cells.filter(x=>x==='Pendiente').length,yieldAmounts:cells.filter(x=>x!=='Pendiente').length};
 assert.equal(await page.getByRole('alert').count(),0);
 report.checks.push('«Reporte JC» shows the «'+HEADER+'» column between the dates and Retiros, one cell per person');
 stage='download';const t0=Date.now();
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('[data-savings-jc-report]').click()]);
 const file=path.join(privateDir,'reporte-jc-en-vivo.xlsx');await download.saveAs(file);const bytes=fs.readFileSync(file);
 try{
  assert.match(download.suggestedFilename(),/^Reporte_JC_Ahorro_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes);const ws=wb.getWorksheet('Ahorro');assert(ws,'SHEET_AHORRO');
  const h=ws.getRow(1).values.slice(1).map(String),cy=h.indexOf(HEADER)+1,cRet=h.indexOf('Retiros')+1,cAj=h.indexOf('Ajustes')+1;
  assert(cy>7&&cRet===cy+1&&cAj===cRet+1,'EXCEL_YIELD_COLUMN');
  let rows=0,pending=0,amounts=0;
  for(let r=2;r<=ws.rowCount;r++){const row=ws.getRow(r);if(row.getCell(1).value==null)continue;
   const val=c=>plain(row.getCell(c).value);let sum=0;
   for(let c=6;c<cy;c++)sum+=cents(val(c)||0);
   const y=val(cy);if(y==='Pendiente')pending++;else{assert.equal(typeof y,'number','YIELD_CELL');sum+=cents(y);amounts++;}
   sum+=-cents(val(cRet))+cents(val(cAj));assert.equal(sum,cents(val(5)),'ROW_BALANCE');
   assert(String(row.getCell(5).value.formula).includes('+SUM('+ws.getColumn(cy).letter+r+':'+ws.getColumn(cy).letter+r+')'),'FORMULA');rows++;}
  assert.equal(rows,people);
  const notes=ws.workbook.getWorksheet('Notas').getColumn(1).values.filter(Boolean).map(String);
  assert(notes.some(x=>x.includes('+ Rendimientos −')),'NOTES');
  report.download={filename:download.suggestedFilename().replace(/\d{4}-\d{2}-\d{2}/,'<fecha>'),bytes:bytes.length,ms:Date.now()-t0,rows,yieldPending:pending,yieldAmounts:amounts};
  assert.equal(pending,report.grid.yieldPending);assert.equal(amounts,report.grid.yieldAmounts);
 }finally{fs.rmSync(file,{force:true});}
 report.checks.push('«Descargar Excel» (deployed Edge) has the same column; every row adds up to «Saldo (HOY)» to the cent; the file was deleted after the check');
 assert(report.edgeCalls.includes('savings-jc-report'));assert.deepEqual(report.browserErrors,[]);
 assert.deepEqual(report.blockedWrites.filter(w=>w.endpoint!=='financial-legacy'),[],'UNEXPECTED_WRITE');
 report.status='PASS';await context.close();
 }catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,400)};process.exitCode=1;}
 finally{await browser?.close();report.edgeCalls=[...new Set(report.edgeCalls)];fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser-'+mode+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,1));}}
main();
