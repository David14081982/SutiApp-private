/* Admin › Ahorro › Reporte JC (H-SAVINGS-JC-EDITABLE-001): the «Ahorro» sheet as an editable grid.
   The server owns every value. A capture is saved on Enter, Tab or leaving the cell, and the row is
   replaced by the server's answer; the grid never computes balances on its own.
   «Importar» (H-SAVINGS-JC-IMPORT-001) reads a file with app/savings-jc-import.js, shows one summary
   and sends the changed amounts in small batches to the server, which writes each one with the same
   writers as a cell edit. */
(function(){
 'use strict';
 const h=React.createElement,{useState,useEffect,useRef,useMemo,memo}=React;
 const repo=()=>window.SavingsJcRepository;
 const nf=new Intl.NumberFormat('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2}),nf0=new Intl.NumberFormat('es-MX',{maximumFractionDigits:2});
 const money=n=>(n<0?'−$':'$')+nf.format(Math.abs(Number(n)||0));
 const plain=n=>(n<0?'−':'')+nf0.format(Math.abs(n));
 const PROCESS={'1':'PROCESS_1','3':'PROCESS_3',JUB:'JUB'};
 const APPLIES={INITIAL:['Ya incluido en saldo inicial','is-neutral'],COLUMN:['Columna Retiros','is-danger'],PENDING:['No se descuenta (sin entregar)','is-warn']};
 // Retiros cell badges, one per «aplica»: only COLUMN withdrawals are subtracted in that column, so only they
 // get the pink badge. INITIAL ones are already inside «Saldo inicial»; PENDING ones are not subtracted at all.
 const BADGES=[['COLUMN','','retiro restado en esta columna','retiros restados en esta columna'],
  ['INITIAL',' is-initial','retiro ya incluido en el saldo inicial','retiros ya incluidos en el saldo inicial'],
  ['PENDING',' is-pending','retiro sin entregar (no se descuenta)','retiros sin entregar (no se descuentan)']];
 const NO_WITHDRAWALS=Object.freeze({COLUMN:0,INITIAL:0,PENDING:0});
 // H-SAVINGS-JC-YIELD-001: one read-only column per semester since July 2026. A semester missing from
 // rend_periodos is «Pendiente» for that person (not calculated yet, or in review) and adds nothing.
 const NO_YIELDS=Object.freeze([]);
 const yieldOf=(p,key)=>p.rend_periodos&&Object.prototype.hasOwnProperty.call(p.rend_periodos,key)?Number(p.rend_periodos[key])||0:null;
 const badgeText=(k,n)=>{const b=BADGES.find(x=>x[0]===k);return n+' '+(n===1?b[2]:b[3]);};
 const ORIGIN={IMPORT:'Archivo de retiros',APP:'Solicitud en la app',ADMIN:'Capturado en este reporte'};
 const TYPES=['Completo','Parcial','Extraordinario'];
 const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 const dmy=d=>d?d.slice(8,10)+'-'+d.slice(5,7)+'-'+d.slice(0,4):'Sin fecha';
 // One key per save (idempotent retries on the server). randomUUID needs a secure context; getRandomValues does not.
 function uuid(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const x=[...b].map(v=>v.toString(16).padStart(2,'0')).join('');return x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20);}
 // Positive amounts with up to two decimals; «$», commas and spaces are ignored; an empty cell is 0.
 function parseAmount(text){const t=String(text==null?'':text).replace(/[\s$,]/g,'');if(t==='')return 0;if(!/^\d{1,12}(\.\d{1,2})?$/.test(t))return undefined;return Number(t);}
 const css=`.svp-jc-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:4px 0 14px}.svp-jc-kpi{background:#fff;border-radius:16px;padding:12px 14px;box-shadow:var(--neo-sm);min-width:0}.svp-jc-kpi small{display:block;font-size:12px;font-weight:800;color:var(--ink-3)}.svp-jc-kpi b{display:block;font-size:20px;font-weight:900;font-variant-numeric:tabular-nums;margin-top:3px}.svp-jc-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}.svp .svp-jc-tools .svp-search{flex:1 1 220px;margin:0;min-height:46px}.svp-jc-tools select{min-height:46px;border:1px solid var(--hairline-strong);border-radius:12px;background:#fff;padding:0 12px;color:var(--ink);font-weight:700}.svp-jc-tools .svp-btn{flex:none}
.svp-jc-scroll{overflow:auto;max-height:min(70vh,720px);border:1px solid var(--hairline-strong);border-radius:14px;background:#fff;scroll-padding:40px 8px 40px 300px;overscroll-behavior:contain}.svp-jc-table{border-collapse:separate;border-spacing:0;font-size:12.5px;white-space:nowrap;font-variant-numeric:tabular-nums;min-width:100%}.svp-jc-table th,.svp-jc-table td{padding:0 9px;height:34px;border-bottom:1px solid var(--hairline);text-align:right;background:#fff;font-weight:600}.svp-jc-table thead th{position:sticky;top:0;z-index:2;background:#f7f8fa;color:var(--ink-2);font-weight:800;font-size:11.5px;border-bottom:1px solid var(--hairline-strong)}.svp-jc-table tfoot th,.svp-jc-table tfoot td{position:sticky;bottom:0;z-index:2;background:#f7f8fa;font-weight:900;border-top:1px solid var(--hairline-strong)}.svp-jc-table .jc-folio{position:sticky;left:0;z-index:1;width:64px;min-width:64px;text-align:left;color:var(--ink-2);font-weight:700}.svp-jc-table .jc-name{position:sticky;left:64px;z-index:1;min-width:220px;max-width:220px;overflow:hidden;text-overflow:ellipsis;text-align:left;border-right:1px solid var(--hairline-strong);font-weight:800}.svp-jc-table thead .jc-folio,.svp-jc-table thead .jc-name,.svp-jc-table tfoot .jc-folio,.svp-jc-table tfoot .jc-name{z-index:3}.svp-jc-table .jc-txt{text-align:left;color:var(--ink-2)}.svp-jc-table .jc-strong{font-weight:900}.svp-jc-table .is-negative{color:#b4152b}.svp-jc-table .jc-zero{color:var(--ink-3);font-weight:500}
.jc-cell.is-editable{cursor:text}.jc-cell.is-editable:hover{box-shadow:inset 0 0 0 1px var(--guinda)}.svp-jc-table .jc-cell:focus-visible,.svp-jc-table .jc-ret:focus-visible{outline:2px solid #456bc0;outline-offset:-2px}.svp-jc-table .jc-cell.is-locked{background:var(--surface-2);color:var(--ink-3)}.svp-jc-table .jc-cell.is-editing{box-shadow:inset 0 0 0 2px var(--guinda);padding:0 3px}.jc-cell input{width:100%;min-width:76px;border:0;outline:0;background:transparent;text-align:right;font:inherit;font-weight:800;color:var(--ink);padding:0 5px;height:30px}.svp-jc-table .jc-cell.is-saving{color:var(--ink-3)}.svp-jc-table .jc-cell.is-ok{animation:jc-ok 1.4s ease-out}.svp-jc-table .jc-cell.is-error{background:#fce8ed;color:#99002d;box-shadow:inset 0 0 0 1px #d11f3a}.jc-check{margin-left:4px;color:#0E6B41;font-weight:900}.svp-jc-table .jc-ret{cursor:pointer;color:#b4152b;font-weight:800}.svp-jc-table .jc-ret.jc-zero{color:var(--ink-3);font-weight:600}.svp-jc-table .jc-ret.is-open{box-shadow:inset 0 0 0 2px var(--guinda)}.jc-count{display:inline-block;margin-left:6px;padding:0 6px;border-radius:999px;background:#fce8ed;color:#99002d;font-size:11px;font-weight:900}.jc-count+.jc-count{margin-left:4px}.jc-count.is-initial{background:var(--surface-2);color:var(--ink-2);box-shadow:inset 0 0 0 1px var(--hairline-strong)}.jc-count.is-pending{background:#FDF2DC;color:#805600}.svp-jc-table .jc-yield.is-pending{color:#9a6813;font-weight:700;font-style:italic}.jc-pend{color:#9a6813;font-weight:800;font-style:italic;margin-right:5px}.svp-jc-table .jc-center{text-align:center}.jc-center input{width:18px;height:18px;accent-color:#910022;margin:0;vertical-align:middle}@keyframes jc-ok{0%{background:#cdeedb}100%{background:#fff}}
.svp-jc-legend{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--ink-2);margin:10px 0}.svp-jc-legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}.svp-jc-status{min-height:20px;font-size:12.5px;margin:8px 0;color:var(--ink-3)}.svp-jc-status.is-error{color:#99002d;font-weight:800}
@media (hover:hover) and (pointer:fine){.svp-jc-scroll::-webkit-scrollbar{width:14px;height:14px}.svp-jc-scroll::-webkit-scrollbar-track{background:#f1f2f5}.svp-jc-scroll::-webkit-scrollbar-thumb{background:#b9bcc6;border-radius:10px;border:3px solid #f1f2f5}.svp-jc-scroll::-webkit-scrollbar-thumb:hover{background:#868b98}.svp-jc-scroll::-webkit-scrollbar-corner{background:#f1f2f5}@supports not selector(::-webkit-scrollbar){.svp-jc-scroll{scrollbar-width:auto;scrollbar-color:#b9bcc6 #f1f2f5}}}
.svp-jc-wd{box-sizing:border-box;margin:auto;border:0;width:min(940px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:min(86dvh,760px);overflow:auto;overscroll-behavior:contain;background:#fff;color:var(--ink);border-radius:18px;box-shadow:0 24px 56px -18px #14213d66;padding:0 18px 16px}.svp-jc-wd::backdrop{background:#14213d80}.svp-jc-wd header{position:sticky;top:0;z-index:1;background:#fff;padding:16px 0 10px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:4px}.svp-jc-wd h3{margin:0;font-size:15px;outline:0}.svp-jc-wd header p{margin:3px 0 0;font-size:12.5px;color:var(--ink-2)}.svp-jc-wrow{display:grid;grid-template-columns:140px 120px 130px 120px minmax(0,1fr);gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--hairline);font-size:13px}.svp-jc-wrow.is-head{font-size:11.5px;font-weight:800;color:var(--ink-3);padding-top:0}.svp-jc-wrow .jc-amount{text-align:right;font-weight:800}.svp-jc-wrow input,.svp-jc-wrow select{width:100%;min-height:38px;border:1px solid var(--hairline-strong);border-radius:10px;padding:0 9px;background:#fff;color:var(--ink);font-size:13px}.svp-jc-wrow input[inputmode]{text-align:right}.svp-jc-wrow.is-error input,.svp-jc-wrow.is-error select{border-color:#d11f3a;background:#fff6f8}.svp-jc-wrow.is-ok input,.svp-jc-wrow.is-ok select{animation:jc-ok 1.4s ease-out}.svp-jc-wrow.is-saving{opacity:.6}.jc-pill{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;margin-top:3px}.jc-pill.is-neutral{background:var(--surface-2);color:var(--ink-2)}.jc-pill.is-danger{background:#fce8ed;color:#99002d}.jc-pill.is-warn{background:#FDF2DC;color:#805600}.jc-wmsg{grid-column:1/-1;font-size:12px;color:#99002d;font-weight:800}.jc-wnote{grid-column:1/-1;font-size:12px;color:var(--ink-3)}.jc-pill+.jc-pill{margin-left:4px}.svp-jc-wrow .jc-fixed{font-weight:700;padding-left:9px}.svp-jc-wrow .jc-reason{grid-column:1/-1}.jc-whint{grid-column:1/-1;font-size:12px;color:#805600;font-weight:700}.jc-wwarn{margin:0 0 8px;padding:8px 11px;border-radius:10px;background:#FDF2DC;color:#805600;font-size:12.5px;font-weight:800}.svp-jc-wd .jc-wnote[data-jc-loan]{margin:0 0 8px}.svp-jc-wrow .jc-deliver{display:block;margin-top:6px;min-height:34px;padding:0 12px;font-size:12.5px}
.svp-jc-imp{margin:0 0 14px;background:#fff;border-radius:16px;box-shadow:var(--neo-sm);padding:14px 16px}.svp-jc-imp h3{margin:0;font-size:15px}.svp-jc-imp header p{margin:3px 0 0;font-size:12.5px;color:var(--ink-2)}.svp-jc-imp h4{margin:14px 0 6px;font-size:13px}.svp-jc-imp .svp-jc-kpis{margin:12px 0 6px}.svp-jc-imp-list{max-height:min(40vh,340px);overflow:auto;border:1px solid var(--hairline-strong);border-radius:12px;overscroll-behavior:contain}.svp-jc-imp-table{border-collapse:separate;border-spacing:0;width:100%;font-size:12.5px;font-variant-numeric:tabular-nums}.svp-jc-imp-table th,.svp-jc-imp-table td{padding:7px 9px;border-bottom:1px solid var(--hairline);text-align:left;vertical-align:top;background:#fff}.svp-jc-imp-table thead th{position:sticky;top:0;z-index:1;background:#f7f8fa;color:var(--ink-2);font-size:11.5px;font-weight:800}.svp-jc-imp-table .jc-num{text-align:right;white-space:nowrap}.svp-jc-imp-table .jc-items span{display:block;white-space:nowrap}.jc-imp-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px}.jc-imp-progress{font-weight:800;color:var(--ink-2);margin:12px 0 0}
@container savings-panel (max-width:600px){.svp-jc-wrow{grid-template-columns:1fr 1fr}.svp-jc-wrow.is-head{display:none}.svp-jc-scroll{max-height:65vh;scroll-padding-left:200px}.svp-jc-table .jc-folio{width:52px;min-width:52px;padding:0 6px}.svp-jc-table .jc-name{left:52px;min-width:124px;max-width:124px;padding:0 6px}}`;

 function Cell({pid,col,label,value,format,locked,editable,editing,draft,st,act}){
  const shown=st&&(st.s==='saving'||st.s==='error')?st.value:value;
  let cls='jc-cell';
  if(locked)cls+=' is-locked';else if(editable)cls+=' is-editable';
  if(st)cls+=' is-'+st.s;
  if(editing)cls+=' is-editing';
  if(!locked&&typeof shown==='number'&&shown<0)cls+=' is-negative';
  if(!locked&&shown===0&&!editing&&!st)cls+=' jc-zero';
  if(editing)return h('td',{className:cls,'data-cell':pid+'|'+col},h('input',{autoFocus:true,inputMode:'decimal',autoComplete:'off','aria-label':label,value:draft,
   onFocus:e=>act.current.focused(e.target),onChange:e=>act.current.change(e.target.value),onKeyDown:e=>act.current.key(e),onBlur:()=>act.current.blur(pid,col)}));
  return h('td',{className:cls,'data-cell':pid+'|'+col,tabIndex:editable?0:undefined,'aria-label':editable?label:undefined,
   title:st&&st.s==='error'?st.msg:locked?'No le corresponde por su proceso':undefined,
   onClick:editable?()=>act.current.start(pid,col):undefined,
   onKeyDown:editable?e=>{if(e.key==='Enter'||e.key==='F2'){e.preventDefault();act.current.start(pid,col);}else if(/^[0-9.]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();act.current.start(pid,col,e.key);}}:undefined},
   locked?'—':typeof shown==='number'?format(shown):String(shown),st&&st.s==='ok'&&h('span',{className:'jc-check','aria-hidden':true},'✓'));
 }
 const Row=memo(function Row({p,dates,yields,labels,rules,canEdit,editCol,draft,st,counts,open,act}){
  const process=PROCESS[p.proceso],kinds=BADGES.filter(b=>counts[b[0]]>0);
  return h('tr',{'data-pid':p.pid},
   h('th',{scope:'row',className:'jc-folio'},p.folio),
   h('td',{className:'jc-name',title:p.nombre},p.nombre),
   h('td',{className:'jc-txt'},p.proceso||'—'),
   h('td',{className:'jc-txt'},p.categoria||'—'),
   h('td',{className:'jc-strong'+(p.saldo<0?' is-negative':'')},money(p.saldo)),
   h(Cell,{pid:p.pid,col:'inicial',label:'Saldo inicial de '+p.nombre,value:p.inicial,format:money,editable:canEdit,editing:editCol==='inicial',draft,st:st&&st.inicial,act}),
   dates.map(d=>{const v=Number(p.celdas&&p.celdas[d])||0,locked=!!process&&!!rules[d]&&rules[d][process]!==true&&v===0;
    return h(Cell,{key:d,pid:p.pid,col:d,label:labels[d]+' de '+p.nombre,value:v,format:plain,locked,editable:canEdit&&!locked,editing:editCol===d,draft,st:st&&st[d],act});}),
   yields.map(y=>{const v=yieldOf(p,y.key);
    return h('td',{key:'y'+y.key,'data-jc-yield':y.key,className:'jc-yield'+(v==null?' is-pending':v<0?' is-negative':v===0?' jc-zero':''),title:v==null?'Se calcula al cierre del semestre':undefined},v==null?'Pendiente':money(v));}),
   h('td',{className:'jc-ret'+(open?' is-open':'')+(p.retiros?'':' jc-zero'),tabIndex:0,role:'button','aria-expanded':open,'aria-label':'Retiros de '+p.nombre+': '+(p.retiros?money(-p.retiros):money(0))+'. '+(kinds.length?kinds.map(b=>badgeText(b[0],counts[b[0]])).join(', '):'sin retiros registrados'),
    onClick:()=>act.current.toggle(p.pid),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act.current.toggle(p.pid);}}},
    p.retiros?money(-p.retiros):money(0),kinds.map(b=>h('span',{key:b[0],className:'jc-count'+b[1],'data-jc-badge':b[0],title:badgeText(b[0],counts[b[0]]),'aria-hidden':true},counts[b[0]]))),
   h('td',{className:p.ajustes<0?'is-negative':p.ajustes===0?'jc-zero':''},money(p.ajustes)),
   h('td',{className:'jc-center'},h('input',{type:'checkbox',checked:!!p.reviewed,disabled:!canEdit||!!(st&&st.reviewed),'aria-label':'Revisado: '+p.nombre,onChange:e=>act.current.review(p.pid,e.target.checked)})));
 });

 // H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 (owner decisions 2026-12-16): this window is the control of withdrawals.
 // Saving a withdrawal here means it was DELIVERED. «¿Seguirá ahorrando?» is required with «Completo»
 // («Parcial» and «Extraordinario» keep saving); «Extraordinario» needs a reason. «Completo» + «No» ends the
 // saving from the next day (server). A request approved in the app is delivered only with «Marcar entregado»
 // or Enter, never by leaving its row. Overdue loans and a negative balance only warn.
 const KEEPS=['Parcial','Extraordinario'];
 const yesNo=v=>{const t=norm(v).trim().toUpperCase();return t==='SI'?'SI':t==='NO'?'NO':'';};
 const yesNoText=v=>({SI:'Sí',NO:'No'})[yesNo(v)]||'—';
 const complete=x=>!(x.categoria==='Completo'&&!x.continua)&&!(x.categoria==='Extraordinario'&&x.motivo.trim().length<3);
 function WithdrawalRow({w,editable,today,startOn,saldo,onSave}){
  // The row always compares against the latest server values (wRef). A save requested while another
  // one of this row is in flight runs right after it, and server answers never overwrite newer typing.
  const wRef=useRef(w);wRef.current=w;
  const pending=!!w&&w.aplica==='PENDING';
  // An undelivered request proposes today as the delivery date.
  const fromServer=()=>{const v=wRef.current;return {fecha:v?(v.aplica==='PENDING'?today:v.fecha||''):'',monto:v?String(v.monto):'',
   categoria:v?(v.categoria==null?'':v.categoria):'Parcial',continua:v?yesNo(v.continua):'',motivo:v&&v.motivo?v.motivo:''};};
  const same=(a,b)=>!!a&&!!b&&a.fecha===b.fecha&&a.monto===b.monto&&a.categoria===b.categoria&&(KEEPS.includes(a.categoria)||a.continua===b.continua)
   &&(a.categoria!=='Extraordinario'||a.motivo.trim()===b.motivo.trim());
  const [d,setD]=useState(fromServer),[st,setSt]=useState(null);
  const busy=useRef(false),queued=useRef(null),shown=useRef(fromServer()),sent=useRef(null),timer=useRef(null);
  const signature=w?[w.ref,w.fecha,w.monto,w.categoria,w.continua,w.motivo,w.aplica].join('|'):'new';
  useEffect(()=>{const next=fromServer();setD(cur=>same(cur,shown.current)||same(cur,sent.current)?next:cur);shown.current=next;},[signature]);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  async function save(x,quiet){
   if(busy.current){queued.current={x,quiet};return;}
   const v=wRef.current,deliver=!!v&&v.aplica==='PENDING';
   if(deliver&&quiet)return;
   if(!deliver&&same(x,fromServer()))return;
   if(!v&&(!x.fecha||!x.monto.trim())){if(!quiet&&(x.fecha||x.monto.trim()))setSt({s:'error',msg:'Escribe la fecha y el importe.'});return;}
   const amount=parseAmount(x.monto);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(x.fecha)||x.fecha>today||x.fecha<'2000-01-01'){setSt({s:'error',msg:'Fecha no válida.'});return;}
   if(amount===undefined||!x.monto.trim()){setSt({s:'error',msg:'Importe no válido.'});return;}
   if((!v||deliver)&&amount===0){setSt({s:'error',msg:'Escribe un importe mayor a cero.'});return;}
   if(amount>0&&x.categoria==='Completo'&&!x.continua){setSt({s:'error',msg:'Elige si seguirá ahorrando.'});return;}
   if(amount>0&&x.categoria==='Extraordinario'&&x.motivo.trim().length<3){setSt({s:'error',msg:'Escribe el motivo del retiro extraordinario.'});return;}
   busy.current=true;sent.current=x;setSt({s:'saving'});
   try{
    await onSave({ref:v?v.ref:null,date:x.fecha,amount,category:x.categoria===''?null:x.categoria,
     continueSaving:KEEPS.includes(x.categoria)?true:x.continua==='SI'?true:x.continua==='NO'?false:null,
     reason:x.categoria==='Extraordinario'?x.motivo.trim():null});
    setSt({s:'ok'});if(!v)setD(cur=>same(cur,x)?fromServer():cur);clearTimeout(timer.current);timer.current=setTimeout(()=>setSt(s=>s&&s.s==='ok'?null:s),1400);
   }catch(error){setSt({s:'error',msg:repo().explainEdit(error)});}
   finally{busy.current=false;const next=queued.current;queued.current=null;if(next)save(next.x,next.quiet);}
  }
  const applies=w&&APPLIES[w.aplica];
  const status=()=>h('span',null,h('span',null,(w.estado||'Sin estado')+' · '+(ORIGIN[w.origen]||'')),h('br'),applies&&h('span',{className:'jc-pill '+applies[1]},applies[0]),
   w.baja&&h('span',{className:'jc-pill is-warn','data-jc-baja':w.baja},'Baja del ahorro desde '+dmy(w.baja)));
  if(w&&!editable)return h('div',{className:'svp-jc-wrow','data-withdrawal':w.ref},h('span',null,dmy(w.fecha)),h('span',{className:'jc-amount'},money(w.monto)),h('span',null,w.categoria||'Sin tipo'),
   h('span',null,yesNoText(w.continua)),status(),w.motivo&&h('span',{className:'jc-wnote'},'Motivo: '+w.motivo));
  const options=['',...TYPES];if(d.categoria&&!options.includes(d.categoria))options.push(d.categoria);
  const keys=e=>{if(e.key==='Enter'){e.preventDefault();save(d,false);}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();queued.current=null;setD(fromServer());setSt(null);}};
  const edit=patch=>{setD(cur=>({...cur,...patch}));if(st&&st.s==='error')setSt(null);};
  // A choice saves at once on a delivered row when nothing else is missing; typing waits for Enter or leaving the row.
  const choose=patch=>{const x={...d,...patch};setD(x);if(st&&st.s==='error')setSt(null);if(w&&!pending&&complete(x))save(x,false);};
  const amount=parseAmount(d.monto)||0,closing=d.categoria==='Completo'&&d.continua==='NO'&&amount>0;
  const wasClosing=!!w&&!pending&&w.categoria==='Completo'&&yesNo(w.continua)==='NO'&&Number(w.monto)>0;
  const hints=[];
  if(w&&w.baja&&!closing)hints.push('Esta persona quedó dada de baja del ahorro desde '+dmy(w.baja)+'. Corregir este retiro no la reactiva: esa baja se revierte por separado.');
  else if(closing&&!wasClosing&&!(w&&w.baja))hints.push(d.fecha&&startOn&&d.fecha<startOn?'Retiro anterior al '+dmy(startOn)+': «No» solo se guarda como dato, no da de baja.':'Al guardar, deja de ahorrar a partir de mañana (ya no se le descuenta).');
  if((!w||pending)&&amount>0&&amount>saldo)hints.push('El importe es mayor que el saldo ('+money(saldo)+'): el saldo quedará negativo.');
  return h('div',{className:'svp-jc-wrow'+(st?' is-'+st.s:''),'data-withdrawal':w?w.ref:'new',onBlur:e=>{if(!e.currentTarget.contains(e.relatedTarget))save(d,true);}},
   h('input',{type:'date',value:d.fecha,max:today,'aria-label':pending?'Fecha de entrega':w?'Fecha del retiro':'Fecha del nuevo retiro',onKeyDown:keys,onChange:e=>edit({fecha:e.target.value})}),
   h('input',{inputMode:'decimal',autoComplete:'off',value:d.monto,placeholder:w?'':'Importe','aria-label':w?'Importe del retiro':'Importe del nuevo retiro',onKeyDown:keys,onChange:e=>edit({monto:e.target.value})}),
   h('select',{value:d.categoria,'aria-label':'Tipo de retiro',onKeyDown:keys,onChange:e=>{const c=e.target.value,patch={categoria:c};
    // «Completo» on a new withdrawal proposes the whole balance; it can still be changed.
    if(!w&&c==='Completo'&&!d.monto.trim()&&saldo>0)patch.monto=saldo.toFixed(2);choose(patch);}},options.map(o=>h('option',{key:o,value:o},o||'Sin tipo'))),
   KEEPS.includes(d.categoria)?h('span',{className:'jc-fixed','data-jc-continua':'SI'},'Sí')
    :h('select',{value:d.continua,'aria-label':'¿Seguirá ahorrando?','data-jc-continua':d.continua||'',onKeyDown:keys,onChange:e=>choose({continua:e.target.value})},
     h('option',{value:''},d.categoria==='Completo'?'Elige…':'—'),h('option',{value:'SI'},'Sí'),h('option',{value:'NO'},'No')),
   w?h('span',null,status(),pending&&h('button',{type:'button',className:'svp-btn jc-deliver','data-jc-deliver':w.ref,disabled:!!st&&st.s==='saving',onClick:()=>save(d,false)},'Marcar entregado'))
    :h('span',{className:'jc-wnote'},'Nuevo retiro: escribe fecha e importe y presiona Enter.'),
   d.categoria==='Extraordinario'&&h('input',{className:'jc-reason',autoComplete:'off',maxLength:1000,value:d.motivo,placeholder:'Motivo del retiro extraordinario (obligatorio)','aria-label':'Motivo del retiro extraordinario',onKeyDown:keys,onChange:e=>edit({motivo:e.target.value})}),
   hints.map((t,i)=>h('span',{key:i,className:'jc-whint'},t)),
   st&&st.s==='error'&&h('span',{className:'jc-wmsg',role:'alert'},st.msg));
 }
 // Owner request 2026-12-16: the detail floats over the table instead of opening below it. A modal <dialog>
 // stays centered on screen and dims the grid. Esc inside a row only undoes that row (its keydown is canceled,
 // so the window stays open); anywhere else Esc closes it like «Cerrar». The dialog is closed before onClose
 // so the grid is no longer inert when focus goes back to the Retiros cell.
 function Withdrawals({person,rows,canEdit,today,startOn,onSave,onClose}){
  const dialog=useRef(null),title=useRef(null),closeRef=useRef(null),[loan,setLoan]=useState(null);
  closeRef.current=()=>{const el=dialog.current;if(el&&el.open)el.close();onClose();};
  useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();if(title.current)title.current.focus();return()=>{if(el&&el.open)el.close();};},[]);
  // Overdue loans in HISTORIAL P V2: a warning only (owner decision 2026-12-16), read once per opening.
  useEffect(()=>{if(!canEdit)return;let live=true;repo().loans(person.pid).then(r=>{if(live)setLoan(r||{loans:[]});},()=>{if(live)setLoan({error:true});});return()=>{live=false;};},[person.pid,canEdit]);
  const saldo=Number(person.saldo)||0,overdue=loan&&!loan.error?(loan.loans||[]).filter(l=>l.status==='SALDO ATRASADO'):[];
  return h('dialog',{ref:dialog,className:'svp-jc-wd','aria-label':'Retiros de '+person.nombre,'data-jc-withdrawals':person.pid,onCancel:e=>{e.preventDefault();closeRef.current();}},
   h('header',null,h('div',null,h('h3',{ref:title,tabIndex:-1},'Retiros · '+person.folio+' '+person.nombre),
     h('p',null,rows.length+' retiro(s) · restado en la columna Retiros: '+money(person.retiros)+' · saldo: '+money(saldo))),
    h('button',{type:'button',className:'svp-btn',onClick:()=>closeRef.current()},'Cerrar')),
   overdue.length>0&&h('p',{className:'jc-wwarn','data-jc-loan':'overdue',role:'status'},'Tiene un préstamo con saldo atrasado ('+overdue.map(l=>'préstamo '+l.id+' · '+l.fund).join('; ')+'). Puedes registrar el retiro de todos modos.'),
   loan&&loan.error&&h('p',{className:'jc-wnote','data-jc-loan':'unavailable'},'No se pudo revisar en este momento si tiene préstamos atrasados.'),
   saldo<0&&h('p',{className:'jc-wwarn','data-jc-negative':true},'El saldo de esta persona es negativo: '+money(saldo)+'.'),
   h('div',{className:'svp-jc-wrow is-head'},h('span',null,'Fecha'),h('span',{style:{textAlign:'right'}},'Importe'),h('span',null,'Tipo'),h('span',null,'¿Seguirá ahorrando?'),h('span',null,'Estado / dónde se descuenta')),
   rows.map(w=>h(WithdrawalRow,{key:w.ref,w,editable:canEdit&&w.editable===true,today,startOn,saldo,onSave})),
   !rows.length&&h('p',{className:'svp-note'},'Sin retiros registrados.'),
   canEdit&&h(WithdrawalRow,{key:'new',w:null,editable:true,today,startOn,saldo,onSave}),
   canEdit&&h('p',{className:'svp-note'},'Guardar un retiro aquí lo registra como entregado: se resta del saldo y aparece en Historial de retiros y en el Flujo de efectivo. Se guarda al presionar Enter o al salir de la fila; una solicitud aprobada en la app se entrega con «Marcar entregado». Un importe de $0 quita un retiro duplicado.'));
 }

 // «Importar»: one summary (what changes, for whom, the total difference and what is not imported and why), then Aplicar.
 const signed=n=>(n>0?'+':'')+money(n);
 const procLabel=p=>p==null||p===''?'—':p;
 const itemText=c=>(c.col==='inicial'?'Saldo inicial: '+money(c.from)+' → '+money(c.to):c.label+': '+plain(c.from)+' → '+plain(c.to));
 function ImportPanel({imp,onApply,onCancel}){
  const s=imp.summary,phase=imp.phase,o=imp.outcome,p=imp.progress||{done:0,total:0};
  const notImported=s?[...s.columns.map(x=>({row:'—',folio:'—',nombre:'',column:x.column,reason:x.reason})),...s.rejected]:[];
  const kpi=(label,value,key,cls)=>h('div',{className:'svp-jc-kpi'},h('small',null,label),h('b',{'data-jc-import-kpi':key,className:cls||''},value));
  return h('section',{className:'svp-jc-imp','aria-label':'Importar al Reporte JC','data-jc-import':phase},
   h('header',null,h('h3',null,'Importar · '+imp.name),s&&h('p',null,'Hoja «'+s.sheet+'» · '+s.rows+' renglón(es) con datos')),
   phase==='reading'&&h('p',{role:'status',className:'svp-note'},'Leyendo el archivo…'),
   phase==='error'&&h('p',{role:'alert',className:'svp-error'},imp.message),
   s&&phase!=='done'&&h(React.Fragment,null,
    h('div',{className:'svp-jc-kpis'},kpi('Montos que cambiarán',String(s.changes.length),'changes'),kpi('Personas',String(s.people.length),'people'),
     kpi('Diferencia en el saldo del programa',signed(s.delta),'delta',s.delta<0?'is-negative':'')),
    !s.changes.length&&h('p',{className:'svp-note','data-jc-import-none':true},'No hay cambios: el archivo coincide con el reporte.'),
    s.people.length>0&&h(React.Fragment,null,h('h4',null,'Cambios por persona'),
     h('div',{className:'svp-jc-imp-list'},h('table',{className:'svp-jc-imp-table','data-jc-import-changes':true},
      h('thead',null,h('tr',null,['Folio','Nombre','Proceso','Tipo','Qué cambia','Saldo (HOY) → nuevo'].map(t=>h('th',{key:t,scope:'col',className:t.startsWith('Saldo')?'jc-num':''},t)))),
      h('tbody',null,s.people.map(x=>h('tr',{key:x.pid,'data-pid':x.pid},h('td',null,x.folio),h('td',null,x.nombre),h('td',null,procLabel(x.proceso)),h('td',null,x.tipo||'—'),
       h('td',{className:'jc-items'},x.items.map(c=>h('span',{key:c.col},itemText(c)))),
       h('td',{className:'jc-num'},money(x.saldo)+' → ',h('b',{className:x.nuevo<0?'is-negative':''},money(x.nuevo))))))))),
    notImported.length>0&&h(React.Fragment,null,h('h4',null,'No se importa ('+notImported.length+')'),
     h('div',{className:'svp-jc-imp-list'},h('table',{className:'svp-jc-imp-table','data-jc-import-rejected':true},
      h('thead',null,h('tr',null,['Renglón','Folio','Nombre','Columna','Motivo'].map(t=>h('th',{key:t,scope:'col'},t)))),
      h('tbody',null,notImported.map((x,i)=>h('tr',{key:i},h('td',null,String(x.row)),h('td',null,x.folio||'—'),h('td',null,x.nombre||'—'),h('td',null,x.column),h('td',null,x.reason)))))))),
   phase==='applying'&&h('p',{role:'status',className:'jc-imp-progress','data-jc-import-progress':true},'Aplicando… '+p.done+' de '+p.total),
   phase==='interrupted'&&h('p',{role:'alert',className:'svp-error'},'Se interrumpió la importación: se procesaron '+p.done+' de '+p.total+' montos. Lo aplicado ya quedó guardado. '+imp.message),
   phase==='done'&&o&&h(React.Fragment,null,
    h('p',{role:'status',className:'jc-imp-progress','data-jc-import-done':true},'Listo: se aplicaron '+o.applied+' montos de '+o.people+' persona(s) en '+o.seconds.toFixed(1)+' s.'+(o.unchanged?' '+o.unchanged+' ya tenían ese valor.':'')),
    o.errors.length>0&&h(React.Fragment,null,h('h4',null,'No se aplicaron ('+o.errors.length+')'),
     h('div',{className:'svp-jc-imp-list'},h('table',{className:'svp-jc-imp-table','data-jc-import-errors':true},
      h('thead',null,h('tr',null,['Folio','Nombre','Columna','Motivo'].map(t=>h('th',{key:t,scope:'col'},t)))),
      h('tbody',null,o.errors.map((x,i)=>h('tr',{key:i},h('td',null,x.folio),h('td',null,x.nombre),h('td',null,x.col==='inicial'?'Saldo inicial':x.label),h('td',null,repo().explainImport(x.code))))))))),
   h('div',{className:'jc-imp-actions'},
    (phase==='review'||phase==='applying')&&h('button',{type:'button',className:'svp-btn primary',disabled:phase==='applying'||!s.changes.length,'aria-busy':phase==='applying',onClick:onApply},phase==='applying'?'Aplicando…':'Aplicar'),
    phase==='interrupted'&&h('button',{type:'button',className:'svp-btn primary',onClick:onApply},'Reintentar'),
    h('button',{type:'button',className:'svp-btn outline',disabled:phase==='applying'||phase==='reading',onClick:onCancel},phase==='review'||phase==='applying'?'Cancelar':'Cerrar')));
 }

 function SavingsJcGrid(){
  const [load,setLoad]=useState({loading:true}),[attempt,setAttempt]=useState(0);
  const [people,setPeople]=useState([]),[withdrawals,setWithdrawals]=useState(()=>new Map()),[effect,setEffect]=useState(0);
  const [search,setSearch]=useState(''),[process,setProcess]=useState('all');
  const [editing,setEditing]=useState(null),[draft,setDraft]=useState(''),[status,setStatus]=useState({}),[openPid,setOpenPid]=useState(null);
  const [notice,setNotice]=useState(null),[download,setDownload]=useState({busy:false,error:''});
  const editingRef=useRef(null),draftRef=useRef(''),selectAll=useRef(true),focusAfter=useRef(null),peopleRef=useRef(people),statusRef=useRef(status),visibleRef=useRef([]);
  const queues=useRef(new Map()),timers=useRef(new Set()),downloadRef=useRef(null),act=useRef({});
  const [imp,setImp]=useState(null),[tpl,setTpl]=useState({busy:false,error:''});
  const fileRef=useRef(null),importing=useRef(false),job=useRef(null);
  peopleRef.current=people;statusRef.current=status;
  const meta=load.data,dates=meta?meta.dates:[],yields=meta&&Array.isArray(meta.yields)?meta.yields:NO_YIELDS,rules=meta?meta.date_rules||{}:{},canEdit=!!(meta&&meta.can_edit),today=meta?meta.today:'';
  useEffect(()=>()=>{timers.current.forEach(clearTimeout);if(downloadRef.current)downloadRef.current.abort();},[]);
  useEffect(()=>{
   const controller=new AbortController();setLoad(previous=>({...previous,loading:true,error:null}));
   repo().grid(controller.signal).then(data=>{
    if(controller.signal.aborted)return;
    setNotice(null);ingest(data);
   }).catch(error=>{if(!controller.signal.aborted&&error.name!=='AbortError')setLoad(previous=>({...previous,loading:false,error:error.message==='SAVINGS_REPORT_DENIED'?'No tienes permiso para ver el Reporte JC.':'No se pudo cargar el Reporte JC. Intenta nuevamente.'}));});
   return()=>controller.abort();
  },[attempt]);
  const labels=useMemo(()=>{const years=new Set(dates.map(d=>d.slice(0,4)));const out={};dates.forEach(d=>{out[d]=d.slice(8,10)+'-'+d.slice(5,7)+(years.size>1?'-'+d.slice(2,4):'');});return out;},[dates]);
  const processes=useMemo(()=>[...new Set(people.map(p=>p.proceso==null?'':String(p.proceso)))].sort(),[people]);
  const visible=useMemo(()=>{const q=norm(search).trim();return people.filter(p=>(process==='all'||String(p.proceso==null?'':p.proceso)===process)&&(!q||norm(p.folio).includes(q)||norm(p.nombre).includes(q)));},[people,search,process]);
  visibleRef.current=visible;
  const totals=useMemo(()=>{const t={saldo:0,inicial:0,retiros:0,ajustes:0,dates:{},yields:{}};visible.forEach(p=>{t.saldo+=Number(p.saldo)||0;t.inicial+=Number(p.inicial)||0;t.retiros+=Number(p.retiros)||0;t.ajustes+=Number(p.ajustes)||0;dates.forEach(d=>{t.dates[d]=(t.dates[d]||0)+(Number(p.celdas&&p.celdas[d])||0);});yields.forEach(y=>{t.yields[y.key]=(t.yields[y.key]||0)+(yieldOf(p,y.key)||0);});});
   const r=x=>Math.round(x*100)/100;t.saldo=r(t.saldo);t.inicial=r(t.inicial);t.retiros=r(t.retiros);t.ajustes=r(t.ajustes);dates.forEach(d=>{t.dates[d]=r(t.dates[d]);});yields.forEach(y=>{t.yields[y.key]=r(t.yields[y.key]||0);});return t;},[visible,dates,yields]);
  const programTotal=useMemo(()=>Math.round(people.reduce((a,p)=>a+(Number(p.saldo)||0),0)*100)/100,[people]);
  const reviewed=useMemo(()=>people.filter(p=>p.reviewed).length,[people]);
  // Per-person badge counts, rebuilt only when withdrawals change so the memoized rows keep a stable prop.
  const counts=useMemo(()=>{const out=new Map();withdrawals.forEach((rows,pid)=>{const c={COLUMN:0,INITIAL:0,PENDING:0};rows.forEach(w=>{if(w.aplica in c)c[w.aplica]++;});out.set(pid,c);});return out;},[withdrawals]);
  useEffect(()=>{if(editing||!focusAfter.current)return;const el=document.querySelector('[data-cell="'+focusAfter.current+'"]');focusAfter.current=null;if(el)el.focus();},[editing]);

  // The server's grid answer becomes the table (initial load, «Actualizar», and before and after an import).
  function ingest(data){
   const map=new Map();(data.withdrawals||[]).forEach(w=>{if(!map.has(w.pid))map.set(w.pid,[]);map.get(w.pid).push(w);});
   editingRef.current=null;setEditing(null);setStatus({});
   setPeople([...(data.people||[])].sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es')||String(a.folio).localeCompare(String(b.folio))));
   setWithdrawals(map);setEffect(Number(data.capture_effect)||0);setLoad({data,loading:false});
  }
  async function fresh(){const data=await repo().grid();ingest(data);return data;}
  function saveFile(buffer,name){
   const href=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a');
   link.href=href;link.download=name;link.rel='noopener';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  async function downloadTemplate(){
   if(tpl.busy)return;setTpl({busy:true,error:''});
   try{const data=await fresh();saveFile(await window.SavingsJcImport.template(data),'Plantilla_Reporte_JC_'+data.today+'.xlsx');setTpl({busy:false,error:''});}
   catch(error){setTpl({busy:false,error:repo().explainImport(error)});}
  }
  // The file is compared with a fresh copy of the grid; folios that are not in the program are looked up in Afiliados.
  async function readImport(file){
   if(!file||importing.current)return;
   job.current=null;setImp({phase:'reading',name:file.name});
   try{
    const parsed=await window.SavingsJcImport.read(await file.arrayBuffer());
    const data=await fresh();
    const folios=window.SavingsJcImport.unmatched(parsed,data);
    const directory=folios.length?await repo().lookupFolios(folios):[];
    const summary=window.SavingsJcImport.compare(parsed,data,directory);
    if(!summary.hasValues&&!summary.columns.length)throw Error('SAVINGS_JC_IMPORT_NO_COLUMNS');
    job.current={summary,changes:summary.changes.map(c=>({...c})),results:new Map(),started:0};
    setImp({phase:'review',name:file.name,summary});
   }catch(error){setImp({phase:'error',name:file.name,message:repo().explainImport(error)});}
  }
  // Small batches keep every call under the API time limit; a batch that hits it is split in two.
  // Every amount keeps its key across retries, so the server never writes it twice.
  async function sendBatches(j,progress){
   let size=20,retries=0;
   for(;;){
    const pending=[];j.changes.forEach((c,i)=>{if(!j.results.has(i))pending.push(i);});
    if(!pending.length)return;
    const slice=pending.slice(0,size);
    try{
     const res=await repo().applyImport(slice.map(i=>j.changes[i]));
     const list=res&&Array.isArray(res.results)?res.results:[];
     if(list.length!==slice.length)throw Object.assign(Error('SAVINGS_JC_IMPORT_INVALID'),{code:''});
     list.forEach(r=>j.results.set(slice[r.i],r));
     if(res.capture_effect!=null)setEffect(Number(res.capture_effect)||0);
     retries=0;progress(j.results.size);
    }catch(error){
     if(/^SAVINGS_/.test(error.message||''))throw error;
     if(error.code==='57014'&&size>1){size=Math.max(1,Math.floor(size/2));continue;}
     if(retries<2){retries++;await new Promise(r=>setTimeout(r,700*retries));continue;}
     throw error;
    }
   }
  }
  async function applyImport(){
   const j=job.current;if(!j||importing.current)return;
   importing.current=true;editingRef.current=null;setEditing(null);
   j.changes.forEach(c=>{if(!c.key)c.key=uuid();});
   if(!j.started)j.started=performance.now();
   const total=j.changes.length;
   setImp(s=>({...s,phase:'applying',progress:{done:j.results.size,total}}));
   try{
    await sendBatches(j,done=>setImp(s=>s&&({...s,progress:{done,total}})));
    const who=new Map(j.summary.people.map(x=>[x.pid,x]));
    let applied=0,unchanged=0;const errors=[],touched=new Set();
    j.changes.forEach((c,i)=>{const r=j.results.get(i);
     if(r.status==='APPLIED'){applied++;touched.add(c.pid);}else if(r.status==='UNCHANGED')unchanged++;
     else errors.push({...c,folio:who.get(c.pid)?.folio||'',nombre:who.get(c.pid)?.nombre||'',code:r.code});});
    const seconds=(performance.now()-j.started)/1000;
    try{await fresh();}catch(_){setAttempt(v=>v+1);}
    setImp(s=>s&&({...s,phase:'done',outcome:{applied,unchanged,people:touched.size,errors,seconds}}));
    job.current=null;
   }catch(error){setImp(s=>s&&({...s,phase:'interrupted',message:repo().explainImport(error),progress:{done:j.results.size,total}}));}
   finally{importing.current=false;}
  }
  function closeImport(){if(importing.current)return;job.current=null;setImp(null);}
  function later(f,ms){const t=setTimeout(()=>{timers.current.delete(t);f();},ms);timers.current.add(t);}
  function setCell(pid,col,value){setStatus(s=>{const row={...(s[pid]||{})};if(value)row[col]=value;else delete row[col];return {...s,[pid]:row};});}
  function enqueue(pid,task){const previous=queues.current.get(pid)||Promise.resolve();const next=previous.catch(()=>{}).then(task);queues.current.set(pid,next);const done=()=>{if(queues.current.get(pid)===next)queues.current.delete(pid);};next.then(done,done);return next;}
  function apply(result){
   if(!result||!result.person)return;const p=result.person;
   setPeople(list=>list.map(x=>x.pid===p.pid?p:x));
   setWithdrawals(map=>{const next=new Map(map);next.set(p.pid,result.withdrawals||[]);return next;});
   if(result.capture_effect!=null)setEffect(Number(result.capture_effect)||0);
  }
  const person=pid=>peopleRef.current.find(p=>p.pid===pid);
  const lockedCell=(p,col)=>{if(col==='inicial')return false;const pr=PROCESS[p.proceso],r=rules[col];return !!pr&&!!r&&r[pr]!==true&&!(Number(p.celdas&&p.celdas[col])||0);};
  const editableCell=(p,col)=>canEdit&&!lockedCell(p,col);
  function shownValue(p,col){const st=(statusRef.current[p.pid]||{})[col];if(st&&st.s==='saving')return st.value;return col==='inicial'?Number(p.inicial)||0:Number(p.celdas&&p.celdas[col])||0;}
  const where=(p,col)=>'Folio '+p.folio+' · '+(col==='inicial'?'Saldo inicial':labels[col]);
  function begin(cell,text,select){editingRef.current=cell;draftRef.current=text;selectAll.current=select;setEditing(cell);setDraft(text);}
  function neighbor(cell,move){
   const cols=['inicial',...dates],rows=visibleRef.current,ri=rows.findIndex(p=>p.pid===cell.pid);if(ri<0)return null;
   if(move==='right'||move==='left'){const step=move==='right'?1:-1;for(let ci=cols.indexOf(cell.col)+step;ci>=0&&ci<cols.length;ci+=step)if(editableCell(rows[ri],cols[ci]))return {pid:cell.pid,col:cols[ci]};return null;}
   const step=move==='down'?1:-1;for(let r=ri+step;r>=0&&r<rows.length;r+=step)if(editableCell(rows[r],cell.col))return {pid:rows[r].pid,col:cell.col};return null;
  }
  function save(p,col,amount){
   setCell(p.pid,col,{s:'saving',value:amount});const key=uuid(),started=performance.now();
   enqueue(p.pid,()=>col==='inicial'?repo().saveOpening({pid:p.pid,amount,key}):repo().saveCell({pid:p.pid,date:col,amount,key})).then(result=>{
    apply(result);setCell(p.pid,col,{s:'ok'});setNotice({kind:'ok',text:'Guardado · '+((performance.now()-started)/1000).toFixed(1)+' s'});
    later(()=>setStatus(s=>s[p.pid]&&s[p.pid][col]&&s[p.pid][col].s==='ok'?(()=>{const row={...s[p.pid]};delete row[col];return {...s,[p.pid]:row};})():s),1400);
   }).catch(error=>{const msg=repo().explainEdit(error);setCell(p.pid,col,{s:'error',value:amount,msg});setNotice({kind:'error',text:where(p,col)+': '+msg});});
  }
  function commit(move){
   const cell=editingRef.current;if(!cell)return;const text=draftRef.current,p=person(cell.pid);
   const next=move?neighbor(cell,move):null;
   if(next){const np=person(next.pid);begin(next,String(shownValue(np,next.col)),true);}else{editingRef.current=null;setEditing(null);if(move)focusAfter.current=cell.pid+'|'+cell.col;}
   if(!p)return;
   const amount=parseAmount(text),previous=(statusRef.current[p.pid]||{})[cell.col];
   if(amount===undefined){setCell(p.pid,cell.col,{s:'error',value:text,msg:'Importe no válido.'});setNotice({kind:'error',text:where(p,cell.col)+': importe no válido. Usa números positivos con hasta 2 decimales.'});return;}
   const server=cell.col==='inicial'?Number(p.inicial)||0:Number(p.celdas&&p.celdas[cell.col])||0;
   if(previous&&previous.s==='error'&&amount===server){setCell(p.pid,cell.col,null);return;}
   if(amount===shownValue(p,cell.col)&&!(previous&&previous.s==='error'))return;
   save(p,cell.col,amount);
  }
  function saveWithdrawal(pid,command){
   const started=performance.now(),p=person(pid);
   return enqueue(pid,()=>repo().saveWithdrawal({pid,...command,key:uuid()})).then(result=>{apply(result);setNotice({kind:'ok',text:'Guardado · '+((performance.now()-started)/1000).toFixed(1)+' s'});return result;},
    error=>{setNotice({kind:'error',text:'Retiro de '+(p?p.nombre:'')+': '+repo().explainEdit(error)});throw error;});
  }
  act.current={
   start(pid,col,typed){const p=person(pid);if(!p||!editableCell(p,col)||importing.current)return;if(editingRef.current)commit(null);begin({pid,col},typed!=null?typed:String(shownValue(p,col)),typed==null);},
   change(value){draftRef.current=value;setDraft(value);},
   focused(input){if(selectAll.current)input.select();else{const n=input.value.length;input.setSelectionRange(n,n);}},
   key(e){if(e.key==='Enter'){e.preventDefault();commit(e.shiftKey?'up':'down');}else if(e.key==='Tab'){e.preventDefault();commit(e.shiftKey?'left':'right');}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const cell=editingRef.current;editingRef.current=null;if(cell)focusAfter.current=cell.pid+'|'+cell.col;setEditing(null);}},
   blur(pid,col){const cell=editingRef.current;if(cell&&cell.pid===pid&&cell.col===col)commit(null);},
   toggle(pid){setOpenPid(current=>current===pid?null:pid);},
   review(pid,checked){
    const p=person(pid);if(!p||!canEdit)return;
    setPeople(list=>list.map(x=>x.pid===pid?{...x,reviewed:checked}:x));setCell(pid,'reviewed',{s:'saving'});
    enqueue(pid,()=>repo().setReviewed({pid,reviewed:checked,key:uuid()})).then(()=>setCell(pid,'reviewed',null),error=>{
     setPeople(list=>list.map(x=>x.pid===pid?{...x,reviewed:!checked}:x));setCell(pid,'reviewed',null);setNotice({kind:'error',text:'Revisado de '+p.nombre+': '+repo().explainEdit(error)});});
   }
  };
  async function downloadExcel(){
   if(downloadRef.current)return;const controller=new AbortController();downloadRef.current=controller;setDownload({busy:true,error:''});
   try{await repo().download(controller.signal);if(!controller.signal.aborted)setDownload({busy:false,error:''});}
   catch(error){if(!controller.signal.aborted)setDownload({busy:false,error:repo().explain(error)});}
   finally{downloadRef.current=null;}
  }
  const open=openPid&&people.find(p=>p.pid===openPid);
  return h('section',{className:'svp-jc','aria-label':'Reporte JC','data-savings-jc-grid':true},h('style',null,css),
   h(window.SavingsPanelVisual.Titulo,{sub:canEdit?'Toca una celda y escribe el importe. Enter guarda y baja; Tab guarda y avanza; Esc cancela.':'Consulta de la hoja «Ahorro» del Reporte JC.'},'Reporte JC'),
   load.error&&h('div',{role:'alert',className:'svp-error'},load.error,' ',h('button',{type:'button',className:'svp-btn',onClick:()=>setAttempt(v=>v+1)},'Reintentar')),
   !meta&&load.loading&&h('p',{role:'status',className:'svp-note'},'Cargando Reporte JC…'),
   meta&&h(React.Fragment,null,
    h('div',{className:'svp-jc-kpis'},
     h('div',{className:'svp-jc-kpi'},h('small',null,'Saldo del programa'),h('b',{'data-jc-kpi':'total',className:programTotal<0?'is-negative':''},money(programTotal))),
     h('div',{className:'svp-jc-kpi'},h('small',null,'Cambio por capturas'),h('b',{'data-jc-kpi':'effect',style:effect<0?{color:'#b4152b'}:undefined},money(effect))),
     h('div',{className:'svp-jc-kpi'},h('small',null,'Ahorradores revisados'),h('b',{'data-jc-kpi':'reviewed'},reviewed+' de '+people.length))),
    h('div',{className:'svp-jc-tools'},
     h('label',{className:'svp-search'},h(window.Icon,{name:'search',size:18}),h('input',{'aria-label':'Buscar por folio o nombre',placeholder:'Buscar folio o nombre',value:search,onChange:e=>setSearch(e.target.value)})),
     h('select',{'aria-label':'Proceso',value:process,onChange:e=>setProcess(e.target.value)},h('option',{value:'all'},'Todos los procesos'),processes.map(v=>h('option',{key:v,value:v},v===''?'Sin proceso':v==='JUB'?'JUB':'Proceso '+v))),
     h('button',{type:'button',className:'svp-btn',disabled:load.loading,onClick:()=>setAttempt(v=>v+1)},load.loading?'Actualizando…':'Actualizar'),
     h('button',{type:'button',className:'svp-btn outline','data-savings-jc-report':true,disabled:download.busy,'aria-busy':download.busy,onClick:downloadExcel},download.busy?'Generando…':'Descargar Excel'),
     canEdit&&h('button',{type:'button',className:'svp-btn outline','data-jc-template':true,disabled:tpl.busy,'aria-busy':tpl.busy,onClick:downloadTemplate},tpl.busy?'Generando…':'Descargar plantilla'),
     canEdit&&h('button',{type:'button',className:'svp-btn outline','data-jc-import-open':true,disabled:!!imp&&imp.phase!=='done'&&imp.phase!=='error',onClick:()=>{if(fileRef.current){fileRef.current.value='';fileRef.current.click();}}},'Importar'),
     canEdit&&h('input',{ref:fileRef,type:'file',accept:'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',hidden:true,'aria-hidden':true,tabIndex:-1,'data-jc-import-file':true,
      onChange:e=>{const f=e.target.files&&e.target.files[0];if(f)readImport(f);}})),
    download.error&&h('p',{role:'alert',className:'svp-error'},download.error),
    tpl.error&&h('p',{role:'alert',className:'svp-error'},tpl.error),
    imp&&h(ImportPanel,{imp,onApply:applyImport,onCancel:closeImport}),
    h('div',{className:'svp-jc-status'+(notice&&notice.kind==='error'?' is-error':''),role:notice&&notice.kind==='error'?'alert':'status'},notice?notice.text:''),
    h('div',{className:'svp-jc-scroll'},h('table',{className:'svp-jc-table'},
     h('thead',null,h('tr',null,h('th',{className:'jc-folio',scope:'col'},'Folio'),h('th',{className:'jc-name',scope:'col'},'Nombre'),h('th',{className:'jc-txt',scope:'col'},'Proceso'),h('th',{className:'jc-txt',scope:'col'},'Tipo'),
      h('th',{scope:'col'},'Saldo (HOY)'),h('th',{scope:'col'},'Saldo inicial'),dates.map(d=>h('th',{key:d,scope:'col',title:dmy(d)},labels[d])),yields.map(y=>h('th',{key:'y'+y.key,scope:'col','data-jc-yield-head':y.key,title:'Rendimiento del semestre, abonado al cierre del semestre'},'Rendimientos '+y.label)),h('th',{scope:'col'},'Retiros'),h('th',{scope:'col'},'Ajustes'),h('th',{scope:'col',className:'jc-center'},'Revisado'))),
     h('tbody',null,visible.map(p=>h(Row,{key:p.pid,p,dates,yields,labels,rules,canEdit,editCol:editing&&editing.pid===p.pid?editing.col:null,draft:editing&&editing.pid===p.pid?draft:undefined,
       st:status[p.pid],counts:counts.get(p.pid)||NO_WITHDRAWALS,open:openPid===p.pid,act})),
      !visible.length&&h('tr',null,h('td',{colSpan:dates.length+yields.length+9,className:'jc-txt'},'Sin coincidencias.'))),
     h('tfoot',null,h('tr',null,h('th',{className:'jc-folio',scope:'row'},'Totales'),h('td',{className:'jc-name'},visible.length+' persona(s)'),h('td',null),h('td',null),
      h('td',{className:totals.saldo<0?'is-negative':''},money(totals.saldo)),h('td',null,money(totals.inicial)),dates.map(d=>h('td',{key:d},plain(totals.dates[d]))),yields.map(y=>h('td',{key:'y'+y.key},money(totals.yields[y.key]))),
      h('td',{className:'is-negative'},totals.retiros?money(-totals.retiros):money(0)),h('td',null,money(totals.ajustes)),h('td',{className:'jc-center'},visible.filter(p=>p.reviewed).length))))),
    h('div',{className:'svp-jc-legend'},h('span',null,h('i',{style:{background:'#e3e7ee',border:'1px solid var(--hairline-strong)'}}),'No le corresponde por su proceso'),h('span',null,h('i',{style:{background:'#b4152b'}}),'Saldo negativo'),
     h('span',null,h('span',{className:'jc-count',style:{marginLeft:0,marginRight:5}},'N'),'Retiros restados en la columna Retiros'),
     h('span',null,h('span',{className:'jc-count is-initial',style:{marginLeft:0,marginRight:5}},'N'),'Retiros ya incluidos en el saldo inicial (no se restan otra vez)'),
     h('span',null,h('span',{className:'jc-count is-pending',style:{marginLeft:0,marginRight:5}},'N'),'Retiros sin entregar (no se descuentan)'),
     yields.length>0&&h('span',null,h('span',{className:'jc-pend'},'Pendiente'),'Rendimiento del semestre que todavía no se calcula (no suma al saldo)'),
     h('span',null,'Toca la celda de Retiros para ver el detalle')),
    open&&h(Withdrawals,{key:open.pid,person:open,rows:withdrawals.get(open.pid)||[],canEdit,today,startOn:meta.start_on||'',onSave:c=>saveWithdrawal(open.pid,c),onClose:()=>{const pid=openPid;setOpenPid(null);focusAfter.current=null;const el=document.querySelector('tr[data-pid="'+pid+'"] .jc-ret');if(el)el.focus();}})));
 }
 window.SavingsJcGrid=SavingsJcGrid;
})();
