'use strict';
// Synthetic fixtures only. No Google, Supabase, browser storage or real report data.
const assert=require('node:assert/strict');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const P=require('../app/sutifinanzas-print-reports.js');
const close=(actual,expected,message)=>assert(Math.abs(actual-expected)<1e-9,(message||'')+` ${actual} != ${expected}`);
const serial=(y,m,d)=>(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;
const payload=rows=>({version:P.VERSION,source:{consultedAt:'2026-12-14T19:00:00Z'},fields:[...P.FIELDS],rows});
// [row, G clave secretaría, H secretaría, O monto, BK fecha de transferencia/factura, AQ partida, AR clave presupuestal, BE estatus, BP año]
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
  // BE..BP as in the sheet: BK «Fecha de transferencia/factura» and BO «Fecha de transferencia» are different headers.
  const headerRow=['🔒 Row ID Requisición','ID Producto','Fecha de registro','REQUISICIÓN','Imagen Perfil','CAPTURÓ','Clave Secretaría','Secretaría','# Comprobante','Concepto','Cantidad','Unidad',' Precio Unitario','Subtotal','Gran total Comprobado','TIPO DE GASTOS',...Array(12).fill('IMG'),'FECHA DEL GASTO',...Array(13).fill('X'),'Partida presupuestal','Clave presupuestal',...Array(5).fill('Y'),'Fecha del gasto',...Array(6).fill('Z'),
    'Estatus','If condicional Icon','Tipo de comprobate gasto','Forma de pago','# de comprobante/factura','Destinatario/factura','Fecha de transferencia/factura','Reembolso','# de comprobante','Destinatario','Fecha de transferencia','AÑO'];
  assert.deepEqual(R.printColumns(headerRow),['G','H','O','AC','AQ','AR','BE','BP'],'v1: columns of the owner QUERY (AC), unchanged');
  assert.deepEqual(R.printColumns(headerRow,R.PRINT_HEADERS_V2),['G','H','O','BK','AQ','AR','BE','BP'],'v2: months by BK, never BO');
  const moved=['Nueva',...headerRow];
  assert.deepEqual(R.printColumns(moved),['H','I','P','AD','AR','AS','BF','BQ'],'located by exact header after a column insertion');
  assert.deepEqual(R.printColumns(moved,R.PRINT_HEADERS_V2),['H','I','P','BL','AR','AS','BF','BQ']);
  assert.throws(()=>R.printColumns(headerRow.map(h=>h==='AÑO'?'Año':h)),e=>e.message==='MISSING_HEADERS'&&e.details.missing.includes('AÑO'));
  assert.throws(()=>R.printColumns([...headerRow,'Estatus']),e=>e.message==='AMBIGUOUS_HEADERS'&&e.details.headers.includes('Estatus'));
  // BK renamed like BO: the report stops visibly instead of reading BO.
  assert.throws(()=>R.printColumns(headerRow.map(h=>h==='Fecha de transferencia/factura'?'Fecha de transferencia':h),R.PRINT_HEADERS_V2),e=>e.message==='MISSING_HEADERS'&&e.details.missing.includes('Fecha de transferencia/factura'));
  assert.throws(()=>R.printColumns([...headerRow,'Fecha de transferencia/factura'],R.PRINT_HEADERS_V2),e=>e.message==='AMBIGUOUS_HEADERS'&&e.details.headers.includes('Fecha de transferencia/factura'));
  const cols=[[4,'',null],['Org','',''],[1.5,'',''],[46000,'',''],['Renta','',''],[2,'',''],['APROBADO','',''],[2026,'','x']];
  const projected=R.projectPrintColumns(cols,['G','H','O','AC','AQ','AR','BE','BP'],'2026-12-14T00:00:00Z');
  assert.equal(projected.version,1);assert.deepEqual(projected.fields,R.PRINT_FIELDS);assert.equal(projected.source.columns.date,'AC');
  assert.deepEqual(projected.rows,[[2,4,'Org',1.5,46000,'Renta',2,'APROBADO',2026],[4,null,null,null,null,null,null,null,'x']],'empty rows skipped, sheet row numbers kept, raw values');
  const projectedV2=R.projectPrintColumns(cols,['G','H','O','BK','AQ','AR','BE','BP'],'2026-12-15T00:00:00Z',R.PRINT_ACTIONS.PRINT_REPORTS_V2);
  assert.equal(projectedV2.version,P.VERSION);assert.deepEqual(projectedV2.fields,P.FIELDS,'v2 payload matches the app contract');
  assert.equal(projectedV2.source.columns.transferDate,'BK');assert.deepEqual(projectedV2.rows,projected.rows);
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
  assert.equal(result.rows.length,2);assert.equal(result.source.columns.year,'BP');assert.equal(result.version,1);
  const callsV2=[];
  const resultV2=await R.readPrintColumns(env,async(url,options={})=>{
    callsV2.push({url,method:options.method||'GET'});
    if(url.includes('oauth2'))return{ok:true,json:async()=>({access_token:'token'})};
    if(url.includes(':batchGet'))return{ok:true,json:async()=>({valueRanges:cols.map(c=>({values:[c]}))})};
    return{ok:true,json:async()=>({values:[headerRow]})};
  },R.PRINT_ACTIONS.PRINT_REPORTS_V2);
  assert.deepEqual(callsV2.map(c=>c.method),['POST','GET','GET'],'v2 also only reads the sheet');
  assert.deepEqual(new URL(callsV2[2].url).searchParams.getAll('ranges'),['G','H','O','BK','AQ','AR','BE','BP'].map(l=>"'Gasto por secretaría'!"+l+'2:'+l));
  assert.equal(resultV2.version,2);assert.deepEqual(resultV2.fields,P.FIELDS);assert.equal(resultV2.source.columns.transferDate,'BK');
  await assert.rejects(R.readPrintColumns(env,async url=>url.includes('oauth2')?{ok:true,json:async()=>({access_token:'t'})}:{ok:false,status:403,json:async()=>({error:{status:'PERMISSION_DENIED'}})}),e=>e.message==='GOOGLE_ACCESS_DENIED');
  await assert.rejects(R.readPrintColumns(env,async url=>url.includes('oauth2')?{ok:true,json:async()=>({access_token:'t'})}:url.includes(':batchGet')?{ok:true,json:async()=>({valueRanges:[]})}:{ok:true,json:async()=>({values:[headerRow]})}),/SOURCE_INVALID/);
  // Actions: LOAD unchanged; PRINT_REPORTS (v1) and PRINT_REPORTS_V2 behind the same authentication, permission and module boundary.
  const client=(user,permission,boundary)=>({auth:{getUser:async()=>user?{data:{user:{id:'u'}}}:{error:{}}},rpc:async name=>({data:name==='has_admin_permission'?permission:boundary})});
  let loads=0,prints=0;const specs=[];const load=()=>(loads++,'load'),print=spec=>(prints++,specs.push(spec.version),'print');
  assert.equal(await R.loadReport({action:'LOAD'},client(true,true,true),load,print),'load');
  assert.equal(await R.loadReport({action:'PRINT_REPORTS'},client(true,true,true),load,print),'print');
  assert.equal(await R.loadReport({action:'PRINT_REPORTS_V2'},client(true,true,true),load,print),'print');
  assert.deepEqual(specs,[1,2],'each action reads its own columns');
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS_V2'},client(false,true,true),load,print),/AUTH_REQUIRED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS_V2'},client(true,false,true),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS_V2'},client(true,true,false),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS_V2',year:2026},client(true,true,true),load,print),/REQUEST_INVALID/);
  for(const action of ['toString','__proto__','constructor','hasOwnProperty','PRINT_REPORTS_V3'])
    await assert.rejects(R.loadReport({action},client(true,true,true),load,print),/REQUEST_INVALID/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(false,true,true),load,print),/AUTH_REQUIRED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,false,true),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,true,false),load,print),/ADMIN_DENIED/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS',year:2026},client(true,true,true),load,print),/REQUEST_INVALID/);
  await assert.rejects(R.loadReport({action:'PRINT_REPORTS'},client(true,true,true),load),/REQUEST_INVALID/);
  await assert.rejects(R.loadReport({action:'WRITE'},client(true,true,true),load,print),/REQUEST_INVALID/);
  assert.equal(loads,1);assert.equal(prints,2);

  // ---- Model: the owner's QUERY rules ----
  assert.throws(()=>P.normalize({version:1,fields:['x'],rows:[]}),/RESPONSE_INVALID/);
  assert.equal(P.ACTION,'PRINT_REPORTS_V2');
  assert.throws(()=>P.normalize({version:1,source:{},fields:[...R.PRINT_FIELDS],rows:[]}),/RESPONSE_INVALID/,'a v1 (AC) payload is never read as BK');
  // BK formats seen in the sheet: date serial, day-first text and ISO text (UTC midnight stays the written day).
  const bk=P.normalize(payload([
    [2,1,'A',1,serial(2026,10,5),'P',1,'APROBADO',2026],[3,1,'A',1,'5/10/2026','P',1,'APROBADO',2026],
    [4,1,'A',1,'2026-10-05T00:00:00.000Z','P',1,'APROBADO',2026],[5,1,'A',1,'2026-10-01T00:00:00Z','P',1,'APROBADO',2026],
    [6,1,'A',1,'2026-10-31T23:59:59.999-07:00','P',1,'APROBADO',2026],[7,1,'A',1,'2026-10-05','P',1,'APROBADO',2026],
    [8,1,'A',1,'2026-13-01T00:00:00.000Z','P',1,'APROBADO',2026],[9,1,'A',1,'2026-02-30T00:00:00.000Z','P',1,'APROBADO',2026],
    [10,1,'A',1,'PENDIENTE','P',1,'APROBADO',2026],[11,1,'A',1,null,'P',1,'APROBADO',2026],[12,1,'A',1,' 5/10/2026 ','P',1,'APROBADO',2026]
  ]));
  const oct=2026*12+9;
  assert.deepEqual(bk.map(r=>r.month),[oct,oct,oct,oct,oct,oct,null,null,null,null,oct]);
  // Owner rule: any status without a BK date counts in Total anual and goes to the note, under its own status filter.
  const noBk=P.normalize(payload([
    [2,1,'A',100,null,'P',1,'Rechazado',2026],[3,1,'A',7,'','P',1,'Reembolso',2026],[4,1,'A',5,serial(2026,3,2),'P',1,'Rechazado',2026]]));
  const rejected=P.build(noBk,P.REPORTS[0],'2026','RECHAZADO');
  close(rejected.total,105);close(rejected.undated,100);
  assert.deepEqual(P.notes(rejected),['Nota: gastos sin fecha de transferencia (columna BK) por $100.00. Están incluidos en el Total anual, pero en ningún mes. Los importes en rojo incluyen estos gastos.']);
  assert.deepEqual(rejected.undatedRows,[{row:2,code:1,name:'A',status:'RECHAZADO',amount:100}],'accordion list: the rejected row without BK');
  // Without a named line to paint red (Col2 empty), the note does not mention red amounts.
  const unnamed=P.build(P.normalize(payload([[2,1,null,30,null,'P',1,'APROBADO',2026],[3,1,'A',5,serial(2026,3,2),'P',1,'APROBADO',2026]])),P.REPORTS[0],'2026','APROBADO');
  assert.equal(unnamed.lines.some(P.hasUndated),false);
  assert.deepEqual(P.notes(unnamed),['Nota: gastos sin fecha de transferencia (columna BK) por $30.00. Están incluidos en el Total anual, pero en ningún mes.']);
  assert.deepEqual(unnamed.undatedRows.map(u=>[u.row,u.name]),[[2,null]],'the list still shows it, without a name');
  close(P.build(noBk,P.REPORTS[0],'2026','REEMBOLSO').undated,7);close(P.build(noBk,P.REPORTS[1],'2026','all').undated,107);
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
  // Red «TOTAL GASTADO» only where the line holds expenses without a BK date; the list keeps sheet order.
  assert.deepEqual(sec.lines.filter(P.hasUndated).map(l=>l.name),['Secretario General']);close(general.undated,1000);
  assert.deepEqual(sec.undatedRows,[{row:9,code:1,name:'Secretario General',status:'APROBADO',amount:1000}]);
  assert.deepEqual(P.build(rows,P.REPORTS[1],'2026','APROBADO').undatedRows.map(u=>[u.row,u.code,u.name]),[[9,4,'Viáticos']],'Partida list names the partida');
  assert.deepEqual(P.build(rows,P.REPORTS[0],'2026','all').undatedRows.map(u=>u.row),[9]);
  assert.deepEqual(P.notes(sec),[
    'Nota: gastos sin fecha de transferencia (columna BK) por $1,000.00. Están incluidos en el Total anual, pero en ningún mes. Los importes en rojo incluyen estos gastos.',
    'Nota: gastos con fecha de transferencia fuera de estos meses por $20.00. Están incluidos en el Total anual, pero en ningún mes.'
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
  assert.match(sheet.getCell('A15').value,/gastos sin fecha de transferencia \(columna BK\) por \$1,000\.00\. .* Los importes en rojo incluyen estos gastos\.$/);
  assert.equal(sheet.getCell('C8').font.color.argb,'FFB42318','Secretario General TOTAL GASTADO in red');assert.equal(sheet.getCell('C8').font.bold,true);
  for(const r of [7,9,10,11,12,13])assert.notEqual(sheet.getCell('C'+r).font.color?.argb,'FFB42318','only lines with expenses without BK are red');
  assert.notEqual(sheet.getCell('C14').font.color?.argb,'FFB42318','Total anual keeps its format');assert.match(sheet.getCell('A16').value,/fecha de transferencia fuera de estos meses por \$20\.00/);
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
  console.log('PASS sutifinanzas print reports: read-only 8-column projection (v1 AC unchanged, v2 BK), header location (BK never BO), LOAD unchanged, permissions per action, QUERY grouping/order/filters, Total anual, month columns by BK (serial, day-first and ISO text), notes without BK date for every status, red TOTAL GASTADO only for lines with them (screen list + XLSX), Total anual unchanged, missing-year warning, years ≥ 2026, cents, XLSX letter landscape round trip, text safety.');
})().catch(error=>{console.error(error);process.exit(1);});
