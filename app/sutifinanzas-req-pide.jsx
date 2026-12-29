// H-SUTIFINANZAS-REQUISICIONES-001 · Requisiciones: pantallas de quien pide (mis requisiciones, pasos 1–3, comprobantes, cambios).
// Rediseño · etapa 2: monto programado, IVA con otro porcentaje, tipo de documento, «Aún no tengo cotización», buscador y candado de lo aceptado.
// Etapa 4: la fecha límite que pone Finanzas para comprobar y las correcciones que pide Finanzas.
(function(){
  const {useState,useEffect,useRef,useCallback,useMemo}=React;
  const SFR=window.SutifinanzasReq;
  const {Btn,ChangeBanner,ChatPreview,ConceptCard,Confetti,DOCS,DOC_READY,Empty,ErrorNote,Field,FileChip,FinalLine,FinalValue,Head,Ico,Loading,Missing,MoneyInput,Options,PAY,Person,QuoteButtons,R,ReasonSheet,STATE,Select,Sheet,SignatureChoice,Steps,Summary,Tag,Timeline,UpButtons,UpError,Uploader,Uploading,VatPicker,DueTag,dateText,dueOf,fileKind,first,fullDate,line,money,num,pctText,plural,round2,shortDate,today,useDetail,useLoad,useSig,useUpload,vatMode,vatOf}=SFR;
  const APPROVED=['approved','to_prove','receipt_review','closed'];
  const cap=t=>{const x=String(t||'').replace(/\.$/,'');return x.charAt(0).toUpperCase()+x.slice(1);};
  const leftOf=r=>Math.max(0,round2(Number(r.approved_total||0)-Number(r.proved_total||0)));
  const plain=v=>String(v==null?'':v).replace(/[$,\s]/g,'');
  const MONEY_RE=/^\d{1,9}(\.\d{1,2})?$/;

  // ───────────── Mis requisiciones (02 · lista vacía · buscador) ─────────────
  // Secciones por lo que toca hacer; cada tarjeta lleva la franja de su estado y lo que sigue.
  const TODO_ICON={question:'message',requirement:'bell',receipt:'receipt',draft:'pencil'};
  const SECTIONS=[['falta','Te falta hacer'],['comprar','Lista para comprar'],['revision','En revisión'],['fin','Terminadas']];
  function sectionOf(r,t){if(['draft','info','to_prove'].includes(r.state)||(t&&(t.type==='question'||t.type==='requirement')))return 'falta';if(r.state==='approved')return 'comprar';if(r.state==='review'||r.state==='receipt_review')return 'revision';return 'fin';}
  function mineSub(r){const n=r.counts||{},s=r.state;let a='';
    if(s==='draft')a='Aún sin enviar.';
    else if(s==='review'||s==='info')a=r.submitted_at?'Enviada el '+dateText(r.submitted_at)+'.':'';
    else if(s==='approved'||s==='to_prove'){a=leftOf(r)>0?'Faltan '+money(leftOf(r))+' por comprobar.':'Ya subiste tus comprobantes.';
      if(r.proof_due_on){const x=dueOf(r.proof_due_on,r.proof_days_left);a+=' '+(x.late||x.soon?x.text:'Fecha límite: '+shortDate(r.proof_due_on))+'.';}}
    else if(s==='receipt_review')a='Subiste comprobantes por '+money(r.proved_total||0)+'.';
    else if(s==='closed')a='Comprobaste '+money(r.proved_total||0)+'.';
    else if(s==='rejected')a=r.decided_at?'No se aprobó el '+dateText(r.decided_at)+'.':'No se aprobó.';
    else if(s==='deleted')a='La borraste. Puedes recuperarla.';
    const q=['draft','review','info'].includes(s)&&n.missing_quote>0?(n.missing_quote===1?' Falta 1 cotización.':' Faltan '+n.missing_quote+' cotizaciones.'):'';
    return (a+q+(r.is_test?' Es de prueba.':'')).trim();}
  function MineCard({r,t,go}){const st=STATE[r.state]||STATE.review;const turn=sectionOf(r,t)==='falta';
    const next=turn&&t&&(t.type==='requirement'||t.title==='Corrige tu comprobante')?t.title:cap(st.next);
    return <button className="sfr-rq" onClick={go}><span className="sfr-rq-in">
      <span className="sfr-rq-st" style={{background:st.bg,color:st.fg}}><span className="l"><Ico name={st.icon} size={15}/>{st.label}</span><span>{r.folio||'Sin folio'}</span></span>
      <span className="sfr-rq-b"><span className="sfr-rq-ic" aria-hidden="true"><Ico name="receipt" size={22}/></span><span style={{minWidth:0}}><span className="sfr-rq-t">{r.name||'Sin nombre'}</span><span className="sfr-rq-m">{money(APPROVED.includes(r.state)?r.approved_total:r.total)}</span></span></span>
      <span className="sfr-rq-d">{mineSub(r)}<FinalLine v={r.final_value}/></span>
      <span className={'sfr-rq-f'+(turn?' turn':'')}><span style={{flex:1,minWidth:0}}>{next}</span>{turn&&<Ico name="chevR" size={18}/>}</span></span></button>;}
  function Mine({nav}){
    const [q,setQ]=useState(''),[qd,setQd]=useState('');
    useEffect(()=>{const t=setTimeout(()=>setQd(q.trim()),300);return()=>clearTimeout(t);},[q]);
    const list=useLoad(()=>R().command('LIST',qd?{scope:'mine',q:qd}:{scope:'mine'}),[qd]);
    const can=nav.home&&nav.home.member&&nav.home.member.can_request;
    // Lo pendiente de Inicio (preguntas, avisos, comprobantes, borradores) sube la tarjeta a «Te falta hacer».
    const todo=useMemo(()=>{const P={question:4,requirement:3,receipt:2,draft:1},m=new Map();((nav.home&&nav.home.todo)||[]).forEach(t=>{const o=m.get(t.id);if(!o||(P[t.type]||0)>(P[o.type]||0))m.set(t.id,t);});return m;},[nav.home]);
    const open=r=>r.status==='draft'?nav.go({name:'wizard',id:r.id}):nav.go({name:'detail',id:r.id});
    const rows=list.data||[];const groups=SECTIONS.map(([id,label])=>({id,label,items:rows.filter(r=>sectionOf(r,todo.get(r.id))===id)})).filter(g=>g.items.length);
    return <><Head title="Mis requisiciones" onBack={nav.back}/><main className="sfr-main">
      {(rows.length>0||qd||q)&&<div className="sfr-search"><span className="ic" aria-hidden="true"><Ico name="search" size={20}/></span><input className="sfr-input" enterKeyHint="search" maxLength={80} placeholder="Folio o nombre del proyecto" aria-label="Buscar por folio o nombre del proyecto" value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button type="button" className="x" aria-label="Borrar búsqueda" onClick={()=>setQ('')}><Ico name="close" size={20}/></button>}</div>}
      <ErrorNote error={list.error} retry={list.reload}/>
      {list.loading&&!list.data?<Loading/>:rows.length===0?(qd?<Empty icon="search" title={'No encontramos «'+qd+'»'} text="Busca por el número de folio o por una palabra del nombre del proyecto."/>:<Empty icon="receipt" title="Aún no tienes requisiciones" text="Toca «Nueva requisición» para pedir tu primer gasto. Aquí verás si ya la aprobaron y qué te toca hacer."/>)
        :groups.map(g=><section key={g.id}><div className="sfr-sec"><h2>{g.label}</h2><span className="c">{g.items.length}</span></div><div className="sfr-list">{g.items.map(r=><MineCard key={r.id} r={r} t={todo.get(r.id)} go={()=>open(r)}/>)}</div></section>)}
    </main>{can&&<div className="sfr-foot"><Btn icon="plus" onClick={()=>nav.go({name:'wizard',step:1})}>Nueva requisición</Btn></div>}</>;
  }

  // ───────────── Nueva requisición: pasos 1–3 (03–07 · errores · sin conexión) ─────────────
  function Wizard({nav,route}){
    const [req,setReq]=useState(null),[step,setStep]=useState(route.step||null),[err,setErr]=useState(null),[saved,setSaved]=useState(false);
    useEffect(()=>{if(!route.id){setStep(1);return;}R().command('GET',{id:route.id}).then(d=>{setReq(d);setStep(route.step||d.step||1);}).catch(setErr);},[route.id]);
    const reload=async()=>{const d=await R().command('GET',{id:req.id});setReq(d);return d;};
    if(err&&!req&&route.id)return <><Head title="Requisición" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={err}/></main></>;
    if(!step||(route.id&&!req))return <><Head title="Requisición" onBack={nav.back}/><main className="sfr-main"><Loading/></main></>;
    const common={nav,req,setReq,reload,setStep,saved,setSaved};
    return step===1?<Step1 {...common}/>:step===2?<Step2 {...common}/>:<Step3 {...common}/>;
  }
  function StepHead({n,nav,onLater,saved}){return <><Head title={'Paso '+n+' de 3'} onBack={nav.back}/><div className="sfr-steps3"><div className="sfr-bar" aria-hidden="true">{[1,2,3].map(i=><i key={i} className={i<=n?'on':''}/>)}</div>
    <div className="sfr-saved">{saved?<span className="ok" role="status"><Ico name="check" size={16}/>Borrador guardado</span>:<span/>}<button className="sfr-link" onClick={onLater}>Continuar después</button></div></div></>;}
  function Step1({nav,req,setReq,setStep,saved,setSaved}){
    const cats=nav.cats,m=nav.home&&nav.home.member;
    const [f,setF]=useState(()=>({name:req?req.name:'',planned:req&&req.planned_total!=null?String(Number(req.planned_total)):'',needed_on:req?req.needed_on||'':'',budget_item_id:req&&req.budget_item?req.budget_item.id:null,locality:req?req.locality:null,justification:req?req.justification:'',beneficiaries:req&&req.beneficiaries!=null?String(req.beneficiaries):'',secretariat_id:req&&req.secretariat?req.secretariat.id:(m&&m.secretariat?m.secretariat.id:null)}));
    const [q,setQ]=useState(''),[pickItem,setPickItem]=useState(false),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    // «Es de prueba»: sólo con «Ver como» (el servidor lo ignora para cualquier otra persona) y mientras es borrador.
    const va=!!(nav.home&&nav.home.view_as&&nav.home.view_as.target),[test,setTest]=useState(()=>!!(req&&req.is_test));
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};
    useEffect(()=>{if(!req&&f.secretariat_id==null&&m&&m.secretariat)setF(x=>x.secretariat_id==null?{...x,secretariat_id:m.secretariat.id}:x);},[m&&m.secretariat&&m.secretariat.id]);// Inicio puede abrir el paso 1 antes de que llegue HOME
    const items=(cats&&cats.budget_items)||[];const item=items.find(i=>i.id===f.budget_item_id);
    // Partida: primero las que se llaman así (sin importar acentos); luego las que el servidor sugiere por lo que se
    // pidió antes (historial de Glide + lo aprobado en SutiApp). Sin resultados, se ofrecen todas.
    const [hits,setHits]=useState({q:'',ids:null});const fold=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();const qt=fold(q);
    useEffect(()=>{if(qt.length<2){setHits({q:'',ids:null});return;}let live=true;const t=setTimeout(()=>{R().findItems(q).then(l=>{if(live)setHits({q:qt,ids:l.map(x=>x.id)});}).catch(()=>{if(live)setHits({q:qt,ids:[]});});},250);return()=>{live=false;clearTimeout(t);};},[qt]);
    const local=qt?items.filter(i=>fold(i.name).includes(qt)||String(i.clave)===qt):items;
    const found=[...local,...(hits.q===qt&&hits.ids?hits.ids.map(id=>items.find(i=>i.id===id)).filter(i=>i&&!local.includes(i)):[])];const searching=qt.length>=2&&hits.q!==qt;
    const locs=(cats&&cats.choices&&cats.choices.locality)||[];const locItems=f.locality&&!locs.some(x=>(typeof x==='object'?x.id:x)===f.locality)?[f.locality,...locs]:locs;
    const save=async(nextStep,validate)=>{
      const e={};const pl=plain(f.planned);
      if(validate){if(!f.name.trim())e.name='Escribe el nombre.';if(!pl)e.planned='Escribe el monto programado.';else if(!MONEY_RE.test(pl)||!(Number(pl)>0)||Number(pl)>100000000)e.planned='Revisa el monto: solo números, con hasta 2 decimales.';if(!f.needed_on)e.needed_on='Elige el día.';else if(f.needed_on<today())e.needed_on='Elige un día de hoy en adelante.';if(!f.budget_item_id)e.budget_item_id='Elige la partida.';if(!f.locality)e.locality='Elige la localidad.';if(f.justification.trim().length<15)e.justification='Agrega un poco más: di para qué es y a quién ayuda.';if(f.beneficiaries&&!(Number.isInteger(Number(f.beneficiaries))&&Number(f.beneficiaries)>=0))e.beneficiaries='Escribe un número.';}
      setErrs(e);if(Object.keys(e).length)return false;
      setBusy(true);setError(null);
      try{const d=await R().command('SAVE_DRAFT',{id:req?req.id:undefined,version:req?req.version:undefined,name:f.name,planned_total:pl||null,needed_on:f.needed_on||null,budget_item_id:f.budget_item_id,locality:f.locality,justification:f.justification,beneficiaries:f.beneficiaries===''?null:Number(f.beneficiaries),secretariat_id:f.secretariat_id,step:nextStep,action_id:req?undefined:R().uuid(),...(va?{is_test:test}:{})});
        setReq(d.replayed?await R().command('GET',{id:d.id}):d);setSaved(true);return true;}catch(x){setError(x);return false;}finally{setBusy(false);}
    };
    const later=async()=>{if(!f.name.trim()&&!req){nav.back();return;}if(await save(1,false)){nav.toast('Tu borrador quedó guardado.');nav.back();}};
    const missing=Object.values(errs).filter(Boolean).length;
    return <><StepHead n={1} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><h2 style={{fontSize:24,margin:0}}>¿Qué necesitas?</h2>
      {m&&<div className="sfr-card" style={{padding:'12px 16px'}}><Person p={m} sub={m.secretariat&&m.secretariat.name}/></div>}
      {va&&(!req||req.status==='draft')&&<button type="button" className="sfr-card sfr-test" role="switch" aria-checked={test} onClick={()=>{setTest(x=>!x);setSaved(false);}}><b>Es de prueba</b><window.Toggle size="lg" on={test} aria-hidden="true"/></button>}
      <div className="sfr-group">
        {cats&&cats.can_capture_other&&<Field label="¿Para qué secretaría es?" id="sf-sec"><Select id="sf-sec" value={f.secretariat_id} onChange={v=>set('secretariat_id',Number(v))} items={(cats.secretariats||[]).map(s=>({id:s.id,label:s.name}))}/></Field>}
        <Field label="Nombre del proyecto" id="sf-name" error={errs.name}><input id="sf-name" className="sfr-input" maxLength={160} value={f.name} onChange={e=>set('name',e.target.value)}/></Field>
        <Field label="Monto programado" id="sf-plan" hint="Lo que tienes programado gastar en este proyecto, con IVA." error={errs.planned}><MoneyInput id="sf-plan" value={f.planned} onChange={v=>set('planned',v)}/></Field>
        <Field label="¿Para qué día lo necesitas?" id="sf-day" error={errs.needed_on}><input id="sf-day" type="date" className="sfr-input" min={today()} value={f.needed_on} onChange={e=>set('needed_on',e.target.value)}/></Field>
        <Field label="Partida" hint="Es el tipo de gasto. Escribe qué vas a comprar y te decimos cuál es. Ejemplo: «sillas»." error={errs.budget_item_id}>
          {item&&!pickItem?<div className="sfr-picked"><span className="ic" aria-hidden="true"><Ico name="check" size={20}/></span><div style={{flex:1,minWidth:0}}><div style={{fontWeight:800,fontSize:16}}>{item.name}</div><div className="sfr-mut">Clave presupuestal {item.clave}</div></div><button className="sfr-link" onClick={()=>setPickItem(true)}>Cambiar</button></div>
          :<><input className="sfr-input" placeholder="Buscar partida" aria-label="Buscar partida" value={q} onChange={e=>setQ(e.target.value)}/><div className="sfr-pick">{(found.length||searching?found:items).slice(0,40).map((i,k)=><React.Fragment key={i.id}>{k===0&&!found.length&&<div className="sfr-mut" style={{padding:'12px 0 4px'}}>No encontramos «{q.trim()}». Toca una partida de la lista para elegirla.</div>}<button className="sfr-todo" style={{minHeight:52}} onClick={()=>{set('budget_item_id',i.id);setPickItem(false);setQ('');}}><span style={{flex:1}}><b>{i.name}</b><span className="d">Clave {i.clave}</span></span></button></React.Fragment>)}{searching&&!found.length&&<div className="sfr-mut" style={{padding:12}}>Buscando…</div>}</div>{qt&&found.length>0&&<button className="sfr-link" onClick={()=>setQ('')}>Ver todas las partidas</button>}</>}
        </Field>
        <Field label="Localidad" id="sf-loc" error={errs.locality}><Select id="sf-loc" value={f.locality} onChange={v=>set('locality',v||null)} items={locItems} placeholder="Elige la localidad"/></Field>
      </div>
      <div className="sfr-group">
        <Field label="Justificación" id="sf-just" hint="Cuenta para qué es y a quién ayuda. Ejemplo: «Convivio del Día del Niño para hijas e hijos de afiliados»." error={errs.justification}><textarea id="sf-just" className="sfr-input" maxLength={2000} value={f.justification} onChange={e=>set('justification',e.target.value)}/></Field>
        <Field label="¿A cuántas personas beneficia?" id="sf-ben" error={errs.beneficiaries}><input id="sf-ben" className="sfr-input" inputMode="numeric" value={f.beneficiaries} onChange={e=>set('beneficiaries',e.target.value.replace(/\D/g,''))}/></Field>
      </div>
      <ErrorNote error={error}/></main>
      <div className="sfr-foot"><Missing n={missing}/><Btn busy={busy} onClick={async()=>{if(await save(2,true))setStep(2);}}>Continuar</Btn></div></>;
  }
  // Estado del documento de un concepto: listo (verde), «Sin cotización» (casilla marcada) o falta (rojo).
  function DocStatus({c}){const f=c.quotes[0];
    if(f)return <span className="sfr-doc ok"><Ico name="check" size={15}/>{(DOC_READY[f.doc_type]||DOC_READY.cotizacion)+': '+(fileKind(f)==='PDF'?'PDF':'foto')}</span>;
    if(c.no_quote)return <Tag tone="warn" icon="info">Sin cotización</Tag>;
    return <span className="sfr-doc bad"><Ico name="info" size={15}/>Falta la cotización</span>;}
  function Step2({nav,req,reload,setStep,saved,setSaved}){
    const [edit,setEdit]=useState(null),[ask,setAsk]=useState(null),[error,setError]=useState(null),[busy,setBusy]=useState(false),[tried,setTried]=useState(false);
    const list=(req.concepts||[]).filter(c=>c.status!=='removed');const total=round2(list.reduce((a,c)=>a+Number(c.total),0));
    const lacking=list.filter(c=>!c.quotes.length&&!c.no_quote).length;
    const planned=req.planned_total!=null?Number(req.planned_total):null;const over=planned!=null?round2(total-planned):0;
    const remove=async c=>{setBusy(true);setError(null);try{await R().command('REMOVE_CONCEPT',{requisition_id:req.id,concept_id:c.id,concept_version:c.version});await reload();setAsk(null);}catch(e){setError(e);}finally{setBusy(false);}};
    const later=async()=>{if(req.status==='draft'){try{await R().command('SAVE_DRAFT',draftOf(req,2));nav.toast('Tu borrador quedó guardado.');}catch(_){}}nav.back();};
    const next=async()=>{if(lacking){setTried(true);return;}try{await R().command('SAVE_DRAFT',draftOf(req,3));}catch(_){}await reload();setStep(3);};
    if(edit)return <ConceptForm nav={nav} req={req} concept={edit==='new'?null:edit} onDone={async()=>{await reload();setSaved(true);setEdit(null);}} onCancel={()=>setEdit(null)}/>;
    return <><StepHead n={2} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><div><h2 style={{fontSize:24,margin:0}}>¿Qué vas a comprar?</h2><p className="sfr-mut2">Agrega cada cosa por separado. Cada una es un concepto.</p></div>
      <section className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{req.name||'Sin nombre'}</span></div><div className="sfr-mut">{plural(list.length,'concepto','conceptos')}</div></div>
        <div className="sfr-cc-b">{list.map(c=><div key={c.id} className="sfr-cr"><div className="sfr-row"><span className="t" style={{fontSize:16}}>{c.description}</span><span className="m" style={{fontSize:16}}>{money(c.total)}</span></div>{c.provider&&<div className="sfr-mut2">{c.provider}</div>}<div className="sfr-mut">{line(c)}</div>
          <div className="sfr-cr-a"><DocStatus c={c}/><span><button className="sfr-link gray" onClick={()=>setAsk(c)}>Quitar</button><button className="sfr-link" onClick={()=>setEdit(c)}>Editar</button></span></div></div>)}
          <button className="sfr-add" style={list.length?null:{borderTop:'none'}} onClick={()=>setEdit('new')}><Ico name="plus" size={20}/>Agregar concepto</button></div></section>
      <ErrorNote error={error}/></main>
      <div className="sfr-foot"><div className="sfr-sum tot" style={{border:'none',margin:0,padding:0}}><span>Total con IVA</span><span>{money(total)}</span></div>
        {planned!=null&&<div className="sfr-mut" style={{marginTop:-6}}>Lo programado: {money(planned)}{over>0&&<b style={{color:'#8F4300'}}> · pasa por {money(over)}</b>}</div>}
        {tried&&lacking>0&&<div className="sfr-miss" role="alert">{lacking===1?'A 1 concepto le falta la cotización.':'A '+lacking+' conceptos les falta la cotización.'} Súbela o marca «Aún no tengo cotización».</div>}
        {req.status==='submitted'?<Btn disabled={!list.length} onClick={()=>{nav.toast('Guardaste la corrección.');nav.back();}}>Listo</Btn>:<Btn disabled={!list.length} onClick={next}>Continuar</Btn>}</div>
      {ask&&<Sheet title={'¿Quitar «'+ask.description+'»?'} onClose={()=>setAsk(null)}><p className="sfr-mut2">Se quita de esta requisición.</p><div className="sfr-btns"><Btn kind="gray" onClick={()=>setAsk(null)}>Cancelar</Btn><Btn kind="dan" busy={busy} onClick={()=>remove(ask)}>Sí, quitar</Btn></div></Sheet>}</>;
  }
  const draftOf=(r,step)=>({id:r.id,version:r.version,name:r.name,planned_total:r.planned_total!=null?String(r.planned_total):null,needed_on:r.needed_on,budget_item_id:r.budget_item&&r.budget_item.id,locality:r.locality,justification:r.justification,beneficiaries:r.beneficiaries,secretariat_id:r.secretariat&&r.secretariat.id,step});
  function ConceptForm({nav,req,concept,onDone,onCancel}){
    const units=(nav.cats&&nav.cats.choices&&nav.cats.choices.unit)||[];
    const [f,setF]=useState(()=>({description:concept?concept.description:'',provider:concept?concept.provider:'',quantity:concept?String(Number(concept.quantity)):'',unit:concept?concept.unit:null,unit_price:concept?String(Number(concept.unit_price)):''}));
    const [vm,setVm]=useState(()=>concept?vatMode(concept.vat_rate):null),[pct,setPct]=useState(()=>concept&&vatMode(concept.vat_rate)==='otro'?String(Math.round(Number(concept.vat_rate)*100)):'');
    // Documento: un archivo con su tipo (cotización, factura, ticket o nota, u otro), o la casilla «Aún no tengo cotización».
    const [files,setFiles]=useState(concept?concept.quotes:[]),[types,setTypes]=useState(()=>Object.fromEntries((concept?concept.quotes:[]).map(x=>[x.id,x.doc_type||'cotizacion'])));
    const [dt,setDt]=useState(()=>(concept&&concept.quotes[0]&&concept.quotes[0].doc_type)||'cotizacion'),[nq,setNq]=useState(()=>!!(concept&&concept.no_quote));
    const [errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};
    const u=useUpload({requisitionId:req.id,kind:'quote',multiple:false,setFiles:upd=>{setFiles(upd);setErrs(e=>({...e,doc:null}));}});
    const pickDt=v=>{setDt(v);setTypes(t=>{const n={...t};files.forEach(x=>{n[x.id]=v;});return n;});};
    const rate=vatOf(vm,pct);
    const q=num(f.quantity),p=num(f.unit_price),sub=round2((q||0)*(p||0)),vat=round2(sub*(rate||0)),tot=round2(sub+vat);
    const save=async()=>{const e={};if(!f.description.trim())e.description='Escribe qué es.';if(!(q>0))e.quantity='Escribe la cantidad.';if(!f.unit)e.unit='Elige la unidad.';if(!(p>=0)||f.unit_price==='')e.unit_price='Escribe el precio.';
      if(!vm)e.vat='Elige el impuesto.';else if(rate===null)e.vat='Escribe el porcentaje: un número entero del 1 al 99.';
      if(!files.length&&!nq)e.doc='Sube el documento o marca «Aún no tengo cotización».';
      setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      const before=concept?concept.quotes.map(x=>x.id):[],now=files.map(x=>x.id);
      try{await R().command('SAVE_CONCEPT',{requisition_id:req.id,concept_id:concept?concept.id:undefined,concept_version:concept?concept.version:undefined,description:f.description,provider:f.provider,quantity:q,unit:f.unit,unit_price:p,vat_rate:rate,quote_file_ids:now.filter(x=>!before.includes(x)),remove_file_ids:before.filter(x=>!now.includes(x)),doc_types:Object.fromEntries(files.map(x=>[x.id,types[x.id]||dt])),no_quote:!files.length&&nq});await onDone();}catch(x){setError(x);}finally{setBusy(false);}};
    return <><Head title={concept?'Editar concepto':'Agregar concepto'} onBack={onCancel}/><main className="sfr-main">
      <div className="sfr-group">
        <Field label="Concepto" id="sf-c" error={errs.description}><input id="sf-c" className="sfr-input" maxLength={300} value={f.description} onChange={e=>set('description',e.target.value)}/></Field>
        <Field label="Proveedor" id="sf-p" hint="Es la tienda o persona a quien le compras."><input id="sf-p" className="sfr-input" maxLength={200} value={f.provider} onChange={e=>set('provider',e.target.value)}/></Field>
      </div>
      <div className="sfr-group">
        <div className="sfr-two"><Field label="Cantidad" id="sf-q" error={errs.quantity}><input id="sf-q" className="sfr-input" inputMode="decimal" value={f.quantity} onChange={e=>set('quantity',e.target.value.replace(/[^\d.]/g,''))}/></Field>
          <Field label="Unidad" id="sf-un" error={errs.unit}><Select id="sf-un" value={f.unit} onChange={v=>set('unit',v||null)} items={units} placeholder="Elige"/></Field></div>
        <Field label={'Precio de cada '+(f.unit?String(f.unit).toLowerCase():'pieza')+', sin IVA'} id="sf-up" error={errs.unit_price}><MoneyInput id="sf-up" value={f.unit_price} onChange={v=>set('unit_price',v)}/></Field>
        <Field label="Impuesto" hint="Búscalo en la cotización. Si dice «más IVA», elige IVA 16%. Ejemplo: $100 más IVA son $116. Si es otro, escribe el porcentaje." error={errs.vat}><VatPicker mode={vm} pct={pct} setMode={x=>{setVm(x);setErrs(e=>({...e,vat:null}));}} setPct={x=>{setPct(x);setErrs(e=>({...e,vat:null}));}}/></Field>
      </div>
      <div className="sfr-group"><div className="sfr-field"><div className="l">Documentación</div><div className="h">Elige qué documento es y súbelo en foto clara o PDF.</div>
        <Options cls="g2" label="Qué documento es" items={DOCS} value={dt} onChange={pickDt}/>
        {files.map(x=><FileChip key={x.id} file={x} ok note={DOC_READY[types[x.id]||dt]} onChange={u.up?null:u.choose}/>)}
        {u.up?<Uploading name={u.up}/>:!files.length&&<UpButtons u={u}/>}
        {files.length>0&&!u.up&&<button className="sfr-link gray" style={{alignSelf:'flex-start'}} onClick={()=>setFiles([])}><Ico name="trash" size={16}/>Quitar archivo</button>}
        {u.inputs}<UpError err={u.err}/>
        {!files.length&&!u.up&&<label className="sfr-check"><input type="checkbox" checked={nq} onChange={e=>{setNq(e.target.checked);setErrs(x=>({...x,doc:null}));}}/>Aún no tengo cotización</label>}
        {errs.doc&&<div className="e" role="alert"><Ico name="info" size={16}/>{errs.doc}</div>}</div></div>
      <ErrorNote error={error}/></main>
      <div className="sfr-foot"><div className="sfr-calc"><div className="sfr-sum"><span>{(q||0)+' × '+money(p||0)}</span><span>{money(sub)}</span></div><div className="sfr-sum"><span>{rate?'IVA '+pctText(rate):vm==='0'?'Sin IVA':'IVA'}</span><span>{money(vat)}</span></div><div className="sfr-sum tot"><span>Total</span><span>{money(tot)}</span></div><div className="sfr-mut">Se calcula solo.</div></div>
        <Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} disabled={!!u.up} onClick={save}>Guardar concepto</Btn></div></>;
  }
  function Step3({nav,req,reload,setStep,saved}){
    const m=nav.home&&nav.home.member;const sig=useSig(m);const [busy,setBusy]=useState(false),[error,setError]=useState(null);const action=useRef(R().uuid());
    const list=(req.concepts||[]).filter(c=>c.status!=='removed');const sub=round2(list.reduce((a,c)=>a+Number(c.subtotal),0)),vat=round2(list.reduce((a,c)=>a+Number(c.vat),0)),total=round2(sub+vat);
    const planned=req.planned_total!=null?Number(req.planned_total):null;const over=planned!=null?round2(total-planned):0;
    const send=async()=>{setBusy(true);setError(null);try{const d=await R().command('SUBMIT',{id:req.id,version:req.version,action_id:action.current,...sig.payload()});
      const done=d.replayed?await R().command('GET',{id:req.id}):d;nav.refreshHome();nav.replace({name:'sent',detail:done});}catch(e){setError(e);if(e.code==='SF_VERSION_CONFLICT')await reload();}finally{setBusy(false);}};
    const later=()=>{nav.toast('Tu borrador quedó guardado.');nav.back();};
    return <><StepHead n={3} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><div><h2 style={{fontSize:24,margin:0}}>Revisa y envía</h2><p className="sfr-mut2">Si algo está mal, toca «Cambiar».</p></div>
      <section className="sfr-hero"><div className="n">{req.name}</div><div className="big">{money(total)}</div>{req.needed_on&&<div className="s">Para el {fullDate(req.needed_on)}</div>}<div className="sfr-hero-t"><div><b>Subtotal</b><span>{money(sub)}</span></div><div><b>IVA</b><span>{money(vat)}</span></div></div></section>
      {over>0&&<div className="sfr-note warn"><b>Pasa de lo programado por {money(over)}.</b> Lo programado es {money(planned)}. Puedes enviarla: quien autoriza lo verá y decide.</div>}
      <section><div className="sfr-sec"><h2>Lo que vas a comprar</h2><button className="sfr-link" onClick={()=>setStep(2)}>Cambiar</button></div><div className="sfr-card" style={{padding:'4px 16px'}}>{list.map((c,i)=><div key={c.id} style={{display:'flex',gap:12,alignItems:'center',padding:'12px 0',borderTop:i?'1px solid #E6EAF1':'none'}}><div style={{flex:1,minWidth:0}}><div style={{fontSize:16,fontWeight:800}}>{c.description}</div><div className="sfr-mut">{line(c)}</div>{c.no_quote&&!c.quotes.length&&<div style={{marginTop:4}}><Tag tone="warn" icon="info">Sin cotización</Tag></div>}</div><div style={{fontSize:16,fontWeight:900,fontVariantNumeric:'tabular-nums'}}>{money(c.total)}</div></div>)}</div></section>
      <section><div className="sfr-sec"><h2>Lo que necesitas</h2><button className="sfr-link" onClick={()=>setStep(1)}>Cambiar</button></div><div className="sfr-card"><div className="sfr-kv2">
        <div><b>Partida</b><span>{req.budget_item&&req.budget_item.name}</span></div><div><b>Localidad</b><span>{req.locality}</span></div>
        <div><b>Monto programado</b><span>{planned!=null?money(planned):'Falta'}</span></div><div><b>Para el día</b><span>{fullDate(req.needed_on)}</span></div>
        {req.beneficiaries!=null&&<div><b>Personas beneficiadas</b><span>{req.beneficiaries}</span></div>}
        {req.secretariat&&m&&m.secretariat&&req.secretariat.id!==m.secretariat.id&&<div><b>Para la secretaría</b><span>{req.secretariat.name}</span></div>}
        <div className="full"><b>Justificación</b><span>{req.justification}</span></div></div></div></section>
      <section className="sfr-card"><SignatureChoice member={m} {...sig}/><div className="sfr-mut" style={{marginTop:8}}>{m&&m.name}, {fullDate(new Date())}</div></section>
      {error&&<div className="sfr-note err" role="alert">{error.code==='SF_UNAVAILABLE'?<>No hay conexión y no se envió.<div style={{fontWeight:600}}>Tu borrador está guardado. Revisa tu internet y toca «Intentar de nuevo».</div></>:R().message(error)}</div>}</main>
      <div className="sfr-foot"><Btn icon="sign" busy={busy} disabled={!sig.ready||!list.length} onClick={send}>{error&&error.code==='SF_UNAVAILABLE'?'Intentar de nuevo':'Enviar requisición'}</Btn></div></>;
  }
  function Sent({nav,route}){const d=route.detail,a=(d.authorizers||[])[0];const who=a?first(a.name):'El autorizador';
    return <><main className="sfr-main" style={{paddingTop:'max(32px, env(safe-area-inset-top))'}}><div style={{textAlign:'center'}}><span className="sfr-okc" aria-hidden="true"><Ico name="check" size={38}/></span><h2 style={{fontSize:24,margin:0}}>Tu requisición ya se envió</h2><p className="sfr-mut2">No tienes que hacer nada por ahora.</p></div>
      <section className="sfr-hero"><div className="n">{d.name}</div><div className="big">{money(d.total)}</div><div className="s">Folio{d.is_test?' de prueba':''} {d.folio}</div></section>
      {a&&<div className="sfr-card" style={{padding:'12px 16px'}}><Person p={a} sub="Revisa lo programado y los datos"/></div>}
      <section><h2>Qué sigue</h2><div className="sfr-card"><Steps items={[{t:'La enviaste',st:true},{t:who+' la revisa',w:'Ahora',s:'Ve lo programado y que los datos estén bien. Te avisaremos cuando responda.',st:'now'},{t:'Si la autoriza, haces la compra',s:'Pide y guarda tu comprobante.'},{t:'Subes la foto del comprobante',s:'Finanzas lo revisa y se cierra.'}]}/></div></section></main>
      <div className="sfr-foot"><Btn onClick={nav.close}>Volver a Inicio</Btn><button className="sfr-link" style={{alignSelf:'center'}} onClick={()=>nav.reset({name:'mine'})}>Ver mis requisiciones</button></div><Confetti/></>;
  }

  // ───────────── Detalle de quien pide (25 · 26): resumen, comprobantes, en qué va, conversación ─────────────
  function Own({nav,r,d,act,setSheet,mode}){
    const own=r.mine;const reqs=r.messages.filter(x=>x.kind==='requirement'&&!x.resolved_at);const appr=r.concepts.filter(c=>c.status==='approved');const extra=r.concepts.filter(c=>c.added_after_approval&&c.status!=='approved'&&c.status!=='removed');
    const [busy,setBusy]=useState(false);
    const dup=async()=>{setBusy(true);try{const x=await R().command('DUPLICATE',{id:r.id,action_id:R().uuid()});nav.toast('Se creó una copia. Al enviarla recibe su propio folio.');nav.replace({name:'wizard',id:x.id,step:1});}catch(e){nav.toast(R().message(e));}finally{setBusy(false);}};
    const st=STATE[r.state]||STATE.review;const done=r.counts.approved>0;const approver=(r.concepts.find(c=>c.decided_by&&c.status==='approved')||{}).decided_by;
    const when=done&&r.decided_at?'Autorizada el '+shortDate(r.decided_at)+(approver?' por '+approver.name:''):r.submitted_at?'Enviada el '+shortDate(r.submitted_at):'Aún sin enviar';
    const proved=Number(r.proved_total||0);
    // Lo que ya regresó (devoluciones registradas; «No aplica» no es dinero que regresó). Lo de un concepto autorizado baja lo que falta.
    const sets=((r.followup&&r.followup.settlements)||[]).filter(x=>x.kind==='return');const apprIds=appr.map(c=>c.id);
    const back=round2(sets.filter(x=>!x.waived).reduce((a,x)=>a+Number(x.amount),0));
    const settled=sets.filter(x=>apprIds.includes(x.concept_id)).reduce((a,x)=>a+Number(x.amount),0);
    const left=Math.max(0,round2(Number(r.approved_total||0)-proved-settled));
    const row=(icon,label,onClick,extraCls,chev=true,key)=><button key={key} className={'sfr-rowlink'+(extraCls?' '+extraCls:'')} disabled={key==='dup'&&busy} onClick={onClick}><Ico name={icon} size={20}/><span style={{flex:1,minWidth:0}}>{label}</span>{chev&&<Ico name="chevR" size={17}/>}</button>;
    return <><Head title="Detalle" sub={r.folio||'Aún sin folio'} onBack={nav.back}/><main className="sfr-main">
      <section className="sfr-hero"><span className="chip"><Ico name={st.icon} size={15}/>{st.label}</span><div className="n">{r.name}</div><div className="big">{money(done?r.approved_total:r.total)}</div><div className="s">{when}{r.is_test&&' · prueba'}</div>
        {done&&r.approved_total!==r.total&&<div className="s">Pediste {money(r.total)}</div>}{!done&&r.planned_total!=null&&<div className="s">Lo programado: {money(r.planned_total)}</div>}
        {done&&<div className="sfr-hero-t"><div><b>Comprobado</b><span>{money(proved)}</span></div>{left<=0&&back>0?<div><b>Regresó</b><span>{money(back)}</span></div>:<div><b>Falta</b><span>{money(left)}</span></div>}</div>}<FinalValue v={r.final_value}/></section>
      {own&&r.info_open&&r.last_question&&<div className="sfr-note warn"><div><b>{r.last_question.author&&r.last_question.author.name}</b> {r.last_question.correction?'te pide corregir tu requisición':'te preguntó'}</div><div className="sfr-quote">«{r.last_question.body}»</div><div className="sfr-btns" style={{flexDirection:'column'}}>{r.can.edit&&<Btn kind="sec" icon="pencil" onClick={()=>nav.go({name:'correct',id:r.id})}>Corregir requisición</Btn>}<Btn kind="sec" icon="message" onClick={()=>nav.go({name:'chat',id:r.id})}>Responder en la conversación</Btn></div></div>}
      {own&&reqs.map(x=><div key={x.id} className="sfr-note warn"><div><b>{x.author&&x.author.name}</b> te pide algo</div>{x.concept&&<div className="sfr-mut2">Sobre «{x.concept}»</div>}<div className="sfr-quote">«{x.body}»</div><div className="sfr-btns" style={{flexDirection:'column'}}><Btn kind="ok" icon="check" onClick={()=>act('RESOLVE_REQUIREMENT',{message_id:x.id},'Listo: lo marcaste como atendido.')}>Ya lo atendí</Btn><Btn kind="sec" icon="message" onClick={()=>nav.go({name:'chat',id:r.id})}>Responder en la conversación</Btn></div></div>)}
      {r.status==='deleted'&&<div className="sfr-note err">Esta requisición está borrada.{r.can.undelete&&<div><button className="sfr-link" onClick={()=>act('UNDELETE',{id:r.id},'Recuperaste la requisición.')}>Recuperar requisición</button></div>}</div>}
      {own&&appr.length>0&&['approved','to_prove'].includes(r.state)&&(()=>{const k=r.proof_deadline;const x=dueOf(k&&k.due_on,k&&k.days_left);
        return <div className="sfr-card" style={{display:'flex',alignItems:'center',gap:12}}><Ico name="clock" size={22}/><div style={{flex:1,minWidth:0}}><div className="sfr-mut">Fecha límite para comprobar</div><div style={{fontSize:17,fontWeight:800}}>{k?fullDate(k.due_on):'Sin fecha límite'}</div></div>{(x.late||x.soon)&&<DueTag due={k.due_on} left={k.days_left}/>}</div>;})()}
      {appr.length>0&&own?<section><div className="sfr-sec"><h2>Comprobantes</h2><span className="c">{r.counts.proved} de {appr.length} listos</span></div><div className="sfr-list">{appr.map(c=>{const locked=c.receipts.some(x=>x.status==='accepted');return <ConceptCard key={c.id} c={c}>
          {c.receipts.map(x=><Receipt key={x.id} x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet}/>)}
          {c.proof!=='accepted'&&c.proof!=='in_review'&&r.can.prove&&<Btn kind="sec" icon="upload" onClick={()=>nav.go({name:'receipt',id:r.id,concept_id:c.id})}>{c.receipts.length?'Subir otro comprobante':'Subir comprobante'}</Btn>}
          {c.change&&c.change.status==='pending'?<div className="sfr-mut2">Pediste {c.change.kind==='change'?'cambiarlo':'quitarlo'}: espera la decisión.</div>:r.can.request_change&&!locked&&c.proof!=='accepted'&&<button className="sfr-link" style={{alignSelf:'flex-start'}} onClick={()=>nav.go({name:'change',id:r.id,concept_id:c.id})}><Ico name="pencil" size={16}/>Pedir un cambio</button>}
          <ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></ConceptCard>;})}
          {extra.map(c=><ConceptCard key={c.id} c={c}>{c.receipts.map(x=><Receipt key={x.id} x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet} locked/>)}</ConceptCard>)}</div>
        {r.can.prove&&r.state!=='closed'&&<div style={{marginTop:12}}><Btn kind="sec" icon="plus" onClick={()=>nav.go({name:'expense',id:r.id})}>Agregar un gasto que no estaba</Btn></div>}</section>
      :<section><h2>Conceptos</h2><div className="sfr-list">{r.concepts.filter(c=>c.status!=='removed'||!own).map(c=><ConceptCard key={c.id} c={c}><QuoteButtons c={c}/><ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></ConceptCard>)}</div></section>}
      {!own&&<Summary r={r}/>}
      {r.status==='submitted'&&<Timeline r={r}/>}
      {r.status!=='draft'&&r.can.message&&<ChatPreview r={r} nav={nav}/>}
      <div className="sfr-card sfr-rows">{row('clock','Historial de cambios',()=>nav.go({name:'history',id:r.id}),'',true,'his')}
        {r.can.duplicate&&row('copy',busy?'Un momento…':'Duplicar requisición',dup,'',true,'dup')}
        {r.can.delete&&r.status==='submitted'&&row('trash','Borrar requisición',()=>setSheet(<ReasonSheet title="¿Borrar esta requisición?" ask="¿Por qué la borras?" examples={['Ya no se necesita','La hice por error','Voy a hacer otra']} info="Puedes recuperarla después. Queda en el historial." cta="Sí, borrar" danger onClose={()=>setSheet(null)} onSend={async t=>{await act('DELETE',{id:r.id,version:r.version,reason:t},'Borraste la requisición.');}}/>),'red',false,'del')}</div>
    </main></>;
  }
  // Comprobante: aceptado = con candado, ya no se corrige ni se quita.
  const RECEIPT={in_review:['En revisión con Finanzas','#FEF0E0','#8F4300'],returned:['Devuelto','#FDE8E8','#B71C1C'],accepted:['Aceptado','#E6F4EA','#1F6B3A']};
  function Receipt({x,c,r,nav,act,setSheet,review,locked}){const s=locked&&x.status==='in_review'?(c.status==='pending'?['Espera que se autorice','#FEF0E0','#8F4300']:['No se autorizó','#E2E6EE','#3D4A66']):RECEIPT[x.status]||RECEIPT.in_review;
    const can=r.mine&&r.can.prove&&!locked&&x.status!=='accepted';
    return <div className="sfr-rc">{x.files.map(f=><FileChip key={f.id} file={f} strike={x.status==='returned'}/>)}
      <div className="sfr-mut">{x.folio?'Folio '+x.folio:'Sin folio'} · {money(x.total)} · {shortDate(x.paid_on)} · {(PAY.find(p=>p.id===x.payment)||{}).label}{x.refund?' · reembolso':''}</div>
      <div><span className="sfr-badge" style={{background:s[1],color:s[2]}}>{x.status==='accepted'&&!locked&&<Ico name="lock" size={14}/>}{s[0]}</span>{x.status==='accepted'&&r.mine&&<span className="sfr-mut"> · Ya no se puede cambiar</span>}</div>
      {x.status==='returned'&&<div className="sfr-note err" style={{padding:'10px 12px'}}>Finanzas lo devolvió: «{[...(x.return_reasons||[]),x.return_note].filter(Boolean).join('. ')}»</div>}
      {can&&<div className="sfr-rc-a"><button className="sfr-link" onClick={()=>nav.go({name:'receipt',id:r.id,concept_id:c.id,receipt_id:x.id})}><Ico name="pencil" size={16}/>Corregir</button><button className="sfr-link gray" onClick={()=>setSheet(<Sheet title="¿Quitar este comprobante?" onClose={()=>setSheet(null)}>{x.files.map(f=><div key={f.id} className="sfr-file"><Ico name="doc" size={18}/><span>{f.name}</span></div>)}<p className="sfr-mut2">Dejará de contar como comprobante de «{c.description}». Queda en el historial y Finanzas verá que lo quitaste.</p><div className="sfr-btns"><Btn kind="gray" onClick={()=>setSheet(null)}>Cancelar</Btn><Btn kind="dan" onClick={async()=>{try{await act('REMOVE_RECEIPT',{receipt_id:x.id},'Quitaste el comprobante.');setSheet(null);}catch(e){nav.toast(R().message(e));}}}>Sí, quitar</Btn></div></Sheet>)}><Ico name="trash" size={16}/>Quitar</button></div>}
      {review&&r.can.review_receipts&&x.status==='in_review'&&<div className="sfr-btns"><Btn kind="ok" icon="check" onClick={()=>act('REVIEW_RECEIPT',{receipt_id:x.id,receipt_version:x.version,decision:'accept'},'Comprobante aceptado.').catch(e=>nav.toast(R().message(e)))}>Aceptar</Btn><Btn kind="dan" onClick={()=>setSheet(<ReasonSheet title="Devolver comprobante" ask="¿Qué debe corregir?" examples={['La foto no se lee','Falta el PDF de la factura','Falta el archivo XML de la factura','El total no coincide','La factura no está a nombre del sindicato']} who={r.requester&&r.requester.name} cta="Devolver" danger onClose={()=>setSheet(null)} onSend={t=>act('REVIEW_RECEIPT',{receipt_id:x.id,receipt_version:x.version,decision:'return',note:t},'Se le avisó para que lo corrija.')}/>)}>Devolver</Btn></div>}</div>;}

  // ── Comprobante · gasto agregado · cambio de algo autorizado (27 · 28 · 30) ──
  function ReceiptFields({f,set,errs}){return <>
    <Field label="¿Qué tienes?" error={errs.kind}><Options cls="g2" label="¿Qué tienes?" items={[{id:'factura',label:'Factura'},{id:'ticket',label:'Ticket o nota'}]} value={f.kind} onChange={v=>set('kind',v)}/></Field>
    {f.kind==='factura'&&<Field label="Folio de la factura" id="sf-fo" hint="Viene arriba a la derecha. Ej. A-1452"><input id="sf-fo" className="sfr-input" maxLength={60} value={f.folio} onChange={e=>set('folio',e.target.value)}/></Field>}
    <Field label="Total pagado" id="sf-to" error={errs.total}><MoneyInput id="sf-to" value={f.total} onChange={v=>set('total',v)}/></Field>
    <Field label="Fecha de pago" id="sf-pd" error={errs.paid_on}><input id="sf-pd" type="date" className="sfr-input" max={today()} value={f.paid_on} onChange={e=>set('paid_on',e.target.value)}/></Field>
    <Field label="¿Cómo pagaste?" error={errs.payment}><Options label="¿Cómo pagaste?" items={PAY} value={f.payment} onChange={v=>set('payment',v)}/></Field>
    <Field label="¿Hubo reembolso?" hint="Elige «Sí» si pagaste con tu dinero y Finanzas te lo tiene que devolver." error={errs.refund}><Options cls="g2" label="¿Hubo reembolso?" items={[{id:true,label:'Sí, pagué yo'},{id:false,label:'No'}]} value={f.refund} onChange={v=>set('refund',v)}/></Field></>;}
  function checkReceipt(f,files){const e={};if(!files.length)e.files='Falta el archivo.';if(!f.kind)e.kind='Elige si es factura o ticket.';if(!(num(f.total)>0))e.total='Escribe el total y la fecha que vienen en el comprobante.';if(!f.paid_on)e.paid_on='Escribe la fecha.';if(!f.payment)e.payment='Elige cómo pagaste.';if(f.refund===null)e.refund='Elige «Sí» o «No».';return e;}
  function FilesField({r,files,setFiles,setErrs,errs}){return <div className="sfr-group"><div className={errs.files?'sfr-field err':''} style={{display:'flex',flexDirection:'column',gap:6}}><Uploader requisitionId={r.id} kind="receipt" files={files} setFiles={x=>{setFiles(x);setErrs(e=>({...e,files:null}));}} multiple accept="application/pdf,image/*,.xml,application/xml,text/xml" label="Archivo"/><div className="sfr-mut">El PDF de la factura, o una foto donde se lean el total y la fecha.</div>{errs.files&&<div className="e" role="alert"><Ico name="info" size={16}/>{errs.files}</div>}</div></div>;}
  function ReceiptForm({nav,route}){
    const d=useDetail(route.id);const r=d.data;const c=r&&r.concepts.find(x=>x.id===route.concept_id);const old=c&&route.receipt_id?c.receipts.find(x=>x.id===route.receipt_id):null;
    const [f,setF]=useState(null),[files,setFiles]=useState([]),[fix,setFix]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    useEffect(()=>{if(!c||f)return;setF(old?{kind:old.kind,folio:old.folio||'',total:String(Number(old.total)),paid_on:old.paid_on,payment:old.payment,refund:old.refund}:{kind:null,folio:'',total:'',paid_on:'',payment:null,refund:null});setFiles(old?old.files:[]);},[c&&c.id]);
    if(!r||!c||!f)return <><Head title="Subir comprobante" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};
    const send=async()=>{const e=checkReceipt(f,files);setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      const before=old?old.files.map(x=>x.id):[],now=files.map(x=>x.id);
      try{await R().command('SAVE_RECEIPT',{concept_id:c.id,receipt_id:old?old.id:undefined,receipt:{kind:f.kind,folio:f.kind==='factura'?f.folio:'',total:num(f.total),paid_on:f.paid_on,payment:f.payment,refund:f.refund,note:old&&fix.length?fix.join('. '):undefined},file_ids:now.filter(x=>!before.includes(x)),remove_file_ids:before.filter(x=>!now.includes(x))});
        nav.toast(old?'Guardaste la corrección.':'Enviaste tu comprobante. Finanzas lo revisa.');nav.refreshHome();nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    return <><Head title={old?'Corregir comprobante':'Subir comprobante'} onBack={nav.back}/><main className="sfr-main"><section className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-mut">Comprobante de</div><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">Autorizado</div></div></section>
      <FilesField r={r} files={files} setFiles={setFiles} setErrs={setErrs} errs={errs}/>
      <div className="sfr-group"><ReceiptFields f={f} set={set} errs={errs}/></div>
      {old&&<div className="sfr-group"><Field label="¿Qué corregiste?" hint="Finanzas lo verá en la conversación."><div className="sfr-opts">{['Cambié el archivo','Puse mal el total','Puse mal la fecha'].map(t=><button key={t} type="button" className="sfr-opt" aria-pressed={fix.includes(t)} onClick={()=>setFix(x=>x.includes(t)?x.filter(y=>y!==t):[...x,t])}>{t}</button>)}</div></Field></div>}
      <ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={send}>{old?'Guardar corrección':'Enviar comprobante'}</Btn></div></>;
  }
  function ExpenseForm({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [what,setWhat]=useState(''),[why,setWhy]=useState(''),[f,setF]=useState({kind:null,folio:'',total:'',paid_on:'',payment:null,refund:null}),[files,setFiles]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    if(!r)return <><Head title="Agregar un gasto" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};const authorizer=(r.readers.find(p=>!r.requester||p.id!==r.requester.id)||{}).name||'Quien autoriza';
    const send=async()=>{const e=checkReceipt(f,files);if(!what.trim())e.what='Escribe qué compraste.';if(!why.trim())e.why='Escribe por qué no estaba.';setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('ADD_EXPENSE',{requisition_id:r.id,description:what.trim(),reason:why.trim(),receipt:{kind:f.kind,folio:f.kind==='factura'?f.folio:'',total:num(f.total),paid_on:f.paid_on,payment:f.payment,refund:f.refund},file_ids:files.map(x=>x.id)});nav.toast('Lo enviaste para autorizar.');nav.refreshHome();nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    return <><Head title="Agregar un gasto" onBack={nav.back}/><main className="sfr-main"><div className="sfr-note warn"><b>Es para algo que no pediste</b> en la requisición. {authorizer} tiene que autorizarlo antes de que Finanzas lo revise.</div>
      <div className="sfr-group"><Field label="¿Qué compraste?" id="sf-w" error={errs.what}><input id="sf-w" className="sfr-input" maxLength={300} value={what} onChange={e=>{setWhat(e.target.value);setErrs(x=>({...x,what:null}));}}/></Field>
        <Field label="¿Por qué no estaba en la requisición?" id="sf-y" error={errs.why}><textarea id="sf-y" className="sfr-input" maxLength={1000} value={why} onChange={e=>{setWhy(e.target.value);setErrs(x=>({...x,why:null}));}}/></Field></div>
      <FilesField r={r} files={files} setFiles={setFiles} setErrs={setErrs} errs={errs}/>
      <div className="sfr-group"><ReceiptFields f={f} set={set} errs={errs}/></div><ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={send}>Enviar para autorizar</Btn></div></>;
  }
  function ChangeForm({nav,route}){
    // Algo autorizado no se cambia directo: se pide y lo decide quien tenga el permiso de editar o quitar autorizados.
    const d=useDetail(route.id);const r=d.data;const c=r&&r.concepts.find(x=>x.id===route.concept_id);
    const [kind,setKind]=useState(null),[q,setQ]=useState(''),[p,setP]=useState(''),[vm,setVm]=useState(null),[pct,setPct]=useState(''),[why,setWhy]=useState(''),[files,setFiles]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    useEffect(()=>{if(c){setQ(String(Number(c.quantity)));setP(String(Number(c.unit_price)));setVm(vatMode(c.vat_rate));setPct(vatMode(c.vat_rate)==='otro'?String(Math.round(Number(c.vat_rate)*100)):'');}},[c&&c.id]);
    if(!r||!c)return <><Head title="Pedir un cambio" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const v=vatOf(vm,pct);
    const send=async()=>{const e={};if(!kind)e.kind='Elige qué quieres hacer.';if(!why.trim())e.why='Escribe el motivo.';if(kind==='change'&&(!(num(q)>0)||!(num(p)>=0)))e.values='Revisa la cantidad y el precio.';if(kind==='change'&&v===null)e.vat='Escribe el porcentaje: un número entero del 1 al 99.';setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('REQUEST_CHANGE',{concept_id:c.id,kind,reason:why.trim(),...(kind==='change'?{quantity:num(q),unit_price:num(p),vat_rate:v}:{}),file_ids:files.map(x=>x.id)});nav.toast('Listo: se avisó a quien decide los cambios.');nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    const tot=round2(round2((num(q)||0)*(num(p)||0))*(1+(v||0)));
    return <><Head title="Pedir un cambio" onBack={nav.back}/><main className="sfr-main"><section className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">{line(c)} · Autorizado</div></div></section>
      <p className="sfr-mut2">Este concepto ya está autorizado. El cambio se aplica cuando lo apruebe quien decide los cambios; mientras, sigue como está.</p>
      <div className="sfr-group"><Field label="¿Qué quieres hacer?" error={errs.kind}><Options col label="¿Qué quieres hacer?" items={[{id:'change',label:'Cambiar cantidad o precio'},{id:'remove',label:'Quitar este concepto'}]} value={kind} onChange={x=>{setKind(x);setErrs(e=>({...e,kind:null}));}}/></Field></div>
      {kind==='change'&&<div className="sfr-group"><Field label="Cantidad" id="sf-cq" error={errs.values}><input id="sf-cq" className="sfr-input" inputMode="decimal" value={q} onChange={e=>setQ(e.target.value.replace(/[^\d.]/g,''))}/></Field><Field label="Precio de cada pieza, sin IVA" id="sf-cp"><MoneyInput id="sf-cp" value={p} onChange={setP}/></Field>
        <Field label="Impuesto" error={errs.vat}><VatPicker mode={vm} pct={pct} setMode={x=>{setVm(x);setErrs(e=>({...e,vat:null}));}} setPct={x=>{setPct(x);setErrs(e=>({...e,vat:null}));}}/></Field><div className="sfr-sum tot"><span>Nuevo total</span><span>{money(tot)}</span></div><Uploader requisitionId={r.id} kind="quote" files={files} setFiles={setFiles} label="Cotización nueva (opcional)"/></div>}
      <div className="sfr-group"><Field label="¿Por qué?" id="sf-cw" error={errs.why}><textarea id="sf-cw" className="sfr-input" maxLength={1000} value={why} onChange={e=>{setWhy(e.target.value);setErrs(x=>({...x,why:null}));}}/></Field></div>
      <ErrorNote error={error}/></main><div className="sfr-foot"><Btn busy={busy} onClick={send}>Enviar para que lo decidan</Btn></div></>;
  }
  // Corregir requisición cuando te preguntaron algo (antes de que se apruebe nada).
  function Correct({nav,route}){return <Wizard nav={nav} route={{...route,step:1}}/>;}

  Object.assign(SFR,{TODO_ICON,SECTIONS,sectionOf,mineSub,MineCard,Mine,Wizard,StepHead,Step1,DocStatus,Step2,draftOf,ConceptForm,Step3,Sent,Own,RECEIPT,Receipt,ReceiptFields,checkReceipt,FilesField,ReceiptForm,ExpenseForm,ChangeForm,Correct});
  Object.assign(SFR.screens,{mine:Mine,wizard:Wizard,sent:Sent,receipt:ReceiptForm,expense:ExpenseForm,change:ChangeForm,correct:Correct});
})();
