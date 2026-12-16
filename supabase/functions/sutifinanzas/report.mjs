// Owner-authorized Google projection. No database, filesystem or persistent cache.
export const WORKBOOK = '1-ijVLS90bCtFN6bFW5gEs1Geo2sKri88ER94dH42n60';
export const SHEET = 'Gasto por secretaría';
export const HEADERS = Object.freeze({
  requisitionId:'🔒 Row ID Requisición', id:'ID Producto', requisition:'REQUISICIÓN',
  secretariat:'Secretaría', expenseType:'TIPO DE GASTOS', concept:'Concepto', amount:'Gran total Comprobado',
  date:'FECHA DEL GASTO', project:'Nombre del proyecto', item:'Partida presupuestal',
  budgetCode:'Clave presupuestal', status:'Estatus', payment:'Forma de pago', year:'AÑO'
});
export class ReportError extends Error {
  constructor(code, details={}) { super(code); this.details=details; }
}
const present=v=>v!==null&&v!==undefined&&v!=='';
const header=v=>String(v??'').normalize('NFC').trim(); // Case matters: two expense-date columns exist.
function dateValue(value,row) {
  if(!present(value))return null;
  if(typeof value!=='number'||!Number.isFinite(value)||value<1||value>100000)
    throw new ReportError('INVALID_DATE',{row,header:HEADERS.date});
  return new Date(Date.UTC(1899,11,30)+Math.floor(value)*86400000).toISOString().slice(0,10);
}
export function projectSheet(values,consultedAt=new Date().toISOString()) {
  if(!Array.isArray(values))throw new ReportError('SOURCE_INVALID');
  const required=Object.values(HEADERS);
  const candidates=values.slice(0,30).map((r,index)=>({index,cells:r.map(header),score:required.filter(h=>r.map(header).includes(h)).length}));
  candidates.sort((a,b)=>b.score-a.score);
  const best=candidates[0]||{index:0,cells:[],score:0};
  const missing=required.filter(h=>!best.cells.includes(h));
  if(missing.length)throw new ReportError('MISSING_HEADERS',{missing});
  const duplicate=required.filter(h=>best.cells.filter(c=>c===h).length!==1);
  if(duplicate.length)throw new ReportError('AMBIGUOUS_HEADERS',{headers:duplicate});
  const mapping=Object.fromEntries(Object.entries(HEADERS).map(([k,h])=>[k,best.cells.indexOf(h)]));
  const ids=new Set(),records=[],quality={missingSecretariat:0,missingRequisition:0,missingYear:0,missingDate:0,missingStatus:0};
  for(let i=best.index+1;i<values.length;i++) {
    const raw=values[i];if(!raw.some(present))continue;
    if(required.every(h=>header(raw[best.cells.indexOf(h)])===h))continue;
    const r=Object.fromEntries(Object.entries(mapping).map(([k,c])=>[k,raw[c]??null]));
    // Source product identity separates actual line items from summary/header rows.
    if(!present(r.id))throw new ReportError('ROW_WITHOUT_PRODUCT_ID',{row:i+1,header:HEADERS.id});
    if(!present(r.amount))r.amount=0; // Owner-authorized empty amount; source remains unchanged.
    if(typeof r.amount!=='number'||!Number.isFinite(r.amount))throw new ReportError('INVALID_AMOUNT',{row:i+1,header:HEADERS.amount});
    if(!Number.isSafeInteger(Math.round(r.amount*100)))throw new ReportError('INVALID_AMOUNT',{row:i+1,header:HEADERS.amount});
    if(present(r.year)&&(!Number.isInteger(r.year)||r.year<1900||r.year>9999))throw new ReportError('INVALID_YEAR',{row:i+1,header:HEADERS.year});
    if(!present(r.year))r.year=null;
    r.date=dateValue(r.date,i+1);r.row=i+1;
    for(const k of ['id','requisitionId','requisition','secretariat','expenseType','concept','project','item','budgetCode','status','payment']) {
      if(present(r[k])&&!['number','string'].includes(typeof r[k]))throw new ReportError('INVALID_CELL',{row:i+1,header:HEADERS[k]});
      r[k]=present(r[k])?String(r[k]):null;
    }
    if(ids.has(r.id))throw new ReportError('DUPLICATE_PRODUCT_ID',{row:i+1,header:HEADERS.id});
    ids.add(r.id);
    for(const [q,k] of [['missingSecretariat','secretariat'],['missingRequisition','requisition'],['missingYear','year'],['missingDate','date'],['missingStatus','status']])if(!present(r[k]))quality[q]++;
    records.push(r);
  }
  return {version:1,source:{name:'Google Sheets',sheet:SHEET,consultedAt,headerRow:best.index+1},records,quality};
}
async function serviceAssertion(env) {
  // Owner-authorized server-to-server authentication. No human OAuth fallback.
  const raw=env('SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON');
  if(!raw)throw new ReportError('GOOGLE_NOT_CONFIGURED');
  try {
    const account=JSON.parse(raw);
    if(account.type!=='service_account'||typeof account.client_email!=='string'||
      !/^sutifinanzas-reader@[a-zA-Z0-9-]+\.iam\.gserviceaccount\.com$/.test(account.client_email)||
      typeof account.private_key!=='string'||!account.private_key.startsWith('-----BEGIN PRIVATE KEY-----'))throw Error();
    const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
    const text=value=>encode(new TextEncoder().encode(JSON.stringify(value)));
    const now=Math.floor(Date.now()/1000);
    const unsigned=text({alg:'RS256',typ:'JWT'})+'.'+text({iss:account.client_email,
      scope:'https://www.googleapis.com/auth/spreadsheets.readonly',
      aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+900});
    const der=Uint8Array.from(atob(account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'')),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(unsigned));
    return unsigned+'.'+encode(new Uint8Array(signature));
  }catch(_){throw new ReportError('GOOGLE_NOT_CONFIGURED');}
}
async function googleToken(env,fetcher) {
  const assertion=await serviceAssertion(env);
  const tokenResponse=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({assertion,grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer'}),signal:AbortSignal.timeout(15000)});
  const token=await tokenResponse.json();
  if(!tokenResponse.ok||!token.access_token)throw new ReportError('GOOGLE_AUTH_FAILED');
  return token.access_token;
}
async function googleFailure(response) {
  let reason='';try{const error=await response.json();reason=String(error.error?.errors?.[0]?.reason||error.error?.status||'').replace(/[^A-Za-z_]/g,'').slice(0,80);}catch(_){}
  return new ReportError(response.status===403?'GOOGLE_ACCESS_DENIED':'GOOGLE_UNAVAILABLE',{googleStatus:response.status,googleReason:reason});
}
export async function readGoogle(env,fetcher=fetch) {
  const accessToken=await googleToken(env,fetcher);
  // Exact tab, whole used value range: no fixed column boundary or silent row truncation.
  const response=await fetcher('https://sheets.googleapis.com/v4/spreadsheets/'+WORKBOOK+'/values/'+encodeURIComponent("'"+SHEET+"'")+'?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER',{headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw await googleFailure(response);
  const body=await response.json();
  return projectSheet(body.values||[]);
}
// Printable reports (owner request 2026-12-14): the same eight columns the owner's QUERY formulas use
// (G, H, O, AC, AQ, AR, BE, BP), located by their exact row-1 header and read raw. No row is
// rejected or altered here: the owner's QUERY rules are applied by the app over these raw cells.
// v1 (action PRINT_REPORTS): months by AC «FECHA DEL GASTO». Unchanged, for the app versions published
// before v2 and for their rollback.
export const PRINT_HEADERS=Object.freeze({
  secretariatCode:'Clave Secretaría', secretariat:'Secretaría', amount:'Gran total Comprobado',
  date:'FECHA DEL GASTO', item:'Partida presupuestal', budgetCode:'Clave presupuestal', status:'Estatus', year:'AÑO'
});
export const PRINT_FIELDS=Object.freeze(Object.keys(PRINT_HEADERS));
// v2 (action PRINT_REPORTS_V2, owner decision 2026-12-15): months by BK «Fecha de transferencia/factura»
// instead of AC; every other column is the same. A separate action and payload version, so a published app
// never receives a payload it does not expect. BO «Fecha de transferencia» is a different header and is not read.
export const PRINT_HEADERS_V2=Object.freeze({
  secretariatCode:'Clave Secretaría', secretariat:'Secretaría', amount:'Gran total Comprobado',
  transferDate:'Fecha de transferencia/factura', item:'Partida presupuestal', budgetCode:'Clave presupuestal', status:'Estatus', year:'AÑO'
});
export const PRINT_ACTIONS=Object.freeze({
  PRINT_REPORTS:Object.freeze({version:1,headers:PRINT_HEADERS}),
  PRINT_REPORTS_V2:Object.freeze({version:2,headers:PRINT_HEADERS_V2})
});
const columnLetter=index=>{let n=index+1,s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;};
export function printColumns(headerRow,headers=PRINT_HEADERS) {
  if(!Array.isArray(headerRow))throw new ReportError('SOURCE_INVALID');
  const cells=headerRow.map(header);
  const missing=Object.values(headers).filter(h=>!cells.includes(h));
  if(missing.length)throw new ReportError('MISSING_HEADERS',{missing});
  const duplicate=Object.values(headers).filter(h=>cells.filter(c=>c===h).length!==1);
  if(duplicate.length)throw new ReportError('AMBIGUOUS_HEADERS',{headers:duplicate});
  return Object.keys(headers).map(k=>columnLetter(cells.indexOf(headers[k])));
}
const printCell=v=>{
  if(v===null||v===undefined||v==='')return null;
  if(typeof v==='number'&&Number.isFinite(v))return v;
  if(typeof v==='string'||typeof v==='boolean')return v;
  throw new ReportError('INVALID_CELL');
};
export function projectPrintColumns(columns,letters,consultedAt=new Date().toISOString(),spec=PRINT_ACTIONS.PRINT_REPORTS) {
  const fields=Object.keys(spec.headers);
  if(!Array.isArray(columns)||columns.length!==fields.length||!columns.every(Array.isArray))throw new ReportError('SOURCE_INVALID');
  const length=Math.max(0,...columns.map(c=>c.length)),rows=[];
  for(let i=0;i<length;i++) {
    const cells=columns.map(c=>c[i]);
    if(!cells.some(present))continue;
    let values;
    try{values=cells.map(printCell);}catch(_){throw new ReportError('INVALID_CELL',{row:i+2});}
    rows.push([i+2,...values]); // Sheet row number, then the fields in header order.
  }
  return {version:spec.version,source:{name:'Google Sheets',sheet:SHEET,consultedAt,headerRow:1,
    columns:Object.fromEntries(fields.map((k,i)=>[k,letters[i]]))},fields,rows};
}
export async function readPrintColumns(env,fetcher=fetch,spec=PRINT_ACTIONS.PRINT_REPORTS) {
  const accessToken=await googleToken(env,fetcher);
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+WORKBOOK+'/values';
  const tab="'"+SHEET+"'";
  const headerResponse=await fetcher(base+'/'+encodeURIComponent(tab+'!1:1')+'?valueRenderOption=UNFORMATTED_VALUE',{headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(15000)});
  if(!headerResponse.ok)throw await googleFailure(headerResponse);
  const letters=printColumns(((await headerResponse.json()).values||[])[0]||[],spec.headers);
  const query=new URLSearchParams({majorDimension:'COLUMNS',valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'});
  for(const l of letters)query.append('ranges',tab+'!'+l+'2:'+l);
  const response=await fetcher(base+':batchGet?'+query.toString(),{headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw await googleFailure(response);
  const body=await response.json();
  const ranges=body.valueRanges||[];
  if(ranges.length!==letters.length)throw new ReportError('SOURCE_INVALID');
  return projectPrintColumns(ranges.map(r=>(r.values||[])[0]||[]),letters,undefined,spec);
}
export async function loadReport(body,client,readSource,readPrint) {
  const action=body&&body.action;
  const print=typeof action==='string'&&Object.prototype.hasOwnProperty.call(PRINT_ACTIONS,action)?PRINT_ACTIONS[action]:null;
  if(!body||(action!=='LOAD'&&!print)||Object.keys(body).some(k=>k!=='action'))throw new ReportError('REQUEST_INVALID');
  if(print&&typeof readPrint!=='function')throw new ReportError('REQUEST_INVALID');
  const auth=await client.auth.getUser();
  if(auth.error||!auth.data?.user)throw new ReportError('AUTH_REQUIRED');
  const permission=await client.rpc('has_admin_permission',{required_permission:'program_requests.read'});
  const boundary=await client.rpc('admin_module_boundary',{p_modules:['sutifinanzas'],p_action:'read'});
  if(permission.error||permission.data!==true||boundary.error||boundary.data!==true)throw new ReportError('ADMIN_DENIED');
  return print?readPrint(print):readSource();
}
