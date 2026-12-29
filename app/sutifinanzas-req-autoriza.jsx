// H-SUTIFINANZAS-REQUISICIONES-001 · Requisiciones: pantallas de quien autoriza (revisar, por autorizar, listas, detalle).
// Rediseño · etapa 3: lo programado de cada requisición, autorizar con motivo cuando pasa de lo programado y si Finanzas ya la revisó.
// Etapa 4: Finanzas usa las mismas piezas en su revisión previa (sin la línea de su propia revisión).
(function(){
  const {useState,useEffect}=React;
  const SFR=window.SutifinanzasReq;
  const {Btn,ChangeBanner,ConceptCard,DOCS,ErrorNote,Field,Head,Ico,Loading,Options,Person,R,ReasonSheet,STATE,Sheet,SignatureChoice,Tag,Viewer,dateText,daysAgo,fileKind,fullDate,line,money,round2,shortDate,useLoad,useSig,waitText,whenText}=SFR;

  const sum=list=>round2(list.reduce((a,c)=>a+Number(c.total||0),0));
  const sumOf=(list,k)=>round2(list.reduce((a,c)=>a+Number(c[k]||0),0));
  const lower=s=>s?s.charAt(0).toLowerCase()+s.slice(1):'';
  const live=r=>r.concepts.filter(c=>c.status==='pending'||c.status==='approved');
  // Lo programado (N1B): lo ya autorizado más lo que se va a autorizar (todo lo pendiente o un solo concepto).
  function planOf(r,only){
    const P=r.planned_total==null?null:Number(r.planned_total);
    const appr=sum(r.concepts.filter(c=>c.status==='approved'));
    const pend=only?Number(only.total):sum(r.concepts.filter(c=>c.status==='pending'));
    const after=round2(appr+pend);
    return {P,appr,pend,after,left:P==null?null:round2(P-appr),over:P==null?0:Math.max(0,round2(after-P))};
  }
  // Quién de Finanzas: si hay una sola persona que revisa, su nombre; si no, «Finanzas».
  const financeName=r=>(r.finance_reviewers||[]).length===1?r.finance_reviewers[0].name:'Finanzas';
  const ago=v=>{const d=daysAgo(v);return d<=0?'Llegó hoy':d===1?'Desde ayer':'Hace '+d+' días';};
  function WaitTag({at,long}){return <Tag tone={daysAgo(at)>=2?'warn':'gray'} icon="clock">{long?waitText(at):ago(at)}</Tag>;}
  // «Ahora»: lo que sigue después de autorizada (comprobar, revisión del comprobante o cerrada).
  const nowText=s=>s==='approved'||s==='to_prove'?'por comprobar':lower((STATE[s]||STATE.approved).label);
  const plural=(n,one,many)=>n===1?'1 '+one:n+' '+many;
  const REASONS=['El evento no se puede mover','Se repondrá con otra partida','Es una urgencia'];

  // Cotización (o el documento que sea): se abre en el visor dentro de la app.
  function QuoteBtn({f,c,link}){const [v,setV]=useState(false);const label=(DOCS.find(x=>x.id===f.doc_type)||{label:'Cotización'}).label;const k=fileKind(f);
    return <>{link?<button className="sfr-link" onClick={()=>setV(true)}>{label}</button>:<Btn kind="sec" icon="doc" onClick={()=>setV(true)}>Ver {lower(label)} ({k==='Foto'?'foto':k})</Btn>}
      {v&&<Viewer file={f} title={label+(c&&c.provider?' · '+c.provider:'')} onClose={()=>setV(false)}/>}</>;}
  function Who({r}){return <div className="sfr-card"><Person p={r.requester} sub={r.requester_secretariat}/>{r.secretariat&&r.secretariat.name!==r.requester_secretariat&&<div className="sfr-mut" style={{marginTop:8}}>Para: {r.secretariat.name}</div>}</div>;}
  function Hero({r,list,s}){return <section className="sfr-hero"><div className="n">{r.name}</div><div className="big">{money(sum(list))}</div><div className="s">{s}{r.is_test&&' · prueba'}</div>
    <div className="sfr-hero-t"><div><b>Subtotal</b><span>{money(sumOf(list,'subtotal'))}</span></div><div><b>IVA</b><span>{money(sumOf(list,'vat'))}</span></div></div><SFR.FinalValue v={r.final_value}/></section>;}
  function Planned({p}){
    if(p.P==null)return <section><div className="sfr-sec"><h2>Lo programado</h2></div><div className="sfr-card sfr-mut2">Esta requisición no tiene monto programado.</div></section>;
    const over=p.over>0;
    return <section><div className="sfr-sec"><h2>Lo programado</h2>{over?<Tag tone="red" icon="info">No alcanza</Tag>:<Tag tone="ok" icon="check">Sí alcanza</Tag>}</div><div className="sfr-card">
      <div className="sfr-kvr"><span>Programado</span><span className="m">{money(p.P)}</span></div>
      {p.appr>0&&<div className="sfr-kvr"><span>Ya autorizado</span><span className="m">{money(p.appr)}</span></div>}
      <div className="sfr-kvr"><span>{p.appr>0?'Por autorizar':'Esta requisición'}</span><span className="m">{money(p.pend)}</span></div>
      {over?<div className="sfr-kvr tot red"><span>Pasa por</span><span className="m">{money(p.over)}</span></div>:<div className="sfr-kvr tot"><span>Quedarían</span><span className="m">{money(round2(p.P-p.after))}</span></div>}</div></section>;}
  // Guía visual (24A): lo que se puede saber con los datos; «El total coincide con las cotizaciones» no se puede comprobar y no se muestra.
  function Checklist({r,self}){
    const cs=r.concepts.filter(c=>(c.status==='pending'||c.status==='approved')&&!c.added_after_approval);const withDoc=cs.filter(c=>c.quotes.length).length;
    const items=[];
    if(cs.length)items.push([withDoc===cs.length,cs.length===1?(withDoc?'Cotización en el concepto':'El concepto va sin cotización'):withDoc===cs.length?'Cotización en los '+cs.length+' conceptos':'Cotización en '+withDoc+' de '+cs.length+' conceptos']);
    items.push([!!(r.budget_item&&r.needed_on&&r.locality),'Partida, fecha y localidad'],[!!r.justification,r.beneficiaries!=null?'Justificación y personas beneficiadas':'Justificación']);
    const fr=r.finance_review;const all=items.every(x=>x[0])&&(self||!!fr);
    return <section><div className="sfr-sec"><h2>Datos de la requisición</h2>{all&&<Tag tone="ok" icon="check">Completos</Tag>}</div><div className="sfr-card" style={{padding:'4px 16px'}}>
      {items.map(([ok,t])=><div key={t} className={'sfr-chk '+(ok?'ok':'warn')}><Ico name={ok?'check':'info'} size={20}/>{t}</div>)}
      {fr?<div className="sfr-chk ok"><Ico name="check" size={20}/>Revisada por {fr.by&&fr.by.name}</div>:!self&&<div className="sfr-chk warn"><Ico name="clock" size={20}/>{financeName(r)} aún no la revisa</div>}</div></section>;}
  function Purpose({r}){return <section><div className="sfr-sec"><h2>Para qué es</h2></div><div className="sfr-card"><p style={{fontSize:16,fontWeight:600}}>{r.justification}</p>
    <div className="sfr-kv2" style={{borderTop:'1px solid #E6EAF1',marginTop:12,paddingTop:12}}><div><b>Para el día</b><span>{fullDate(r.needed_on)}</span></div>{r.beneficiaries!=null&&<div><b>Personas beneficiadas</b><span>{r.beneficiaries}</span></div>}<div><b>Partida</b><span>{r.budget_item&&r.budget_item.name}</span></div><div><b>Localidad</b><span>{r.locality}</span></div></div></div></section>;}
  function Concepts({r,children}){const list=r.concepts.filter(c=>c.status!=='removed');
    return <section><div className="sfr-sec"><h2>{plural(list.length,'concepto','conceptos')}</h2></div><div className="sfr-list">{list.map(c=><ConceptCard key={c.id} c={c}>{c.quotes.map(f=><QuoteBtn key={f.id} f={f} c={c}/>)}{!c.quotes.length&&!c.no_quote&&!c.added_after_approval&&<div className="sfr-mut">Sin cotización</div>}{children(c)}</ConceptCard>)}</div></section>;}

  // ── Autorizar (11 · 12 · 18 · 19 · 67 · 69): firma; si pasa de lo programado, también el motivo ──
  function AuthorizeSheet({nav,r,c,act,onClose,onReject}){
    const m=nav.home&&nav.home.member;const sig=useSig(m);const p=planOf(r,c);const over=p.over>0;const who=(r.requester&&r.requester.name)||'Quien pidió';const fin=financeName(r);
    const [pick,setPick]=useState(''),[t,setT]=useState(''),[note,setNote]=useState(''),[showNote,setShowNote]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState(null);
    const reason=t.trim()||pick;const others=c?r.concepts.filter(x=>x.status==='pending'&&x.id!==c.id).length:0;
    const go=async()=>{setBusy(true);setErr(null);try{const pay={...sig.payload(),...(note.trim()?{note:note.trim()}:{}),...(over?{reason}:{})};
      if(c)await act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'approve',...pay},'Autorizaste «'+c.description+'».');
      else await act('DECIDE_REQUISITION',{id:r.id,decision:'approve',...pay},'Autorizaste la requisición.');
      onClose();}catch(e){setErr(e);}finally{setBusy(false);}};
    return <Sheet title={over?'¿Autorizar aunque pase de lo programado?':c?'¿Autorizar este concepto?':'¿Autorizar esta requisición?'} onClose={onClose}>
      <div className="sfr-box"><div className="sfr-row"><span className="t">{c?c.description:r.name}</span><span className="m" style={{fontSize:22,fontWeight:900}}>{money(c?c.total:p.pend)}</span></div>
        {c?<><div className="sfr-mut2">{r.name} · {r.folio}</div><div className="sfr-mut2">{who}</div><div className="sfr-mut2">{line(c)}{c.provider?' · '+c.provider:''}</div></>:<div className="sfr-mut2">{r.folio}</div>}
        {p.P!=null&&(over?<>{c&&<div className="l">Quedan {money(Math.max(0,p.left))} de lo programado</div>}<div className="l red"><Ico name="info" size={16}/>Pasa de lo programado por {money(p.over)}</div></>:<div className="l ok"><Ico name="check" size={16}/>Dentro de lo programado</div>)}</div>
      {over&&<><Field label={c?'¿Por qué lo autorizas?':'¿Por qué la autorizas?'}><Options items={REASONS} value={t.trim()?null:pick} onChange={x=>{setPick(x);setT('');}} label="Motivos de ejemplo"/></Field>
        <Field label="O escribe el motivo" id="sf-why"><textarea id="sf-why" className="sfr-input" maxLength={1000} value={t} onChange={e=>setT(e.target.value)}/></Field></>}
      <SignatureChoice member={m} {...sig}/>
      {showNote?<Field label={'Comentario para '+who} id="sf-an"><textarea id="sf-an" className="sfr-input" maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></Field>:<button className="sfr-link" style={{alignSelf:'flex-start'}} onClick={()=>setShowNote(true)}><Ico name="plus" size={16}/>Agregar un comentario (opcional)</button>}
      <p className="sfr-mut2">{over?'El motivo queda en el historial. '+fin+' lo verá en el seguimiento.':c?who+' recibe un aviso y '+fin+' le da seguimiento.'+(others?' Los demás conceptos siguen esperando tu decisión.':''):who+' recibe un aviso y '+fin+' empieza el seguimiento.'}</p>
      {over&&!reason&&<p className="sfr-mut" style={{textAlign:'center'}}>Elige o escribe el motivo para continuar.</p>}<ErrorNote error={err}/>
      <div className="sfr-btns"><Btn kind="gray" onClick={onClose}>Cancelar</Btn><Btn busy={busy} disabled={!sig.ready||(over&&!reason)} onClick={go}>Autorizar y firmar</Btn></div>
      {onReject&&<button className="sfr-link gray" style={{alignSelf:'center'}} onClick={onReject}>No autorizar este concepto</button>}</Sheet>;}
  // Hojas de motivo: no autorizar un concepto, comentar, pedir información y rechazar (13 · 14 · 20 · 71).
  function sheetsFor({r,act,setSheet}){const who=(r.requester&&r.requester.name)||'Quien pidió';const close=()=>setSheet(null);
    return {
      rejectConcept:c=>setSheet(<ReasonSheet title={'¿No autorizar «'+c.description+'»?'} sub={r.name+' · '+money(c.total)} ask="¿Por qué no lo autorizas?" examples={['Falta la cotización','El precio es muy alto','No es necesario ahora']} info={who+' recibirá el motivo. Los demás conceptos de su requisición siguen igual.'} cta="No autorizar" danger onClose={close} onSend={t=>act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'reject',note:t},'Listo: no autorizaste «'+c.description+'».')}/>),
      comment:c=>setSheet(<ReasonSheet title={'Comentario sobre «'+c.description+'»'} sub={r.name+' · '+money(c.total)} ask={'¿Qué le quieres decir a '+who+'?'} examples={['Busca otra cotización','¿Puedes bajar la cantidad?','El precio se ve alto','Cuida lo programado']} info={who+' lo verá en este concepto y en la conversación de su requisición. El concepto sigue esperando tu decisión.'} cta="Enviar comentario" onClose={close} onSend={t=>act('COMMENT_CONCEPT',{concept_id:c.id,text:t,client_id:R().uuid()},'Comentario enviado.')}/>),
      info:()=>setSheet(<ReasonSheet title="Pedir información" sub={r.name+' · '+(r.folio||'')} ask="¿Qué necesitas saber?" examples={['¿Me mandas otra cotización?','Falta la cotización','¿Para cuántas personas es?']} info={who+' recibirá tu pregunta y la verá en la conversación.'} cta="Enviar pregunta" onClose={close} onSend={t=>act('DECIDE_REQUISITION',{id:r.id,decision:'info',text:t},'Le preguntaste a '+SFR.first(who)+'.')}/>),
      reject:()=>setSheet(<ReasonSheet title="Rechazar requisición" sub={r.name+' · '+money(sum(live(r)))} ask="¿Por qué la rechazas?" examples={[planOf(r).over>0?'Pasa de lo programado':'No hay presupuesto en esta partida','El gasto no corresponde al sindicato','El monto es muy alto']} info={who+' recibirá el motivo. Puede hacer otra requisición.'} cta="Rechazar" danger onClose={close} onSend={t=>act('DECIDE_REQUISITION',{id:r.id,decision:'reject',note:t},'Rechazaste la requisición.')}/>)};}

  // ── Revisar requisición (15 · 66 · 17) ──
  function Decide({nav,r,act,setSheet,route}){
    const pend=r.concepts.filter(c=>c.status==='pending');const p=planOf(r);const over=p.over>0;const sh=sheetsFor({r,act,setSheet});
    const approve=c=>setSheet(<AuthorizeSheet nav={nav} r={r} c={c} act={act} onClose={()=>setSheet(null)} onReject={c?()=>sh.rejectConcept(c):null}/>);
    const pos=route.queue?route.queue.indexOf(r.id):-1;const next=pos>=0&&pos<route.queue.length-1?route.queue[pos+1]:null;
    return <><Head title="Revisar requisición" sub={pos>=0?(pos+1)+' de '+route.queue.length:null} onBack={nav.back} right={<button className="sfr-icon wine" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <Who r={r}/><Hero r={r} list={live(r)} s={[r.folio,r.submitted_at&&lower(waitText(r.submitted_at))].filter(Boolean).join(' · ')}/>
      {over&&<div className="sfr-alert"><b><Ico name="info" size={18}/>Pasa de lo programado</b>Pasa por {money(p.over)} de lo programado. Puedes autorizarla si escribes el motivo.</div>}
      {r.info_open&&<div className="sfr-note warn">Esperas su respuesta: «{r.last_question&&r.last_question.body}»</div>}
      <Planned p={p}/><Checklist r={r}/>
      <Concepts r={r}>{c=><>{c.status==='pending'&&<div className="sfr-acts"><button className="sfr-link" onClick={()=>approve(c)}>Autorizar</button><button className="sfr-link gray" onClick={()=>sh.comment(c)}>Comentar</button><button className="sfr-link gray" onClick={()=>sh.rejectConcept(c)}>No autorizar</button></div>}<ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></>}</Concepts>
      <Purpose r={r}/>
      {!pend.length&&<div className="sfr-note ok">Ya decidiste todos los conceptos.{next&&<div><button className="sfr-link" onClick={()=>nav.replace({...route,id:next})}>Siguiente requisición<Ico name="chevR" size={16}/></button></div>}</div>}</main>
      {pend.length>0&&<div className="sfr-foot"><Btn icon="check" onClick={()=>approve(null)}>{over?'Autorizar con motivo':'Autorizar'}</Btn><div className="sfr-btns"><Btn kind="sec" disabled={r.info_open} onClick={sh.info}>Pedir información</Btn><Btn kind="gray" onClick={sh.reject}>Rechazar</Btn></div></div>}</>;
  }

  // ── Detalle de una requisición de otra persona (22): estado, conceptos y para qué es ──
  function View({nav,r,act,setSheet}){
    const appr=r.concepts.filter(c=>c.status==='approved');const done=appr.length>0;const by=(appr.find(c=>c.decided_by)||{}).decided_by;
    const rej=r.concepts.find(c=>c.status==='rejected'&&c.decided_by);const st=STATE[r.state]||STATE.review;
    const row=(icon,label,onClick)=><button className="sfr-rowlink" onClick={onClick}><Ico name={icon} size={20}/><span style={{flex:1,minWidth:0}}>{label}</span><Ico name="chevR" size={17}/></button>;
    return <><Head title="Detalle" sub={r.folio||'Aún sin folio'} onBack={nav.back} right={r.can.message&&<button className="sfr-icon wine" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <Who r={r}/><Hero r={r} list={done?appr:r.state==='rejected'?r.concepts.filter(c=>c.status!=='removed'):live(r)} s={r.submitted_at?'Enviada el '+shortDate(r.submitted_at):'Aún sin enviar'}/>
      {r.status==='deleted'?<div className="sfr-note err">Esta requisición está borrada.</div>
       :done?<div className="sfr-note ok"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="check" size={18}/>Autorizada{r.decided_at?' el '+shortDate(r.decided_at):''}{by?' por '+by.name:''}</div><div style={{color:'#14213D',fontWeight:600}}>Ahora: {nowText(r.state)}.</div></div>
       :r.state==='rejected'?<div className="sfr-note err"><div style={{fontWeight:900}}>Rechazada{r.decided_at?' el '+shortDate(r.decided_at):''}{rej&&rej.decided_by?' por '+rej.decided_by.name:''}</div>{rej&&rej.decision_note&&<div style={{color:'#14213D',fontWeight:600}}>Motivo: «{rej.decision_note}»</div>}</div>
       :<div className="sfr-note warn"><div style={{fontWeight:900}}>{st.label}</div>{r.submitted_at&&<div style={{fontWeight:600}}>{waitText(r.submitted_at)}.</div>}</div>}
      <Concepts r={r}>{c=><ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/>}</Concepts>
      <Purpose r={r}/>
      <div className="sfr-card sfr-rows">{row('clock','Historial de cambios',()=>nav.go({name:'history',id:r.id}))}</div></main></>;
  }

  // ── Por autorizar (09 · 10 · 68 · 24 · 46) ──
  function Authorize({nav}){
    const [tab,setTab]=useState('req'),[flt,setFlt]=useState('all'),[sheet,setSheet]=useState(null);
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope:'pending'});const oldest=[...l].sort((a,b)=>String(a.submitted_at).localeCompare(String(b.submitted_at)));const det=await Promise.all(oldest.slice(0,25).map(x=>R().command('GET',{id:x.id}).catch(()=>null)));return {reqs:oldest,det:det.filter(Boolean)};},[]);
    const data=list.data;const none=!!data&&!data.reqs.length;
    const done=useLoad(async()=>{if(!none)return [];const [a,b]=await Promise.all([R().command('LIST',{scope:'approved'}),R().command('LIST',{scope:'rejected'})]);return [...a,...b].filter(x=>x.decided_at&&daysAgo(x.decided_at)===0);},[none]);
    const reqs=data?data.reqs:[];const queue=reqs.map(x=>x.id);const byId={};(data?data.det:[]).forEach(r=>{byId[r.id]=r;});
    const concepts=data?data.det.flatMap(r=>r.concepts.filter(c=>c.status==='pending').map(c=>({c,r}))):[];
    const shown=concepts.filter(({c})=>flt==='all'||(flt==='with'?c.quotes.length>0:!c.quotes.length));
    const groups=[];shown.forEach(x=>{let g=groups.find(y=>y.r.id===x.r.id);if(!g){g={r:x.r,items:[]};groups.push(g);}g.items.push(x.c);});
    const act=async(action,payload,ok)=>{await R().command(action,payload);nav.toast(ok);nav.refreshHome();await list.reload();};
    const me=nav.home&&nav.home.member&&nav.home.member.id;const close=()=>setSheet(null);
    const approve=(c,r)=>setSheet(<AuthorizeSheet nav={nav} r={r} c={c} act={act} onClose={close} onReject={()=>sheetsFor({r,act,setSheet}).rejectConcept(c)}/>);
    const totalOf=x=>byId[x.id]?sum(live(byId[x.id])):Number(x.total);
    const Chip=window.ChipBar;const empty=data&&(tab==='req'?!reqs.length:!concepts.length);
    return <><Head title="Por autorizar" onBack={nav.back}/><div className="sfr-tabs" role="tablist">{[['req','Por requisición'],['con','Por concepto']].map(([id,l])=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{l}</button>)}</div><main className="sfr-main">
      <ErrorNote error={list.error} retry={list.reload}/>{!data?<Loading/>:empty?<><div className="sfr-done" role="status"><div className="c"><Ico name="check" size={30}/></div><b>{tab==='req'?'Ya no tienes nada por autorizar':'Ya no tienes conceptos por autorizar'}</b><p>Te avisaremos cuando llegue otra requisición.</p></div>
        {(done.data||[]).length>0&&<section><div className="sfr-sec"><h2>Decididas hoy</h2></div><div className="sfr-card" style={{padding:'4px 16px'}}>{done.data.map(x=>{const no=x.state==='rejected';return <button key={x.id} className="sfr-dec" onClick={()=>nav.go({name:'detail',id:x.id,mode:'view'})}><span style={{minWidth:0}}><span style={{display:'block',fontSize:16,fontWeight:800}}>{x.name}</span><span className="sfr-mut2" style={{display:'block'}}>{x.requester.name}</span><span style={{display:'block',fontSize:14,fontWeight:800,color:no?'#B71C1C':'#1F6B3A'}}>{no?'Rechazada':'Autorizada'}</span></span><span style={{flex:'0 0 auto',fontSize:17,fontWeight:800}}>{money(no?x.total:x.approved_total)}</span></button>;})}</div></section>}</>
      :tab==='req'?<><div className="sfr-tot"><div><b>{plural(reqs.length,'requisición','requisiciones')}</b><p className="sfr-mut">Revisa lo programado y que los datos estén bien.</p></div><span className="m">{money(round2(reqs.reduce((a,x)=>a+totalOf(x),0)))}</span></div>
        <div className="sfr-list">{reqs.map(x=>{const r=byId[x.id];const p=r?planOf(r):null;const miss=(x.counts&&x.counts.missing_quote)||0;const noq=(x.counts&&x.counts.no_quote)||0;
          return <button key={x.id} className="sfr-hc" onClick={()=>nav.go({name:'detail',id:x.id,mode:'decide',queue})}><span className="sfr-hc-h"><span className="sfr-row"><span className="t">{x.name}</span><span className="m">{money(totalOf(x))}</span></span><span className="sfr-hc-meta">{x.requester.name} · {x.secretariat.name}</span>
            <span className="sfr-hc-tags"><WaitTag at={x.submitted_at} long/>{p&&p.P!=null&&(p.over>0?<Tag tone="red" icon="info">Pasa de lo programado</Tag>:<Tag tone="ok" icon="check">Dentro de lo programado</Tag>)}{x.state==='info'&&<Tag tone="wine" icon="message">Requiere información</Tag>}{miss>0&&<Tag tone="red" icon="info">{miss===1?'Falta 1 cotización':'Faltan '+miss+' cotizaciones'}</Tag>}{noq>0&&<Tag tone="warn" icon="info">Sin cotización</Tag>}</span></span>
            <span className="sfr-hc-r"><span style={{flex:1,minWidth:0}}><b>Revisar</b><span className="x">{x.folio}</span></span><Ico name="chevR" size={18}/></span></button>;})}</div></>
      :<><div className="sfr-tot"><div><b>{plural(concepts.length,'concepto','conceptos')}</b><p className="sfr-mut">Revisa y autoriza uno por uno.</p></div><span className="m">{money(sum(concepts.map(x=>x.c)))}</span></div>
        <Chip items={[{id:'all',label:'Todos '+concepts.length},{id:'with',label:'Con cotización '+concepts.filter(x=>x.c.quotes.length).length},{id:'without',label:'Sin cotización '+concepts.filter(x=>!x.c.quotes.length).length}]} value={flt} onChange={setFlt} style={{flex:'0 0 auto'}}/>
        <div className="sfr-list">{groups.map(({r,items})=>{const p=planOf(r);const ap=r.concepts.filter(c=>c.status==='approved').length;const all=live(r).length;
          return <div key={r.id} className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{r.name}</span><span className="m">{money(sum(live(r)))}</span></div><div className="sfr-mut2">{r.requester.name} · {r.folio}</div>
            <div className="sfr-mut2">{ap>0&&p.P!=null?(p.left>=0?'Quedan '+money(p.left)+' de lo programado':'Ya pasa de lo programado por '+money(-p.left)):'Para: '+r.secretariat.name+', '+dateText(r.needed_on)}</div>
            <div className="sfr-cc-tags">{ap>0?<Tag tone="ok" icon="check">{ap} de {all} autorizados</Tag>:<WaitTag at={r.submitted_at}/>}</div></div>
            <div>{items.map(c=>{const o=planOf(r,c).over;const last=c.comments[c.comments.length-1];
              return <div key={c.id} className="sfr-cg-r"><div className="sfr-cg-t"><div style={{minWidth:0}}><div style={{fontSize:17,fontWeight:800,lineHeight:1.3}}>{c.description}</div>{c.provider&&<div className="sfr-mut2">{c.provider}</div>}<div className="sfr-mut">{line(c)}</div></div><div><span style={{fontSize:17,fontWeight:800}}>{money(c.total)}</span><button className="sfr-mini" onClick={()=>approve(c,r)}>Autorizar</button></div></div>
                {o>0&&<div className="sfr-alert" style={{padding:'10px 12px'}}><b style={{margin:0,fontSize:15}}><Ico name="info" size={16}/>Pasa de lo programado por {money(o)}. Pide motivo.</b></div>}
                {last&&<div className="sfr-box" style={{padding:'10px 12px',fontSize:15,fontWeight:600}}><span><b>{last.author&&last.author.id===me?'Tu comentario':'Comentario de '+(last.author&&last.author.name)}:</b> «{last.body}»</span></div>}
                <div className="sfr-acts">{c.quotes.length?<QuoteBtn f={c.quotes[0]} c={c} link/>:<span className="warn">Sin cotización</span>}<button className="sfr-link gray" onClick={()=>sheetsFor({r,act,setSheet}).comment(c)}>Comentar</button><button className="sfr-link gray" onClick={()=>sheetsFor({r,act,setSheet}).rejectConcept(c)}>No autorizar</button></div></div>;})}</div></div>;})}</div></>}
    </main>{tab==='req'&&reqs.length>0&&<div className="sfr-foot"><Btn onClick={()=>nav.go({name:'detail',id:reqs[0].id,mode:'decide',queue})}>Empezar por la más antigua</Btn></div>}{sheet}</>;
  }
  function QuoteLink({f}){return <QuoteBtn f={f} link/>;}

  // ── Listas: autorizadas · rechazadas · pendientes (solo ver) (21 · 23 · 35) ──
  function List({nav,route}){
    const [scope,setScope]=useState(route.scope),[q,setQ]=useState(''),[term,setTerm]=useState('');
    useEffect(()=>{const t=setTimeout(()=>setTerm(q.trim()),300);return()=>clearTimeout(t);},[q]);
    // Rechazadas: el motivo está en el detalle de cada una.
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope,q:term||undefined});const why={};
      if(scope==='rejected'){const det=await Promise.all(l.slice(0,25).map(x=>R().command('GET',{id:x.id}).catch(()=>null)));det.forEach(r=>{const c=r&&r.concepts.find(c=>c.status==='rejected'&&c.decision_note);if(c)why[r.id]=c.decision_note;});}
      return {l,why};},[scope,term]);
    const counts=(nav.home&&nav.home.counts)||{};const items=list.data?list.data.l:[];const why=list.data?list.data.why:{};
    const title=scope==='pending'?'Requisiciones pendientes':scope==='rejected'?'Requisiciones rechazadas':'Requisiciones autorizadas';
    return <><Head title={title} onBack={nav.back}/><main className="sfr-main">
      {scope!=='pending'&&<div className="sfr-seg" style={{gridTemplateColumns:'1fr 1fr',margin:0}}>{[['approved','Autorizadas',counts.approved],['rejected','Rechazadas',counts.rejected]].map(([id,l,n])=><button key={id} aria-pressed={scope===id} onClick={()=>setScope(id)}><b>{n||0}</b><span>{l}</span></button>)}</div>}
      <div className="sfr-search"><span className="ic" aria-hidden="true"><Ico name="search" size={20}/></span><input className="sfr-input" enterKeyHint="search" maxLength={80} placeholder="Nombre, folio o quién pidió" aria-label="Buscar por nombre, folio o quién pidió" value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button type="button" className="x" aria-label="Borrar búsqueda" onClick={()=>setQ('')}><Ico name="close" size={20}/></button>}</div>
      <ErrorNote error={list.error} retry={list.reload}/>{list.loading&&!list.data?<Loading/>:!items.length?<div className="sfr-card sfr-mut2" style={{textAlign:'center'}}>{term?'No encontramos requisiciones con «'+term+'».':'No hay requisiciones aquí.'}</div>:<>
      {scope==='approved'?<div className="sfr-tot"><div><b>Total autorizado</b><p className="sfr-mut">La más reciente va primero.</p></div><span className="m">{money(items.reduce((a,x)=>a+Number(x.approved_total),0))}</span></div>
       :scope==='pending'?<div className="sfr-tot"><div><b>{plural(items.length,'requisición espera','requisiciones esperan')} autorización</b><p className="sfr-mut">La más antigua va primero.</p></div><span className="m">{money(items.reduce((a,x)=>a+Number(x.total),0))}</span></div>
       :<p className="sfr-mut" style={{margin:'0 4px'}}>La más reciente va primero.</p>}
      <div className="sfr-list">{(scope==='pending'?[...items].reverse():items).map(x=><button key={x.id} className="sfr-hc" onClick={()=>nav.go({name:'detail',id:x.id,mode:'view'})}><span className="sfr-hc-h"><span className="sfr-row"><span className="t">{x.name}</span><span className="m">{money(scope==='approved'?x.approved_total:x.total)}</span></span>
          <span className="sfr-hc-meta">{x.requester.name} · {x.secretariat.name}</span><span className="sfr-hc-meta">{x.folio}{x.decided_at&&scope!=='pending'?' · '+whenText(scope==='rejected'?'Rechazada':'Autorizada',x.decided_at):''}</span><SFR.FinalLine v={x.final_value}/>
          {scope==='pending'&&<span className="sfr-hc-tags"><WaitTag at={x.submitted_at} long/>{(x.counts.missing_quote||0)>0&&<Tag tone="red" icon="info">{x.counts.missing_quote===1?'Falta 1 cotización':'Faltan '+x.counts.missing_quote+' cotizaciones'}</Tag>}</span>}</span>
        {scope==='rejected'?<span className="sfr-hc-r" style={{flexDirection:'column',alignItems:'flex-start',gap:4,padding:'10px 14px'}}><Tag tone="red" icon="ban">Rechazada</Tag>{why[x.id]&&<span style={{fontSize:15,fontWeight:600}}><b style={{display:'inline'}}>Motivo</b> «{why[x.id]}»</span>}</span>
         :<span className="sfr-hc-r"><span style={{flex:1,minWidth:0}}><b>{scope==='approved'?'Ahora: '+nowText(x.state):'Ver'}</b></span><Ico name="chevR" size={18}/></span>}</button>)}</div></>}</main></>;
  }

  Object.assign(SFR,{Decide,View,Authorize,QuoteLink,List,planOf,Who,Hero,Checklist,Purpose,Concepts,WaitTag,liveConcepts:live,sumTotal:sum});
  Object.assign(SFR.screens,{authorize:Authorize,list:List});
})();
