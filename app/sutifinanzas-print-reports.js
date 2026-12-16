/* SUTIFINANZAS · Reportes para imprimir (owner request 2026-12-14).
   Reproduces the owner's two Google Sheets QUERY reports from the raw cells of
   'Gasto por secretaría' (G, H, O, BK, AQ, AR, BE, BP), read-only:
     - Gasto por Secretaría:            Col1 = G (Clave Secretaría),   Col2 = H (Secretaría)
     - Gasto por Partida Presupuestal:  Col1 = AR (Clave presupuestal), Col2 = AQ (Partida presupuestal)
   QUERY rules: TRIM(TO_TEXT(BP))=<año>, UPPER(TRIM(TO_TEXT(BE)))=<estatus> (or any with «Todos»),
   Col2 IS NOT NULL, GROUP BY Col1, Col2, ORDER BY Col1. Amount = IFERROR(1*O;0).
   Month by BK «Fecha de transferencia/factura» (owner decision 2026-12-15; it was AC «FECHA DEL GASTO»):
   a row without a BK date counts in «Total anual» and in no month, and the note says so.
   «Total anual» sums every row of the year/status (Col2 not required), like the owner's FILTER.
   Amounts are summed as raw doubles and rounded only for display, like Sheets. Nothing is persisted. */
(function(root){
  'use strict';
  // Edge action PRINT_REPORTS_V2 → payload version 2 (BK). PRINT_REPORTS (v1, AC) stays for older app versions.
  const ACTION='PRINT_REPORTS_V2',VERSION=2;
  const FIELDS=Object.freeze(['secretariatCode','secretariat','amount','transferDate','item','budgetCode','status','year']);
  const MONTHS=Object.freeze(['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']);
  const FIRST_YEAR=2026; // Owner: the year selector never offers 2025 or earlier.
  const STATUSES=Object.freeze([
    Object.freeze({id:'all',label:'Todos'}),Object.freeze({id:'APROBADO',label:'Aprobado'}),
    Object.freeze({id:'REEMBOLSO',label:'Reembolso'}),Object.freeze({id:'RECHAZADO',label:'Rechazado'})
  ]);
  const REPORTS=Object.freeze([
    Object.freeze({id:'sec',title:'Gasto por Secretaría',code:'secretariatCode',name:'secretariat',nameHead:'SECRETARÍA',one:'secretaría',many:'secretarías',sheet:'Por Secretaría',file:'Gasto_por_Secretaria'}),
    Object.freeze({id:'par',title:'Gasto por Partida Presupuestal',code:'budgetCode',name:'item',nameHead:'PARTIDA PRESUPUESTAL',one:'partida',many:'partidas',sheet:'Por Partida',file:'Gasto_por_Partida'})
  ]);
  const present=v=>v!==null&&v!==undefined&&v!=='';
  // Google Sheets TRIM: removes leading/trailing spaces and collapses repeated inner spaces.
  const trim=s=>s.replace(/ {2,}/g,' ').replace(/^ | $/g,'');
  const toText=v=>!present(v)?'':typeof v==='boolean'?(v?'TRUE':'FALSE'):String(v);
  // QUERY groups the exact cell value: no trimming or case folding, so repeated names stay visible.
  const keyValue=v=>!present(v)?null:typeof v==='number'?v:String(v);
  const NUMERIC=/^[+-]?\$?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/;
  function amountValue(v){ // IFERROR(1*O;0) in the sheet's comma-decimal locale.
    if(typeof v==='number')return Number.isFinite(v)?v:0;
    if(typeof v==='boolean')return v?1:0;
    if(typeof v!=='string')return 0;
    const t=v.trim();
    if(!t||!NUMERIC.test(t))return 0;
    const n=Number(t.replace(/^[+-]?\$?/,'').replace(/\./g,'').replace(',','.'));
    return Number.isFinite(n)?(t.startsWith('-')?-n:n):0;
  }
  function monthIndex(v){ // Serial date (UNFORMATTED_VALUE), day-first text or ISO text; otherwise «sin fecha».
    let y,m,d,match;
    if(typeof v==='number'){
      if(!Number.isFinite(v)||v<1)return null;
      const date=new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000);
      return date.getUTCFullYear()*12+date.getUTCMonth();
    }
    if(typeof v!=='string')return null;
    const t=v.trim();
    if((match=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))){d=+match[1];m=+match[2];y=+match[3];}
    // BK holds dates written as ISO text (e.g. 2026-10-05T00:00:00.000Z): the written calendar date is the date,
    // never shifted by time zone (UTC midnight would otherwise become the previous day in Hermosillo).
    else if((match=/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(t))){y=+match[1];m=+match[2];d=+match[3];}
    else return null;
    const date=new Date(Date.UTC(y,m-1,d));
    if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;
    return y*12+m-1;
  }
  function normalize(payload){
    if(!payload||payload.version!==VERSION||!Array.isArray(payload.rows)||!Array.isArray(payload.fields)||payload.fields.join()!==FIELDS.join())throw Error('RESPONSE_INVALID');
    return payload.rows.map(raw=>{
      if(!Array.isArray(raw)||raw.length!==FIELDS.length+1||!Number.isInteger(raw[0]))throw Error('RESPONSE_INVALID');
      const c={};FIELDS.forEach((k,i)=>{c[k]=raw[i+1];});
      return Object.freeze({
        row:raw[0],secretariatCode:keyValue(c.secretariatCode),secretariat:keyValue(c.secretariat),
        budgetCode:keyValue(c.budgetCode),item:keyValue(c.item),amount:amountValue(c.amount),
        month:monthIndex(c.transferDate),status:trim(toText(c.status)).toUpperCase(),year:trim(toText(c.year))
      });
    });
  }
  const isYear=y=>/^\d{4}$/.test(y);
  function years(rows){return [...new Set(rows.map(r=>r.year).filter(y=>isYear(y)&&Number(y)>=FIRST_YEAR))].sort((a,b)=>b-a);}
  function missingYear(rows){ // On-screen only: rows whose AÑO (BP) is empty or not a year never reach a report.
    const list=rows.filter(r=>!isYear(r.year));
    return {count:list.length,amount:list.reduce((s,r)=>s+r.amount,0),rows:list.map(r=>r.row)};
  }
  // Month columns: from the first to the last month with expenses in that year (any status), so the
  // layout does not change with the status filter. A window of Jan(year-1)–Dec(year) keeps a mistyped
  // date from creating hundreds of columns; such amounts are reported in the note.
  function columns(rows,year){
    const lo=(Number(year)-1)*12,hi=Number(year)*12+11;let first=null,last=null;
    for(const r of rows)if(r.year===year&&r.month!==null&&r.month>=lo&&r.month<=hi){
      if(first===null||r.month<first)first=r.month;if(last===null||r.month>last)last=r.month;
    }
    const out=[];
    if(first!==null)for(let k=first;k<=last;k++)out.push(Object.freeze({key:k,year:Math.floor(k/12),month:k%12,label:MONTHS[k%12]}));
    return out;
  }
  const rank=v=>v===null?0:typeof v==='number'?1:2;
  const order=(a,b)=>a<b?-1:a>b?1:0; // Code-point order, as the owner's QUERY output sorts names.
  function compare(a,b){
    const ra=rank(a.code),rb=rank(b.code);
    if(ra!==rb)return ra-rb;
    if(ra===1&&a.code!==b.code)return a.code-b.code;
    if(ra===2){const c=order(a.code,b.code);if(c)return c;}
    return order(a.name,b.name);
  }
  function build(rows,def,year,status){
    const cols=columns(rows,year),at=new Map(cols.map((c,i)=>[c.key,i])),groups=new Map();
    const monthTotals=cols.map(()=>0),undatedRows=[];let total=0,undated=0,outside=0,count=0;
    for(const r of rows){
      if(r.year!==year||(status!=='all'&&r.status!==status))continue;
      count++;total+=r.amount;
      const i=r.month===null?-1:at.has(r.month)?at.get(r.month):-2;
      if(i>=0)monthTotals[i]+=r.amount;else if(i===-1)undated+=r.amount;else outside+=r.amount;
      // Every expense without a BK date, in sheet order, for the on-screen list under the note (owner 2026-12-16).
      if(i===-1)undatedRows.push(Object.freeze({row:r.row,code:r[def.code],name:r[def.name],status:r.status,amount:r.amount}));
      const name=r[def.name];if(name===null)continue; // Col2 IS NOT NULL
      const code=r[def.code],key=JSON.stringify([typeof code,code,name]);
      let g=groups.get(key);
      if(!g){g={code,name,total:0,undated:0,months:cols.map(()=>0)};groups.set(key,g);}
      g.total+=r.amount;if(i>=0)g.months[i]+=r.amount;else if(i===-1)g.undated+=r.amount;
    }
    undatedRows.sort((a,b)=>a.row-b.row);
    return {def,year,status,columns:cols,lines:[...groups.values()].sort(compare),total,monthTotals,undated,outside,count,undatedRows};
  }
  // Owner (2026-12-16): a line whose «TOTAL GASTADO» includes expenses without a BK date shows that amount in red.
  const hasUndated=line=>Math.round((line.undated||0)*100)!==0;
  const currency=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2});
  const money=v=>currency.format(v);
  const statusLabel=s=>s==='all'?'Todos los estatus':(STATUSES.find(x=>x.id===s)||{label:s}).label;
  const monthHead=c=>c.label.toUpperCase()+'\n'+c.year;
  function notes(report){
    const out=[];
    // Owner wording (2026-12-15): «fecha de transferencia», the column named so the area can fill it.
    if(report.undated!==0)out.push('Nota: gastos sin fecha de transferencia (columna BK) por '+money(report.undated)+'. Están incluidos en el Total anual, pero en ningún mes.'
      +(report.lines.some(hasUndated)?' Los importes en rojo incluyen estos gastos.':''));
    if(report.outside!==0)out.push('Nota: gastos con fecha de transferencia fuera de estos meses por '+money(report.outside)+'. Están incluidos en el Total anual, pero en ningún mes.');
    return out;
  }
  const FILE_STATUS={all:'Todos',APROBADO:'Aprobado',REEMBOLSO:'Reembolso',RECHAZADO:'Rechazado'};
  function fileName(defs,year,status){return 'SUTIFINANZAS_'+(defs.length>1?'Reportes':defs[0].file)+'_'+(FILE_STATUS[status]||'Estatus')+'_'+year+'.xlsx';}
  function stamp(value){
    const date=new Date(value);if(Number.isNaN(date.getTime()))return 'sin dato';
    return new Intl.DateTimeFormat('es-MX',{timeZone:'America/Hermosillo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
  }

  // ---- Excel: letter size, landscape, one page wide, table header repeated on every page. ----
  const C={red:'FFB42318',guinda:'FF7A1230',ink:'FF221E1C',muted:'FF6B6560',head:'FFF6EEF1',line:'FFDCD5CF',alt:'FFFAF7F5',total:'FFF8EBEF',totalLine:'FFE7C3CE',zero:'FF8A8480',white:'FFFFFFFF'};
  const HEAD_ROW=6,NAME_WIDTH=26;
  const font=(size,extra)=>Object.assign({name:'Arial',size,color:{argb:C.ink}},extra||{});
  const fill=argb=>({type:'pattern',pattern:'solid',fgColor:{argb}});
  const columnName=n=>{let s='';for(;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
  const AMOUNT='#,##0.00;-#,##0.00;"–"',MONEY='"$"#,##0.00;-"$"#,##0.00;"–"';
  function writeSheet(book,report,generatedAt,consultedAt){
    const {def,columns:cols}=report,last=3+cols.length,lastCol=columnName(last);
    const sheet=book.addWorksheet(def.sheet,{views:[{state:'frozen',xSplit:2,ySplit:HEAD_ROW,topLeftCell:'C'+(HEAD_ROW+1),activeCell:'A1',showGridLines:false}]});
    // Tight widths for Arial 9 amounts: the page is scaled to one page wide, so spare width only shrinks the print.
    // «SEPTIEMBRE» (bold 7.5) and a seven-digit total such as «$9,999,999.99» (bold 9.5) set the month and total widths.
    sheet.columns=[{width:5.5},{width:NAME_WIDTH},{width:13},...cols.map(()=>({width:9.6}))];
    sheet.properties.defaultRowHeight=12.75; // Data rows carry no fixed height: Excel fits wrapped names itself.
    const head=[
      ['SUTISSSTESON · SUTIFINANZAS',font(8.5,{bold:true,color:{argb:C.muted}}),14],
      [def.title,font(15,{bold:true,color:{argb:C.guinda}}),22],
      ['Estatus: '+statusLabel(report.status)+' · Ejercicio '+report.year,font(10.5,{bold:true}),17],
      ['Importes en pesos mexicanos (MXN) · Generado el '+stamp(generatedAt)+' (hora de Sonora) · Datos de la hoja «Gasto por secretaría» consultados el '+stamp(consultedAt),font(8.5,{color:{argb:C.muted}}),14]
    ];
    head.forEach(([value,f,height],i)=>{
      sheet.mergeCells(i+1,1,i+1,last);const cell=sheet.getCell(i+1,1);
      cell.value=value;cell.font=f;cell.alignment={vertical:'middle',horizontal:'left'};sheet.getRow(i+1).height=height;
    });
    sheet.getRow(5).height=6;
    const thin={style:'thin',color:{argb:C.line}},strong={style:'medium',color:{argb:C.guinda}};
    const header=['CLAVE',def.nameHead,'TOTAL\nGASTADO',...cols.map(monthHead)];
    header.forEach((value,i)=>{
      const cell=sheet.getCell(HEAD_ROW,i+1);
      cell.value=value;cell.font=font(7.5,{bold:true,color:{argb:C.guinda}});cell.fill=fill(C.head);
      cell.alignment={vertical:'middle',horizontal:i===1?'left':'center',wrapText:true};
      cell.border={top:thin,bottom:strong,left:thin,right:thin};
    });
    sheet.getRow(HEAD_ROW).height=24;
    let row=HEAD_ROW+1;
    const amountCell=(r,c,value,format,extra)=>{
      const cell=sheet.getCell(r,c);cell.value=value;cell.numFmt=format;
      cell.font=font(9,Object.assign(value===0?{color:{argb:C.zero}}:{},extra||{}));
      cell.alignment={vertical:'middle',horizontal:'right'};return cell;
    };
    report.lines.forEach((line,index)=>{
      const background=index%2?C.alt:C.white;
      const code=sheet.getCell(row,1);code.value=line.code;code.font=font(9,{bold:true,color:{argb:C.muted}});code.alignment={vertical:'middle',horizontal:'center'};
      const name=sheet.getCell(row,2);name.value=line.name;name.font=font(9);name.alignment={vertical:'middle',horizontal:'left',wrapText:true};
      amountCell(row,3,line.total,MONEY,hasUndated(line)?{bold:true,color:{argb:C.red}}:{bold:true});
      line.months.forEach((v,i)=>amountCell(row,4+i,v,AMOUNT));
      for(let c=1;c<=last;c++){const cell=sheet.getCell(row,c);cell.fill=fill(background);cell.border={bottom:thin,left:thin,right:thin};}
      row++;
    });
    if(!report.lines.length){
      sheet.mergeCells(row,1,row,last);const cell=sheet.getCell(row,1);
      cell.value=report.count?'Los gastos de este periodo no tienen '+def.nameHead.toLowerCase()+' capturada.':report.status==='all'?'No hay gastos en '+report.year+'.':'No hay gastos con estatus '+statusLabel(report.status)+' en '+report.year+'.';
      cell.font=font(9,{italic:true,color:{argb:C.muted}});cell.alignment={vertical:'middle',horizontal:'center'};sheet.getRow(row).height=20;row++;
    }
    const totalTop={style:'medium',color:{argb:C.totalLine}};
    const label=sheet.getCell(row,2);label.value='Total anual';label.font=font(9.5,{bold:true,color:{argb:C.guinda}});label.alignment={vertical:'middle',horizontal:'left'};
    amountCell(row,3,report.total,MONEY,{bold:true,size:9.5});
    report.monthTotals.forEach((v,i)=>amountCell(row,4+i,v,AMOUNT,{bold:true}));
    for(let c=1;c<=last;c++){const cell=sheet.getCell(row,c);cell.fill=fill(C.total);cell.border={top:totalTop,bottom:thin,left:thin,right:thin};}
    sheet.getRow(row).height=16;
    const totalRow=row;row++;
    for(const text of notes(report)){
      sheet.mergeCells(row,1,row,last);const cell=sheet.getCell(row,1);
      cell.value=text;cell.font=font(8.5,{italic:true,color:{argb:C.muted}});cell.alignment={vertical:'middle',horizontal:'left',wrapText:true};
      sheet.getRow(row).height=16;row++;
    }
    const title=(def.title+' · '+statusLabel(report.status)+' · Ejercicio '+report.year).replace(/&/g,'&&');
    const footer='&L&"Arial,Regular"&8SUTIFINANZAS · '+title+'&R&"Arial,Regular"&8Página &P de &N';
    sheet.headerFooter={differentFirst:true,firstHeader:'',firstFooter:footer,oddHeader:'&L&"Arial,Bold"&8'+title,oddFooter:footer};
    sheet.pageSetup={paperSize:1,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,horizontalCentered:true,
      margins:{left:0.25,right:0.25,top:0.55,bottom:0.55,header:0.25,footer:0.25},
      printArea:'A1:'+lastCol+(row-1),printTitlesRow:HEAD_ROW+':'+HEAD_ROW};
    return {sheet,totalRow};
  }
  function buildWorkbook({ExcelJS,reports,generatedAt=new Date(),consultedAt}){
    if(typeof ExcelJS?.Workbook!=='function')throw Error('SUTIFINANZAS_EXCEL_UNAVAILABLE');
    if(!Array.isArray(reports)||!reports.length)throw Error('REPORTS_REQUIRED');
    const book=new ExcelJS.Workbook();
    book.creator='SutiApp';book.created=new Date(generatedAt);book.modified=new Date(generatedAt);
    for(const report of reports)writeSheet(book,report,generatedAt,consultedAt);
    return book;
  }

  async function load(){
    const repository=root.SutifinanzasRepository,subject=repository.identity();
    const response=await root.SutiSupabase.getClient().functions.invoke('sutifinanzas',{body:{action:ACTION}});
    if(repository.identity()!==subject)throw Error('CONTEXT_CHANGED');
    if(response.error){let body;try{body=await response.error.context.clone().json();}catch(_){}const error=Error(body?.error||'SOURCE_UNAVAILABLE');error.details=body||{};throw error;}
    const data=response.data;
    if(!data||data.version!==VERSION||!data.source)throw Error('RESPONSE_INVALID');
    return {source:data.source,rows:normalize(data)};
  }

  const api=Object.freeze({ACTION,VERSION,FIELDS,MONTHS,FIRST_YEAR,STATUSES,REPORTS,normalize,years,missingYear,columns,build,hasUndated,notes,money,statusLabel,monthHead,fileName,stamp,buildWorkbook,load});
  root.SutifinanzasPrintReports=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
