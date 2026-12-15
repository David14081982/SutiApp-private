'use strict';
// Synthetic fixtures only. No Google, Supabase, browser storage or real report data.
const assert=require('node:assert/strict');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const P=require('../app/sutifinanzas-print-reports.js');
const close=(actual,expected,message)=>assert(Math.abs(actual-expected)<1e-9,(message||'')+` ${actual} != ${expected}`);
const serial=(y,m,d)=>(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;
const payload=rows=>({version:1,source:{consultedAt:'2026-12-14T19:00:00Z'},fields:[...P.FIELDS],rows});
// [row, G clave secretaría, H secretaría, O monto, AC fecha, AQ partida, AR clave presupuestal, BE estatus, BP año]
const fixture=[
  [2, 4,'Organización',100.004,serial(2025,11,3),'Renta',2,'APROBADO',2026],
  [3, 4,'Organización',50.003,serial(2026,1,15),'Renta',2,' aprobado ','2026'],
  [4, 1,'Secretario General',10,serial(2026,3,1),'Viáticos',4,'Aprobado',2026],
  [5, 8,'Secretaría de conflictos',5,serial(2026,3,9),'Viáticos',4,'APROBADO',2026],
  [6, 8,'Secretaría de Conflictos',7,serial(2026,3,9),'Viáticos',4,'APROBADO',2026],
  [7, 25,'\t\nSecretaría de Prensa',3,serial(2026,1,2),'Renta',2,'APROBADO',2026],
  [8, null,'Sin clave',2,serial(2026,1,2),'Renta',null,'APROBADO',2026],
  [9, 1,'Secretario General',1000,null,'Viáticos',4,'APROBADO',2026],          // sin fecha → nota
  [10,1,null,40,serial(2026,1,5),null,null,'APROBADO',2026],                      // sin nombre → solo Total anual
  [11,1,'Secretario General',9,serial(2026,1,5),'Viáticos',4,'RECHAZADO',2026],
  [12,1,'Secretario General',6,serial(2026,1,5),'Viáticos',4,null,2026],          // sin estatus → solo «Todos»
  [13,1,'Secretario General','1.234,50',serial(2026,1,5),'Viáticos',4,'APROBADO',2026], // texto numérico
  [14,1,'Secretario General','N/A','5/1/2026','Viáticos',4,'APROBADO',2026],      // no numérico → 0; fecha texto día-primero
  [15,1,'Secretario General',20,serial(2031,1,1),'Viáticos',4,'APROBADO',2026],   // fecha fuera de la ventana → nota
  [16,4,'Organización',77,serial(2025,12,22),'Renta',2,'APROBADO',null],          // sin año
  [17,4,'Organización',1,serial(2025,12,22),'Renta',2,'APROBADO','sin año'],      // año no válido
  [18,4,'Organización',500,serial(2025,5,1),'Renta',2,'APROBADO',2025],           // 2025: nunca se ofrece
  [19,6,'Finanzas',8,serial(2027,2,1),'Renta',2,'REEMBOLSO',2027],
  [20,6,'Finanzas',true,serial(2026,12,1),'Renta',2,'APROBADO',2026],             // booleano → 1, como 1*TRUE
];
(async()=>{
  // ---- Edge function: read-only projection of the eight QUERY columns ----
  const R=await import('../supabase/functions/sutifinanzas/report.mjs');
  const headerRow=['🔒 Row ID Requisición','ID Producto','Fecha de registro','REQUISICIÓN','Imagen Perfil','CAPTURÓ','Clave Secretaría','Secretaría','# Comprobante','Concepto','Cantidad','Unidad',' Precio Unitario','Subtotal','Gran total Comprobado','TIPO DE GASTOS',...Array(12).fill('IMG'),'FECHA DEL GASTO',...Array(13).fill('X'),'Partida presupuestal','Clave presupuestal',...Array(5).fill('Y'),'Fecha del gasto',...Array(6).fill('Z'),'Estatus',...Array(10).fill('W'),'AÑO'];
  assert.deepEqual(R.printColumns(headerRow),['G','H','O','AC','AQ','AR','BE','BP'],'columns of the owner QUERY');
  const moved=['Nueva',...headerRow];
  assert.deepEqual(R.printColumns(moved),['H','I','P','AD','AR','AS','BF','BQ'],'located by exact header after a column insertion');
  assert.throws(()=>R.printColumns(headerRow.map(h=>h==='AÑO'?'Año':h)),e=>e.message==='MISSING_HEADERS'&&e.details.missing.includes('AÑO'));
  assert.throws(()=>R.printColumns([...headerRow,'Estatus']),e=>e.message==='AMBIGUOUS_HEADERS'&&e.details.headers.includes('Estatus'));
  const cols=[[4,'',null],['Org','',''],[1.5,'',''],[46000,'',''],['Renta','',''],[2,'',''],['APROBADO','',''],[2026,'','x']];
  const projected=R.projectPrintColumns(cols,['G','H','O','AC','AQ','AR','BE','BP'],'2026-12-14T00:00:00Z');
  assert.deepEqual(projected.fields,P.FIELDS);
  assert.deepEqual(projected.rows,[[2,4,'Org',1.5,46000,'Renta',2,'APROBADO',2026],[4,null,null,null,null,null,null,null,'x']],'empty rows skipped, sheet row numbers kept, raw values');
  assert.throws(()=>R.projectPrintColumns([[{}],[],[],[],[],[],[],[]],['G','H','O','AC','AQ','AR','BE','BP']),e=>e.message==='INVALID_CELL'&&e.details.row===2);
  assert.throws(()=>R.projectPrintColumns([[1]],['G']),/SOURCE_INVALID/);
  const crypto=require('node:crypto'),{privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  const credential=JSON.stringify({type:'service_account',client_email:'sutifinanzas-reader@project-1.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})});
  const env=k=>k==='SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON'?credential:undefined;
  const calls=[];
  const result=await R.readPrintColumns(env,async(url,options={})=>{
    calls.push({url,method:options.method||'GET'});
    if(url.includes('oauth2'))return{ok:true,json:async()=>({access_token:'token'})};
    if(url.includes(':batchGet'))return{ok:true,json:async()=>({valueRanges:cols.map(c=>({values:[c]}))})};
    return{ok:true,json:async()=>({values:[headerRow]})};
  });
  assert.equal(calls.length,3);
  assert.deepEqual(calls.map(c=>c.method),['POST','GET','GET'],'only the token POST; the sheet is only read');
  assert(calls[1].url.includes(encodeURIComponent("'Gasto por secretaría'!1:1")));
  const batch=new URL(calls[2].url);
  assert.deepEqual(batch.searchParams.getAll('ranges'),['G','H','O','AC','AQ','AR','BE','BP'].map(l=>"'Gasto por secretaría'!"+l+'2:'+l));
  assert.equal(batch.searchParams.get('majorDimension'),'COLUMNS');
  assert.equal(batch.searchParams.get('valueRenderOption'),'UNFORMATTED_VALUE');
  assert.equal(batch.searchParams.get('dateTimeRenderOption'),'SERIAL_NUMBER');
  assert.equal(result.rows.length,2);assert.equal(result.source.columns.year,'BP');
  await assert.rejects(R.readPrintColumns(env,async url=>url.includes('oauth2')?{ok:true,json:async()=>({access_token:'t'})}:{ok:false,status:403,json:async()=>({error:{status:'PERMISSION_DENIED'}})}),e=>e.message==='GOOGLE_ACCESS_DENIED');
  await assert.rejects(R.readPrintColumns(env,async url=>url.includes('oauth2')?{ok:true,json:async()=>({access_token:'t'})}:url.includes(':batchGet')?{ok:true,json:async()=>({valueRanges:[]})}:{ok:true,json:async()=>({values:[headerRow]})}),/SOURCE_INVALID/);
  // Actions: LOAD unchanged; PRINT_REPORTS behind the same authentication, permission and module boundary.
  const client=(user,permission,boundary)=>({auth:{getUser:async()=>user?{data:{user:{id:'u'}}}:{error:{}}},rpc:async name=>({data:name==='has_admin_permission'?permission:boundary})});
  let loads=0,prints=0;const load=()=>(loads++,'load'),print=()=>(prints++,'print');
  assert.equal(await R.loadReport({action:'LOAD'},client(true,true,true),load,print),'load');
  assert.equal(await R.loadReport({action:'PRINT_REPORTS'},client(true,true,true),load,print),'print');
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(false,true,true),load,print),/AUTH_REQUIRED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,false,true),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,true,false),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS',year:2026},client(true,true,true),load,print),/REQUEST_INVALID/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,true,true),load),/REQUEST_INVALID/);
  await assert.rejects(R.loadReport({action:'WRITE'},client(true,true,true),load,print),/REQUEST_INVALID/);
  assert.equal(loads,1);assert.equal(prints,1);

  // ---- Model: the owner's QUERY rules ----
  assert.throws(()=>P.normalize({version:1,fields:['x'],rows:[]}),/RESPONSE_INVALID/);
  assert.throws(()=>P.normalize(payload([[1,2]])),/RESPONSE_INVALID/);
  const rows=P.normalize(payload(fixture));
  assert.deepEqual(P.years(rows),['2027','2026'],'only years from 2026, newest first; never 2025');
  const missing=P.missingYear(rows);
  assert.deepEqual(missing.rows,[16,17]);close(missing.amount,78);assert.equal(missing.count,2);
  const sec=P.build(rows,P.REPORTS[0],'2026','APROBADO');
  assert.deepEqual(sec.columns.map(c=>[c.year,c.month]),[[2025,10],[2025,11],[2026,0],[2026,1],[2026,2],[2026,3],[2026,4],[2026,5],[2026,6],[2026,7],[2026,8],[2026,9],[2026,10],[2026,11]],'Nov/2025 to Dic/2026, contiguous');
  assert.equal(P.monthHead(sec.columns[0]),'NOVIEMBRE\n2025');
  assert.deepEqual(sec.lines.map(l=>[l.code,l.name]),[
    [null,'Sin clave'],[1,'Secretario General'],[4,'Organización'],[6,'Finanzas'],
    [8,'Secretaría de Conflictos'],[8,'Secretaría de conflictos'],[25,'\t\nSecretaría de Prensa']
  ],'exact groups, repeated names kept, null clave first, numeric order, code-point names');
  const general=sec.lines[1];
  close(general.total,10+1000+1234.5+0+20);           // includes undated and out-of-window amounts
  close(general.months[4],10);close(general.months[2],1234.5+0);
  close(sec.total,100.004+50.003+10+5+7+3+2+1000+40+1234.5+0+20+1);
  close(sec.undated,1000);close(sec.outside,20);
  close(sec.monthTotals[2],50.003+3+2+40+1234.5);
  close(sec.monthTotals.reduce((a,b)=>a+b,0)+sec.undated+sec.outside,sec.total,'months + notes reconcile with Total anual');
  assert.equal(sec.count,13);
  assert.deepEqual(P.notes(sec),[
    'Nota: gastos sin fecha por $1,000.00. Están incluidos en el Total anual, pero en ningún mes.',
    'Nota: gastos con fecha fuera de estos meses por $20.00. Están incluidos en el Total anual, pero en ningún mes.'
  ]);
  const par=P.build(rows,P.REPORTS[1],'2026','APROBADO');
  assert.deepEqual(par.lines.map(l=>[l.code,l.name]),[[null,'Renta'],[2,'Renta'],[4,'Viáticos']],'Col1 = AR, Col2 = AQ; AQ empty only in Total anual');
  close(par.total,sec.total,'both reports share the same Total anual');
  const all=P.build(rows,P.REPORTS[0],'2026','all');
  close(all.total,sec.total+9+6,'«Todos» adds rejected and empty-status rows');
  const rej=P.build(rows,P.REPORTS[0],'2026','RECHAZADO');
  assert.equal(rej.lines.length,1);close(rej.total,9);assert.equal(rej.columns.length,14,'columns do not depend on the status');
  const y2027=P.build(rows,P.REPORTS[0],'2027','APROBADO');
  assert.equal(y2027.count,0);assert.deepEqual(y2027.columns.map(c=>P.monthHead(c)),['FEBRERO\n2027']);
  assert.equal(P.notes(P.build(rows,P.REPORTS[0],'2027','REEMBOLSO')).length,0,'no note when nothing is undated');
  assert.equal(P.fileName([P.REPORTS[0]],'2026','APROBADO'),'SUTIFINANZAS_Gasto_por_Secretaria_Aprobado_2026.xlsx');
  assert.equal(P.fileName(P.REPORTS,'2026','all'),'SUTIFINANZAS_Reportes_Todos_2026.xlsx');
  assert.equal(P.money(1234567.89),'$1,234,567.89');
  assert.equal(P.statusLabel('all'),'Todos los estatus');
  // Raw doubles are summed and rounded only for display (cents never dropped).
  const cents=P.normalize(payload([[2,1,'A',0.105,serial(2026,1,1),'P',1,'APROBADO',2026],[3,1,'A',0.105,serial(2026,1,1),'P',1,'APROBADO',2026]]));
  close(P.build(cents,P.REPORTS[0],'2026','APROBADO').total,0.21);

  // ---- Excel: real XLSX round trip ----
  const generatedAt=new Date('2026-12-14T21:40:00Z');
  const book=P.buildWorkbook({ExcelJS,reports:[sec,par],generatedAt,consultedAt:'2026-12-14T21:38:00Z'});
  const bytes=await book.xlsx.writeBuffer(),back=new ExcelJS.Workbook();await back.xlsx.load(bytes);
  assert.deepEqual(back.worksheets.map(s=>s.name),['Por Secretaría','Por Partida']);
  const sheet=back.getWorksheet('Por Secretaría');
  assert.equal(sheet.getCell('A2').value,'Gasto por Secretaría');
  assert.equal(sheet.getCell('A3').value,'Estatus: Aprobado · Ejercicio 2026');
  assert.match(sheet.getCell('A4').value,/Generado el 14\/12\/2026, 14:40 \(hora de Sonora\)/);
  assert.deepEqual([1,2,3,4,17].map(c=>sheet.getCell(6,c).value),['CLAVE','SECRETARÍA','TOTAL\nGASTADO','NOVIEMBRE\n2025','DICIEMBRE\n2026']);
  assert.equal(sheet.getCell('B13').value,'\t\nSecretaría de Prensa');
  assert.equal(sheet.getCell('A7').value,null);assert.equal(sheet.getCell('B7').value,'Sin clave');
  close(sheet.getCell('C8').value,general.total);
  assert.equal(sheet.getCell('C8').numFmt,'"$"#,##0.00;-"$"#,##0.00;"–"');
  assert.equal(sheet.getCell('D8').numFmt,'#,##0.00;-#,##0.00;"–"');
  assert.equal(sheet.getCell('B14').value,'Total anual');close(sheet.getCell('C14').value,sec.total);
  assert.match(sheet.getCell('A15').value,/gastos sin fecha por \$1,000\.00/);assert.match(sheet.getCell('A16').value,/fuera de estos meses por \$20\.00/);
  assert.equal(sheet.pageSetup.paperSize,1);assert.equal(sheet.pageSetup.orientation,'landscape');
  assert.equal(sheet.pageSetup.fitToWidth,1);assert.equal(sheet.pageSetup.fitToHeight,0);
  assert.equal(sheet.pageSetup.printTitlesRow,'6:6');assert.equal(sheet.pageSetup.printArea,'A1:Q16');
  assert.match(sheet.headerFooter.oddFooter,/Página &P de &N/);
  const text=new ExcelJS.Workbook();
  const hostile=P.normalize(payload([[2,1,'=HYPERLINK("https://invalid.example")',1,serial(2026,1,1),'@SUM(A1)',1,'APROBADO',2026]]));
  const hb=P.buildWorkbook({ExcelJS,reports:[P.build(hostile,P.REPORTS[0],'2026','APROBADO')],generatedAt,consultedAt:generatedAt});
  await text.xlsx.load(await hb.xlsx.writeBuffer());
  assert.equal(text.worksheets[0].getCell('B7').value,'=HYPERLINK("https://invalid.example")','sheet text stays text, never a formula');
  assert.throws(()=>P.buildWorkbook({ExcelJS:{},reports:[sec]}),/SUTIFINANZAS_EXCEL_UNAVAILABLE/);
  console.log('PASS sutifinanzas print reports: read-only 8-column projection, header location, LOAD unchanged, permissions, QUERY grouping/order/filters, Total anual, month columns, undated/out-of-window notes, missing-year warning, years ≥ 2026, cents, XLSX letter landscape round trip, text safety.');
})().catch(error=>{console.error(error);process.exit(1);});
