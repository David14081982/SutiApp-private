(function(){
  'use strict';
  /* SUTIFINANZAS · «Reportes para imprimir» (owner request 2026-12-14). Own read-only request
     (PRINT_REPORTS_V2: months by BK «Fecha de transferencia/factura»), own filters; it never changes
     the pivot table, its filters or its Excel. */
  const {useState,useEffect,useLayoutEffect,useRef,useMemo}=React,P=window.SutifinanzasPrintReports;
  const CSS=`
.sfp{display:flex;flex-direction:column;gap:16px;margin-top:24px;color:#221E1C;min-width:0}
.sfp-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px}
.sfp-intro{display:flex;flex-direction:column;gap:4px;min-width:0}
.sfp-intro h2{margin:0;font-size:22px;font-weight:900;display:flex;align-items:center;gap:10px}
.sfp-intro p{margin:0;font-size:14px;color:#6B6560}
.sfp-controls{display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px}
.sfp-field{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#6B6560}
.sfp-seg{display:flex;background:#EAE4DF;border-radius:12px;padding:3px;gap:3px}
.sfp-seg button{height:38px;min-height:0;padding:0 16px;border:none;border-radius:10px;font:inherit;font-size:14px;cursor:pointer;background:transparent;color:#4A4440;font-weight:700}
.sfp-seg button[aria-pressed="true"]{background:#7A1230;color:#FFFFFF;font-weight:800;box-shadow:0 1px 3px rgba(122,18,48,.35)}
.sfp-field select{height:44px;min-width:150px;border:1px solid #E2DCD6;border-radius:12px;padding:0 12px;font:inherit;font-size:15px;font-weight:700;color:#221E1C;background:#FFFFFF;cursor:pointer}
.sfp-all{height:44px;padding:0 18px;border-radius:12px;border:1.5px solid #7A1230;background:#FFFFFF;color:#7A1230;font:inherit;font-weight:800;font-size:14px;display:flex;align-items:center;gap:8px;cursor:pointer;white-space:nowrap}
.sfp-all[aria-busy="true"]{cursor:progress}
.sfp-all:disabled:not([aria-busy="true"]){border-color:#E2DCD6;color:#8A8480;cursor:not-allowed}
.sfp-alert{border:1px solid #F4C7C3;background:#FEF3F2;border-radius:12px;padding:18px;display:flex;flex-wrap:wrap;align-items:center;gap:14px}
.sfp-alert-text{flex:1 1 260px;display:flex;flex-direction:column;gap:2px}
.sfp-alert-text strong{font-size:15px;font-weight:800;color:#912018}
.sfp-alert-text span{font-size:13px;color:#6B3A35}
.sfp-alert button{height:44px;padding:0 18px;border-radius:12px;border:1.5px solid #B42318;background:#FFFFFF;color:#B42318;font:inherit;font-weight:800;font-size:14px;cursor:pointer}
.sfp-warn{border:1px solid #F1D59B;background:#FFF8E8;border-radius:12px;padding:14px 16px;display:flex;align-items:flex-start;gap:12px;font-size:14px;color:#5C4210;line-height:1.45}
.sfp-warn svg{flex-shrink:0;margin-top:1px}
.sfp-card{background:#FFFFFF;border-radius:18px;box-shadow:0 1px 2px rgba(34,30,28,.05),0 8px 24px rgba(34,30,28,.07);padding:22px;display:flex;flex-direction:column;gap:16px;min-width:0}
.sfp-card-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px}
.sfp-card-id{display:flex;align-items:center;gap:14px;min-width:0}
.sfp-badge{width:46px;height:46px;flex-shrink:0;border-radius:14px;background:#F8EBEF;color:#7A1230;display:flex;align-items:center;justify-content:center}
.sfp-card-id h3{margin:0;font-size:18px;font-weight:900}
.sfp-card-id p{margin:0;font-size:14px;color:#57514C;font-weight:600}
.sfp-card-title{display:flex;flex-direction:column;gap:3px;min-width:0}
.sfp-download{height:48px;padding:0 22px;border-radius:12px;border:none;font:inherit;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px;white-space:nowrap;background:#7A1230;color:#FFFFFF;cursor:pointer;box-shadow:0 4px 12px rgba(122,18,48,.28)}
.sfp-download[aria-busy="true"]{background:#9C4A61;cursor:progress;box-shadow:none}
.sfp-download:disabled:not([aria-busy="true"]){background:#E9E4DF;color:#6B6560;cursor:not-allowed;box-shadow:none}
.sfp-sk{display:block;border-radius:6px;background:#ECE7E2}
.sfp-loading{border:1px solid #EDE8E3;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:12px}
.sfp-loading>span:last-child{font-size:13px;color:#6B6560;font-weight:600}
.sfp-empty{border:1.5px dashed #E2DCD6;border-radius:12px;padding:32px 20px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.sfp-empty-icon{width:52px;height:52px;border-radius:50%;background:#F4F1EE;display:flex;align-items:center;justify-content:center}
.sfp-empty strong{font-size:16px;font-weight:800}
.sfp-empty span{font-size:14px;color:#6B6560}
.sfp-preview{display:flex;flex-direction:column;gap:8px}
.sfp-scroll{overflow:auto;max-height:max(320px,calc(100vh - 96px));border:1px solid #EDE8E3;border-radius:12px}
.sfp-scroll::-webkit-scrollbar{width:12px;height:12px}
.sfp-scroll::-webkit-scrollbar-track{background:#F6F2EF}
.sfp-scroll::-webkit-scrollbar-thumb{background:#8F847C;border-radius:8px;border:2px solid #F6F2EF}
.sfp-scroll::-webkit-scrollbar-thumb:hover{background:#6B6560}
.sfp-scroll::-webkit-scrollbar-corner{background:#F6F2EF}
@supports not selector(::-webkit-scrollbar){.sfp-scroll{scrollbar-width:auto;scrollbar-color:#8F847C #F6F2EF}}
.sfp-grid{display:grid;width:max-content;min-width:100%}
.sfp-c{padding:10px 14px;font-size:14px;border-bottom:1px solid #EFEBE7;white-space:nowrap;font-variant-numeric:tabular-nums;background:var(--bg,#FFFFFF);display:flex;align-items:center}
.sfp-c.sfp-num{text-align:right;justify-content:flex-end}
.sfp-c.sfp-zero{color:#767676}
.sfp-c.sfp-s0{position:sticky;left:0;z-index:1}
.sfp-c.sfp-s1{position:sticky;z-index:1;box-shadow:6px 0 8px -6px rgba(34,30,28,.18);white-space:normal;line-height:1.3;overflow-wrap:anywhere}
.sfp-c.sfp-h{--bg:#FAF7F5;font-size:12px;font-weight:800;color:#4A4440;letter-spacing:.03em;white-space:pre-line;line-height:1.3;display:flex;align-items:center;position:sticky;top:0;z-index:2}
.sfp-c.sfp-h.sfp-s0,.sfp-c.sfp-h.sfp-s1{z-index:3}
.sfp-c.sfp-h.sfp-num{justify-content:flex-end;text-align:right}
.sfp-c.sfp-code{font-weight:700;color:#57514C}
.sfp-c.sfp-tot{font-weight:800}
.sfp-more{grid-column:1 / span 2;position:sticky;left:0;z-index:1;background:#FFFFFF;padding:8px 14px;font-size:13px;font-weight:700;color:#6B6560;border-bottom:1px solid #EFEBE7;box-shadow:6px 0 8px -6px rgba(34,30,28,.18)}
.sfp-more-fill{grid-column:3 / -1;background:#FFFFFF;border-bottom:1px solid #EFEBE7}
.sfp-c.sfp-t{--bg:#F8EBEF;padding:12px 14px;font-weight:900;border-top:2px solid #E7C3CE;border-bottom:none;position:sticky;bottom:0;z-index:2}
.sfp-c.sfp-t.sfp-s0,.sfp-c.sfp-t.sfp-s1{z-index:3}
.sfp-c.sfp-t.sfp-s1{color:#7A1230;box-shadow:6px 0 8px -6px rgba(122,18,48,.25)}
.sfp-notes{margin:0;padding:0;list-style:none;font-size:13px;color:#57514C;font-weight:600}
.sfp-c.sfp-red{color:#B42318}
.sfp-toggle{display:inline;padding:4px 2px;border:none;background:none;font:inherit;font-weight:700;color:#57514C;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.sfp-undated{margin-top:4px;border:1px solid #EDE8E3;border-radius:12px;overflow:hidden}
.sfp-u-row{display:grid;grid-template-columns:var(--u-cols);gap:0 12px;padding:7px 14px;border-bottom:1px solid #EFEBE7;align-items:center;font-variant-numeric:tabular-nums}
.sfp-u-row:last-child{border-bottom:none}
.sfp-u-row:nth-child(odd):not(.sfp-u-head){background:#FBF9F7}
.sfp-u-head{background:#FAF7F5;font-size:12px;font-weight:800;color:#4A4440;letter-spacing:.03em;text-transform:uppercase}
.sfp-u-num{text-align:right}
.sfp-u-name{white-space:normal;overflow-wrap:break-word}
.sfp-u-sub{display:block;font-size:12px;color:#6B6560}
.sfp-compact .sfp-u-row{padding:8px 10px;gap:0 8px}
.sfp-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:13px;color:#6B6560}
.sfp-foot>span:last-child{display:flex;align-items:center;gap:6px}
.sfp-error-download{margin:0;font-size:14px;font-weight:700;color:#912018}
.sfp-compact .sfp-intro h2{font-size:20px}
.sfp-compact .sfp-controls{flex-direction:column;align-items:stretch;gap:12px;width:100%}
.sfp-compact .sfp-seg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.sfp-compact.sfp-narrow .sfp-seg{grid-template-columns:repeat(2,minmax(0,1fr))}
.sfp-compact .sfp-seg button{height:40px;padding:0 4px;font-size:13px}
.sfp-compact .sfp-field select{width:100%}
.sfp-compact .sfp-all{justify-content:center}
.sfp-compact .sfp-card{padding:16px;gap:14px}
.sfp-compact .sfp-card-head{flex-direction:column;align-items:stretch;gap:14px}
.sfp-compact .sfp-card-id{align-items:flex-start;gap:12px}
.sfp-compact .sfp-badge{width:40px;height:40px;border-radius:12px}
.sfp-compact .sfp-card-id h3{font-size:17px;line-height:1.25}
.sfp-compact .sfp-card-id p{font-size:13px;line-height:1.4}
.sfp-compact .sfp-c{padding:9px 10px;font-size:13px}
.sfp-compact .sfp-c.sfp-s0{padding:9px 8px}
.sfp-compact .sfp-c.sfp-h{font-size:11px}
.sfp-compact .sfp-c.sfp-s1{white-space:normal;line-height:1.25;overflow-wrap:anywhere}
.sfp-compact .sfp-c.sfp-t{padding:11px 10px}
@media (prefers-reduced-motion:no-preference){
  .sfp-pulse{animation:sfp-pulse 1.4s ease-in-out infinite}
  .sfp-spin{animation:sfp-spin .9s linear infinite}
}
@keyframes sfp-pulse{0%{opacity:1}50%{opacity:.45}100%{opacity:1}}
@keyframes sfp-spin{to{transform:rotate(360deg)}}`;
  const svg=(size,children,extra)=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...extra}>{children}</svg>;
  const PrinterIcon=()=>svg(22,<><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></>,{stroke:'#7A1230'});
  const TableIcon=()=>svg(22,<><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></>);
  const DownloadIcon=()=>svg(18,<><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></>,{strokeWidth:'2.2'});
  const Spinner=()=>svg(18,<path d="M12 3a9 9 0 1 0 9 9"/>,{strokeWidth:'2.6',className:'sfp-spin'});
  const AlertIcon=({color})=>svg(24,<><circle cx="12" cy="12" r="9"/><path d="M12 7v6"/><path d="M12 16.5v.5"/></>,{stroke:color});
  const InboxIcon=()=>svg(24,<><path d="M4 13l2.5-7h11L20 13"/><path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-5a3 3 0 0 1-6 0z"/></>,{stroke:'#6B6560'});
  const ArrowIcon=()=>svg(16,<><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></>,{strokeWidth:'2.2'});

  function describe(error){
    const d=error.details||{},code=error.message;
    if(code==='MISSING_HEADERS')return 'La hoja «Gasto por secretaría» cambió: no se encuentra la columna '+(d.missing||[]).map(h=>'«'+h+'»').join(', ')+'.';
    if(code==='AMBIGUOUS_HEADERS')return 'La hoja «Gasto por secretaría» cambió: la columna '+(d.headers||[]).map(h=>'«'+h+'»').join(', ')+' aparece más de una vez.';
    if(code==='GOOGLE_ACCESS_DENIED')return 'La cuenta de lectura de SUTIFINANZAS no tiene acceso al archivo. Revisa que siga compartido como Lector.';
    if(['AUTH_REQUIRED','ADMIN_DENIED','CONTEXT_CHANGED'].includes(code))return 'Tu sesión o permiso para consultar este informe cambió. Vuelve a entrar al módulo.';
    return 'Revisa tu conexión. Si el problema sigue, avisa a la Secretaría de Finanzas. ('+code+')';
  }
  function joinRows(rows){
    const shown=rows.slice(0,40),rest=rows.length-shown.length;
    if(rest>0)return shown.join(', ')+' y '+rest+' más';
    return shown.length>1?shown.slice(0,-1).join(', ')+' y '+shown[shown.length-1]:String(shown[0]);
  }
  function save(bytes,name){
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const link=document.createElement('a');
    try{link.href=url;link.download=name;document.body.appendChild(link);link.click();}
    finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }

  function Preview({report,compact,width}){
    const {def,columns}=report,lines=report.lines;
    // On a phone the name column takes what is left so «TOTAL GASTADO» is never cut (card padding 16, border 1).
    const widths=compact?[56,Math.max(110,Math.floor(width-34-56-118)),118]:[104,280,150],month=compact?108:124;
    const template=widths.map(w=>w+'px').join(' ')+(columns.length?' repeat('+columns.length+', '+month+'px)':'');
    const sticky=i=>i===0?{left:0}:i===1?{left:widths[0]}:undefined;
    const cls=(i,extra)=>'sfp-c'+(i===0?' sfp-s0':i===1?' sfp-s1':'')+(i>=2?' sfp-num':'')+(extra?' '+extra:'');
    const amount=(v,i,extra,bg)=><div role="cell" key={i} className={cls(i,(v===0?'sfp-zero ':'')+(extra||''))} style={bg?{'--bg':bg}:undefined}>{v===0?'–':P.money(v)}</div>;
    const notes=P.notes(report),noun=report.lines.length===1?def.one:def.many,first=columns[0],last=columns[columns.length-1];
    // Owner (2026-12-16): the note about expenses without a BK date opens, like an accordion, the full list of them.
    const [open,setOpen]=useState(false),undatedRows=report.undatedRows,withList=report.undated!==0&&undatedRows.length>0;
    const listId='sfp-undated-'+def.id,showStatus=report.status==='all',nameHead=def.one.charAt(0).toUpperCase()+def.one.slice(1);
    // On a phone the status goes under the name, so the name keeps room to wrap by words.
    const statusColumn=showStatus&&!compact,statusUnder=showStatus&&compact;
    const listCols=(compact?['44px','36px','minmax(0,1fr)','max-content']:['64px','64px','minmax(0,1fr)'].concat(statusColumn?['110px']:[],['130px'])).join(' ');
    const monthName=c=>c.label+'/'+c.year;
    return <div className="sfp-preview">
      <div className="sfp-scroll" role="region" aria-label={def.title} tabIndex={0}>
        <div role="table" className="sfp-grid" style={{gridTemplateColumns:template}}>
          <div role="row" style={{display:'contents'}}>
            {['CLAVE',def.nameHead,'TOTAL GASTADO',...columns.map(P.monthHead)].map((text,i)=><div role="columnheader" key={i} className={cls(i,'sfp-h')} style={sticky(i)}>{text}</div>)}
          </div>
          {lines.map((line,r)=>{const bg=r%2?'#FBF9F7':'#FFFFFF';return <div role="row" key={r} style={{display:'contents'}}>
            <div role="cell" className={cls(0,'sfp-code')} style={{...sticky(0),'--bg':bg}}>{line.code===null?'':String(line.code)}</div>
            <div role="cell" className={cls(1)} style={{...sticky(1),'--bg':bg}}>{line.name}</div>
            {P.hasUndated(line)
              ?<div role="cell" className={cls(2,'sfp-tot sfp-red')} style={{'--bg':bg}} aria-label={P.money(line.total)+', incluye gastos sin fecha de transferencia'}>{P.money(line.total)}</div>
              :amount(line.total,2,'sfp-tot',bg)}
            {line.months.map((v,i)=>amount(v,3+i,'',bg))}
          </div>;})}
          {!report.lines.length&&<div role="row" style={{display:'contents'}}><div role="cell" className="sfp-more">Los gastos de este periodo no tienen {def.nameHead.toLowerCase()} capturada.</div><div role="cell" className="sfp-more-fill"/></div>}
          <div role="row" style={{display:'contents'}}>
            <div role="cell" className={cls(0,'sfp-t')} style={sticky(0)}/>
            <div role="cell" className={cls(1,'sfp-t')} style={sticky(1)}>Total anual</div>
            {amount(report.total,2,'sfp-t')}
            {report.monthTotals.map((v,i)=>amount(v,3+i,'sfp-t'))}
          </div>
        </div>
      </div>
      {notes.length>0&&<ul className="sfp-notes">{notes.map((n,i)=><li key={n}>
        <span className="sfp-note-text">{n}</span>
        {i===0&&withList&&<>
          {' '}<button type="button" className="sfp-toggle" aria-expanded={open} aria-controls={listId} onClick={()=>setOpen(v=>!v)}>
            {open?'Ocultar ▴':undatedRows.length===1?'Ver el gasto ▾':'Ver los '+undatedRows.length+' gastos ▾'}
          </button>
          <div id={listId} role="table" className="sfp-undated" hidden={!open} aria-label={'Gastos sin fecha de transferencia · '+def.title} style={{'--u-cols':listCols}}>
            <div role="row" className="sfp-u-row sfp-u-head">
              <span role="columnheader">Fila</span><span role="columnheader">Clave</span><span role="columnheader">{statusUnder?nameHead+' · Estatus':nameHead}</span>
              {statusColumn&&<span role="columnheader">Estatus</span>}<span role="columnheader" className="sfp-u-num">Importe</span>
            </div>
            {undatedRows.map(u=><div role="row" className="sfp-u-row" key={u.row}>
              <span role="cell">{u.row}</span><span role="cell">{u.code===null?'—':String(u.code)}</span>
              <span role="cell" className="sfp-u-name">{u.name===null?'—':u.name}{statusUnder&&<span className="sfp-u-sub">{u.status?P.statusLabel(u.status):'—'}</span>}</span>
              {statusColumn&&<span role="cell">{u.status?P.statusLabel(u.status):'—'}</span>}
              <span role="cell" className="sfp-u-num">{P.money(u.amount)}</span>
            </div>)}
          </div>
        </>}
      </li>)}</ul>}
      <div className="sfp-foot">
        <span>{lines.length} {noun} · ordenadas por clave</span>
        {columns.length>0&&<span>Desliza para ver {columns.length===1?'el mes':'los '+columns.length+' meses'} ({monthName(first)}{columns.length>1?' a '+monthName(last):''}) <ArrowIcon/></span>}
      </div>
    </div>;
  }

  function ReportCard({def,report,phase,year,status,busy,onDownload,compact,width}){
    const ready=phase==='ready'&&!!report,empty=ready&&report.count===0,downloading=busy===def.id;
    const statusText=P.statusLabel(status),n=ready?report.lines.length:0;
    const summary=!ready?null:empty?statusText+' · Ejercicio '+year:statusText+' · Ejercicio '+year+' · '+n+' '+(n===1?def.one:def.many)+' · '+P.money(report.total);
    return <article className="sfp-card" data-print-report={def.id}>
      <div className="sfp-card-head">
        <div className="sfp-card-id">
          <span className="sfp-badge"><TableIcon/></span>
          <div className="sfp-card-title">
            <h3>{def.title}</h3>
            {phase==='loading'&&<span className="sfp-sk sfp-pulse" style={{width:320,maxWidth:'100%',height:14}}/>}
            {summary&&<p>{summary}</p>}
          </div>
        </div>
        <button type="button" className="sfp-download" disabled={!ready||empty||!!busy} aria-busy={downloading} onClick={onDownload}>
          {downloading?<Spinner/>:<DownloadIcon/>}{downloading?'Generando Excel…':'Descargar Excel'}
        </button>
      </div>
      {phase==='loading'&&<div className="sfp-loading" aria-label="Cargando datos">
        {[['100%',18,'#ECE7E2'],['92%',14,'#F2EEEA'],['86%',14,'#F2EEEA'],['90%',14,'#F2EEEA'],['80%',14,'#F2EEEA'],['100%',18,'#F3E3E8']].map(([w,h,c],i)=><span key={i} className="sfp-sk sfp-pulse" style={{width:w,height:h,background:c}}/>)}
        <span>Cargando datos de la hoja de Finanzas…</span>
      </div>}
      {empty&&<div className="sfp-empty">
        <span className="sfp-empty-icon"><InboxIcon/></span>
        <strong>{status==='all'?'No hay gastos en '+year:'No hay gastos con estatus '+statusText+' en '+year}</strong>
        <span>Cambia el estatus o el año del ejercicio para ver otro periodo.</span>
      </div>}
      {ready&&!empty&&<Preview report={report} compact={compact} width={width}/>}
    </article>;
  }

  function SutifinanzasPrintReports({refreshToken}){
    const [state,setState]=useState({phase:'loading',data:null,error:''});
    const [year,setYear]=useState(null),[status,setStatus]=useState('APROBADO');
    const [busy,setBusy]=useState(null),[downloadError,setDownloadError]=useState('');
    const [width,setWidth]=useState(1000);
    const generation=useRef(0),mounted=useRef(false),running=useRef(false),root=useRef(null);
    const context=window.SutifinanzasRepository.identity();
    const contextRef=useRef(context);contextRef.current=context;
    useLayoutEffect(()=>{const el=root.current;if(!el)return;const measure=()=>setWidth(el.clientWidth||1000);measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[]);
    useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
    async function read(){
      const g=++generation.current,subject=contextRef.current;
      setState({phase:'loading',data:null,error:''});setDownloadError('');
      try{
        const data=await P.load();
        if(!mounted.current||g!==generation.current||subject!==contextRef.current)return;
        const years=P.years(data.rows),now=String(new Date().getFullYear());
        setYear(current=>years.includes(current)?current:years.includes(now)?now:years[0]||null);
        setState({phase:'ready',data,error:''});
      }catch(e){if(mounted.current&&g===generation.current)setState({phase:'error',data:null,error:describe(e)});}
    }
    useEffect(()=>{read();},[refreshToken,context]);
    const years=useMemo(()=>state.data?P.years(state.data.rows):[],[state.data]);
    const missing=useMemo(()=>state.data?P.missingYear(state.data.rows):null,[state.data]);
    const reports=useMemo(()=>state.data&&year?P.REPORTS.map(def=>P.build(state.data.rows,def,year,status)):null,[state.data,year,status]);
    async function download(which){
      if(running.current||!reports)return;
      const chosen=which==='both'?reports:reports.filter(r=>r.def.id===which);
      if(!chosen.some(r=>r.count))return;
      const subject=window.SutifinanzasRepository.identity(),g=generation.current,generatedAt=new Date();
      const consultedAt=state.data.source.consultedAt,name=P.fileName(chosen.map(r=>r.def),year,status);
      if(subject!==contextRef.current)return;
      const valid=()=>mounted.current&&g===generation.current&&subject===contextRef.current&&subject===window.SutifinanzasRepository.identity();
      running.current=true;setBusy(which);setDownloadError('');
      try{
        const ExcelJS=await window.SutifinanzasExport.excel();
        if(!valid())return;
        const bytes=await P.buildWorkbook({ExcelJS,reports:chosen,generatedAt,consultedAt}).xlsx.writeBuffer();
        if(!valid())return;
        save(bytes,name);
      }catch(_){if(valid())setDownloadError('No se pudo generar el archivo Excel. Vuelve a intentarlo.');}
      finally{running.current=false;if(mounted.current)setBusy(null);}
    }
    const compact=width<640,ready=state.phase==='ready',noYears=ready&&!years.length;
    const anyRows=!!reports&&reports.some(r=>r.count);
    return <section ref={root} className={'sfp'+(compact?' sfp-compact':'')+(width<400?' sfp-narrow':'')} aria-labelledby="sfp-title" data-sutifinanzas="print-reports">
      <style>{CSS}</style>
      <div className="sfp-head">
        <div className="sfp-intro">
          <h2 id="sfp-title"><PrinterIcon/>Reportes para imprimir</h2>
          <p>Excel listo para imprimir en hoja carta horizontal. Estos filtros solo cambian los reportes para imprimir.</p>
        </div>
        <div className="sfp-controls">
          <div className="sfp-field">
            <span id="sfp-status-label">Estatus</span>
            <div role="group" aria-labelledby="sfp-status-label" className="sfp-seg">
              {P.STATUSES.map(s=><button type="button" key={s.id} aria-pressed={status===s.id} onClick={()=>setStatus(s.id)}>{s.label}</button>)}
            </div>
          </div>
          <label className="sfp-field">Año del ejercicio
            <select value={year||''} disabled={!years.length} onChange={e=>setYear(e.target.value)}>
              {years.length?years.map(y=><option key={y} value={y}>{y}</option>):<option value="">—</option>}
            </select>
          </label>
          <button type="button" className="sfp-all" disabled={!ready||!anyRows||!!busy} aria-busy={busy==='both'} onClick={()=>download('both')}>
            {busy==='both'?<Spinner/>:<DownloadIcon/>}{busy==='both'?'Generando Excel…':'Descargar ambos en un solo Excel'}
          </button>
        </div>
      </div>
      {state.phase==='error'&&<div role="alert" className="sfp-alert">
        <AlertIcon color="#B42318"/>
        <div className="sfp-alert-text"><strong>No se pudo leer la hoja de Finanzas. Intenta de nuevo.</strong><span>{state.error}</span></div>
        <button type="button" onClick={read}>Reintentar</button>
      </div>}
      {downloadError&&<p role="alert" className="sfp-error-download">{downloadError}</p>}
      {missing&&missing.count>0&&<div className="sfp-warn" role="note">
        <AlertIcon color="#B7791F"/>
        <span>Hay {missing.count} {missing.count===1?'gasto':'gastos'} sin año en la hoja «Gasto por secretaría» por {P.money(missing.amount)}. No {missing.count===1?'entra':'entran'} en ningún reporte. {missing.rows.length===1?'Fila':'Filas'}: {joinRows(missing.rows)}.</span>
      </div>}
      {noYears?<div className="sfp-empty"><span className="sfp-empty-icon"><InboxIcon/></span><strong>No hay gastos de {P.FIRST_YEAR} en adelante en la hoja.</strong><span>Los reportes aparecen en cuanto la columna AÑO tenga gastos de {P.FIRST_YEAR} o posteriores.</span></div>
        :P.REPORTS.map((def,i)=><ReportCard key={def.id} def={def} report={reports&&reports[i]} phase={state.phase} year={year} status={status} busy={busy} onDownload={()=>download(def.id)} compact={compact} width={width}/>)}
    </section>;
  }
  window.SutifinanzasPrintReportsSection=SutifinanzasPrintReports;
})();
