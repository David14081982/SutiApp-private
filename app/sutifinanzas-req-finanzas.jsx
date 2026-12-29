// H-SUTIFINANZAS-REQUISICIONES-001 · Requisiciones: pantallas de Finanzas (seguimiento, clasificar, avisos, comprobaciones).
// Rediseño · etapa 4: revisión previa sin autorizar (marcar revisada o pedir corrección) y fecha límite para comprobar.
// Rediseño · etapa 5: seguimiento con el estilo nuevo, revisar comprobante, reembolsos y devoluciones, y terminar seguimiento.
// Ajustes del 2026-12-28: la devolución pendiente impide terminar, «No aplica», corregir y borrar lo registrado.
// Ajustes del 2026-12-29: los «Reintegros» se llaman «Devoluciones» y se muestra el valor final.
(function(){
  const {useState,useEffect,useRef,useCallback,useMemo}=React;
  const SFR=window.SutifinanzasReq;
  const {Btn,ChangeBanner,DueTag,Empty,ErrorNote,Field,FileChip,FinalLine,FinalValue,Head,Ico,Loading,Missing,MoneyInput,Options,Person,QuoteButtons,R,ReasonSheet,Sheet,Suggest,Tag,Uploader,dateText,dueOf,first,fullDate,line,money,plural,round2,shortDate,timeText,today,useDetail,useLoad,waitText,whenText}=SFR;
  // Piezas de la revisión de quien autoriza (se leen al pintar: viven en sutifinanzas-req-autoriza.jsx).
  const Who=p=>React.createElement(SFR.Who,p),Hero=p=>React.createElement(SFR.Hero,p),Checklist=p=>React.createElement(SFR.Checklist,p),
    Purpose=p=>React.createElement(SFR.Purpose,p),Concepts=p=>React.createElement(SFR.Concepts,p),WaitTag=p=>React.createElement(SFR.WaitTag,p);
  const bossOf=r=>(r.readers||[]).find(p=>!r.requester||p.id!==r.requester.id);
  const quoteTag=x=>{const n=(x.counts&&x.counts.missing_quote)||0,k=(x.counts&&x.counts.no_quote)||0;return <>{n>0&&<Tag tone="red" icon="info">{n===1?'Falta 1 cotización':'Faltan '+n+' cotizaciones'}</Tag>}{k>0&&<Tag tone="warn" icon="info">Sin cotización</Tag>}</>;};

  // ── Revisión previa (35 · 65): Finanzas revisa antes de que se autorice; no autoriza (respuestas 4 y 6A) ──
  function ToReview({nav}){
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope:'pending'});return [...l].sort((a,b)=>String(a.submitted_at||'').localeCompare(String(b.submitted_at||'')));},[]);
    const items=list.data||[];const todo=items.filter(x=>!x.finance_reviewed),done=items.filter(x=>x.finance_reviewed);
    const card=x=><button key={x.id} className="sfr-hc" onClick={()=>nav.go({name:'detail',id:x.id})}><span className="sfr-hc-h"><span className="sfr-row"><span className="t">{x.name}</span><span className="m">{money(x.total)}</span></span>
        <span className="sfr-hc-meta">{x.requester.name} · {x.secretariat.name}</span><span className="sfr-hc-meta">{x.folio}</span>
        <span className="sfr-hc-tags">{x.finance_reviewed?<Tag tone="ok" icon="check">Revisada</Tag>:<WaitTag at={x.submitted_at} long/>}{x.state==='info'&&<Tag tone="wine" icon="message">{x.correction_open?'Pediste corrección':'Requiere información'}</Tag>}{quoteTag(x)}</span></span>
      <span className="sfr-hc-r"><span style={{flex:1,minWidth:0}}><b>{x.finance_reviewed?'Ver':'Revisar'}</b></span><Ico name="chevR" size={18}/></span></button>;
    return <><Head title="Requisiciones por revisar" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>
      {!list.data?<Loading/>:!items.length?<Empty icon="checkCircle" title="No hay requisiciones por revisar" text="Cuando alguien envíe una, aparecerá aquí."/>:<>
        <div className="sfr-tot"><div><b>{plural(todo.length,'requisición','requisiciones')}</b><p className="sfr-mut">Cuando se autoriza una, pasa a tu seguimiento, la hayas revisado o no.</p></div><span className="m">{money(round2(todo.reduce((a,x)=>a+Number(x.total||0),0)))}</span></div>
        {todo.length?<div className="sfr-list">{todo.map(card)}</div>:<div className="sfr-card sfr-mut2" style={{textAlign:'center'}}>Ya revisaste todas.</div>}
        {done.length>0&&<section><div className="sfr-sec"><h2>Ya revisadas</h2><span className="c">Esperan la autorización</span></div><div className="sfr-list">{done.map(card)}</div></section>}</>}</main></>;
  }
  function Prereview({nav,r,act,setSheet}){
    const who=(r.requester&&r.requester.name)||'quien pidió';const name=first(who);const me=nav.home&&nav.home.member;const fr=r.finance_review;
    const boss=bossOf(r);const bossName=boss?first(boss.name):'Quien autoriza';const q=r.info_open&&r.last_question;
    const [busy,setBusy]=useState(false);
    const mark=async()=>{setBusy(true);try{await act('FINANCE_REVIEW',{id:r.id},'Marcaste «'+r.name+'» como revisada.');nav.back();}catch(e){nav.toast(R().message(e));setBusy(false);}};
    const fix=()=>{const client=R().uuid();setSheet(<ReasonSheet title={'Pedir corrección a '+name} sub={r.name+' · '+(r.folio||'')} ask={'¿Qué debe corregir '+name+'?'} examples={['Falta la cotización de un concepto','El total no coincide con la cotización','Revisa la partida o la localidad']}
      info={name+' verá tu mensaje y la requisición pasa a «Requiere información». '+bossName+' la puede autorizar de todos modos.'} cta="Enviar" onClose={()=>setSheet(null)}
      onSend={t=>act('FINANCE_CORRECTION',{id:r.id,text:t,client_id:client},'Le pediste a '+name+' que la corrija.')}/>);};
    const asked=q&&(q.author&&me&&q.author.id===me.id?(q.correction?'Le pediste corregir':'Le preguntaste'):((q.author&&q.author.name)||'')+(q.correction?' pidió corregir':' preguntó'));
    return <><Head title="Revisar requisición" sub={r.folio} onBack={nav.back} right={r.can.message&&<button className="sfr-icon wine" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <Who r={r}/><Hero r={r} list={SFR.liveConcepts(r)} s={r.submitted_at?waitText(r.submitted_at):''}/>
      {fr&&<div className="sfr-note ok"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="check" size={18}/>{fr.by&&me&&fr.by.id===me.id?'La revisaste':'La revisó '+(fr.by&&fr.by.name)} el {shortDate(fr.at)}</div><div style={{color:'#14213D',fontWeight:600}}>Espera que {bossName} la autorice.</div></div>}
      {q&&<div className="sfr-note warn"><div style={{fontWeight:900}}>Requiere información</div><div style={{fontWeight:600}}>{asked}: «{q.body}»</div></div>}
      {r.concepts.some(c=>c.status==='approved')&&<div className="sfr-note info">Ya hay conceptos autorizados.<div><button className="sfr-link" onClick={()=>nav.replace({name:'detail',id:r.id,mode:'follow'})}>Ir al seguimiento<Ico name="chevR" size={16}/></button></div></div>}
      <Checklist r={r} self/>
      <Concepts r={r}>{c=><ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/>}</Concepts>
      <Purpose r={r}/>
      <div className="sfr-card sfr-rows"><button className="sfr-rowlink" onClick={()=>nav.go({name:'history',id:r.id})}><Ico name="clock" size={20}/><span style={{flex:1,minWidth:0}}>Historial de cambios</span><Ico name="chevR" size={17}/></button></div></main>
      {r.can.finance_review&&<div className="sfr-foot"><p className="sfr-mut" style={{textAlign:'center',margin:0}}>{bossName} autoriza. Al hacerlo, pasa a tu seguimiento.</p>{!fr&&<Btn icon="check" busy={busy} onClick={mark}>Marcar como revisada</Btn>}<Btn kind="sec" disabled={r.info_open} onClick={fix}>Pedir corrección a {name}</Btn></div>}</>;
  }

  // ── Fecha límite para comprobar (N10): Finanzas la pone al entrar a su seguimiento y la puede cambiar ──
  function DeadlineSheet({r,act,onClose}){
    const cur=r.proof_deadline&&r.proof_deadline.due_on;const name=first(r.requester&&r.requester.name);
    const [v,setV]=useState(cur||''),[busy,setBusy]=useState(false),[err,setErr]=useState(null);
    const save=async()=>{setBusy(true);setErr(null);try{await act('SET_DEADLINE',{id:r.id,due_on:v},cur?'Cambiaste la fecha límite. Le avisamos a '+name+'.':'Pusiste la fecha límite. Le avisamos a '+name+'.');onClose();}catch(e){setErr(e);setBusy(false);}};
    return <Sheet title={cur?'Cambiar la fecha límite':'Fecha límite para comprobar'} onClose={onClose}>
      <div className="sfr-box"><div className="sfr-row"><span className="t">{r.name}</span><span className="m">{money(r.approved_total)}</span></div><div className="sfr-mut2">{r.folio} · {r.requester&&r.requester.name}</div>{cur&&<div className="l">Ahora: {fullDate(cur)}</div>}</div>
      <Field label={'¿Hasta qué día puede subir sus comprobantes '+name+'?'} id="sf-due"><input id="sf-due" type="date" className="sfr-input" value={v} onChange={e=>setV(e.target.value)}/></Field>
      <p className="sfr-mut2">{name} recibe un aviso{cur?' con la fecha nueva':''}. Si la fecha pasa, solo se marca en rojo: no se bloquea nada.</p>
      <ErrorNote error={err}/>
      <div className="sfr-btns"><Btn kind="gray" onClick={onClose}>Cancelar</Btn><Btn busy={busy} disabled={!v||v===cur} onClick={save}>Guardar fecha</Btn></div></Sheet>;
  }
  function Deadline({r,act,setSheet}){
    const k=r.proof_deadline;const open=()=>setSheet(<DeadlineSheet r={r} act={act} onClose={()=>setSheet(null)}/>);const proving=['approved','to_prove'].includes(r.state);
    if(!k&&!(r.can.set_deadline&&proving))return null;
    return <section><div className="sfr-sec"><h2>Fecha límite para comprobar</h2></div><div className="sfr-card" style={{display:'flex',flexDirection:'column',gap:10}}>
      <div style={{display:'flex',alignItems:'center',gap:12}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:17,fontWeight:800}}>{k?fullDate(k.due_on):'Sin fecha límite'}</div>{k&&proving&&<div style={{marginTop:6}}><DueTag due={k.due_on} left={k.days_left}/></div>}</div>{k&&r.can.set_deadline&&<button className="sfr-mini" onClick={open}>Cambiar</button>}</div>
      {!k&&<><p className="sfr-mut2" style={{margin:0}}>Ponla para que {first(r.requester&&r.requester.name)} sepa hasta cuándo puede subir sus comprobantes.</p><Btn icon="clock" onClick={open}>Poner fecha límite</Btn></>}</div></section>;
  }

  const Receipt=(p)=>React.createElement(SFR.Receipt,p);
  // ── Seguimiento (33 · 36 · 37 · 38 · 39 · 40 · 42) ──
  function Classify({nav}){
    const [tab,setTab]=useState('classify');const a=useLoad(()=>R().command('LIST',{scope:'classify'}),[]),b=useLoad(()=>R().command('LIST',{scope:'classified'}),[]);
    const items=(tab==='classify'?a.data:b.data)||[];const Chip=window.ChipBar;const waiting=(a.data||[]).filter(x=>x.open_requirements>0).length;
    return <><Head title="Requisiciones aprobadas" onBack={nav.back}/><main className="sfr-main"><Chip items={[{id:'classify',label:'Por clasificar · '+((a.data||[]).length)},{id:'classified',label:'Terminadas · '+((b.data||[]).length)}]} value={tab} onChange={setTab} style={{flex:'0 0 auto'}}/>
      <ErrorNote error={a.error||b.error} retry={()=>{a.reload();b.reload();}}/>{(tab==='classify'?a:b).loading&&!(tab==='classify'?a:b).data?<Loading/>:!items.length?(tab==='classify'?<Empty icon="folder" title="No tienes requisiciones por clasificar" text="Cuando se autorice otra requisición, aparecerá aquí."/>:<Empty icon="folder" title="Aún no hay requisiciones terminadas"/>)
      :<><p className="sfr-mut2"><b>{tab==='classify'?(items.length===1?'1 requisición autorizada por clasificar':items.length+' requisiciones autorizadas por clasificar'):(items.length===1?'1 requisición terminada':items.length+' requisiciones terminadas')}</b><br/>{tab==='classify'?'Clasifica cada concepto.'+(waiting?' '+(waiting===1?'1 espera':waiting+' esperan')+' respuesta a un aviso tuyo.':''):'Todos sus conceptos están clasificados.'}</p>
        <div className="sfr-list">{items.map(x=><button key={x.id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.id,mode:'follow'})}>{x.open_requirements>0&&<span className="sfr-badge" style={{background:'#FFF0E0',color:'#8F4300',marginBottom:8}}>Espera respuesta de {first(x.requester.name)}</span>}<span className="sfr-row"><span className="t">{x.name}</span><span className="m">{money(x.approved_total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requester.name} · {x.secretariat.name}</span><span className="sfr-mut" style={{display:'block'}}>{x.folio}{x.decided_at&&' · '+whenText('Autorizada',x.decided_at)}</span><FinalLine v={x.final_value}/>{tab==='classify'&&(!x.finance_reviewed||x.over_reason_by)&&<span className="sfr-hc-tags">{!x.finance_reviewed&&<Tag tone="gray" icon="info">Autorizada sin tu revisión</Tag>}{x.over_reason_by&&<Tag tone="gray" icon="info">Con motivo de {first(x.over_reason_by)}</Tag>}</span>}<span className="sfr-mut" style={{display:'block',marginTop:4,fontWeight:800}}>{x.counts.classified===x.counts.approved?'Todos los conceptos clasificados':x.counts.classified+' de '+(x.counts.approved===1?'1 concepto clasificado':x.counts.approved+' conceptos clasificados')}</span></button>)}</div></>}</main></>;
  }
  const CLS=[['expense_type','Tipo de gasto'],['description','Descripción'],['budget_type','Presupuesto'],['payment_type','Tipo de pago'],['payment_method','Forma de pago'],['refund','Reembolso'],['receipt_type','Comprobante']];
  // ── Etapa 5 · Comprobación, reembolsos y devoluciones (36 · 42 · 61 · 62 · 63 · 64; respuestas N2, N3A y reglas 10 y 11) ──
  const METHODS=[{id:'transferencia',label:'Transferencia'},{id:'efectivo',label:'Efectivo'},{id:'cheque',label:'Cheque'}];
  const PAY_WORD={efectivo:'en efectivo',tarjeta:'con tarjeta',transferencia:'por transferencia'};
  const joinY=l=>l.length<2?(l[0]||''):l.slice(0,-1).join(', ')+' y '+l[l.length-1];
  const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
  const OK='#1F6B3A',WARN='#8F4300';
  // Lo que falta para terminar el seguimiento, en palabras (regla 11).
  function missingText(r){const m=(r.followup&&r.followup.missing)||{};const l=[];
    if(m.proofs>0)l.push(m.proofs===1?'1 comprobante':m.proofs+' comprobantes');
    if(m.classify>0)l.push(m.classify===1?'1 clasificación':m.classify+' clasificaciones');
    if(m.refunds>0)l.push(m.refunds===1?'1 reembolso':m.refunds+' reembolsos');
    if(m.returns>0)l.push(m.returns===1?'1 devolución':m.returns+' devoluciones');
    if(!l.length)return '';return (l.length===1&&/^1 /.test(l[0])?'Falta ':'Faltan ')+joinY(l)+'.';}
  function refundState(x){if(Number(x.pending)>0)return ['Por registrar',WARN];if(x.waiting==='returned')return ['Espera el comprobante correcto',WARN];if(x.waiting==='in_review')return ['Comprobante en revisión',WARN];return ['Entregado',OK];}
  // Confirmar antes de borrar un registro (o quitar un «No aplica»).
  function ConfirmSheet({title,sub,text,cta,onConfirm,onClose}){const [busy,setBusy]=useState(false),[err,setErr]=useState(null);
    const go=async()=>{setBusy(true);setErr(null);try{await onConfirm();onClose();}catch(e){setErr(e);setBusy(false);}};
    return <Sheet title={title} onClose={onClose}>{sub&&<div className="sfr-mut2">{sub}</div>}<p className="sfr-mut" style={{margin:0}}>{text}</p><ErrorNote error={err}/>
      <div className="sfr-btns"><Btn kind="gray" onClick={onClose}>Cancelar</Btn><Btn kind="dan" busy={busy} onClick={go}>{cta}</Btn></div></Sheet>;}
  // «No aplica» (decisión del 2026-12-28): una devolución que no es dinero que regrese; el motivo es opcional.
  function WaiveSheet({x,onSend,onClose}){
    return <ReasonSheet title="¿Marcar «No aplica»?" sub={x.description+' · '+money(x.pending)} ask="¿Por qué no aplica? (opcional)" optional
      examples={['Finanzas le pagó directo al proveedor','No se le entregó ese dinero']} info="La devolución deja de estar pendiente. Si te equivocas, lo puedes quitar en el seguimiento."
      cta="No aplica" onSend={onSend} onClose={onClose}/>;}
  // «Comprobación y reembolso» del seguimiento: comprobantes, cada reembolso y cada devolución, y lo ya registrado
  // (Finanzas lo puede corregir o borrar si se equivocó).
  function Proving({r,nav,act,setSheet}){
    const f=r.followup;const appr=r.concepts.filter(c=>c.status==='approved');if(!f||!appr.length)return null;
    const k={accepted:0,in_review:0,returned:0,missing:0};appr.forEach(c=>{k[c.proof]=(k[c.proof]||0)+1;});const all=k.accepted===appr.length;
    const sub=all?(appr.length===1?'1 de 1, correcto':appr.length+' de '+appr.length+', correctos'):cap(joinY([k.in_review>0&&k.in_review+' por revisar',k.returned>0&&(k.returned===1?'1 devuelto':k.returned+' devueltos'),k.missing>0&&(k.missing===1?'falta 1':'faltan '+k.missing)].filter(Boolean)));
    const proved=appr.reduce((a,c)=>a+c.receipts.filter(x=>x.status==='accepted'||x.status==='in_review').reduce((b,x)=>b+Number(x.total),0),0);
    const next=appr.map(c=>c.receipts.find(x=>x.status==='in_review')).find(Boolean);const who=r.requester&&r.requester.name;
    const row=(key,title,s,tone,amount,onClick)=>{const inner=<><span style={{flex:1,minWidth:0}}><span style={{display:'block'}}>{title}</span><span style={{display:'block',fontSize:14,fontWeight:800,color:tone}}>{s}</span></span><span style={{fontVariantNumeric:'tabular-nums'}}>{money(amount)}</span>{onClick&&<Ico name="chevR" size={18}/>}</>;
      return onClick?<button key={key} className="sfr-rowlink" onClick={onClick}>{inner}</button>:<div key={key} className="sfr-rowlink" style={{cursor:'default'}}>{inner}</div>;};
    const settle=(x,kind)=>()=>nav.go({name:'settle',id:r.id,concept_id:x.concept_id,kind});
    const retState=x=>{if(Number(x.pending)>0)return [x.reason==='removed'?'Por registrar · se quitó después de autorizarse':'Por registrar · se comprobó de menos',WARN];
      if(Number(x.waived)>0)return [Number(x.registered)>0?'Registrado · el resto no aplica':'No aplica','#3D4A66'];return ['Registrado',OK];};
    const del=x=>setSheet(<ConfirmSheet title={x.waived?'¿Quitar «No aplica»?':x.kind==='refund'?'¿Borrar este reembolso?':'¿Borrar esta devolución?'} sub={x.concept+' · '+money(x.amount)}
      text={(x.waived?'La devolución volverá a quedar pendiente.':x.kind==='refund'?'Volverá a quedar pendiente y lo podrás registrar de nuevo.':'Volverá a quedar pendiente y la podrás registrar de nuevo.')+(r.followup_done_at?' El seguimiento se abrirá otra vez.':'')+' Queda en el historial.'}
      cta={x.waived?'Quitar «No aplica»':'Borrar'} onClose={()=>setSheet(null)}
      onConfirm={()=>act('DELETE_SETTLEMENT',{settlement_id:x.id},x.waived?'Quitaste «No aplica».':x.kind==='refund'?'Borraste el reembolso.':'Borraste la devolución.')}/>);
    return <section><div className="sfr-sec"><h2>{f.refunds.length||f.returns.length?'Comprobación y reembolso':'Comprobación'}</h2></div>
      <div className="sfr-card sfr-rows">
        {row('rc','Comprobantes',sub,all?OK:WARN,proved,next&&r.can.review_receipts?()=>nav.go({name:'receipt_review',id:r.id,receipt_id:next.id}):null)}
        {f.refunds.map(x=>{const [s,t]=refundState(x);const ready=Number(x.pending)>0;
          return row('rf'+x.concept_id,'Reembolso a '+who+(f.refunds.length>1?' · '+x.description:''),s,t,ready?x.pending:Number(x.due)>0?x.due:x.receipt&&x.receipt.total,
            ready&&r.can.settle?settle(x,'refund'):x.waiting==='in_review'&&x.receipt&&r.can.review_receipts?()=>nav.go({name:'receipt_review',id:r.id,receipt_id:x.receipt.id}):null);})}
        {f.returns.map(x=>{const open=Number(x.pending)>0;const [s,t]=retState(x);
          return row('rt'+x.concept_id,'Devolución · '+x.description,s,t,open?x.pending:x.due,open&&r.can.settle?settle(x,'return'):null);})}
      </div>
      {f.settlements.length>0&&<div className="sfr-list" style={{marginTop:10}}>{f.settlements.map(x=><div key={x.id} className="sfr-card" style={{display:'flex',flexDirection:'column',gap:6}}>
        <div className="sfr-row"><span className="t">{x.waived?'No aplica':x.kind==='refund'?'Reembolso':'Devolución'} · {x.concept}</span><span className="m">{money(x.amount)}</span></div>
        {x.waived?(x.note&&<div className="sfr-mut2">«{x.note}»</div>):<div className="sfr-mut2">{(METHODS.find(m=>m.id===x.method)||{}).label} · {fullDate(x.paid_on)} · {x.recipient}</div>}
        <div className="sfr-mut">{x.waived?'Lo marcó':'Lo registró'} {x.by&&x.by.name} el {shortDate(x.created_at)}{x.updated_at?' · lo corrigió '+(x.updated_by?x.updated_by.name:'')+' el '+shortDate(x.updated_at):''}</div>
        {x.files.map(fl=><FileChip key={fl.id} file={fl} title={x.kind==='refund'?'Comprobante del reembolso':'Comprobante de la devolución'}/>)}
        {r.can.settle&&<div style={{display:'flex',justifyContent:'space-around',gap:12,borderTop:'1px solid #E6EAF1'}}>
          {!x.waived&&<button className="sfr-link gray" onClick={()=>nav.go({name:'settle',id:r.id,concept_id:x.concept_id,kind:x.kind,settlement_id:x.id})}><Ico name="pencil" size={16}/>Corregir</button>}
          <button className="sfr-link" onClick={()=>del(x)}><Ico name={x.waived?'close':'trash'} size={16}/>{x.waived?'Quitar «No aplica»':'Borrar'}</button></div>}</div>)}</div>}
    </section>;
  }
  function Follow({nav,r,act,setSheet}){
    const appr=r.concepts.filter(c=>c.status==='approved');const done=appr.filter(c=>c.classified_at).length;const left=appr.length-done;
    const notices=r.messages.filter(x=>x.kind==='observation'||x.kind==='requirement');const approvedBy=(r.concepts.find(c=>c.decided_by&&c.status==='approved')||{}).decided_by;
    const name=first(r.requester&&r.requester.name);const [busy,setBusy]=useState(false);
    const remind=async()=>{setBusy(true);try{await R().command('REMIND',{id:r.id});nav.toast('Le recordamos a '+name+'.');}catch(e){nav.toast(R().message(e));}finally{setBusy(false);}};
    const miss=missingText(r);
    return <><Head title="Seguimiento" sub={r.folio} onBack={nav.back} right={<button className="sfr-icon wine" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <section className="sfr-hero"><div className="n">{r.name}</div><div className="big">{money(r.approved_total)}</div><div className="s">{approvedBy?'Autorizada por '+approvedBy.name+(r.decided_at?' · '+shortDate(r.decided_at):''):'Autorizada'}{r.is_test&&' · prueba'}</div>
        <div className="sfr-hero-t"><div><b>Clasificados</b><span>{done} de {appr.length}</span></div><div><b>Para el día</b><span>{r.needed_on?shortDate(r.needed_on):'Sin fecha'}</span></div></div><FinalValue v={r.final_value}/></section>
      {(r.approval_reasons||[]).map(a=><div key={a.id} className="sfr-alert warn"><b><Ico name="info" size={18}/>{first(a.by&&a.by.name)} autorizó aunque pasa de lo programado</b>{a.concept&&<div className="sfr-mut2">Sobre «{a.concept}»</div>}<div className="sfr-quote">«{a.reason}»</div>
        <div className="sfr-sep"><div className="sfr-kvr"><span>Lo programado</span><span className="m">{money(a.planned_total)}</span></div><div className="sfr-kvr"><span>Autorizado</span><span className="m">{money(a.approved_after)}</span></div><div className="sfr-kvr red"><span>Pasó por</span><span className="m">{money(a.over)}</span></div></div></div>)}
      {!r.finance_review&&<div className="sfr-note gray"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="info" size={18}/>Se autorizó sin tu revisión</div><div style={{fontWeight:600}}>Pasó directo a tu seguimiento.</div></div>}
      <Deadline r={r} act={act} setSheet={setSheet}/>
      <section><div className="sfr-sec"><h2>Conceptos</h2><span className="c">{left>0?(left===1?'Falta 1':'Faltan '+left):'Todos clasificados'}</span></div><div className="sfr-list">{appr.map(c=><div key={c.id} id={'sfr-c-'+c.id} className="sfr-cc">
        <div className="sfr-cc-h"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">{line(c)}{c.provider?' · '+c.provider:''}</div>
          <div className="sfr-cc-tags">{c.classified_at?<Tag tone="ok" icon="check">Clasificado</Tag>:<Tag tone="warn">Falta clasificar</Tag>}</div></div>
        <div className="sfr-cc-b">
          {c.classified_at&&<div className="sfr-kv" style={{gridTemplateColumns:'1fr 1fr'}}>{CLS.map(([k,l])=><div key={k}><b>{l}</b><span>{(c.classification||{})[k]||'No aplica'}</span></div>)}</div>}
          <QuoteButtons c={c}/>{c.receipts.map(x=><React.Fragment key={x.id}><Receipt x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet}/>
            {x.status==='in_review'&&r.can.review_receipts&&<Btn kind="sec" icon="doc" onClick={()=>nav.go({name:'receipt_review',id:r.id,receipt_id:x.id})}>Revisar comprobante</Btn>}</React.Fragment>)}
          <ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/>
          {r.can.classify&&(c.classified_at?<div style={{display:'flex',justifyContent:'space-around',gap:16,flexWrap:'wrap',borderTop:'1px solid #E6EAF1'}}><button className="sfr-link gray" onClick={()=>nav.go({name:'classify_concept',id:r.id,concept_id:c.id})}>Cambiar clasificación</button>{r.can.notice&&<button className="sfr-link" onClick={()=>nav.go({name:'notice',id:r.id,concept_id:c.id})}><Ico name="bell" size={16}/>Avisar</button>}</div>
            :<><Btn onClick={()=>nav.go({name:'classify_concept',id:r.id,concept_id:c.id})}>Clasificar</Btn>{r.can.notice&&<button className="sfr-link" onClick={()=>nav.go({name:'notice',id:r.id,concept_id:c.id})}><Ico name="bell" size={16}/>Avisar a {name}</button>}</>)}</div></div>)}</div></section>
      <Proving r={r} nav={nav} act={act} setSheet={setSheet}/>
      {notices.length>0&&<section><h2>Avisos que enviaste</h2><div className="sfr-list">{notices.map(x=><div key={x.id} className="sfr-card"><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><span className="sfr-badge" style={{background:x.kind==='requirement'?'#FFF0E0':'#E8F0FE',color:x.kind==='requirement'?'#8F4300':'#2456C7'}}>{x.kind==='requirement'?'Nuevo requerimiento':'Observación'}</span>{x.kind==='requirement'&&<span className="sfr-badge" style={x.resolved_at?{background:'#E6F5EE',color:'#12704B'}:{background:'#EEF1F6',color:'#3D4A66'}}>{x.resolved_at?'Atendido':'Espera a '+name}</span>}</div><div className="sfr-mut" style={{marginTop:6}}>{x.concept?'Sobre «'+x.concept+'» · ':''}{shortDate(x.created_at)}</div><div className="sfr-quote">«{x.body}»</div></div>)}</div></section>}
      {r.can.notice&&<Btn kind="sec" icon="bell" onClick={()=>nav.go({name:'notice',id:r.id})}>Avisar a {name} sobre toda la requisición</Btn>}
      <section><h2>Datos</h2><div className="sfr-card"><div className="sfr-kv" style={{gridTemplateColumns:'1fr 1fr'}}><div><b>Pidió</b><span>{r.requester&&r.requester.name}</span></div><div><b>Secretaría</b><span>{r.secretariat&&r.secretariat.name}</span></div>{r.requester_secretariat&&r.secretariat&&r.requester_secretariat!==r.secretariat.name&&<div><b>Secretaría de quien capturó</b><span>{r.requester_secretariat}</span></div>}<div><b>Partida</b><span>{r.budget_item&&r.budget_item.name}</span></div><div><b>Para el día</b><span>{dateText(r.needed_on)}</span></div></div></div></section>
      <div className="sfr-card sfr-rows">{['approved','to_prove'].includes(r.state)&&r.can.notice&&<button className="sfr-rowlink" disabled={busy} onClick={remind}><Ico name="clock" size={20}/><span style={{flex:1,minWidth:0}}>Recordar a {name}</span></button>}<button className="sfr-rowlink" onClick={()=>nav.go({name:'history',id:r.id})}><Ico name="clock" size={20}/><span style={{flex:1,minWidth:0}}>Historial de cambios</span><Ico name="chevR" size={17}/></button></div>
      {r.followup_done_at&&<div className="sfr-note ok"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="check" size={18}/>Seguimiento terminado</div></div>}</main>
      {r.can.classify&&!r.followup_done_at&&<div className="sfr-foot">{miss&&<p className="sfr-mut" style={{textAlign:'center',margin:0}}>{miss}</p>}
        <Btn icon="check" disabled={!r.can.finish_followup} onClick={()=>act('FINISH_FOLLOWUP',{id:r.id},'Terminaste el seguimiento. Le avisamos a '+name+'.').catch(e=>nav.toast(R().message(e)))}>Terminar seguimiento</Btn></div>}</>;
  }
  // Revisar un comprobante (63 · 64): lo que subió, lo que capturó y qué revisar; aceptar o devolver con motivo.
  function ReceiptReview({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [sheet,setSheet]=useState(null),[busy,setBusy]=useState(false);const gone=useRef(false);
    const c=r&&r.concepts.find(k=>k.receipts.some(x=>x.id===route.receipt_id));const x=c&&c.receipts.find(k=>k.id===route.receipt_id);
    if(!r||!x)return <><Head title="Revisar comprobante" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error} retry={d.reload}/>:!r?<Loading/>:<Empty icon="checkCircle" title="Este comprobante ya no está" text="Quien lo subió lo quitó."/>}</main></>;
    const who=r.requester&&r.requester.name;const name=first(who);const can=x.status==='in_review'&&r.can.review_receipts&&c.status==='approved';const over=Number(x.total)>Number(c.total);
    const run=async(data,ok)=>{await R().command('REVIEW_RECEIPT',{receipt_id:x.id,receipt_version:x.version,...data});nav.refreshHome();nav.toast(ok);};
    const accept=async()=>{setBusy(true);try{await run({decision:'accept'},'Aceptaste el comprobante de «'+c.description+'».');nav.back();}catch(e){nav.toast(R().message(e));setBusy(false);}};
    const give=()=>setSheet(<ReasonSheet title="¿Devolver este comprobante?" sub={c.description+' · '+money(x.total)} ask={'¿Qué debe corregir '+name+'?'} examples={['No se lee','El total no coincide','Falta el RFC del sindicato','Falta el XML']}
      info={who+' recibe el motivo y puede subir otro archivo.'} cta="Devolver" danger onClose={()=>{setSheet(null);if(gone.current)nav.back();}}
      onSend={async t=>{await run({decision:'return',note:t},'Le devolviste el comprobante a '+name+'.');gone.current=true;}}/>);
    const PAYL={efectivo:'Efectivo',tarjeta:'Tarjeta',transferencia:'Transferencia'};
    return <><Head title="Revisar comprobante" sub={(r.folio||'')+' · '+r.name} onBack={nav.back}/><main className="sfr-main">
      <div className="sfr-card"><Person p={r.requester} sub={'Lo subió el '+shortDate(x.created_at)+', '+timeText(x.created_at)}/></div>
      <section className="sfr-hero"><div className="n">{c.description}</div><div className="big">{money(x.total)}</div><div className="s">{x.kind==='factura'?'Factura'+(x.folio?' '+x.folio:''):'Ticket o nota'}{r.is_test&&' · prueba'}</div>
        <div className="sfr-hero-t"><div><b>Autorizado</b><span>{money(c.total)}</span></div><div><b>Comprobado</b><span>{money(x.total)}</span></div></div></section>
      {x.status==='accepted'&&<div className="sfr-note ok">Ya aceptaste este comprobante.</div>}
      {x.status==='returned'&&<div className="sfr-note err">Lo devolviste: «{[...(x.return_reasons||[]),x.return_note].filter(Boolean).join('. ')}»</div>}
      <section><div className="sfr-sec"><h2>Archivo</h2></div><div className="sfr-card" style={{display:'flex',flexDirection:'column',gap:8}}>{x.files.map(f=><FileChip key={f.id} file={f} note={f.kind==='xml'?'XML de la factura':x.kind==='factura'?'Factura':'Ticket o nota'} title={c.description}/>)}</div></section>
      <section><div className="sfr-sec"><h2>Lo que capturó {name}</h2></div><div className="sfr-card"><div className="sfr-kv" style={{gridTemplateColumns:'1fr 1fr'}}><div><b>Folio</b><span>{x.folio||'Sin folio'}</span></div><div><b>Total pagado</b><span>{money(x.total)}</span></div><div><b>Fecha de pago</b><span>{dateText(x.paid_on,{month:'short',year:'numeric'}).replace('.','')}</span></div><div><b>Forma de pago</b><span>{PAYL[x.payment]||''}</span></div><div><b>Reembolso</b><span>{x.refund?'Sí':'No'}</span></div></div>{x.note&&<div className="sfr-mut2" style={{marginTop:8}}>Corrigió: {x.note}</div>}</div></section>
      <section><div className="sfr-sec"><h2>Revisa que</h2></div><div className="sfr-card" style={{paddingTop:4,paddingBottom:4}}>
        <div className={'sfr-chk'+(over?'':' ok')} style={over?{color:'#B3261E'}:null}><Ico name={over?'info':'check'} size={20}/><span style={{flex:1,minWidth:0}}>{over?'Pasa de lo autorizado':'No pase de lo autorizado'}</span><b>{money(c.total)}</b></div>
        <div className="sfr-chk ok"><Ico name="check" size={20}/><span style={{flex:1,minWidth:0}}>El folio y la fecha coincidan</span><b>{x.folio||shortDate(x.paid_on)}</b></div></div></section>
      </main>{can&&<div className="sfr-foot"><Btn icon="check" busy={busy} onClick={accept}>Aceptar comprobante</Btn><Btn kind="gray" disabled={busy} onClick={give}>Devolver a {name}</Btn></div>}{sheet}</>;
  }
  // Reembolsos pendientes (61): para quien pagó con su dinero. Se registran sólo con el comprobante aceptado (regla 10).
  function Refunds({nav}){
    const list=useLoad(()=>R().command('LIST',{scope:'refunds'}),[]);const items=list.data||[];
    const total=items.reduce((a,x)=>a+Number(Number(x.pending)>0?x.pending:(x.receipt&&x.receipt.total)||0),0);
    const remind=async x=>{try{await R().command('REMIND',{id:x.requisition.id});nav.toast('Le recordamos a '+first(x.requisition.requester.name)+'.');}catch(e){nav.toast(R().message(e));}};
    return <><Head title="Reembolsos" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>
      {!list.data?<Loading/>:!items.length?<Empty icon="checkCircle" title="No hay reembolsos pendientes" text="Cuando aceptes el comprobante de alguien que pagó con su dinero, aparecerá aquí."/>:<>
        <div className="sfr-tot"><div><b>{plural(items.length,'reembolso','reembolsos')}</b><p className="sfr-mut">Para quien pagó con su dinero.</p></div><span className="m">{money(total)}</span></div>
        <div className="sfr-list">{items.map(x=>{const r=x.requisition;const rc=x.receipt||{};const ready=Number(x.pending)>0;const name=first(r.requester&&r.requester.name);
          return <div key={x.concept.id} className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{x.concept.description}</span><span className="m">{money(ready?x.pending:rc.total)}</span></div><div className="sfr-mut2">{r.name} · {r.folio}</div></div>
            <div className="sfr-cc-b"><Person p={r.requester} sub={rc.paid_on?'Pagó '+(PAY_WORD[rc.payment]||'')+' el '+shortDate(rc.paid_on):null}/>
              {ready&&<div className="sfr-note ok"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="check" size={18}/>Comprobante correcto</div><div style={{fontWeight:600}}>Ya lo aceptaste. Falta registrar el reembolso.</div></div>}
              {!ready&&x.waiting==='returned'&&<div className="sfr-note warn"><div style={{fontWeight:900}}>Espera el comprobante correcto</div><div style={{fontWeight:600}}>Devolviste el comprobante. {name} debe subir el correcto para poder reembolsarle.</div></div>}
              {!ready&&x.waiting==='in_review'&&<div className="sfr-note warn"><div style={{fontWeight:900}}>Comprobante en revisión</div><div style={{fontWeight:600}}>Acéptalo para poder reembolsarle.</div></div>}
              {!ready&&x.waiting==='in_review'&&rc.id?<Btn kind="sec" icon="doc" onClick={()=>nav.go({name:'receipt_review',id:r.id,receipt_id:rc.id})}>Revisar comprobante</Btn>
                :<Btn icon="check" disabled={!ready} onClick={()=>nav.go({name:'settle',id:r.id,concept_id:x.concept.id,kind:'refund'})}>Registrar reembolso</Btn>}</div>
            <div style={{display:'flex',justifyContent:'space-around',gap:12,borderTop:'1px solid #E6EAF1',padding:'2px 12px'}}><button className="sfr-link gray" onClick={()=>nav.go({name:'detail',id:r.id,mode:'follow'})}>Ver requisición</button>{!ready&&<button className="sfr-link" onClick={()=>remind(x)}><Ico name="bell" size={16}/>Recordar a {name}</button>}</div></div>;})}</div></>}
    </main></>;
  }
  // Devoluciones pendientes (N2 y N3A; antes «Reintegros»): el dinero que regresa a Finanzas. Si no es dinero que regrese: «No aplica».
  function Returns({nav}){
    const list=useLoad(()=>R().command('LIST',{scope:'returns'}),[]);const items=list.data||[];const total=items.reduce((a,x)=>a+Number(x.pending),0);const [sheet,setSheet]=useState(null);
    const waive=x=>setSheet(<WaiveSheet x={{description:x.concept.description,pending:x.pending}} onClose={()=>setSheet(null)}
      onSend={async t=>{await R().command('REGISTER_SETTLEMENT',{concept_id:x.concept.id,kind:'return',waived:true,...(t?{note:t}:{})});nav.toast('Marcaste la devolución «No aplica».');nav.refreshHome();list.reload();}}/>);
    return <><Head title="Devoluciones" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>
      {!list.data?<Loading/>:!items.length?<Empty icon="checkCircle" title="No hay devoluciones pendientes" text="Aquí aparece el dinero que debe regresar a Finanzas: lo que se comprobó de menos o un concepto que se quitó después de autorizarse."/>:<>
        <div className="sfr-tot"><div><b>{plural(items.length,'devolución','devoluciones')}</b><p className="sfr-mut">Dinero que regresa a Finanzas.</p></div><span className="m">{money(total)}</span></div>
        <div className="sfr-list">{items.map(x=>{const r=x.requisition;
          return <div key={x.concept.id} className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{x.concept.description}</span><span className="m">{money(x.pending)}</span></div><div className="sfr-mut2">{r.name} · {r.folio}</div></div>
            <div className="sfr-cc-b"><Person p={r.requester} sub={r.secretariat&&r.secretariat.name}/>
              <div>{x.reason==='removed'?<div className="sfr-mut2">Se quitó después de autorizarse.</div>:<><div className="sfr-kvr"><span>Autorizado</span><span className="m">{money(x.authorized)}</span></div><div className="sfr-kvr"><span>Comprobado</span><span className="m">{money(x.proved)}</span></div></>}
                {Number(x.registered)>0&&<div className="sfr-kvr ok"><span>Ya regresó</span><span className="m">{money(x.registered)}</span></div>}</div>
              <Btn icon="check" onClick={()=>nav.go({name:'settle',id:r.id,concept_id:x.concept.id,kind:'return'})}>Registrar devolución</Btn>
              <Btn kind="gray" onClick={()=>waive(x)}>No aplica</Btn></div>
            <div style={{display:'flex',justifyContent:'center',borderTop:'1px solid #E6EAF1',padding:'2px 12px'}}><button className="sfr-link gray" onClick={()=>nav.go({name:'detail',id:r.id,mode:'follow'})}>Ver requisición</button></div></div>;})}</div></>}
    </main>{sheet}</>;
  }
  // Registrar reembolso o devolución (62): forma, destinatario (viene quien pidió), fecha y comprobante. Quien pidió recibe un aviso.
  // Con settlement_id corrige uno ya registrado (sin aviso; queda en el historial).
  function Settle({nav,route}){
    const d=useDetail(route.id);const r=d.data;const refund=route.kind!=='return';const action=useRef(R().uuid());const edit=!!route.settlement_id;
    const ln=r&&r.followup&&(refund?r.followup.refunds:r.followup.returns).find(x=>x.concept_id===route.concept_id);const who=(r&&r.requester&&r.requester.name)||'';
    const st=edit&&r&&r.followup?r.followup.settlements.find(x=>x.id===route.settlement_id):null;
    const [f,setF]=useState(null),[files,setFiles]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null),[sheet,setSheet]=useState(null);
    useEffect(()=>{if(r&&!f){if(st){setF({method:st.method,recipient:st.recipient||'',paid_on:st.paid_on||today(),amount:String(Number(st.amount))});setFiles(st.files||[]);}
      else if(!edit)setF({method:null,recipient:who,paid_on:today(),amount:ln?String(Number(ln.pending)):''});}},[r&&r.id]);
    const title=edit?(refund?'Corregir reembolso':'Corregir devolución'):refund?'Registrar reembolso':'Registrar devolución';const sub=r?(r.folio||'')+' · '+r.name:null;
    if(!r)return <><Head title={title} onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error} retry={d.reload}/>:<Loading/>}</main></>;
    if(edit&&(!st||st.waived))return <><Head title={title} sub={sub} onBack={nav.back}/><main className="sfr-main"><Empty icon="checkCircle" title="Este registro ya no está" text="Alguien lo borró o ya no se puede corregir."/></main></>;
    if(!edit&&(!ln||!(Number(ln.pending)>0)))return <><Head title={title} sub={sub} onBack={nav.back}/><main className="sfr-main">{refund&&ln&&ln.waiting?<Empty icon="clock" title="Aún no se puede registrar" text="Primero acepta el comprobante correcto."/>:<Empty icon="checkCircle" title={refund?'Este reembolso ya se registró':'Esta devolución ya se registró'} text="No queda nada por registrar en este concepto."/>}</main></>;
    if(!f)return <><Head title={title} sub={sub} onBack={nav.back}/><main className="sfr-main"><Loading/></main></>;
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};const rc=ln&&ln.receipt;
    const max=round2(Number((ln&&ln.pending)||0)+(edit?Number(st.amount):0));const amount=refund?(edit?Number(st.amount):Number(ln.pending)):(SFR.num(f.amount)||0);
    const send=async()=>{const e={};if(!f.method)e.method=refund?'Elige cómo se le devuelve.':'Elige cómo lo regresó.';if(!f.recipient.trim())e.recipient='Escribe el nombre.';if(!f.paid_on)e.paid_on='Escribe la fecha.';if(!files.length)e.files='Falta el comprobante.';
      if(!refund){const a=SFR.num(f.amount);if(!(a>0))e.amount='Escribe cuánto regresó.';else if(a>max+0.001)e.amount='No puede pasar de '+money(max)+'.';}
      setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      const data={method:f.method,recipient:f.recipient.trim(),paid_on:f.paid_on,...(refund?{}:{amount:SFR.num(f.amount)}),file_ids:files.map(x=>x.id)};
      try{if(edit){await R().command('UPDATE_SETTLEMENT',{settlement_id:st.id,...data});nav.toast('Guardaste la corrección.');}
        else{await R().command('REGISTER_SETTLEMENT',{action_id:action.current,concept_id:ln.concept_id,kind:refund?'refund':'return',...data});nav.toast((refund?'Registraste el reembolso.':'Registraste la devolución.')+' Le avisamos a '+first(who)+'.');}
        nav.refreshHome();nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    const waive=()=>setSheet(<WaiveSheet x={{description:ln.description,pending:ln.pending}} onClose={()=>setSheet(null)}
      onSend={async t=>{await R().command('REGISTER_SETTLEMENT',{concept_id:ln.concept_id,kind:'return',waived:true,...(t?{note:t}:{})});nav.toast('Marcaste la devolución «No aplica».');nav.refreshHome();setTimeout(nav.back,0);}}/>);
    return <><Head title={title} sub={sub} onBack={nav.back}/><main className="sfr-main">
      <section className="sfr-hero"><div className="n">{refund?'Reembolso a '+who:'Devolución de '+who}</div><div className="big">{money(amount)}</div><div className="s">{(ln&&ln.description)||st.concept}{r.is_test&&' · prueba'}</div>
        {ln&&<div className="sfr-hero-t"><div><b>Autorizado</b><span>{money(ln.authorized)}</span></div><div><b>Comprobado</b><span>{money(ln.proved)}</span></div></div>}</section>
      {edit&&<div className="sfr-note gray">Corriges lo que registraste el {shortDate(st.created_at)}. La corrección queda en el historial.</div>}
      {!edit&&refund&&rc&&<div className="sfr-note ok"><div style={{display:'flex',alignItems:'center',gap:6,fontWeight:900}}><Ico name="check" size={18}/>Comprobante correcto</div><div style={{fontWeight:600}}>Aceptaste {rc.kind==='factura'?'la factura':'el ticket'} de {first(who)}{rc.paid_on?', que pagó '+(PAY_WORD[rc.payment]||'')+' el '+shortDate(rc.paid_on):''}.</div></div>}
      {!edit&&!refund&&<div className="sfr-note gray">{ln.reason==='removed'?'El concepto se quitó después de autorizarse.':'Se comprobó menos de lo autorizado.'} Falta devolver {money(ln.pending)}.</div>}
      <div className="sfr-group">
        {!refund&&<Field label="¿Cuánto regresó?" id="sf-am" error={errs.amount}><MoneyInput id="sf-am" value={f.amount} onChange={v=>set('amount',v)}/></Field>}
        <Field label={refund?'¿Cómo se le devuelve?':'¿Cómo lo regresó?'} error={errs.method}><Options label={refund?'¿Cómo se le devuelve?':'¿Cómo lo regresó?'} items={METHODS} value={f.method} onChange={v=>set('method',v)}/></Field>
        <Field label={refund?'Destinatario':'¿Quién lo regresó?'} id="sf-rc" error={errs.recipient}><input id="sf-rc" className="sfr-input" maxLength={160} value={f.recipient} onChange={e=>set('recipient',e.target.value)}/></Field>
        <Field label={refund?'Fecha del reembolso':'Fecha de la devolución'} id="sf-sd" error={errs.paid_on}><input id="sf-sd" type="date" className="sfr-input" value={f.paid_on} onChange={e=>set('paid_on',e.target.value)}/></Field>
        <div className="sfr-field"><Uploader requisitionId={r.id} kind="attachment" files={files} setFiles={x=>{setFiles(x);setErrs(e=>({...e,files:null}));}} label={refund?'Comprobante del reembolso':'Comprobante de la devolución'}
          hint={refund?'El recibo firmado, la transferencia o la foto del cheque.':'El recibo, la transferencia o la foto del cheque.'}/>{errs.files&&<div className="e" role="alert"><Ico name="info" size={16}/>{errs.files}</div>}</div>
      </div><ErrorNote error={error}/>
      {!edit&&!refund&&<button className="sfr-link gray" style={{alignSelf:'center'}} onClick={waive}>No aplica: no hay dinero que regresar</button>}</main>
      <div className="sfr-foot">{!edit&&<p className="sfr-mut" style={{textAlign:'center',margin:0}}>{who} recibirá un aviso.</p>}<Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={send}>{edit?'Guardar corrección':title}</Btn></div>{sheet}</>;
  }
  // Al guardar se pasa al siguiente concepto en la misma pantalla: cada concepto abre su propio formulario, limpio.
  function ClassifyConcept(p){return <ClassifyConceptForm key={p.route.concept_id} {...p}/>;}
  function ClassifyConceptForm({nav,route}){
    const d=useDetail(route.id);const r=d.data;const ch=(nav.cats&&nav.cats.choices)||{};
    const [f,setF]=useState(null),[sug,setSug]=useState({}),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null),[pickType,setPickType]=useState(false),[q,setQ]=useState('');
    const appr=r?r.concepts.filter(c=>c.status==='approved'):[];const c=appr.find(x=>x.id===route.concept_id);const rc=c?[...c.receipts].reverse().find(x=>x.status!=='removed'):null;
    useEffect(()=>{if(!c||f)return;const k=c.classification||{};const s={};const g=(key,val)=>{if(!k[key]&&val){s[key]=true;return val;}return k[key]||null;};
      const pm={efectivo:'Efectivo',tarjeta:'Tarjeta',transferencia:'Transferencia'};
      setF({expense_type:k.expense_type||null,description:k.description||null,budget_type:g('budget_type',c.quotes.length?'Cotización':null),payment_type:k.payment_type||null,payment_method:g('payment_method',rc&&pm[rc.payment]),refund:k.refund||null,receipt_type:g('receipt_type',rc&&(rc.kind==='factura'?'Factura':'Ticket'))});setSug(s);},[c&&c.id]);
    if(!r||!c||!f)return <><Head title="Clasificar concepto" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));setSug(s=>({...s,[k]:false}));};
    const needRefund=!!(rc&&rc.refund);const name=first(r.requester&&r.requester.name);const prev=appr.find(x=>x.id!==c.id&&x.classified_at);
    const save=async()=>{const e={};for(const [k] of CLS){if(k==='refund'){if(needRefund&&!f.refund)e.refund='Elige cómo se le devuelve el dinero.';continue;}if(!f[k])e[k]='Elige una opción.';}
      setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('CLASSIFY',{concept_id:c.id,concept_version:c.version,classification:{...f,refund:needRefund||f.refund?f.refund:null}});nav.toast('Clasificación guardada.');const i=appr.findIndex(x=>x.id===c.id);const nx=appr.slice(i+1).find(x=>!x.classified_at);if(nx)nav.replace({...route,concept_id:nx.id});else nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    const types=(ch.expense_type||[]).filter(t=>!q.trim()||t.toLowerCase().includes(q.trim().toLowerCase()));
    const S=({k})=>sug[k]?<span className="sfr-badge" style={{background:'#E8F0FE',color:'#2456C7',marginLeft:8,fontSize:14}}>Sugerido</span>:null;
    const n=Object.values(sug).filter(Boolean).length;
    return <><Head title="Clasificar concepto" sub={'Concepto '+(appr.indexOf(c)+1)+' de '+appr.length+' · '+r.folio} onBack={nav.back}/><main className="sfr-main">
      <section className="sfr-card"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">{line(c)} · {c.provider}</div><div className="sfr-mut">{r.name} · {r.requester&&r.requester.name}</div>
        {rc&&<div className="sfr-mut2" style={{marginTop:8}}><b>{name} subió:</b> {rc.files.map(x=>x.name).join(', ')} · {rc.kind==='factura'?'factura':'ticket o nota'} · pagó con {rc.payment} · reembolso: {rc.refund?'sí':'no'}</div>}
        <button className="sfr-link" onClick={()=>nav.go({name:'notice',id:r.id,concept_id:c.id})}><Ico name="bell" size={16}/>Avisar a {name} sobre este concepto</button></section>
      {n>0&&<div className="sfr-note info">Llenamos {n===1?'1 campo':n+' campos'} con los datos de la requisición y lo que subió {name}. Están marcados como «Sugerido»: revísalos.</div>}
      {prev&&<Btn kind="sec" icon="copy" onClick={()=>{setF({...prev.classification});setSug({});setErrs({});}}>Usar lo mismo que «{prev.description}»</Btn>}
      <Field label={<>Tipo de gasto<S k="expense_type"/></>} error={errs.expense_type}>{f.expense_type&&!pickType?<div className="sfr-card" style={{padding:14,display:'flex',alignItems:'center'}}><b style={{flex:1}}>{f.expense_type}</b><button className="sfr-link" onClick={()=>setPickType(true)}>Cambiar</button></div>:<Btn kind="sec" onClick={()=>setPickType(true)}>Elige el tipo de gasto</Btn>}</Field>
      {[['description','Descripción',null],['budget_type','Tipo de presupuesto','El documento con el que se presupuestó.'],['payment_type','Tipo de pago','Cómo recibe el dinero '+name+'.'],['payment_method','Forma de pago','Cómo se le paga al proveedor.']].map(([k,l,h])=><Field key={k} label={<>{l}<S k={k}/></>} hint={h} error={errs[k]}><Options label={l} items={ch[k]||[]} value={f[k]} onChange={v=>set(k,v)}/></Field>)}
      {needRefund&&<Field label="Reembolso" hint={name+' pagó con su dinero: elige cómo se le devuelve.'} error={errs.refund}><Options label="Reembolso" items={ch.refund||[]} value={f.refund} onChange={v=>set('refund',v)}/></Field>}
      <Field label={<>Tipo de comprobante<S k="receipt_type"/></>} error={errs.receipt_type}><Options label="Tipo de comprobante" items={ch.receipt_type||[]} value={f.receipt_type} onChange={v=>set('receipt_type',v)}/></Field>
      <ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={save}>Guardar clasificación</Btn></div>
      {pickType&&<Sheet title="Tipo de gasto" onClose={()=>setPickType(false)}><input className="sfr-input" placeholder="Buscar tipo de gasto" aria-label="Buscar tipo de gasto" value={q} onChange={e=>setQ(e.target.value)} autoFocus/><div style={{maxHeight:'50vh',overflowY:'auto'}}>{types.map(t=><button key={t} className="sfr-todo" style={{minHeight:52}} onClick={()=>{set('expense_type',t);setPickType(false);setQ('');}}><b style={{flex:1}}>{t}</b>{f.expense_type===t&&<Ico name="check" size={18}/>}</button>)}{!types.length&&<div className="sfr-mut" style={{padding:12}}>No encontramos ese tipo de gasto.</div>}</div></Sheet>}</>;
  }
  function Notice({nav,route}){
    const d=useDetail(route.id);const r=d.data;const me=nav.home&&nav.home.member;
    const [about,setAbout]=useState(route.concept_id||'all'),[kind,setKind]=useState(null),[t,setT]=useState(''),[also,setAlso]=useState(false),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);const client=useRef(R().uuid());
    if(!r)return <><Head title="Enviar aviso" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const name=first(r.requester&&r.requester.name);const authorizer=r.readers.find(p=>!r.requester||p.id!==r.requester.id);
    const concept=r.concepts.find(c=>c.id===about);const live=r.concepts.filter(c=>c.status!=='removed'&&c.status!=='rejected').reduce((a,c)=>a+Number(c.total),0);const tpl=(nav.cats&&nav.cats.notice_templates||{})[kind||'requirement'];
    const fill=s=>String(s||'').replace(/\{(\w+)\}/g,(_,k)=>({nombre:me&&me.name,requisicion:r.name,folio:r.folio,concepto:concept&&concept.description,monto:money(concept?concept.total:live),texto:(concept?'Sobre «'+concept.description+'»: ':'')+t,motivo:''})[k]??'');
    const send=async()=>{const e={};if(!kind)e.kind='Elige si es una observación o un nuevo requerimiento.';if(!t.trim())e.text='Escribe el aviso.';setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('SEND_NOTICE',{requisition_id:r.id,concept_id:concept?concept.id:undefined,kind,text:t.trim(),also_authorizer:also,client_id:client.current});nav.toast('Aviso enviado a '+name+'.');nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    const ex=kind==='observation'?['La factura debe ir a nombre del sindicato','Pide factura con el RFC del sindicato','El ticket no es deducible']:['Sube el PDF de la factura','Falta el archivo XML de la factura','Firma el recibo de entrega'];
    return <><Head title="Enviar aviso" sub={r.folio+' · '+r.name} onBack={nav.back}/><main className="sfr-main">
      <Field label="Para"><div className="sfr-card" style={{padding:14}}><Person p={r.requester} sub="Pidió la requisición"/></div>{authorizer&&<label className="sfr-check"><input type="checkbox" checked={also} onChange={e=>setAlso(e.target.checked)}/>Avisar también a {authorizer.name}</label>}</Field>
      <Field label="¿Sobre qué?"><Options col label="¿Sobre qué?" items={[{id:'all',label:'Toda la requisición',hint:money(live)},...r.concepts.filter(c=>c.status==='approved').map(c=>({id:c.id,label:c.description,hint:money(c.total)}))]} value={about} onChange={setAbout}/></Field>
      <Field label="¿Qué tipo de aviso es?" error={errs.kind}><Options col label="Tipo de aviso" items={[{id:'observation',label:'Observación',hint:'Algo que debe saber. No le pide nada.'},{id:'requirement',label:'Nuevo requerimiento',hint:'Algo que debe hacer. Le queda pendiente hasta que lo atienda.'}]} value={kind} onChange={v=>{setKind(v);setErrs(e=>({...e,kind:null}));}}/></Field>
      <Field label={kind==='observation'?'¿Qué debe saber '+name+'?':kind==='requirement'?'¿Qué necesitas que haga '+name+'?':'Mensaje'} error={errs.text}><Suggest items={ex} onPick={x=>{setT(x);setErrs(e=>({...e,text:null}));}}/><textarea className="sfr-input" aria-label="Texto del aviso" maxLength={2000} value={t} onChange={e=>{setT(e.target.value);setErrs(x=>({...x,text:null}));}}/>{errs.text&&<div className="h">{name} necesita saber qué hacer o qué tomar en cuenta.</div>}</Field>
      {kind&&t.trim()&&tpl&&<section><div className="sfr-mut" style={{fontWeight:800,marginBottom:6}}>Así le llegará a {name}</div><div className="sfr-card" style={{padding:14}}><div className="sfr-mut">SutiApp · ahora</div><div style={{fontWeight:800}}>{fill(tpl.title)}</div><div className="sfr-mut2">{fill(tpl.body)}</div></div><p className="sfr-mut" style={{marginTop:8}}>{kind==='requirement'?'También le aparece en «Te falta hacer» y en la conversación, hasta que lo marque como atendido.':'También le aparece en la conversación de su requisición.'}</p></section>}
      <ErrorNote error={error}/></main><div className="sfr-foot"><Btn icon="bell" busy={busy} onClick={send}>Enviar aviso</Btn></div></>;
  }
  // ── Comprobaciones pendientes (34 · al día) y comprobantes por revisar ──
  function Proofs({nav}){
    const [flt,setFlt]=useState('all');const Chip=window.ChipBar;
    const dueKey=r=>(r.proof_deadline?r.proof_deadline.due_on:'9999-12-31')+String(r.needed_on||'');
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope:'proofs'});const det=await Promise.all(l.slice(0,30).map(x=>R().command('GET',{id:x.id}).catch(()=>null)));return det.filter(Boolean).sort((a,b)=>dueKey(a).localeCompare(dueKey(b)));},[]);
    const items=list.data||[];const late=r=>!!(r.proof_deadline&&dueOf(r.proof_deadline.due_on,r.proof_deadline.days_left).late);const shown=items.filter(r=>flt==='all'||(flt==='late'?late(r):r.counts.returned>0));
    const remind=async r=>{try{await R().command('REMIND',{id:r.id});nav.toast('Le recordamos a '+first(r.requester.name)+'.');}catch(e){nav.toast(R().message(e));}};
    const PS={missing:'Falta subirlo',in_review:'Subido',returned:'Devuelto',accepted:'Aceptado'};
    return <><Head title="Comprobaciones pendientes" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>{!list.data?<Loading/>:!items.length?<Empty icon="checkCircle" title="Todos subieron sus comprobantes" text="No hay comprobaciones pendientes."/>:<>
      <p className="sfr-mut2"><b>{items.length===1?'1 requisición sin todos sus comprobantes':items.length+' requisiciones sin todos sus comprobantes'}</b><br/>Ya se aprobaron, pero a quien las pidió le faltan comprobantes. La más atrasada va primero.</p>
      <Chip items={[{id:'all',label:'Todas · '+items.length},{id:'late',label:'Vencidas · '+items.filter(late).length},{id:'returned',label:'Con devueltos · '+items.filter(r=>r.counts.returned>0).length}]} value={flt} onChange={setFlt} style={{flex:'0 0 auto'}}/>
      <div className="sfr-list">{shown.map(r=>{const ap=r.concepts.filter(c=>c.status==='approved');const ok=ap.filter(c=>c.proof==='in_review'||c.proof==='accepted').length;const pct=ap.length?Math.round(100*ok/ap.length):0;return <div key={r.id} className="sfr-card" style={{display:'flex',flexDirection:'column',gap:6}}>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><DueTag due={r.proof_deadline&&r.proof_deadline.due_on} left={r.proof_deadline&&r.proof_deadline.days_left}/>{r.counts.returned>0&&<span className="sfr-badge" style={{background:'#FDEAEA',color:'#B3261E'}}>{r.counts.returned===1?'1 devuelto':r.counts.returned+' devueltos'}</span>}</div>
        <div className="sfr-row"><span className="t">{r.name}</span><span className="m">{money(r.approved_total)}</span></div><div className="sfr-mut2">{r.requester.name} · {r.secretariat.name}</div><div className="sfr-mut">{r.folio}{r.decided_at&&' · '+whenText('Aprobada',r.decided_at)}</div><FinalLine v={r.final_value}/>
        <div className="sfr-row"><b>{ok} de {ap.length} comprobantes</b><span className="sfr-mut">{pct}%</span></div><div className="sfr-prog"><i style={{transform:'scaleX('+(pct/100)+')'}}/></div>
        {ap.map(c=><div key={c.id} className="sfr-row" style={{fontSize:15}}><span style={{fontWeight:700}}>{c.description}</span><span className="sfr-mut" style={{color:c.proof==='returned'?'#B3261E':undefined}}>{PS[c.proof]}</span></div>)}
        <div className="sfr-btns" style={{marginTop:6}}><Btn kind="sec" onClick={()=>nav.go({name:'detail',id:r.id,mode:'follow'})}>Ver requisición</Btn><Btn kind="sec" icon="bell" onClick={()=>remind(r)}>Recordar a {first(r.requester.name)}</Btn></div></div>;})}</div></>}</main></>;
  }
  function Receipts({nav}){
    const list=useLoad(()=>R().command('LIST',{scope:'receipts'}),[]);const items=(list.data||[]);const wait=items.filter(x=>x.status==='in_review');
    return <><Head title="Comprobantes por revisar" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>{!list.data?<Loading/>:!wait.length?<Empty icon="checkCircle" title="No hay comprobantes por revisar" text="Te avisaremos cuando alguien suba uno."/>:
      <><p className="sfr-mut2"><b>{wait.length===1?'1 comprobante espera tu revisión':wait.length+' comprobantes esperan tu revisión'}</b><br/>El más antiguo va primero.</p><div className="sfr-list">{wait.map(x=><button key={x.receipt_id} className="sfr-item" onClick={()=>nav.go({name:'receipt_review',id:x.requisition.id,receipt_id:x.receipt_id})}><span className="sfr-mut" style={{fontWeight:800}}>{whenText('Subido',x.created_at)}</span><span className="sfr-row" style={{marginTop:6}}><span className="t">{x.concept.description}</span><span className="m">{money(x.total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requisition.requester.name} · {x.requisition.name}</span><span className="sfr-mut">{x.requisition.folio} · {x.kind==='factura'?'Factura':'Ticket o nota'} · aprobado {money(x.concept.total)}</span></button>)}</div></>}</main></>;
  }

  Object.assign(SFR,{METHODS,missingText,ConfirmSheet,WaiveSheet,Proving,ReceiptReview,Refunds,Returns,Settle,Classify,CLS,Follow,ClassifyConcept,Notice,Proofs,Receipts,ToReview,Prereview,DeadlineSheet});
  Object.assign(SFR.screens,{receipt_review:ReceiptReview,refunds:Refunds,returns:Returns,settle:Settle,classify:Classify,classify_concept:ClassifyConcept,notice:Notice,proofs:Proofs,receipts:Receipts,to_review:ToReview});
})();
