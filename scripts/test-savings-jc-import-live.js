'use strict';
// H-SAVINGS-JC-IMPORT-001 real browser check on the deployed app, READ ONLY: login as the authorized admin test account,
// Admin > Ahorro > Reporte JC, «Descargar plantilla» and upload the same template unchanged (it must say 0 changes).
// «Aplicar» is never pressed and every writer is blocked (a blocked write fails the run).
// Usage: node scripts/test-savings-jc-import-live.js <published|local> <base-url> <private-folder-outside-repo>
// The template holds real folios and amounts: it is saved only to the private folder, compared and deleted.
// The evidence keeps counts and timings only.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const {env}=require('./voting-consultas-db.js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/qa/evidence/savings-jc-import');
const [mode,base,privateDir]=process.argv.slice(2);
const VERSION='2026120802';
const report={status:'FAIL',mode,base,checks:[],blockedWrites:[],rpcCalls:[],browserErrors:[]};
let browser,stage='setup';
const text=async loc=>(await loc.textContent()).replace(/\s+/g,' ').trim();
async function main(){try{
 assert(['local','published'].includes(mode)&&/^https?:\/\//.test(base||''),'USAGE');
 assert(privateDir&&!path.resolve(privateDir).startsWith(root),'PRIVATE_FOLDER_OUTSIDE_REPO_REQUIRED');fs.mkdirSync(privateDir,{recursive:true});
 const e=env();browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block',acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',x=>report.browserErrors.push(x.message.slice(0,200)));
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();
  if(/\/functions\/v1\/financial-legacy$/.test(u.pathname)&&m!=='OPTIONS'){report.blockedWrites.push({endpoint:'financial-legacy'});return route.abort();}
  if(/\/rpc\//.test(u.pathname))report.rpcCalls.push(u.pathname.split('/').pop());
  // This check only reads: the import, the grid captures and any table write are blocked.
  if(/\/rpc\/(apply_admin_savings_jc_import|save_admin_savings_jc_)/.test(u.pathname)){report.blockedWrites.push({endpoint:u.pathname.split('/').pop(),method:m});return route.abort();}
  if(/\/rest\/v1\//.test(u.pathname)&&!/\/rpc\//.test(u.pathname)&&!['GET','HEAD','OPTIONS'].includes(m)){report.blockedWrites.push({endpoint:u.pathname.split('/').pop(),method:m});return route.abort();}
  return route.continue();});
 stage='open';await page.goto(base,{waitUntil:'domcontentloaded'});
 const bundle=await page.locator('script[src*="app/bundle.js"]').getAttribute('src');
 assert.equal(bundle,'app/bundle.js?v='+VERSION);report.checks.push('The deployed page loads bundle v'+VERSION);
 stage='login';await page.locator('input[type=email]').fill(e.H005_TEST_EMAIL);await page.locator('input[type=password]').fill(e.H005_TEST_PASSWORD);await page.locator('button[type=submit]').click();
 await page.waitForFunction(()=>window.AffiliateAuth?.getState().phase==='authenticated',null,{timeout:90000});
 stage='admin_savings';await page.locator('[data-app-tab="admin"]').click();await page.locator('[data-admin-desktop-sidebar]').waitFor();
 const dismiss=page.getByRole('button',{name:'Ahora no',exact:true});if(await dismiss.isVisible())await dismiss.click();
 const group=page.locator('[data-admin-sidebar-group="savings"]');if(await group.getAttribute('aria-expanded')==='false')await group.click();
 await page.locator('[data-admin-sidebar-module="savings"]').click();await page.getByText('Panorama del ahorro',{exact:true}).waitFor();
 stage='grid';const g0=Date.now();await page.getByRole('tab',{name:'Reporte JC',exact:true}).click();
 await page.locator('[data-savings-jc-grid] tbody tr[data-pid]').first().waitFor({timeout:90000});
 const people=await page.locator('[data-savings-jc-grid] tbody tr[data-pid]').count();
 report.grid={people,ms:Date.now()-g0,effect:await page.locator('[data-jc-kpi=effect]').textContent()};
 assert.equal(await text(page.locator('[data-jc-template]')),'Descargar plantilla');assert.equal(await text(page.locator('[data-jc-import-open]')),'Importar');
 report.checks.push('«Reporte JC» shows «Descargar plantilla» and «Importar» to the admin with edit permission');
 stage='template';const t0=Date.now();
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('[data-jc-template]').click()]);
 const file=path.join(privateDir,'plantilla-en-vivo.xlsx');await download.saveAs(file);const bytes=fs.readFileSync(file);
 report.template={ms:Date.now()-t0,bytes:bytes.length,filename:download.suggestedFilename().replace(/\d{4}-\d{2}-\d{2}/,'<fecha>')};
 assert.match(download.suggestedFilename(),/^Plantilla_Reporte_JC_\d{4}-\d{2}-\d{2}\.xlsx$/);
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes);const ws=wb.getWorksheet('Ahorro');assert(ws,'SHEET_AHORRO');
 const head=[];for(let c=1;c<=ws.getRow(1).cellCount;c++)head.push(String(ws.getRow(1).getCell(c).value));
 assert.deepEqual(head.slice(0,2),['Folio','Saldo inicial (julio 2026)']);assert(head.slice(2).every(h=>/^\d{2}-\d{2}-\d{4}$/.test(h)),'DATE_HEADERS');
 assert(!head.some(h=>/nombre/i.test(h)),'NO_NAME_COLUMN');
 let rows=0;ws.eachRow((r,n)=>{if(n>1&&r.getCell(1).value!=null)rows++;});assert.equal(rows,people);
 report.template.rows=rows;report.template.dateColumns=head.length-2;
 report.checks.push('«Descargar plantilla» gives sheet «Ahorro»: Folio, «Saldo inicial (julio 2026)» and '+(head.length-2)+' date columns, no name, one row per person ('+rows+')');
 stage='upload_unchanged';const u0=Date.now();
 await page.locator('[data-jc-import-file]').setInputFiles({name:'plantilla-sin-cambios.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:bytes});
 await page.waitForFunction(()=>{const s=document.querySelector('[data-jc-import]');return s&&s.dataset.jcImport!=='reading';},null,{timeout:90000});
 const panel=page.locator('[data-jc-import]');assert.equal(await panel.getAttribute('data-jc-import'),'review');
 report.upload={ms:Date.now()-u0,changes:await text(panel.locator('[data-jc-import-kpi=changes]')),people:await text(panel.locator('[data-jc-import-kpi=people]')),
  delta:await text(panel.locator('[data-jc-import-kpi=delta]')),notImported:await panel.locator('[data-jc-import-rejected] tbody tr').count()};
 assert.deepEqual([report.upload.changes,report.upload.people,report.upload.delta,report.upload.notImported],['0','0','$0.00',0]);
 assert.equal(await panel.locator('[data-jc-import-none]').count(),1);assert.equal(await page.getByRole('button',{name:'Aplicar',exact:true}).isDisabled(),true);
 report.checks.push('Uploading that template unchanged says 0 amounts, 0 people, $0.00, «No hay cambios», nothing «no se importa»; «Aplicar» disabled');
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();await panel.waitFor({state:'detached'});
 report.checks.push('«Cancelar» closes the summary; nothing was written');
 assert.equal(report.rpcCalls.filter(x=>x==='apply_admin_savings_jc_import').length,0);assert.deepEqual(report.browserErrors,[]);
 assert.deepEqual(report.blockedWrites.filter(w=>w.endpoint!=='financial-legacy'),[],'UNEXPECTED_WRITE');
 report.status='PASS';await context.close();
 }catch(error){report.failure={stage,message:String(error.message).split('Call log:')[0].slice(0,400)};process.exitCode=1;}
 finally{await browser?.close();try{fs.rmSync(path.join(privateDir,'plantilla-en-vivo.xlsx'),{force:true});}catch(_){}
  report.rpcCalls=[...new Set(report.rpcCalls)].sort();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser-'+mode+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,1));}}
main();
