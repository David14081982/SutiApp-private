'use strict';
// H-SAVINGS-JC-INFORME-001 offline test of the Edge savings-jc-report with SYNTHETIC data only (no real names,
// Folios or amounts). Runs the Edge's own build() and Deno.serve handler (TypeScript types stripped) with the
// vendored ExcelJS 4.4.0 (same version as the Edge) and a mocked Supabase client.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const ExcelJS=require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const root=path.resolve(__dirname,'..'),EDGE=path.join(root,'supabase/functions/savings-jc-report/index.ts');
const OUT=path.join(root,'docs/qa/evidence/savings-jc-informe/edge-offline.json');
const source=fs.readFileSync(EDGE,'utf8').replace(/^import .*;\r?\n/gm,'');
const env={ALLOWED_APP_ORIGINS:'https://sutiapp.com'};
let handler;
const fakeDeno={env:{get:k=>env[k]||''},serve:h=>{handler=h;}};
const mod=new Function('ExcelJS','Deno','createClient',stripTypeScriptTypes(source)+'\nreturn {build,cutoffBlock,calendarBlock};');
let rpc={};
const createClient=()=>({auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},rpc:async n=>rpc[n]()});
const {build,cutoffBlock,calendarBlock}=mod(ExcelJS,fakeDeno,createClient);
const checks=[];const ok=(c,m)=>{assert(c,m);checks.push(m);};

const W=(o)=>({origen:'APP',proceso:'1',nombre:'X',continua:'SI',estado:'Completado',categoria:'Parcial',aplica:'COLUMN',...o});
const HEAD={C:'AHORRO 2025',D:'RENDIMIENTO 2025',E:'SUBTOTAL 2025 Y ANTERIORES',F:'2026 AHORRO 30 ENE A 30 JUN',G:'2026 RENDIMIENTO',
 H:'2026 SUBTOTAL',I:'2025 + 2026 AHORRO',J:'2025 + 2026 RENDIMIENTO',K:'SALDO 2025+2026',L:'RETIRO',M:'saldo'};
function report1(){
 return {today:'2026-12-17',start_on:'2026-07-05',generated_at:'2026-12-17T17:00:00Z',dates:['2026-07-05','2026-07-15','2026-07-30','2026-12-15'],
  yields:[{key:'2026-S2',label:'jul–dic 2026'}],
  people:[
   {folio:'400',nombre:'DIANA PRUEBA',proceso:'1',categoria:'BASE',inicial:1000,celdas:{'2026-07-15':100},retiros:0,ajustes:0,rendimientos:0,rend_periodos:{},saldo:1100},
   {folio:'100',nombre:'ANA PRUEBA',proceso:'1',categoria:'BASE',inicial:1000,celdas:{'2026-07-15':500,'2026-12-15':500},retiros:0,ajustes:300,rendimientos:0,rend_periodos:{},saldo:2300},
   {folio:'300',nombre:'CARLA PRUEBA',proceso:'3',categoria:'EVENTUALES',inicial:700,celdas:{'2026-07-30':100},retiros:150,ajustes:-20,rendimientos:0,rend_periodos:{},saldo:630},
   {folio:'200',nombre:'BETO PRUEBA',proceso:'1',categoria:'BASE',inicial:5000,celdas:{'2026-07-15':200},retiros:5000,ajustes:0,rendimientos:0,rend_periodos:{},saldo:200}],
  withdrawals:[W({origen:'IMPORT',folio:'100',fecha:'2026-07-01',monto:999,aplica:'INITIAL'}),
   W({origen:'IMPORT',folio:'200',fecha:'2026-07-06',monto:5000,categoria:'Completo'}),
   W({folio:'300',fecha:'2026-09-01',monto:100}),W({origen:'ADMIN',folio:'300',fecha:'2026-11-02',monto:50,categoria:'Extraordinario'}),
   W({folio:'400',fecha:'2026-12-16',monto:30,aplica:'PENDING',estado:'Aprobado, sin entregar'})],
  amount_history:['100','200','300','400'].map((f,i)=>({id:'h'+i,folio:f,fecha:null,actual:null,nuevo:null,realizado:null,origen:'prueba'}))};
}
const informe1=()=>({history:{headers:{...HEAD},source_name:'Para informe Ahorro'},
 rows:[{folio:'100',cells:{C:9000,D:1060,E:10060,K:12000,L:0,M:1000},included:[]},{folio:'200',cells:{K:5000,L:5000,M:0},included:[{origen:'IMPORT',fecha:'2026-07-06',monto:5000}]},
  {folio:'400',cells:{M:900},included:[]},{folio:'999',cells:{M:5},included:[]}],
 ajustes:[{folio:'100',fecha:'2026-12-04',monto:300},{folio:'300',fecha:'2026-10-01',monto:-20}]});
async function load(wb){const b=await wb.xlsx.writeBuffer(),w=new ExcelJS.Workbook();await w.xlsx.load(b);return w;}
const rowsOf=ws=>{const a=[];ws.eachRow((r,i)=>a.push(i+':'+JSON.stringify(r.values)));return a;};
const note=c=>{const n=c.note;return n==null?null:typeof n==='string'?n:(n.texts||[]).map(t=>t.text).join('');};

async function main(){
 // ---- Block boundaries (forever): start_on–07-ene, then 08-ene–07-jul and 08-jul–07-ene ----
 const first=calendarBlock('2026-07-05'),blockOf=d=>Math.max(first,cutoffBlock(d));
 const S2_26=2026*2+1,S1_27=2027*2,S2_27=2027*2+1;
 for(const [d,b] of [['2026-07-05',S2_26],['2026-12-31',S2_26],['2027-01-07',S2_26],['2027-01-08',S1_27],['2027-07-05',S1_27],['2027-07-07',S1_27],['2027-07-08',S2_27],['2028-01-07',S2_27]])
  assert.equal(blockOf(d),b,'BLOCK '+d);
 ok(true,'Periods: 05-07-2026 to 07-01-2027, then 08-ene–07-jul and 08-jul–07-ene (boundary days included)');

 // ---- One period (today 17-12-2026) ----
 const r1=report1(),wb=await load(build(r1,informe1()).wb),plain=await load(build(r1,null).wb);
 ok(JSON.stringify(wb.worksheets.map(s=>s.name))===JSON.stringify(['Ahorro','Retiro','Notas','Monto a Ahorrar','Informe Ahorro']),'«Informe Ahorro» is the fifth and last sheet');
 ok(JSON.stringify(plain.worksheets.map(s=>s.name))===JSON.stringify(['Ahorro','Retiro','Notas','Monto a Ahorrar']),'Without the history the Excel keeps its four sheets');
 for(const n of ['Ahorro','Retiro','Notas','Monto a Ahorrar']) assert.deepEqual(rowsOf(wb.getWorksheet(n)),rowsOf(plain.getWorksheet(n)),'SHEET_CHANGED '+n);
 ok(true,'The four previous sheets are cell-for-cell identical with and without the new sheet');
 // Same four sheets as the published Edge (base commit of this change), byte-for-byte cell models
 const BASE=process.env.SUTIAPP_JC_INFORME_BASE||'3b3e0a0';
 const published=require('child_process').execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),'show',BASE+':supabase/functions/savings-jc-report/index.ts'],{cwd:root,encoding:'utf8'});
 const oldBuild=new Function('ExcelJS','Deno',stripTypeScriptTypes(published.replace(/^import .*;\r?\n/gm,'').split('Deno.serve(')[0])+'\nreturn build;')(ExcelJS,{env:{get:()=>''}});
 const before=oldBuild(report1()).wb,after=build(report1(),informe1()).wb;
 ok(before.worksheets.length===4,'Published Edge builds four sheets');
 for(const s of before.worksheets) assert.deepEqual(JSON.parse(JSON.stringify(after.getWorksheet(s.name).model)),JSON.parse(JSON.stringify(s.model)),'PUBLISHED_SHEET_CHANGED '+s.name);
 ok(true,'Ahorro, Retiro, Notas and Monto a Ahorrar are identical to the published Edge');
 const noHistory=await load(build(r1,{history:null,rows:[],ajustes:[]}).wb);
 ok(noHistory.worksheets.length===4,'A reader with no history loaded adds no sheet');
 const ws=wb.getWorksheet('Informe Ahorro'),t=c=>String(ws.getCell(2,c).value);
 ok(ws.getCell(1,1).isMerged&&/En gris: saldo inicial del sistema/.test(ws.getCell(1,1).value)&&/En rojo/.test(ws.getCell(1,1).value),'Row 1 is the legend (gray and red explained)');
 assert.deepEqual([...Array(13)].map((_,i)=>t(i+1)),['Folio','Nombre agremiado',...Object.values(HEAD)]);
 ok(true,'Titles A–M: Folio, Nombre agremiado and the file titles C–M');
 assert.deepEqual([14,15,16,17,18].map(t),['2026 AHORRO 01 JUL A 07 ENE','2026 RETIROS 05 JUL A 07 ENE','2026 RENDIMIENTO 01 JUL A 07 ENE','2026 SUBTOTAL 01 JUL A 07 ENE','SALDO 01 JUL A 07 ENE']);
 ok(ws.columnCount===18,'Approved titles N–R: Ahorro, Retiros (05 JUL), Rendimiento, Subtotal, Saldo');
 ok(/999/.test(note(ws.getCell(2,1))),'Folios of the file missing from Ahorro are listed in the Folio title note');
 const row=f=>{for(let r=3;r<=6;r++)if(ws.getCell(r,1).value===f)return r;throw Error('ROW '+f);};
 assert.deepEqual([3,4,5,6].map(r=>ws.getCell(r,2).value),['ANA PRUEBA','BETO PRUEBA','CARLA PRUEBA','DIANA PRUEBA']);
 ok(true,'One row per saver of the Reporte JC, sorted by name like the Ahorro sheet; name from SutiApp');
 const v=(f,c)=>{const x=ws.getCell(row(f),c).value;return x&&typeof x==='object'&&'result' in x?x.result:x;};
 const F=(f,c)=>ws.getCell(row(f),c).value.formula;
 // Ana: history, two discounts, +300 ajuste (04-12)
 ok(v('100',3)===9000&&v('100',4)===1060&&v('100',5)===10060&&v('100',11)===12000&&v('100',12)===0&&v('100',13)===1000&&v('100',6)==null,'A–M identical to the file (blank cells stay blank)');
 ok(v('100',14)===1000&&v('100',15)===0&&note(ws.getCell(row('100'),15))==null,'Ahorro = discounts of the period; no withdrawals = $0 without a note');
 ok(v('100',16)==='Pendiente'&&F('100',17)==='N3+N(P3)'&&v('100',17)===1000,'Rendimiento «Pendiente»; Subtotal = Ahorro + Rendimiento (formula)');
 ok(F('100',18)==='M3+N3+N(P3)-O3+300.00'&&v('100',18)===2300&&/Incluye ajustes por \+\$300\.00/.test(note(ws.getCell(row('100'),18))),'Saldo = M + Ahorro + Rendimiento − Retiros + Ajustes, with a note for the ajuste');
 ok(ws.getCell(row('100'),18).fill?.fgColor?.argb!=='FFFFC7CE','Saldo equal to SutiApp is not red');
 // Beto: withdrawal of 06-07 already in the file's L
 ok(v('200',12)===5000&&v('200',13)===0&&v('200',15)===0&&/Retiro del 06-07-2026 por \$5,000\.00 ya incluido en la columna L/.test(note(ws.getCell(row('200'),15))),'A withdrawal already in L is not subtracted again; its note says so');
 ok(v('200',18)===200&&ws.getCell(row('200'),18).fill?.fgColor?.argb!=='FFFFC7CE','…and the Saldo equals SutiApp');
 // An «included» item that matches no withdrawal (other amount) skips nothing: the withdrawal is subtracted.
 const wx=(await load(build(report1(),{...informe1(),rows:[{folio:'200',cells:{M:0},included:[{origen:'IMPORT',fecha:'2026-07-06',monto:4999}]}]}).wb)).getWorksheet('Informe Ahorro');
 let rx=0;for(let r=3;r<=6;r++)if(wx.getCell(r,1).value==='200')rx=r;
 ok(wx.getCell(rx,15).value===5000&&/Retiro Completo: \$5,000\.00 — 06-07-2026/.test(note(wx.getCell(rx,15))),'A withdrawal not marked as included (origin, date and amount must all match) is subtracted');
 // Two identical withdrawals and one «included» item: only one is skipped.
 const r3=report1();r3.withdrawals.push(W({origen:'IMPORT',folio:'200',fecha:'2026-07-06',monto:5000,categoria:'Completo'}));r3.people.find(p=>p.folio==='200').retiros=10000;r3.people.find(p=>p.folio==='200').saldo=-4800;
 const w3=(await load(build(r3,informe1()).wb)).getWorksheet('Informe Ahorro');
 ok(w3.getCell(rx,15).value===5000&&/ya incluido en la columna L/.test(note(w3.getCell(rx,15))),'One «included» item skips exactly one of two identical withdrawals');
 // Carla: not in the file
 ok([3,4,5,6,7,8,9,10,11,12].every(c=>v('300',c)==null)&&v('300',13)===700&&ws.getCell(row('300'),13).fill?.fgColor?.argb==='FFEDEDED','Saver missing from the file: C–L blank, M = system saldo inicial in gray');
 const n300=note(ws.getCell(row('300'),15));
 ok(v('300',15)===150&&/Retiro Parcial: \$100\.00 — 01-09-2026/.test(n300)&&/Retiro Extraordinario: \$50\.00 — 02-11-2026/.test(n300)&&/Total restado: \$150\.00/.test(n300),'Retiros note: each withdrawal with type, amount and date, and the total');
 ok(v('300',18)===630&&F('300',18)==='M5+N5+N(P5)-O5-20.00'&&/-\$20\.00/.test(note(ws.getCell(row('300'),18))),'Negative ajuste subtracted, with its note');
 ok(!/30\.00/.test(n300||'')&&v('400',15)===0,'Withdrawals not delivered (pending) are not subtracted');
 // Diana: file M differs from SutiApp
 ok(v('400',18)===1000&&ws.getCell(row('400'),18).fill?.fgColor?.argb==='FFFFC7CE'&&/No coincide con el saldo de hoy en SutiApp: \$1,100\.00/.test(note(ws.getCell(row('400'),18))),'Saldo different from SutiApp is red, with today’s balance in the note');
 const total=ws.getRow(7);
 ok(total.getCell(2).value==='TOTAL'&&total.getCell(13).value.formula==='SUM(M3:M6)'&&total.getCell(13).value.result===2600&&total.getCell(18).value.result===4130,'TOTAL row with SUM formulas');

 // ---- Two periods (today 01-02-2027): the second block appears on its own ----
 const r2={today:'2027-02-01',start_on:'2026-07-05',generated_at:'2027-02-01T17:00:00Z',dates:['2026-07-05','2026-07-15','2026-12-15','2027-01-05','2027-01-15','2027-01-30'],
  yields:[{key:'2026-S2',label:'jul–dic 2026'},{key:'2027-S1',label:'ene–jun 2027'}],
  people:[{folio:'100',nombre:'ANA PRUEBA',proceso:'1',categoria:'BASE',inicial:1000,celdas:{'2026-07-15':500,'2026-12-15':500,'2027-01-05':500,'2027-01-15':500},
   retiros:200,ajustes:350,rendimientos:120,rend_periodos:{'2026-S2':120},saldo:3270}],
  withdrawals:[W({folio:'100',fecha:'2027-01-20',monto:200})],
  amount_history:[{id:'h0',folio:'100',fecha:null,actual:null,nuevo:null,realizado:null,origen:'prueba'}]};
 const inf2={history:{headers:{...HEAD},source_name:'Para informe Ahorro'},rows:[{folio:'100',cells:{M:1000},included:[]}],
  ajustes:[{folio:'100',fecha:'2026-12-04',monto:300},{folio:'100',fecha:'2027-01-20',monto:50}]};
 const w2=(await load(build(r2,inf2).wb)).getWorksheet('Informe Ahorro'),c2=c=>{const x=w2.getCell(3,c).value;return x&&typeof x==='object'&&'result' in x?x.result:x;};
 assert.deepEqual([19,20,21,22,23].map(c=>String(w2.getCell(2,c).value)),['2027 AHORRO 08 ENE A 07 JUL','2027 RETIROS 08 ENE A 07 JUL','2027 RENDIMIENTO 08 ENE A 07 JUL','2027 SUBTOTAL 08 ENE A 07 JUL','2027 SALDO 08 ENE A 07 JUL']);
 ok(w2.columnCount===23,'From 08-01-2027 a second block of five columns appears with its own titles');
 ok(c2(14)===1500&&c2(15)===0&&c2(16)===120&&c2(17)===1620&&c2(18)===2920,'Block 1 keeps its period: the 05-01-2027 discount, the credited semester yield and the December ajuste');
 ok(c2(19)===500&&c2(20)===200&&c2(21)==='Pendiente'&&c2(22)===500&&c2(23)===3270&&w2.getCell(3,23).value.formula==='R3+S3+N(U3)-T3+50.00','Block 2 starts from the previous Saldo and ends at today’s balance');
 ok(w2.getCell(3,18).fill?.fgColor?.argb!=='FFFFC7CE'&&w2.getCell(3,23).fill?.fgColor?.argb!=='FFFFC7CE','Only the last Saldo is compared with SutiApp');

 // ---- Refusals ----
 const bad=(r,i)=>{try{build(r,i);return 'NO_ERROR';}catch(x){return x.message;}};
 assert.equal(bad(report1(),{...informe1(),ajustes:[{folio:'100',fecha:'2026-12-04',monto:299},{folio:'300',fecha:'2026-10-01',monto:-20}]}),'SAVINGS_JC_RECONCILIATION_FAILED');
 ok(true,'Ajustes by date that do not add up to the Reporte JC stop the file');
 assert.equal(bad(report1(),{...informe1(),history:{headers:{...HEAD,N:'x'},source_name:'x'}}),'SAVINGS_JC_INFORME_INVALID');
 assert.equal(bad(report1(),{...informe1(),rows:[{folio:'100',cells:{C:1},included:[]}]}),'SAVINGS_JC_INFORME_INVALID');
 assert.equal(bad(report1(),{...informe1(),ajustes:[...informe1().ajustes,{folio:'777',fecha:'2026-12-01',monto:0}]}),'SAVINGS_JC_INFORME_INVALID');
 assert.equal(bad(report1(),{...informe1(),rows:[{folio:'200',cells:{M:0},included:[{origen:'IMPORT',fecha:'06-07-2026',monto:5000}]}]}),'SAVINGS_JC_FILE_INVALID');
 assert.equal(bad(report1(),{...informe1(),rows:[{folio:'200',cells:{M:0},included:[{origen:'IMPORT',fecha:'2026-07-06'}]}]}),'SAVINGS_JC_INFORME_INVALID');
 ok(true,'Malformed history (titles, missing M, unknown Folio) is refused');

 // ---- Edge handler: reader missing (PGRST202) = previous Excel; errors stop the download ----
 const call=async()=>handler(new Request('https://x/functions/v1/savings-jc-report',{method:'POST',headers:{origin:'https://sutiapp.com',authorization:'Bearer t'}}));
 const sheets=async res=>{const w=new ExcelJS.Workbook();await w.xlsx.load(Buffer.from(await res.arrayBuffer()));return w.worksheets.map(s=>s.name);};
 rpc={get_admin_savings_jc_amount_report:async()=>({data:report1(),error:null}),get_admin_savings_jc_informe:async()=>({data:null,error:{code:'PGRST202',message:'not found'}})};
 let res=await call();ok(res.status===200&&(await sheets(res)).length===4,'Edge without the database reader returns the previous four-sheet Excel');
 rpc.get_admin_savings_jc_informe=async()=>({data:informe1(),error:null});
 res=await call();ok(res.status===200&&(await sheets(res)).at(-1)==='Informe Ahorro','Edge with the reader adds «Informe Ahorro» last');
 rpc.get_admin_savings_jc_informe=async()=>({data:null,error:{code:'42501',message:'SAVINGS_REPORT_DENIED'}});
 res=await call();ok(res.status===403&&(await res.json()).error==='SAVINGS_REPORT_DENIED','Reader denied = 403');
 rpc.get_admin_savings_jc_informe=async()=>({data:null,error:{code:'XX000',message:'boom'}});
 res=await call();ok(res.status===503&&(await res.json()).error==='SAVINGS_JC_UNAVAILABLE','Other reader failures = 503 (no partial file)');
 rpc.get_admin_savings_jc_informe=async()=>({data:{...informe1(),history:{headers:{C:'x'},source_name:'x'}},error:null});
 res=await call();ok(res.status===422&&(await res.json()).error==='SAVINGS_JC_INFORME_INVALID','Malformed history = 422 SAVINGS_JC_INFORME_INVALID');

 fs.mkdirSync(path.dirname(OUT),{recursive:true});
 fs.writeFileSync(OUT,JSON.stringify({status:'PASS',hito:'H-SAVINGS-JC-INFORME-001',data:'SYNTHETIC',checks},null,2)+'\n');
 console.log('PASS',checks.length,'checks');
}
main().catch(x=>{console.error('FAIL',x.message);process.exit(1);});
