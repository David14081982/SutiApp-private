/* Admin › Ahorro › Reporte JC › Importar (H-SAVINGS-JC-IMPORT-001).
   Reads the «Ahorro» sheet of the template or of the full Reporte JC Excel, compares it with the
   server's current grid and builds the template. Pure functions: the server checks and writes every
   amount with the grid's own writers. Folio, «Saldo inicial (julio 2026)» and the date columns are
   read; name, process, type, balance, yields, withdrawals and adjustments always come from the system. */
(function(){
 'use strict';
 const START='2026-07-05';
 const OPENING='Saldo inicial (julio 2026)';
 const PROCESS={'1':'PROCESS_1','3':'PROCESS_3',JUB:'JUB'};
 // Columns of the full Reporte JC Excel that are never imported (taken from the system).
 const SYSTEM=['nombre agremiado','nombre','proceso','tipo de empleado','tipo','saldo (hoy)','retiros','ajustes','revisado'];
 const MAX_BYTES=15*1024*1024;
 const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
 const pad=n=>String(n).padStart(2,'0');
 const dmy=iso=>iso.slice(8,10)+'-'+iso.slice(5,7)+'-'+iso.slice(0,4);
 const cents=n=>Math.round((Number(n)||0)*100);
 const fail=code=>Object.assign(Error(code),{code});

 // ExcelJS is vendored and loaded only when needed (same file and integrity as the other Excel readers).
 let excelPromise;
 function excel(){
  if(typeof window.ExcelJS?.Workbook==='function')return Promise.resolve(window.ExcelJS);
  if(excelPromise)return excelPromise;
  excelPromise=new Promise((resolve,reject)=>{
   const script=document.createElement('script');let timer,settled=false;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=null;script.onerror=null;
    if(error){script.remove();reject(fail(error));}else resolve(window.ExcelJS);};
   script.src=new URL('app/vendor/exceljs-4.4.0/exceljs.min.js',document.baseURI).href;
   script.integrity='sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';script.crossOrigin='anonymous';
   script.onload=()=>finish(typeof window.ExcelJS?.Workbook==='function'?null:'SAVINGS_JC_EXCEL_UNAVAILABLE');
   script.onerror=()=>finish('SAVINGS_JC_EXCEL_UNAVAILABLE');
   timer=setTimeout(()=>finish('SAVINGS_JC_EXCEL_UNAVAILABLE'),20000);
   document.head.appendChild(script);
  }).catch(error=>{excelPromise=null;throw error;});
  return excelPromise;
 }

 // A cell as a plain value: formulas give their saved result, rich text its text.
 function plain(v){
  if(v==null)return null;
  if(v instanceof Date)return v;
  if(typeof v==='object'){
   if(Array.isArray(v.richText))return v.richText.map(r=>r.text).join('');
   if('formula' in v||'sharedFormula' in v)return plain(v.result);
   if('error' in v)return {error:v.error};
   if('text' in v)return plain(v.text);
   return null;
  }
  return v;
 }
 function validDate(y,m,d){const t=new Date(Date.UTC(y,m-1,d));return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?y+'-'+pad(m)+'-'+pad(d):null;}
 // «05-07-2026» (as in the report), 5/7/2026, 2026-07-05 or a real Excel date.
 function headerDate(v){
  if(v instanceof Date)return isNaN(v)?null:validDate(v.getUTCFullYear(),v.getUTCMonth()+1,v.getUTCDate());
  const s=String(v==null?'':v).trim();let m;
  if((m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)))return validDate(+m[3],+m[2],+m[1]);
  if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/)))return validDate(+m[1],+m[2],+m[3]);
  return null;
 }
 // Empty = no change. Positive amounts with up to two decimals; «$», commas and spaces are ignored.
 // A negative amount is never imported; it keeps its value so that a negative balance the system
 // already holds (a few «Saldo inicial» are negative) and that comes back unchanged is not listed.
 const twoDecimals=v=>Math.abs(v*100-Math.round(v*100))<=1e-6;
 function amount(raw){
  const v=plain(raw);
  if(v==null)return {empty:true};
  if(typeof v==='number'){
   if(!isFinite(v))return {error:'Texto en lugar de importe'};
   if(v<0)return twoDecimals(v)?{error:'Importe negativo',negative:Math.round(v*100)/100}:{error:'Importe negativo'};
   if(!twoDecimals(v))return {error:'Más de 2 decimales'};
   return {value:Math.round(v*100)/100};
  }
  if(typeof v==='string'){
   const t=v.replace(/[\s$,]/g,'');
   if(t===''||t==='-'||t==='—'||t==='–')return {empty:true};
   if(/^-\d{1,12}(\.\d{1,2})?$/.test(t))return {error:'Importe negativo',negative:Number(t)};
   if(/^-\d/.test(t))return {error:'Importe negativo'};
   if(/^\d{1,12}\.\d{3,}$/.test(t))return {error:'Más de 2 decimales'};
   if(!/^\d{1,12}(\.\d{1,2})?$/.test(t))return {error:'Texto en lugar de importe'};
   return {value:Number(t)};
  }
  return {error:'Texto en lugar de importe'};
 }
 function folioText(raw){
  const v=plain(raw);
  if(v==null||v instanceof Date||typeof v==='object')return '';
  if(typeof v==='number')return Number.isInteger(v)?String(v):String(v).trim();
  return String(v).trim();
 }

 function locate(ws){
  for(let r=1;r<=Math.min(5,ws.rowCount);r++){const row=ws.getRow(r);
   for(let c=1;c<=row.cellCount;c++)if(norm(plain(row.getCell(c).value))==='folio')return r;}
  return 0;
 }
 function sheetOf(ws,hr){
  const head=ws.getRow(hr),columns=[],seen=new Set();
  for(let c=1;c<=head.cellCount;c++){
   const raw=plain(head.getCell(c).value);if(raw==null||String(raw).trim()==='')continue;
   const h=raw instanceof Date?'':norm(raw),d=headerDate(raw),label=d?dmy(d):String(raw).trim();
   let col;
   if(h==='folio')col={c,kind:'folio',key:'folio',label:'Folio'};
   else if(h.startsWith('saldo inicial'))col={c,kind:'inicial',key:'inicial',label};
   else if(d)col={c,kind:'date',key:d,label};
   // «Rendimientos jul–dic 2026», one per semester (H-SAVINGS-JC-YIELD-001): calculated by the system, never imported.
   else if(SYSTEM.includes(h)||h.startsWith('rendimiento'))col={c,kind:'system',key:'system:'+h,label};
   else col={c,kind:'unknown',key:'unknown:'+c,label};
   if(seen.has(col.key)&&col.kind!=='system')col={...col,kind:'repeated',key:'repeated:'+c};
   seen.add(col.key);columns.push(col);
  }
  const folio=columns.find(x=>x.kind==='folio'),values=columns.filter(x=>x.kind==='inicial'||x.kind==='date');
  const rows=[];
  for(let r=hr+1;r<=ws.rowCount;r++){
   const row=ws.getRow(r),f=folioText(row.getCell(folio.c).value),cells={};let any=false;
   values.forEach(x=>{const a=amount(row.getCell(x.c).value);cells[x.key]=a;if(!a.empty)any=true;});
   if(!f){
    if(!any)continue;
    // The full Reporte JC Excel closes with a «TOTAL» row (no folio).
    if(columns.some(x=>x.kind==='system'&&norm(plain(row.getCell(x.c).value))==='total'))continue;
   }
   rows.push({row:r,folio:f,cells});
  }
  return {sheet:ws.name,columns,rows};
 }
 async function read(buffer){
  if(!buffer||buffer.byteLength>MAX_BYTES)throw fail(buffer?'SAVINGS_JC_IMPORT_TOO_LARGE':'SAVINGS_JC_IMPORT_FILE_INVALID');
  const ExcelJS=await excel(),wb=new ExcelJS.Workbook();
  try{await wb.xlsx.load(buffer);}catch(_){throw fail('SAVINGS_JC_IMPORT_FILE_INVALID');}
  // «Ahorro» first (the Reporte JC Excel has other sheets), then any sheet with a «Folio» header.
  const sheets=[...wb.worksheets].sort((a,b)=>(norm(b.name)==='ahorro')-(norm(a.name)==='ahorro'));
  for(const ws of sheets){const hr=locate(ws);if(hr)return sheetOf(ws,hr);}
  throw fail('SAVINGS_JC_IMPORT_NO_FOLIO');
 }

 function matcher(grid){
  const byText=new Map(),byNumber=new Map();
  (grid.people||[]).forEach(p=>{const f=String(p.folio==null?'':p.folio).trim();byText.set(f,p);
   if(/^\d{1,15}$/.test(f)){const k=String(Number(f));byNumber.set(k,byNumber.has(k)?null:p);}});
  // An exact folio wins; a numeric match covers a folio whose leading zeros Excel dropped.
  return f=>byText.get(f)||(/^\d{1,15}$/.test(f)?byNumber.get(String(Number(f)))||null:null);
 }
 // Folios of the file that are not in the report: the server says who they are in Afiliados.
 function unmatched(file,grid){const find=matcher(grid);return [...new Set(file.rows.filter(r=>r.folio&&!find(r.folio)).map(r=>r.folio))];}

 const DIRECTORY={NOT_ENROLLED:'Está en Afiliados pero no está inscrito en el ahorro',NOT_FOUND:'El folio no existe',
  AMBIGUOUS:'El folio está repetido en Afiliados',ENROLLED:'No aparece en el Reporte JC; actualiza el reporte'};
 const processLabel=p=>p==null||p===''?'sin proceso':p==='JUB'?'JUB':'Proceso '+p;

 // One summary: what changes (per person), the total difference and what is not imported and why.
 function compare(file,grid,directory){
  const find=matcher(grid),today=grid.today,rules=grid.date_rules||{},dates=new Set(grid.dates||[]);
  const who=new Map((directory||[]).map(x=>[x.folio,x]));
  const rejected=[],columnsOut=[],importable=[];
  file.columns.forEach(x=>{
   if(x.kind==='folio')return;
   if(x.kind==='system')return columnsOut.push({column:x.label,reason:'Se toma del sistema'});
   if(x.kind==='unknown')return columnsOut.push({column:x.label,reason:'Columna desconocida'});
   if(x.kind==='repeated')return columnsOut.push({column:x.label,reason:'Columna repetida'});
   if(x.kind==='date'){
    if(x.key<START)return columnsOut.push({column:x.label,reason:'Anterior al 05-07-2026: ya está dentro del saldo inicial'});
    if(today&&x.key>today)return columnsOut.push({column:x.label,reason:'Fecha futura'});
    if(!dates.has(x.key))return columnsOut.push({column:x.label,reason:'No es una fecha de descuento del reporte'});
   }
   importable.push(x);
  });
  const byPid=new Map();
  file.rows.forEach(r=>{
   if(!r.folio)return rejected.push({row:r.row,folio:'',nombre:'',column:'Folio',reason:'Renglón sin folio'});
   const p=find(r.folio);
   if(!p){const d=who.get(r.folio)||{estado:'NOT_FOUND'};
    return rejected.push({row:r.row,folio:r.folio,nombre:d.nombre||'',column:'Folio',reason:DIRECTORY[d.estado]||DIRECTORY.NOT_FOUND});}
   if(!byPid.has(p.pid))byPid.set(p.pid,[]);byPid.get(p.pid).push(r);
  });
  const changes=[],people=[];
  byPid.forEach((rows,pid)=>{
   const p=rows[0]&&find(rows[0].folio);
   if(rows.length>1){const list=rows.map(r=>r.row).join(', ');
    rows.forEach(r=>rejected.push({row:r.row,folio:r.folio,nombre:p.nombre,column:'Folio',reason:'Folio repetido en el archivo (renglones '+list+')'}));return;}
   const r=rows[0],mine=[];
   importable.forEach(x=>{
    const a=r.cells[x.key];if(!a||a.empty)return;
    const current=x.key==='inicial'?cents(p.inicial):cents(p.celdas&&p.celdas[x.key]);
    // The same negative value the system already holds is «no change», not an error.
    if(a.error&&a.negative!=null&&Math.round(a.negative*100)===current)return;
    if(a.error)return rejected.push({row:r.row,folio:p.folio,nombre:p.nombre,column:x.label,reason:a.error});
    const target=Math.round(a.value*100);
    if(x.key!=='inicial'){
     const proc=PROCESS[p.proceso],closed=!!proc&&!!rules[x.key]&&rules[x.key][proc]!==true&&current===0;
     if(closed){if(target!==0)rejected.push({row:r.row,folio:p.folio,nombre:p.nombre,column:x.label,reason:'Fecha que no le corresponde a su proceso ('+processLabel(p.proceso)+')'});return;}
    }
    if(target===current)return;
    const c={pid:p.pid,col:x.key,label:x.label,from:current/100,to:target/100,row:r.row};
    changes.push(c);mine.push(c);
   });
   if(mine.length){const delta=mine.reduce((s,c)=>s+Math.round(c.to*100)-Math.round(c.from*100),0);
    people.push({pid:p.pid,row:r.row,folio:p.folio,nombre:p.nombre,proceso:p.proceso,tipo:p.categoria,saldo:Number(p.saldo)||0,nuevo:(cents(p.saldo)+delta)/100,items:mine});}
  });
  people.sort((a,b)=>a.row-b.row);
  rejected.sort((a,b)=>a.row-b.row);
  const delta=changes.reduce((s,c)=>s+Math.round(c.to*100)-Math.round(c.from*100),0)/100;
  return {sheet:file.sheet,rows:file.rows.length,changes,people,rejected,columns:columnsOut,delta,
   hasValues:importable.length>0};
 }

 // Template: folios and current values; dates outside the person's calendar empty and gray.
 async function template(grid){
  const ExcelJS=await excel(),wb=new ExcelJS.Workbook();
  const dates=grid.dates||[],rules=grid.date_rules||{};
  const ws=wb.addWorksheet('Ahorro',{views:[{state:'frozen',xSplit:1,ySplit:1}]});
  const head=ws.addRow(['Folio',OPENING,...dates.map(dmy)]);
  head.eachCell(cell=>{cell.font={bold:true};cell.alignment={horizontal:'center',vertical:'middle',wrapText:true};
   cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF7F8FA'}};cell.border={bottom:{style:'medium',color:{argb:'FF999999'}}};});
  head.height=30;
  const gray={type:'pattern',pattern:'solid',fgColor:{argb:'FFE3E7EE'}};
  const byFolio=(a,b)=>{const x=String(a.folio),y=String(b.folio);return /^\d+$/.test(x)&&/^\d+$/.test(y)?Number(x)-Number(y)||x.localeCompare(y):x.localeCompare(y);};
  [...(grid.people||[])].sort(byFolio).forEach(p=>{
   const proc=PROCESS[p.proceso];
   const row=ws.addRow([String(p.folio),Number(p.inicial)||0,...dates.map(d=>{const v=Number(p.celdas&&p.celdas[d])||0;
    return !!proc&&!!rules[d]&&rules[d][proc]!==true&&v===0?null:v;})]);
   row.getCell(1).numFmt='@';row.getCell(1).alignment={horizontal:'center'};
   for(let c=2;c<=dates.length+2;c++){const cell=row.getCell(c);cell.numFmt='#,##0.00';if(c>2&&cell.value==null)cell.fill=gray;}
  });
  ws.getColumn(1).width=10;ws.getColumn(2).width=16;dates.forEach((_,i)=>{ws.getColumn(i+3).width=12;});
  return wb.xlsx.writeBuffer();
 }

 window.SavingsJcImport=Object.freeze({read,unmatched,compare,template,dmy,START,
  // Exposed for the isolated tests only (no state, no network).
  _amount:amount,_headerDate:headerDate});
})();
