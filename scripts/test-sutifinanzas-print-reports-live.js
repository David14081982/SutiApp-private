'use strict';
// H-SUTIFINANZAS-PRINT-REPORTS-001/002/003/004 live check on the published site (002: months by BK, action PRINT_REPORTS_V2;
// 003: red «TOTAL GASTADO» for lines with expenses without BK and the note's accordion list; 004: visible scrollbars on
// both tables — Chrome runs without Playwright's default --hide-scrollbars so the bars are measured as users see them). Read only: opens Admin › SUTIFINANZAS with the
// controlled admin account, compares the section with the Edge data, downloads the combined Excel and reads it back.
// The repository is public: evidence keeps checks and counts only, never amounts. Downloads go outside the repository.
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
const {chromium}=require(process.env.SUTIAPP_PLAYWRIGHT_PATH||'C:/tmp/sutiapp-playwright-audit/node_modules/playwright-core');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const P=require('../app/sutifinanzas-print-reports.js');
const {env:readEnv}=require('./voting-consultas-db.js');
const env=readEnv(),target=process.argv[2]||'https://sutiapp.com/',version=process.argv[3]||'2026121602';
const out=path.resolve(__dirname,'../docs/qa/evidence/sutifinanzas-print-reports');
const downloads=process.env.SUTIFINANZAS_LIVE_DOWNLOADS||fs.mkdtempSync(path.join(os.tmpdir(),'sutifinanzas-live-'));
async function edgeRows(){
 const r=await fetch(env.SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:env.H005_TEST_EMAIL,password:env.H005_TEST_PASSWORD})});
 assert(r.ok,'CONTROLLED_LOGIN_FAILED');const token=(await r.json()).access_token;
 const e=await fetch(env.SUPABASE_URL+'/functions/v1/sutifinanzas',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:P.ACTION})});
 assert.equal(e.status,200,P.ACTION+'_'+e.status);const body=await e.json();assert.equal(body.source?.columns?.transferDate,'BK','MONTHS_NOT_FROM_BK');return P.normalize(body);
}
const summaryText=(report)=>`${P.statusLabel(report.status)} · Ejercicio ${report.year} · ${report.lines.length} ${report.lines.length===1?report.def.one:report.def.many} · ${P.money(report.total)}`;
async function main(){
 let browser;const report={status:'FAIL',target,version,checks:{},edgeActions:[],writes:0,pageErrors:[]};
 try{
  const rows=await edgeRows(),year=P.years(rows)[0];assert(year,'NO_YEAR');
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
  const context=await browser.newContext({viewport:{width:1440,height:950},reducedMotion:'reduce',acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(45000);
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('request',r=>{const u=r.url();if(u.includes('/functions/v1/sutifinanzas')&&r.method()==='POST'){try{report.edgeActions.push(JSON.parse(r.postData()||'{}').action);}catch(_){report.edgeActions.push('?');}}
   else if(['POST','PATCH','PUT','DELETE'].includes(r.method())&&u.includes('/rest/v1/')&&!u.includes('/rpc/'))report.writes++;});
  await page.goto(target,{waitUntil:'domcontentloaded'});
  const loaded=await page.evaluate(()=>document.querySelector('script[src*="app/bundle.js?v="]')?.getAttribute('src'));assert.equal(loaded,'app/bundle.js?v='+version,'VERSION_NOT_LIVE');report.checks.version='PASS';
  await page.locator('input[type=email]').fill(env.H005_TEST_EMAIL);await page.locator('input[type=password]').fill(env.H005_TEST_PASSWORD);await page.locator('button[type=submit]').click();
  await page.locator('[data-app-tab=admin]').waitFor();
  for(let i=0;i<3;i++){try{await page.locator('[data-app-tab=admin]').click({timeout:5000});break;}catch(_){await page.keyboard.press('Escape');}}
  await page.locator('[data-admin-module=sutifinanzas]').click();
  const section=page.locator('section,div').filter({has:page.getByRole('heading',{name:'Reportes para imprimir',exact:true})}).last();
  await page.getByRole('heading',{name:'Reportes para imprimir',exact:true}).waitFor();
  await page.getByText('Ejercicio '+year,{exact:false}).first().waitFor();
  report.checks.sectionVisible='PASS';
  // Filters: four statuses, Aprobado selected; only years ≥ 2026 that exist in BP.
  const seg=await page.locator('.sfp-seg button').evaluateAll(bs=>bs.map(b=>({t:b.innerText.trim(),p:b.getAttribute('aria-pressed')})));
  assert.deepEqual(seg.map(s=>s.t),['Todos','Aprobado','Reembolso','Rechazado']);assert.equal(seg.find(s=>s.p==='true')?.t,'Aprobado');
  const options=await page.locator('.sfp-field select option').evaluateAll(o=>o.map(x=>x.value||x.textContent.trim()));assert.deepEqual(options,P.years(rows));
  report.checks.filters='PASS';report.years=options;
  // Missing-year warning, summaries and notes match the Edge data for every status.
  const missing=P.missingYear(rows);
  if(missing.count){const warn=await page.locator('.sfp-warn').innerText();assert(warn.includes(`Hay ${missing.count} gastos sin año`)&&warn.includes(P.money(missing.amount)),'MISSING_YEAR_WARNING');}
  report.checks.missingYearWarning=missing.count?'PASS':'NOT_APPLICABLE';
  for(const s of ['Todos','Rechazado','Reembolso','Aprobado']){
   const id=P.STATUSES.find(x=>x.label===s).id;await page.locator('.sfp-seg button',{hasText:s}).click();
   for(const def of P.REPORTS){const r=P.build(rows,def,year,id);await page.getByText(r.lines.length?summaryText(r):'No hay gastos',{exact:false}).first().waitFor({timeout:15000});}
  }
  const cards=await page.locator('.sfp-card').count();assert.equal(cards,2);
  const notes=await page.locator('.sfp-notes').allInnerTexts(),expected=P.notes(P.build(rows,P.REPORTS[0],year,'APROBADO'));
  for(const n of expected)assert(notes.some(t=>t.includes(n)),'NOTE_MISSING');
  report.checks.summariesAllStatuses='PASS';report.checks.notes='PASS';
  // Months by BK «Fecha de transferencia/factura»; a row without that date is in Total anual, in no month, and in the note.
  const heads=await page.locator('.sfp-card').nth(0).evaluate(c=>[...c.querySelector('.sfp-grid [role=row]').children].slice(3).map(h=>h.innerText.replace(/\n/g,' ')));
  const aprobado=P.build(rows,P.REPORTS[0],year,'APROBADO');assert.deepEqual(heads,aprobado.columns.map(c=>P.monthHead(c).replace('\n',' ')),'MONTH_HEADERS');
  assert(expected.every(n=>!n.startsWith('Nota: gastos sin fecha ')||n.includes('sin fecha de transferencia (columna BK)')),'NOTE_WORDING');
  report.checks.monthsByTransferDate='PASS';report.checks.transferDateNote=aprobado.undated!==0?'PASS':'NOT_APPLICABLE';
  // Red «TOTAL GASTADO» only on lines holding expenses without BK; Total anual keeps its format; the note opens the full list.
  for(let i=0;i<2;i++){const r=P.build(rows,P.REPORTS[i],year,'APROBADO'),card=page.locator('.sfp-card').nth(i);
   const red=await card.evaluate(c=>{const rs=[...c.querySelectorAll('.sfp-grid [role=row]')],RED='rgb(180, 35, 24)';
    return {lines:rs.slice(1,-1).map(x=>getComputedStyle(x.children[2]).color===RED),total:getComputedStyle(rs[rs.length-1].children[2]).color===RED};});
   assert.deepEqual(red.lines,r.lines.map(P.hasUndated),'RED_LINES_'+i);assert.equal(red.total,false,'TOTAL_ANUAL_RED_'+i);
   if(r.undated!==0&&r.undatedRows.length){
    const toggle=card.locator('.sfp-toggle');assert.equal(await toggle.innerText(),'Ver los '+r.undatedRows.length+' gastos ▾');
    assert.equal(await card.locator('.sfp-undated').evaluate(l=>l.offsetHeight),0,'LIST_NOT_CLOSED_'+i);
    await toggle.click();const listed=await card.locator('.sfp-undated [role=row]').evaluateAll(rs=>rs.slice(1).map(x=>x.children[0].innerText));
    assert.deepEqual(listed,r.undatedRows.map(u=>String(u.row)),'LIST_ROWS_'+i);await toggle.click();
    report.undatedListed=(report.undatedListed||[]).concat(listed.length);
   }}
  report.checks.redTotals='PASS';report.checks.undatedAccordion=aprobado.undated!==0?'PASS':'NOT_APPLICABLE';
  // Every line on screen (owner, 2026-12-14 v2026121402); header and Total anual stay visible while scrolling inside.
  const shown=await page.locator('.sfp-card').evaluateAll(cs=>cs.map(c=>{const rows=c.querySelectorAll('.sfp-grid [role=row]'),names=[...rows].slice(1,-1).map(r=>r.children[1]);
   return {body:rows.length-2,more:c.innerText.includes('más en el Excel'),cut:names.filter(n=>n.scrollWidth>n.clientWidth+1).length};}));
  P.REPORTS.forEach((def,i)=>{assert.equal(shown[i].body,P.build(rows,def,year,'APROBADO').lines.length,'NOT_ALL_ROWS_'+def.id);assert.equal(shown[i].more,false);assert.equal(shown[i].cut,0,'NAMES_CUT_'+def.id);});
  const sc=page.locator('.sfp-card').nth(1).locator('.sfp-scroll');await sc.scrollIntoViewIfNeeded();
  const pinned=await sc.evaluate(s=>{s.scrollTop=(s.scrollHeight-s.clientHeight)/2;s.scrollLeft=300;const b=s.getBoundingClientRect(),rs=s.querySelectorAll('[role=row]'),h=rs[0].children,t=rs[rs.length-1].children,m=rs[Math.floor(rs.length/2)].children;
   return {inner:s.scrollHeight>s.clientHeight,head:Math.round(h[3].getBoundingClientRect().top-b.top),total:Math.round(b.top+s.clientTop+s.clientHeight-t[3].getBoundingClientRect().bottom),clave:Math.round(m[0].getBoundingClientRect().left-b.left)};});
  assert(pinned.inner,'NO_INNER_SCROLL');assert(pinned.head<=1&&pinned.total<=1&&pinned.clave<=1,'NOT_PINNED_'+JSON.stringify(pinned));
  report.rowsShown=shown.map(x=>x.body);report.checks.allRowsFullNames='PASS';report.checks.pinnedHeaderTotal='PASS';
  // Visible scrollbars (owner, 2026-12-16): the app hides every scrollbar globally; both report tables show theirs.
  const bars=()=>page.locator('.sfp-scroll').evaluateAll(els=>els.map(el=>{const c=getComputedStyle(el);
   return {x:el.scrollWidth>el.clientWidth,y:el.scrollHeight>el.clientHeight,h:el.offsetHeight-el.clientHeight-parseFloat(c.borderTopWidth)-parseFloat(c.borderBottomWidth),v:el.offsetWidth-el.clientWidth-parseFloat(c.borderLeftWidth)-parseFloat(c.borderRightWidth)};}));
  const barsOk=(list,tag)=>{assert.equal(list.length,P.REPORTS.length,'SCROLL_AREAS_'+tag);list.forEach((b,i)=>{assert(b.x||b.y,'NOTHING_TO_SCROLL_'+tag+'_'+i);if(b.x)assert(b.h>=8,'NO_HORIZONTAL_BAR_'+tag+'_'+i);if(b.y)assert(b.v>=8,'NO_VERTICAL_BAR_'+tag+'_'+i);});return list.map(b=>({horizontal:b.x?b.h:null,vertical:b.y?b.v:null}));};
  report.scrollbars={desktop:barsOk(await bars(),'DESKTOP')};
  // Existing pivot table and its export stay in place.
  await page.getByRole('heading',{name:'Tabla dinámica del gasto'}).waitFor();assert(await page.getByRole('button',{name:'Exportar a Excel'}).isVisible());report.checks.pivotUnchanged='PASS';
  // Combined Excel: same numbers as the model, letter landscape, one page wide.
  const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar ambos en un solo Excel'}).click()]);
  assert.equal(dl.suggestedFilename(),P.fileName(P.REPORTS,year,'APROBADO'));const file=path.join(downloads,dl.suggestedFilename());await dl.saveAs(file);
  const book=new ExcelJS.Workbook();await book.xlsx.load(fs.readFileSync(file));assert.deepEqual(book.worksheets.map(w=>w.name),P.REPORTS.map(d=>d.sheet));
  for(const def of P.REPORTS){const ws=book.getWorksheet(def.sheet),r=P.build(rows,def,year,'APROBADO');
   assert.equal(ws.pageSetup.paperSize,1);assert.equal(ws.pageSetup.orientation,'landscape');assert.equal(ws.pageSetup.fitToWidth,1);
   let totalRow=null;ws.eachRow((row,i)=>{if(String(row.getCell(2).value||'').trim()==='Total anual'||String(row.getCell(1).value||'').trim()==='Total anual')totalRow=row;});assert(totalRow,'TOTAL_ROW_MISSING');
   assert.equal(Math.round(totalRow.getCell(3).value*100),Math.round(r.total*100),'TOTAL_MISMATCH_'+def.id);
   r.monthTotals.forEach((v,i)=>assert.equal(Math.round((Number(totalRow.getCell(4+i).value)||0)*100),Math.round(v*100),'MONTH_MISMATCH_'+def.id+'_'+i));
   assert.deepEqual(r.lines.map((l,k)=>ws.getCell(7+k,3).font?.color?.argb==='FFB42318'),r.lines.map(P.hasUndated),'EXCEL_RED_'+def.id);
   assert.notEqual(totalRow.getCell(3).font?.color?.argb,'FFB42318','EXCEL_TOTAL_ANUAL_RED_'+def.id);
  }
  report.checks.combinedExcel='PASS';
  // Phone width: no horizontal overflow.
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert(overflow<=1,'OVERFLOW_390_'+overflow);report.checks.phone390='PASS';
  // At 390 px the admin module mounts again and reloads its data: wait for both tables before measuring.
  await page.locator('.sfp-card .sfp-scroll').nth(P.REPORTS.length-1).waitFor();await page.waitForTimeout(400);
  report.scrollbars.phone=barsOk(await bars(),'PHONE');report.checks.visibleScrollbars='PASS';
  assert.deepEqual(report.pageErrors,[]);assert.equal(report.writes,0);assert(report.edgeActions.every(a=>a==='LOAD'||a===P.ACTION)&&report.edgeActions.includes(P.ACTION),'EDGE_ACTIONS');
  report.edgeActions=[...new Set(report.edgeActions)];report.status='PASS';
 }finally{if(browser)await browser.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'browser-live-'+version+'.json'),JSON.stringify({at:new Date().toISOString(),...report},null,2)+'\n');console.log(JSON.stringify(report));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
