// H-SUTIFINANZAS-REQUISICIONES-001 · Requisiciones de SUTIFINANZAS (pantallas 01–42 y estados del diseño).
// Una tarjeta en Inicio abre el módulo en su propia capa (no agrega rutas a la app). La base de datos decide
// qué ve y qué puede hacer cada persona: aquí sólo se pintan las banderas «can» que devuelve.
(function(){
  const {useState,useEffect,useRef,useCallback,useMemo}=React;
  const R=()=>window.SutifinanzasRequisiciones;
  const Ico=(p)=>React.createElement(window.Icon,p);
  const TZ='America/Hermosillo';
  const STATE={
    draft:{label:'Borrador',bg:'#EEF1F6',fg:'#3D4A66',icon:'pencil',next:'termínala y envíala.'},
    review:{label:'En revisión',bg:'#FDF4E3',fg:'#7D5108',icon:'clock',next:'espera la respuesta del autorizador.'},
    info:{label:'Requiere información',bg:'#FFF0E0',fg:'#8F4300',icon:'message',next:'responde lo que te preguntaron.'},
    approved:{label:'Aprobada',bg:'#E6F5EE',fg:'#12704B',icon:'checkCircle',next:'haz la compra y guarda tu comprobante.'},
    to_prove:{label:'Por comprobar',bg:'#E8F0FE',fg:'#2456C7',icon:'receipt',next:'sube la foto o el PDF de tu comprobante.'},
    receipt_review:{label:'Comprobante en revisión',bg:'#FDF4E3',fg:'#7D5108',icon:'clock',next:'Finanzas revisa tu comprobante.'},
    closed:{label:'Cerrada',bg:'#EEF1F6',fg:'#14213D',icon:'check',next:'nada. Ya terminaste.'},
    rejected:{label:'Rechazada',bg:'#FDEAEA',fg:'#B3261E',icon:'ban',next:'lee el motivo. Puedes hacer otra requisición.'},
    deleted:{label:'Borrada',bg:'#EEF1F6',fg:'#5A6378',icon:'trash',next:'puedes recuperarla.'},
  };
  const VAT=[{id:0.16,label:'16%'},{id:0.08,label:'8% frontera'},{id:0,label:'Sin IVA'}];
  const PAY=[{id:'efectivo',label:'Efectivo'},{id:'tarjeta',label:'Tarjeta'},{id:'transferencia',label:'Transferencia'}];
  const money=v=>R().money(v);
  const first=n=>String(n||'').trim().split(/\s+/)[0]||'';
  const num=v=>{const n=Number(String(v??'').replace(/[$,\s]/g,''));return Number.isFinite(n)?n:NaN;};
  const round2=v=>Math.round((v+Number.EPSILON)*100)/100;
  const qtyText=c=>{const q=Number(c.quantity);return (Number.isInteger(q)?q:q.toLocaleString('es-MX'))+' '+String(c.unit||'').toLowerCase()+(q===1?'':'s');};
  const vatText=r=>Number(r)===0.16?' + IVA 16%':Number(r)===0.08?' + IVA 8%':'';
  const line=c=>qtyText(c)+' × '+money(c.unit_price)+vatText(c.vat_rate);
  function dayKey(v){return new Date(v).toLocaleDateString('en-CA',{timeZone:TZ});}
  function dateText(v,opts){if(!v)return '';const d=/^\d{4}-\d{2}-\d{2}$/.test(v)?new Date(v+'T12:00:00'):new Date(v);return d.toLocaleDateString('es-MX',Object.assign({timeZone:TZ,day:'numeric',month:'long'},opts||{}));}
  const fullDate=v=>dateText(v,{year:'numeric'});
  const shortDate=v=>dateText(v,{month:'short'}).replace('.','');
  const timeText=v=>new Date(v).toLocaleTimeString('es-MX',{timeZone:TZ,hour:'numeric',minute:'2-digit'});
  function daysAgo(v){if(!v)return 0;const a=new Date(dayKey(new Date())+'T12:00:00'),b=new Date(dayKey(v)+'T12:00:00');return Math.round((a-b)/86400000);}
  function waitText(v){const d=daysAgo(v);return d<=0?'Llegó hoy':d===1?'Espera desde ayer':'Espera hace '+d+' días';}
  function whenText(prefix,v){const d=daysAgo(v);return prefix+(d<=0?' hoy':d===1?' ayer':' el '+shortDate(v));}
  const today=()=>dayKey(new Date());

  // ───────────── estilos (sólo dentro de la capa del módulo) ─────────────
  const CSS=`.sfr{position:fixed;inset:0;z-index:10000;background:#F2F3F5;color:#14213D;font-family:Nunito,var(--font-family,system-ui),sans-serif;line-height:1.45;display:flex;justify-content:center}
.sfr *{box-sizing:border-box}.sfr button,.sfr input,.sfr textarea,.sfr select{font:inherit;color:inherit}
.sfr-col{position:relative;width:100%;max-width:560px;height:100%;display:flex;flex-direction:column;background:#F2F3F5;overflow:hidden}
@media(min-width:900px){.sfr{background:rgba(20,33,61,.38)}.sfr-col{box-shadow:0 20px 60px -20px rgba(20,33,61,.6)}}
.sfr-screen{position:absolute;inset:0;display:flex;flex-direction:column;animation:sfr-in .22s cubic-bezier(.2,0,0,1) both}
@keyframes sfr-in{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.sfr-screen,.sfr-sheet,.sfr-back,.sfr-toast{animation:none!important}}
.sfr-head{flex:0 0 auto;background:#fff;border-bottom:1px solid #E6EAF1;padding:12px 16px;display:flex;align-items:center;gap:12px;padding-top:max(12px,env(safe-area-inset-top))}
.sfr-head h1{margin:0;font-size:20px;font-weight:900;letter-spacing:-.01em;flex:1;min-width:0}.sfr-head .sub{font-size:14px;font-weight:700;color:#5A6378}
.sfr-icon{flex:0 0 auto;width:48px;height:48px;border:none;border-radius:14px;background:#EEF1F6;display:grid;place-items:center;cursor:pointer}
.sfr-main{flex:1 1 0;min-height:0;overflow-y:auto;padding:22px 16px 28px;display:flex;flex-direction:column;gap:22px;scrollbar-width:none}
.sfr-foot{flex:0 0 auto;background:#fff;border-top:1px solid #E6EAF1;padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px}
.sfr h2{margin:0 0 12px;font-size:18px;font-weight:900;letter-spacing:-.01em}.sfr p{margin:0}
.sfr-card{background:#fff;border-radius:22px;padding:16px;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px}
.sfr-list{display:flex;flex-direction:column;gap:12px}
.sfr-item{width:100%;padding:16px;border:none;border-radius:20px;background:#fff;text-align:left;cursor:pointer;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px;display:block}
.sfr-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.sfr-row .t{font-size:17px;font-weight:800;line-height:1.3;min-width:0}.sfr-row .m{flex:0 0 auto;font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}
.sfr-mut{font-size:14px;font-weight:600;color:#5A6378}.sfr-mut2{font-size:15px;font-weight:600;color:#4F586C}
.sfr-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 11px 4px 8px;border-radius:99px;font-size:14px;font-weight:800}
.sfr-btn{min-height:52px;border:none;border-radius:16px;padding:0 18px;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;width:100%}
.sfr-btn.pri{background:linear-gradient(145deg,#d11f3a,#910022);color:#fff;box-shadow:rgba(20,33,61,.55) 0 10px 20px -10px}
.sfr-btn.sec{background:#EEF1F6;color:#14213D}.sfr-btn.dan{background:#FDEAEA;color:#B3261E}.sfr-btn.ok{background:#E6F5EE;color:#12704B}
.sfr-btn[disabled]{opacity:.5;cursor:default}.sfr-btns{display:flex;gap:10px}.sfr-btns>*{flex:1}
.sfr-link{border:none;background:none;padding:10px 0;min-height:44px;font-weight:800;font-size:15px;color:#910022;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.sfr-todo{width:100%;min-height:76px;padding:14px 0;border:none;background:none;text-align:left;display:flex;align-items:center;gap:14px;cursor:pointer}
.sfr-todo+.sfr-todo{border-top:1px solid #E6EAF1}.sfr-todo .ic{flex:0 0 auto;width:46px;height:46px;border-radius:15px;background:#FBEEF1;color:#910022;display:grid;place-items:center}
.sfr-todo b{display:block;font-size:16px;font-weight:800;line-height:1.3}.sfr-todo span.d{display:block;font-size:15px;font-weight:600;color:#4F586C;line-height:1.4;margin-top:2px}
.sfr-field{display:flex;flex-direction:column;gap:6px}.sfr-field>label,.sfr-field>.l{font-size:16px;font-weight:800}.sfr-field .h{font-size:14px;font-weight:600;color:#5A6378}
.sfr-input{width:100%;min-height:52px;border:1.5px solid #D5DBE6;border-radius:14px;background:#fff;padding:12px 14px;font-size:17px;font-weight:600}
.sfr-input:focus-visible{outline:3px solid rgba(145,0,34,.25);border-color:#910022}textarea.sfr-input{min-height:96px;resize:vertical}
.sfr-field.err .sfr-input,.sfr-field.err .sfr-opts{border-color:#B3261E}.sfr-field .e{font-size:14px;font-weight:800;color:#B3261E}
.sfr-opts{display:flex;flex-wrap:wrap;gap:8px;border:1.5px solid transparent;border-radius:16px}
.sfr-opt{min-height:48px;padding:10px 16px;border:1.5px solid #D5DBE6;border-radius:14px;background:#fff;font-size:16px;font-weight:800;cursor:pointer;text-align:left}
.sfr-opt[aria-pressed="true"]{border-color:#910022;background:#FBEEF1;color:#910022}
.sfr-opt.col{display:block;width:100%}.sfr-opt small{display:block;font-size:14px;font-weight:600;color:#5A6378;margin-top:2px}
.sfr-sum{display:flex;justify-content:space-between;font-size:16px;font-weight:700;padding:4px 0}.sfr-sum.tot{font-size:19px;font-weight:900;border-top:1px solid #E6EAF1;margin-top:6px;padding-top:10px}
.sfr-person{display:flex;align-items:center;gap:12px}.sfr-av{flex:0 0 auto;width:44px;height:44px;border-radius:50%;background:#FBEEF1;color:#910022;display:grid;place-items:center;font-weight:900;font-size:15px}
.sfr-kv{display:grid;grid-template-columns:1fr;gap:10px}.sfr-kv div b{display:block;font-size:14px;font-weight:700;color:#5A6378}.sfr-kv div span{font-size:16px;font-weight:700}
.sfr-note{border-radius:18px;padding:14px 16px;font-size:15px;font-weight:700}.sfr-note.warn{background:#FFF0E0;color:#8F4300}.sfr-note.info{background:#E8F0FE;color:#2456C7}.sfr-note.err{background:#FDEAEA;color:#B3261E}.sfr-note.ok{background:#E6F5EE;color:#12704B}
.sfr-quote{font-size:16px;font-weight:700;font-style:italic;margin:6px 0}
.sfr-file{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:#F5F7FA;font-size:15px;font-weight:700;min-width:0}.sfr-file span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.sfr-prog{height:8px;border-radius:99px;background:#EEF1F6;overflow:hidden}.sfr-prog i{display:block;height:100%;background:#12704B;transform-origin:left}
.sfr-back{position:absolute;inset:0;z-index:30;background:rgba(20,8,12,.42);display:flex;align-items:flex-end;animation:sfr-fade .2s ease both}
@keyframes sfr-fade{from{opacity:0}to{opacity:1}}
.sfr-sheet{width:100%;max-height:90%;overflow-y:auto;background:#fff;border-radius:26px 26px 0 0;padding:10px 20px calc(20px + env(safe-area-inset-bottom));animation:sfr-up .32s cubic-bezier(.32,.72,0,1) both;display:flex;flex-direction:column;gap:14px}
@keyframes sfr-up{from{transform:translateY(100%)}to{transform:none}}
.sfr-sheet h3{margin:0;font-size:19px;font-weight:900}.sfr-grab{width:40px;height:4.5px;border-radius:99px;background:#D5DBE6;margin:6px auto 0}
.sfr-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sfr-tile{position:relative;min-height:84px;padding:12px 8px;border:none;border-radius:18px;background:#EEF1F6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;font-size:15px;font-weight:800;text-align:center;line-height:1.25}
.sfr-tile.warm{background:#FEF0E0;color:#8F4300}.sfr-pill{position:absolute;top:8px;right:8px;min-width:26px;height:26px;padding:0 7px;border-radius:99px;background:#B35A00;color:#fff;display:grid;place-items:center;font-size:14px;font-weight:900}
.sfr-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
.sfr-stat{min-height:112px;padding:10px 4px;border:1.5px solid #E6EAF1;border-radius:18px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer}
.sfr-stat .c{width:38px;height:38px;border-radius:50%;display:grid;place-items:center}.sfr-stat b{font-size:24px;font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums}.sfr-stat span{font-size:14px;font-weight:700;color:#3D4A66}
.sfr-wide{width:100%;min-height:58px;margin-top:10px;padding:0 14px 0 16px;border:1.5px solid #F3C99B;border-radius:18px;background:#FEF0E0;color:#6E3400;font-weight:800;font-size:17px;display:flex;align-items:center;gap:10px;cursor:pointer}
.sfr-msg{max-width:84%;padding:10px 14px;border-radius:18px;font-size:16px;font-weight:600;background:#fff;box-shadow:rgba(20,33,61,.1) 0 2px 6px}
.sfr-msg.me{align-self:flex-end;background:#910022;color:#fff}.sfr-msg .k{font-size:13px;font-weight:900;text-transform:uppercase;letter-spacing:.03em;opacity:.8}
.sfr-sys{align-self:center;font-size:14px;font-weight:700;color:#5A6378;text-align:center}
.sfr-hl{outline:3px solid #910022;outline-offset:2px}
.sfr-toast{position:absolute;left:16px;right:16px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:40;background:#14213D;color:#fff;border-radius:16px;padding:14px 16px;font-size:16px;font-weight:800;box-shadow:0 12px 30px -10px rgba(20,33,61,.6);animation:sfr-toast .32s cubic-bezier(.32,.72,0,1) both}
@keyframes sfr-toast{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.sfr-check{display:flex;align-items:center;gap:10px;min-height:48px;font-size:16px;font-weight:700;cursor:pointer}.sfr-check input{width:22px;height:22px;accent-color:#910022}
.sfr-sig{border-radius:16px;background:#F5F7FA;padding:12px}.sfr-sig img{max-width:100%;height:70px;object-fit:contain;display:block}
.sfr-step{display:flex;gap:12px;align-items:flex-start}.sfr-step .n{flex:0 0 auto;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:14px;background:#EEF1F6}.sfr-step.done .n{background:#E6F5EE;color:#12704B}.sfr-step.now .n{background:#910022;color:#fff}
`;

  // ───────────── piezas pequeñas ─────────────
  function Badge({state,label}){const s=STATE[state]||STATE.review;return <span className="sfr-badge" style={{background:s.bg,color:s.fg}}><Ico name={s.icon} size={15}/>{label||s.label}</span>;}
  function Head({title,sub,onBack,right}){return <header className="sfr-head"><button className="sfr-icon" aria-label="Regresar" onClick={onBack}><Ico name="arrowL" size={22}/></button><div style={{flex:1,minWidth:0}}><h1>{title}</h1>{sub&&<div className="sub">{sub}</div>}</div>{right}</header>;}
  function Btn({kind='pri',icon,children,busy,...rest}){return <button className={'sfr-btn '+kind} {...rest} disabled={rest.disabled||busy}>{icon&&<Ico name={icon} size={20}/>}{busy?'Un momento…':children}</button>;}
  function Field({label,hint,error,children,id}){return <div className={'sfr-field'+(error?' err':'')}>{label&&<label htmlFor={id}>{label}</label>}{hint&&<div className="h">{hint}</div>}{children}{error&&<div className="e" role="alert">{error}</div>}</div>;}
  function Options({items,value,onChange,col,label}){return <div className="sfr-opts" role="group" aria-label={label}>{items.map(it=>{const o=typeof it==='object'?it:{id:it,label:it};return <button key={String(o.id)} type="button" className={'sfr-opt'+(col?' col':'')} aria-pressed={value===o.id} onClick={()=>onChange(o.id)}>{o.label}{o.hint&&<small>{o.hint}</small>}</button>;})}</div>;}
  function Person({p,sub}){return <div className="sfr-person"><span className="sfr-av" aria-hidden="true">{(p&&p.initials)||'·'}</span><div style={{minWidth:0}}><div style={{fontSize:17,fontWeight:800}}>{p&&p.name}</div>{sub&&<div className="sfr-mut">{sub}</div>}</div></div>;}
  function Sheet({title,onClose,children}){
    useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k);},[onClose]);
    return <div className="sfr-back" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><section className="sfr-sheet" role="dialog" aria-modal="true" aria-label={title}><div className="sfr-grab"/>{title&&<h3>{title}</h3>}{children}</section></div>;
  }
  function Loading(){return <div className="sfr-mut" role="status" style={{textAlign:'center',padding:30}}>Cargando…</div>;}
  function Empty({icon='checkCircle',title,text,children}){return <div style={{textAlign:'center',padding:'40px 14px',display:'flex',flexDirection:'column',alignItems:'center',gap:10}}><span className="sfr-todo" style={{justifyContent:'center',minHeight:0,padding:0}}><span className="ic" style={{width:64,height:64,borderRadius:22}}><Ico name={icon} size={30}/></span></span><div style={{fontSize:19,fontWeight:900}}>{title}</div>{text&&<p className="sfr-mut2">{text}</p>}{children}</div>;}
  function ErrorNote({error,retry}){if(!error)return null;return <div className="sfr-note err" role="alert">{R().message(error)}{retry&&<div><button className="sfr-link" onClick={retry}><Ico name="refresh" size={16}/>Intentar de nuevo</button></div>}</div>;}
  function Missing({n}){return n>0?<div className="sfr-note err" role="alert">{n===1?'Falta 1 dato. Está marcado en rojo.':'Faltan '+n+' datos. Están marcados en rojo.'}</div>:null;}
  function Suggest({items,onPick}){return <div className="sfr-opts">{items.map(t=><button key={t} type="button" className="sfr-opt" onClick={()=>onPick(t)}>{t}</button>)}</div>;}
  function SignatureChoice({member,sig,setSig,save,setSave}){
    // Primera vez: firma y opción de guardarla. Con firma guardada: se usa, o «Firmar de nuevo».
    const saved=member&&member.has_signature&&sig==='saved';
    return <div className="sfr-field"><div className="l">Tu firma</div>{saved?<div className="sfr-sig"><div className="sfr-mut2" style={{marginBottom:6}}>Se usará tu firma guardada</div><button className="sfr-link" onClick={()=>setSig('')}><Ico name="sign" size={16}/>Firmar de nuevo</button></div>
      :<><window.SignaturePad value={sig&&sig!=='saved'?sig:''} onChange={setSig} label="Firma aquí con el dedo"/><label className="sfr-check"><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/>Guardar mi firma para las siguientes</label>{member&&member.has_signature&&<button className="sfr-link" onClick={()=>setSig('saved')}>Usar mi firma guardada</button>}</>}</div>;
  }
  function useSig(member){const [sig,setSig]=useState(member&&member.has_signature?'saved':'');const [save,setSave]=useState(true);const ready=sig==='saved'||/^data:image\/png;base64,/.test(sig||'');return {sig,setSig,save,setSave,ready,payload:()=>sig==='saved'?{signature:'saved'}:{signature:sig,save_signature:save}};}
  function useLoad(fn,deps){
    const [s,setS]=useState({loading:true,data:null,error:null});const seq=useRef(0);
    const run=useCallback(async()=>{const n=++seq.current;setS(x=>({...x,loading:true,error:null}));try{const data=await fn();if(n===seq.current)setS({loading:false,data,error:null});return data;}catch(error){if(n===seq.current)setS(x=>({...x,loading:false,error}));}},deps);// eslint-disable-line
    useEffect(()=>{run();},[run]);
    return {...s,reload:run,set:data=>setS(x=>({...x,data}))};
  }
  function FileChip({file,onRemove}){const [busy,setBusy]=useState(false);
    const open=async()=>{setBusy(true);try{const r=await R().open(file.id,false);window.open(r.url,'_blank','noopener');}catch(e){alert(R().message(e));}finally{setBusy(false);}};
    return <div className="sfr-file"><Ico name={/pdf/.test(file.mime)?'doc':/xml/.test(file.mime)?'doc':'image'} size={18}/><span>{file.name}</span><button className="sfr-link" style={{padding:'0 6px'}} onClick={open} disabled={busy}>{busy?'Abriendo…':'Ver'}</button>{onRemove&&<button className="sfr-link" style={{padding:'0 6px'}} onClick={onRemove}>Quitar</button>}</div>;}
  function Uploader({requisitionId,kind,files,setFiles,label,camera=true,multiple=false,accept='application/pdf,image/*'}){
    const [up,setUp]=useState(null),[err,setErr]=useState(null);const pick=useRef(null),cam=useRef(null);
    const send=async list=>{for(const file of list){setErr(null);setUp(file.name);try{const k=kind==='receipt'&&/xml/.test(R().mimeOf(file))?'xml':kind;const f=await R().upload(requisitionId,k,file);setFiles(x=>multiple?[...x,f]:[f]);}catch(e){setErr(e);}finally{setUp(null);}}};
    const ch=e=>{const l=[...(e.target.files||[])];e.target.value='';if(l.length)send(l);};
    return <div className="sfr-field"><div className="l">{label||'Archivo'}</div>{files.map(f=><FileChip key={f.id} file={f} onRemove={()=>setFiles(x=>x.filter(y=>y.id!==f.id))}/>)}
      {up?<div className="sfr-file" role="status"><Ico name="upload" size={18}/><span>Subiendo archivo… {up}</span></div>:(multiple||!files.length)&&<div className="sfr-btns">{camera&&<Btn kind="sec" icon="camera" onClick={()=>cam.current.click()}>Tomar foto</Btn>}<Btn kind="sec" icon="upload" onClick={()=>pick.current.click()}>{camera?'Elegir PDF o foto':'Elegir archivo'}</Btn></div>}
      {!multiple&&files.length>0&&!up&&<button className="sfr-link" onClick={()=>pick.current.click()}>Cambiar</button>}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={ch}/><input ref={pick} type="file" accept={accept} multiple={multiple} hidden onChange={ch}/>
      {err&&<div className="e" role="alert">{R().message(err)}</div>}</div>;
  }

  // ───────────── capa del módulo ─────────────
  const host={app:null,set:null,pending:null};
  function readHash(){const m=/^#\/sutifinanzas\?req=([0-9a-f-]{36})(?:&concept=([0-9a-f-]{36}))?$/i.exec(window.location.hash);if(!m)return;
    history.replaceState(history.state,'',window.location.pathname+window.location.search);host.pending={name:'detail',id:m[1],concept:m[2]||null};if(host.set)host.set([host.pending]),host.pending=null;}
  window.addEventListener('hashchange',readHash);
  let rootEl=null;
  function ensureRoot(){if(rootEl)return;rootEl=document.createElement('div');rootEl.setAttribute('data-sutifinanzas-requisiciones','');document.body.appendChild(rootEl);ReactDOM.createRoot(rootEl).render(<Host/>);}
  function Host(){
    const [stack,setStack]=useState([]);const [home,setHome]=useState(null);const [cats,setCats]=useState(null);const [toast,setToast]=useState(null);const tt=useRef(0);
    // Aviso breve propio: el de la app queda debajo de esta capa.
    const showToast=useCallback(t=>{clearTimeout(tt.current);setToast({t,k:Date.now()});tt.current=setTimeout(()=>setToast(null),2600);},[]);
    useEffect(()=>{host.set=setStack;if(host.pending){setStack([host.pending]);host.pending=null;}return()=>{host.set=null;};},[]);
    const open=stack.length>0;
    const refreshHome=useCallback(async()=>{try{const h=await R().command('HOME');setHome(h);window.dispatchEvent(new CustomEvent('sutifinanzas:home',{detail:h}));return h;}catch(_){return null;}},[]);
    useEffect(()=>{if(!open)return;refreshHome();if(!cats)R().command('CATALOGS').then(setCats).catch(()=>{});},[open]);
    // Atrás del dispositivo: dentro del módulo regresa una pantalla y no deja que la app se cierre.
    useEffect(()=>{if(!open)return;history.pushState({sut:1,sfr:1},'');
      const pop=e=>{e.stopImmediatePropagation();setStack(s=>s.slice(0,-1));history.pushState({sut:1},'');};
      window.addEventListener('popstate',pop,true);return()=>window.removeEventListener('popstate',pop,true);},[open]);
    useEffect(()=>{if(!open)return;const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prev;};},[open]);
    if(!open)return null;
    const nav={go:r=>setStack(s=>[...s,r]),replace:r=>setStack(s=>[...s.slice(0,-1),r]),back:()=>setStack(s=>s.slice(0,-1)),close:()=>setStack([]),reset:r=>setStack([r]),home,cats,refreshHome,toast:showToast};
    const top=stack[stack.length-1];const S=SCREENS[top.name]||Mine;
    const size=host.app&&host.app.textPreference?host.app.textPreference.value:'normal';
    return <div className="sfr" data-text-size={size} data-notext="true"><style>{CSS}</style><div className="sfr-col"><div className="sfr-screen" key={stack.length+':'+top.name}><S nav={nav} route={top}/></div>{toast&&<div key={toast.k} className="sfr-toast" role="status">{toast.t}</div>}</div></div>;
  }
  function openModule(route){ensureRoot();if(host.set)host.set(s=>[...s,route]);else host.pending=route;}

  // ───────────── Inicio (01 · 08 · 32 y estados) ─────────────
  function SutifinanzasHome({app}){
    const [h,setH]=useState(null);const [vis,setVis]=useState(null);host.app=app;
    useEffect(()=>{ensureRoot();readHash();let live=true;
      R().command('HOME').then(x=>{if(live)setH(x);}).catch(()=>{});
      // «Mostrar en Inicio» (Admin › Permisos): si no se puede leer, la tarjeta se muestra como siempre.
      R().homeCard().then(x=>{if(live)setVis(x||{visible:true});}).catch(()=>{if(live)setVis({visible:true});});
      const on=e=>setH(e.detail);window.addEventListener('sutifinanzas:home',on);return()=>{live=false;window.removeEventListener('sutifinanzas:home',on);};},[app&&app.user&&app.user.id]);
    if(!h||!h.member||!vis||vis.visible===false)return null;
    const m=h.member,p=new Set(m.permissions||[]),c=h.counts||{},todo=(h.todo||[]).length;
    const sees=p.has('authorize')||p.has('view_all')||p.has('review');
    if(!sees&&!m.can_request)return null;
    const go=r=>openModule(r);
    const off=!h.enabled&&<div className="sfr-mut" style={{marginTop:10}}>Módulo apagado: sólo quien administra lo ve y los folios son de prueba.</div>;
    const card={background:'#fff',borderRadius:24,padding:sees?16:18,boxShadow:'rgba(20,33,61,.2) 0 14px 30px -12px,rgba(20,33,61,.06) 0 4px 10px -2px',fontFamily:'Nunito,var(--font-family,system-ui),sans-serif',color:'#14213D'};
    const todoBtn=todo>0?<button className="sfr-link" onClick={()=>go({name:'mine'})}>{todo===1?'1 cosa te falta por hacer':todo+' cosas te faltan por hacer'}<Ico name="chevR" size={16}/></button>:null;
    return <section className="sfr" style={{position:'static',display:'block',background:'none',zIndex:'auto',padding:'0 20px',marginBottom:18}} data-sutifinanzas-home="true" aria-label="Requisiciones"><style>{CSS}</style><div style={card}>
      {!sees?<><p style={{margin:'0 0 14px',fontSize:16,fontWeight:700}}>¿Necesitas comprar o pagar algo? Pídelo aquí en 3 pasos.</p>
        <Btn icon="plus" onClick={()=>go({name:'wizard',step:1})}>Nueva requisición</Btn>
        <div style={{textAlign:'center'}}>{todoBtn||<button className="sfr-link" onClick={()=>go({name:'mine'})}>Ver mis requisiciones</button>}</div></>
      :<><div className="sfr-tiles"><button className="sfr-tile" onClick={()=>go({name:'list',scope:'approved'})}><Ico name="checkCircle" size={24}/>Requisiciones aprobadas</button>
          <button className="sfr-tile warm" aria-label={'Requisiciones pendientes, '+(c.pending||0)} onClick={()=>go(p.has('authorize')?{name:'authorize'}:{name:'list',scope:'pending'})}><Ico name="clock" size={24}/>Requisiciones pendientes{c.pending>0&&<span className="sfr-pill" aria-hidden="true">{c.pending}</span>}</button></div>
        {p.has('review')&&<button className="sfr-wide" aria-label={'Comprobaciones pendientes, '+(c.proofs||0)} onClick={()=>go({name:'proofs'})}><Ico name="receipt" size={20}/><span style={{flex:1,textAlign:'left'}}>Comprobaciones pendientes</span>{c.proofs>0&&<span className="sfr-pill" style={{position:'static'}}>{c.proofs}</span>}<Ico name="chevR" size={18}/></button>}
        {p.has('review')&&<button className="sfr-wide" style={{background:'#EEF1F6',borderColor:'#E6EAF1',color:'#14213D'}} aria-label={'Por clasificar, '+(c.to_classify||0)} onClick={()=>go({name:'classify'})}><Ico name="folder" size={20}/><span style={{flex:1,textAlign:'left'}}>Por clasificar</span>{c.to_classify>0&&<span className="sfr-pill" style={{position:'static'}}>{c.to_classify}</span>}<Ico name="chevR" size={18}/></button>}
        {p.has('receipts')&&<button className="sfr-wide" style={{background:'#E8F0FE',borderColor:'#C9DAFB',color:'#1D3F8F'}} aria-label={'Comprobantes por revisar, '+(c.receipts||0)} onClick={()=>go({name:'receipts'})}><Ico name="doc" size={20}/><span style={{flex:1,textAlign:'left'}}>Comprobantes por revisar</span>{c.receipts>0&&<span className="sfr-pill" style={{position:'static',background:'#2456C7'}}>{c.receipts}</span>}<Ico name="chevR" size={18}/></button>}
        <div className="sfr-stats">{[['approved','Aprobados','#D4F5E6','#2E7D32','check','approved'],['pending','Pendientes','#FFE9CC','#C25E00','clock','pending'],['rejected','Rechazados','#FDE2E2','#D32F2F','close','rejected']].map(([k,l,bg,fg,ic,scope])=>
          <button key={k} className="sfr-stat" aria-label={l+': '+(c[k]||0)} onClick={()=>go(scope==='pending'&&p.has('authorize')?{name:'authorize'}:{name:'list',scope})}><span className="c" style={{background:bg,color:fg}} aria-hidden="true"><Ico name={ic} size={18}/></span><b>{c[k]||0}</b><span>{l}</span></button>)}</div>
        {m.can_request&&<button className="sfr-todo" style={{borderTop:'1px solid #E6EAF1',marginTop:12}} onClick={()=>go({name:'wizard',step:1})}><span className="ic"><Ico name="plus" size={22}/></span><span style={{flex:1}}><b>Pedir un gasto</b><span className="d">Crea una requisición</span></span><Ico name="chevR" size={18}/></button>}
        {todoBtn&&<div style={{textAlign:'center'}}>{todoBtn}</div>}</>}
      {off}</div></section>;
  }

  // ───────────── Mis requisiciones (02 · lista vacía) ─────────────
  const TODO_ICON={question:'message',requirement:'bell',receipt:'receipt',draft:'pencil'};
  function Mine({nav}){
    const list=useLoad(()=>R().command('LIST',{scope:'mine'}),[]);
    const todo=(nav.home&&nav.home.todo)||[];const can=nav.home&&nav.home.member&&nav.home.member.can_request;
    const openTodo=t=>t.type==='draft'?nav.go({name:'wizard',id:t.id}):nav.go({name:'detail',id:t.id});
    return <><Head title="Mis requisiciones" onBack={nav.back}/><main className="sfr-main">
      {todo.length>0&&<section><h2>Te falta hacer</h2><div className="sfr-card" style={{padding:'2px 16px'}}>{todo.map((t,i)=><button key={i} className="sfr-todo" onClick={()=>openTodo(t)}><span className="ic"><Ico name={TODO_ICON[t.type]||'info'} size={22}/></span><span style={{flex:1,minWidth:0}}><b>{t.title}</b><span className="d">{t.detail}</span></span><Ico name="chevR" size={18}/></button>)}</div></section>}
      <section><h2>Todas</h2><ErrorNote error={list.error} retry={list.reload}/>{list.loading&&!list.data?<Loading/>:(list.data||[]).length===0?<Empty icon="receipt" title="Aún no tienes requisiciones" text="Toca «Nueva requisición» para pedir tu primer gasto. Aquí verás si ya la aprobaron y qué te toca hacer."/>
        :<div className="sfr-list">{list.data.map(r=><button key={r.id} className="sfr-item" onClick={()=>r.status==='draft'?nav.go({name:'wizard',id:r.id}):nav.go({name:'detail',id:r.id})}><Badge state={r.state}/><span className="sfr-row" style={{marginTop:9}}><span className="t">{r.name||'Sin nombre'}</span><span className="m">{money(['approved','to_prove','receipt_review','closed'].includes(r.state)?r.approved_total:r.total)}</span></span><span className="sfr-mut" style={{display:'block',marginTop:2}}>{r.folio||'Aún sin folio: se asigna al enviarla'}{r.is_test&&' · prueba'}</span><span className="sfr-mut2" style={{display:'block',marginTop:6}}><b>Sigue:</b> {(STATE[r.state]||STATE.review).next}</span></button>)}</div>}</section>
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
  function StepHead({n,nav,onLater,saved}){return <header className="sfr-head"><button className="sfr-icon" aria-label="Regresar" onClick={nav.back}><Ico name="arrowL" size={22}/></button><div style={{flex:1}}><h1>Paso {n} de 3</h1>{saved&&<div className="sub" role="status">Borrador guardado</div>}</div><button className="sfr-link" onClick={onLater}>Continuar después</button></header>;}
  function Step1({nav,req,setReq,setStep,saved,setSaved}){
    const cats=nav.cats,m=nav.home&&nav.home.member;
    const [f,setF]=useState(()=>({name:req?req.name:'',needed_on:req?req.needed_on||'':'',budget_item_id:req&&req.budget_item?req.budget_item.id:null,locality:req?req.locality:null,justification:req?req.justification:'',beneficiaries:req&&req.beneficiaries!=null?String(req.beneficiaries):'',secretariat_id:req&&req.secretariat?req.secretariat.id:(m&&m.secretariat?m.secretariat.id:null)}));
    const [q,setQ]=useState(''),[pickItem,setPickItem]=useState(false),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};
    useEffect(()=>{if(!req&&f.secretariat_id==null&&m&&m.secretariat)setF(x=>x.secretariat_id==null?{...x,secretariat_id:m.secretariat.id}:x);},[m&&m.secretariat&&m.secretariat.id]);// Inicio puede abrir el paso 1 antes de que llegue HOME
    const items=(cats&&cats.budget_items)||[];const item=items.find(i=>i.id===f.budget_item_id);
    // Partida: primero las que se llaman así (sin importar acentos); luego las que el servidor sugiere por lo que se
    // pidió antes (historial de Glide + lo aprobado en SutiApp). Sin resultados, se ofrecen todas.
    const [hits,setHits]=useState({q:'',ids:null});const fold=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();const qt=fold(q);
    useEffect(()=>{if(qt.length<2){setHits({q:'',ids:null});return;}let live=true;const t=setTimeout(()=>{R().findItems(q).then(l=>{if(live)setHits({q:qt,ids:l.map(x=>x.id)});}).catch(()=>{if(live)setHits({q:qt,ids:[]});});},250);return()=>{live=false;clearTimeout(t);};},[qt]);
    const local=qt?items.filter(i=>fold(i.name).includes(qt)||String(i.clave)===qt):items;
    const found=[...local,...(hits.q===qt&&hits.ids?hits.ids.map(id=>items.find(i=>i.id===id)).filter(i=>i&&!local.includes(i)):[])];const searching=qt.length>=2&&hits.q!==qt;
    const save=async(nextStep,validate)=>{
      const e={};if(validate){if(!f.name.trim())e.name='Escribe el nombre.';if(!f.needed_on)e.needed_on='Elige el día.';else if(f.needed_on<today())e.needed_on='Elige un día de hoy en adelante.';if(!f.budget_item_id)e.budget_item_id='Elige la partida.';if(!f.locality)e.locality='Elige la localidad.';if(f.justification.trim().length<15)e.justification='Agrega un poco más: di para qué es y a quién ayuda.';if(f.beneficiaries&&!(Number.isInteger(Number(f.beneficiaries))&&Number(f.beneficiaries)>=0))e.beneficiaries='Escribe un número.';}
      setErrs(e);if(Object.keys(e).length)return false;
      setBusy(true);setError(null);
      try{const d=await R().command('SAVE_DRAFT',{id:req?req.id:undefined,version:req?req.version:undefined,name:f.name,needed_on:f.needed_on||null,budget_item_id:f.budget_item_id,locality:f.locality,justification:f.justification,beneficiaries:f.beneficiaries===''?null:Number(f.beneficiaries),secretariat_id:f.secretariat_id,step:nextStep,action_id:req?undefined:R().uuid()});
        setReq(d.replayed?await R().command('GET',{id:d.id}):d);setSaved(true);return true;}catch(x){setError(x);return false;}finally{setBusy(false);}
    };
    const later=async()=>{if(!f.name.trim()&&!req){nav.back();return;}if(await save(1,false)){nav.toast('Tu borrador quedó guardado.');nav.back();}};
    const missing=Object.values(errs).filter(Boolean).length;
    return <><StepHead n={1} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><h2 style={{fontSize:24,margin:0}}>¿Qué necesitas?</h2>
      {m&&<Person p={m} sub={m.secretariat&&m.secretariat.name}/>}
      {cats&&cats.can_capture_other&&<Field label="¿Para qué secretaría es?" id="sf-sec"><select id="sf-sec" className="sfr-input" value={f.secretariat_id||''} onChange={e=>set('secretariat_id',Number(e.target.value))}>{(cats.secretariats||[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
      <Field label="Nombre del proyecto" id="sf-name" error={errs.name}><input id="sf-name" className="sfr-input" maxLength={160} value={f.name} onChange={e=>set('name',e.target.value)}/></Field>
      <Field label="¿Para qué día lo necesitas?" id="sf-day" error={errs.needed_on}><input id="sf-day" type="date" className="sfr-input" min={today()} value={f.needed_on} onChange={e=>set('needed_on',e.target.value)}/></Field>
      <Field label="Partida" hint="Es el tipo de gasto. Escribe qué vas a comprar y te decimos cuál es. Ejemplo: «sillas»." error={errs.budget_item_id}>
        {item&&!pickItem?<div className="sfr-card" style={{padding:14,display:'flex',alignItems:'center',gap:12}}><div style={{flex:1}}><div style={{fontWeight:800,fontSize:16}}>{item.name}</div><div className="sfr-mut">Clave presupuestal {item.clave}</div></div><button className="sfr-link" onClick={()=>setPickItem(true)}>Cambiar</button></div>
        :<><input className="sfr-input" placeholder="Buscar partida" aria-label="Buscar partida" value={q} onChange={e=>setQ(e.target.value)}/><div className="sfr-card" style={{padding:'2px 14px',maxHeight:260,overflowY:'auto'}}>{(found.length||searching?found:items).slice(0,40).map((i,k)=><React.Fragment key={i.id}>{k===0&&!found.length&&<div className="sfr-mut" style={{padding:'12px 0 4px'}}>No encontramos «{q.trim()}». Toca una partida de la lista para elegirla.</div>}<button className="sfr-todo" style={{minHeight:52}} onClick={()=>{set('budget_item_id',i.id);setPickItem(false);setQ('');}}><span style={{flex:1}}><b>{i.name}</b><span className="d">Clave {i.clave}</span></span></button></React.Fragment>)}{searching&&!found.length&&<div className="sfr-mut" style={{padding:12}}>Buscando…</div>}</div>{qt&&found.length>0&&<button className="sfr-link" onClick={()=>setQ('')}>Ver todas las partidas</button>}</>}
      </Field>
      <Field label="Localidad" error={errs.locality}><Options label="Localidad" items={(cats&&cats.choices&&cats.choices.locality)||[]} value={f.locality} onChange={v=>set('locality',v)}/></Field>
      <Field label="Justificación" id="sf-just" hint="Cuenta para qué es y a quién ayuda. Ejemplo: «Convivio del Día del Niño para hijas e hijos de afiliados»." error={errs.justification}><textarea id="sf-just" className="sfr-input" maxLength={2000} value={f.justification} onChange={e=>set('justification',e.target.value)}/></Field>
      <Field label="¿A cuántas personas beneficia?" id="sf-ben" error={errs.beneficiaries}><input id="sf-ben" className="sfr-input" inputMode="numeric" value={f.beneficiaries} onChange={e=>set('beneficiaries',e.target.value.replace(/\D/g,''))}/></Field>
      <ErrorNote error={error}/></main>
      <div className="sfr-foot"><Missing n={missing}/><Btn busy={busy} onClick={async()=>{if(await save(2,true))setStep(2);}}>Continuar</Btn></div></>;
  }
  function Step2({nav,req,reload,setStep,saved,setSaved}){
    const [edit,setEdit]=useState(null),[ask,setAsk]=useState(null),[error,setError]=useState(null),[busy,setBusy]=useState(false);
    const list=(req.concepts||[]).filter(c=>c.status!=='removed');const total=list.reduce((a,c)=>a+Number(c.total),0);
    const remove=async c=>{setBusy(true);setError(null);try{await R().command('REMOVE_CONCEPT',{requisition_id:req.id,concept_id:c.id,concept_version:c.version});await reload();setAsk(null);}catch(e){setError(e);}finally{setBusy(false);}};
    const later=async()=>{if(req.status==='draft'){try{await R().command('SAVE_DRAFT',draftOf(req,2));nav.toast('Tu borrador quedó guardado.');}catch(_){}}nav.back();};
    if(edit)return <ConceptForm nav={nav} req={req} concept={edit==='new'?null:edit} onDone={async()=>{await reload();setSaved(true);setEdit(null);}} onCancel={()=>setEdit(null)}/>;
    return <><StepHead n={2} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><div><h2 style={{fontSize:24,margin:0}}>¿Qué vas a comprar?</h2><p className="sfr-mut2">Agrega cada cosa por separado. Cada una es un concepto.</p></div>
      <div className="sfr-list">{list.map(c=><div key={c.id} className="sfr-card"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut2">{c.provider}</div><div className="sfr-mut">{line(c)}</div><div className="sfr-mut" style={{marginTop:4}}>{c.quotes.length?'Cotización: '+(/pdf/.test(c.quotes[0].mime)?'PDF':'Foto'):'Sin cotización'}</div><div style={{display:'flex',gap:16}}><button className="sfr-link" onClick={()=>setEdit(c)}><Ico name="pencil" size={16}/>Editar</button><button className="sfr-link" onClick={()=>setAsk(c)}><Ico name="trash" size={16}/>Quitar</button></div></div>)}</div>
      <Btn kind="sec" icon="plus" onClick={()=>setEdit('new')}>Agregar concepto</Btn><ErrorNote error={error}/></main>
      <div className="sfr-foot"><div className="sfr-sum tot" style={{border:'none',margin:0,padding:0}}><span>Total con IVA</span><span>{money(total)}</span></div>{req.status==='submitted'?<Btn disabled={!list.length} onClick={()=>{nav.toast('Guardaste la corrección.');nav.back();}}>Listo</Btn>:<Btn disabled={!list.length} onClick={async()=>{try{await R().command('SAVE_DRAFT',draftOf(req,3));}catch(_){}await reload();setStep(3);}}>Continuar</Btn>}</div>
      {ask&&<Sheet title={'¿Quitar «'+ask.description+'»?'} onClose={()=>setAsk(null)}><p className="sfr-mut2">Se quita de esta requisición.</p><div className="sfr-btns"><Btn kind="sec" onClick={()=>setAsk(null)}>Cancelar</Btn><Btn kind="dan" busy={busy} onClick={()=>remove(ask)}>Sí, quitar</Btn></div></Sheet>}</>;
  }
  const draftOf=(r,step)=>({id:r.id,version:r.version,name:r.name,needed_on:r.needed_on,budget_item_id:r.budget_item&&r.budget_item.id,locality:r.locality,justification:r.justification,beneficiaries:r.beneficiaries,secretariat_id:r.secretariat&&r.secretariat.id,step});
  function ConceptForm({nav,req,concept,onDone,onCancel}){
    const units=(nav.cats&&nav.cats.choices&&nav.cats.choices.unit)||[];
    const [f,setF]=useState(()=>({description:concept?concept.description:'',provider:concept?concept.provider:'',quantity:concept?String(Number(concept.quantity)):'',unit:concept?concept.unit:null,unit_price:concept?String(Number(concept.unit_price)):'',vat_rate:concept?Number(concept.vat_rate):null}));
    const [files,setFiles]=useState(concept?concept.quotes:[]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};
    const q=num(f.quantity),p=num(f.unit_price),sub=round2((q||0)*(p||0)),vat=round2(sub*(f.vat_rate||0)),tot=round2(sub+vat);
    const save=async()=>{const e={};if(!f.description.trim())e.description='Escribe qué es.';if(!(q>0))e.quantity='Escribe la cantidad.';if(!f.unit)e.unit='Elige la unidad.';if(!(p>=0)||f.unit_price==='')e.unit_price='Escribe el precio.';if(f.vat_rate===null)e.vat_rate='Elige el IVA.';
      setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      const before=concept?concept.quotes.map(x=>x.id):[],now=files.map(x=>x.id);
      try{await R().command('SAVE_CONCEPT',{requisition_id:req.id,concept_id:concept?concept.id:undefined,concept_version:concept?concept.version:undefined,description:f.description,provider:f.provider,quantity:q,unit:f.unit,unit_price:p,vat_rate:f.vat_rate,quote_file_ids:now.filter(x=>!before.includes(x)),remove_file_ids:before.filter(x=>!now.includes(x))});await onDone();}catch(x){setError(x);}finally{setBusy(false);}};
    return <><Head title={concept?'Editar concepto':'Agregar concepto'} onBack={onCancel}/><main className="sfr-main">
      <Field label="Concepto" id="sf-c" error={errs.description}><input id="sf-c" className="sfr-input" maxLength={300} value={f.description} onChange={e=>set('description',e.target.value)}/></Field>
      <Field label="Proveedor" id="sf-p" hint="Es la tienda o persona a quien le compras."><input id="sf-p" className="sfr-input" maxLength={200} value={f.provider} onChange={e=>set('provider',e.target.value)}/></Field>
      <Field label="Cantidad" id="sf-q" error={errs.quantity}><input id="sf-q" className="sfr-input" inputMode="decimal" value={f.quantity} onChange={e=>set('quantity',e.target.value.replace(/[^\d.]/g,''))}/></Field>
      <Field label="Unidad" error={errs.unit}><Options label="Unidad" items={units} value={f.unit} onChange={v=>set('unit',v)}/></Field>
      <Field label="Precio de cada pieza, sin IVA" id="sf-up" error={errs.unit_price}><input id="sf-up" className="sfr-input" inputMode="decimal" placeholder="$" value={f.unit_price} onChange={e=>set('unit_price',e.target.value.replace(/[^\d.]/g,''))}/></Field>
      <Field label="IVA" hint="Búscalo en la cotización. Si dice «más IVA», elige 16%. Ejemplo: $100 más IVA son $116." error={errs.vat_rate}><Options label="IVA" items={VAT} value={f.vat_rate} onChange={v=>set('vat_rate',v)}/></Field>
      <Uploader requisitionId={req.id} kind="quote" files={files} setFiles={setFiles} label="Cotización"/><div className="sfr-mut" style={{marginTop:-14}}>Una foto clara o el PDF que te mandó el proveedor.</div>
      <div className="sfr-card"><div className="sfr-sum"><span>{(q||0)+' × '+money(p||0)}</span><span>{money(sub)}</span></div><div className="sfr-sum"><span>{f.vat_rate?'IVA '+Math.round(f.vat_rate*100)+'%':'IVA'}</span><span>{money(vat)}</span></div><div className="sfr-sum tot"><span>Total</span><span>{money(tot)}</span></div><div className="sfr-mut">Se calcula solo.</div></div>
      <ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={save}>Guardar concepto</Btn></div></>;
  }
  function Step3({nav,req,reload,setStep,saved}){
    const m=nav.home&&nav.home.member;const sig=useSig(m);const [busy,setBusy]=useState(false),[error,setError]=useState(null);const action=useRef(R().uuid());
    const list=(req.concepts||[]).filter(c=>c.status!=='removed');const sub=list.reduce((a,c)=>a+Number(c.subtotal),0),vat=list.reduce((a,c)=>a+Number(c.vat),0);
    const send=async()=>{setBusy(true);setError(null);try{const d=await R().command('SUBMIT',{id:req.id,version:req.version,action_id:action.current,...sig.payload()});
      const done=d.replayed?await R().command('GET',{id:req.id}):d;nav.refreshHome();nav.replace({name:'sent',detail:done});}catch(e){setError(e);if(e.code==='SF_VERSION_CONFLICT')await reload();}finally{setBusy(false);}};
    const later=()=>{nav.toast('Tu borrador quedó guardado.');nav.back();};
    return <><StepHead n={3} nav={nav} onLater={later} saved={saved}/><main className="sfr-main"><div><h2 style={{fontSize:24,margin:0}}>Revisa y envía</h2><p className="sfr-mut2">Si algo está mal, toca «Cambiar».</p></div>
      <section className="sfr-card"><div className="sfr-row"><h2 style={{margin:0}}>Lo que necesitas</h2><button className="sfr-link" onClick={()=>setStep(1)}>Cambiar</button></div><div className="sfr-kv">
        <div><b>Requisición</b><span>{req.name}</span></div><div><b>Para el día</b><span>{fullDate(req.needed_on)}</span></div><div><b>Partida</b><span>{req.budget_item&&req.budget_item.name}</span></div><div><b>Localidad</b><span>{req.locality}</span></div>{req.secretariat&&m&&m.secretariat&&req.secretariat.id!==m.secretariat.id&&<div><b>Para la secretaría</b><span>{req.secretariat.name}</span></div>}<div><b>Justificación</b><span>{req.justification}</span></div>{req.beneficiaries!=null&&<div><b>Personas beneficiadas</b><span>{req.beneficiaries}</span></div>}</div></section>
      <section className="sfr-card"><div className="sfr-row"><h2 style={{margin:0}}>Lo que vas a comprar</h2><button className="sfr-link" onClick={()=>setStep(2)}>Cambiar</button></div>{list.map(c=><div key={c.id} style={{padding:'8px 0',borderBottom:'1px solid #E6EAF1'}}><div className="sfr-row"><span className="t" style={{fontSize:16}}>{c.description}</span><span className="m" style={{fontSize:16}}>{money(c.total)}</span></div><div className="sfr-mut">{line(c)}</div></div>)}
        <div className="sfr-sum" style={{marginTop:8}}><span>Subtotal</span><span>{money(sub)}</span></div><div className="sfr-sum"><span>IVA</span><span>{money(vat)}</span></div><div className="sfr-sum tot"><span>Total</span><span>{money(sub+vat)}</span></div></section>
      <section className="sfr-card"><SignatureChoice member={m} {...sig}/><div className="sfr-mut" style={{marginTop:8}}>{m&&m.name}, {fullDate(new Date())}</div></section>
      {error&&<div className="sfr-note err" role="alert">{error.code==='SF_UNAVAILABLE'?<>No hay conexión y no se envió.<div style={{fontWeight:600}}>Tu borrador está guardado. Revisa tu internet y toca «Intentar de nuevo».</div></>:R().message(error)}</div>}</main>
      <div className="sfr-foot"><Btn icon="sign" busy={busy} disabled={!sig.ready||!list.length} onClick={send}>{error&&error.code==='SF_UNAVAILABLE'?'Intentar de nuevo':'Enviar requisición'}</Btn></div></>;
  }
  function Sent({nav,route}){const d=route.detail,a=(d.authorizers||[])[0];
    return <><header className="sfr-head" style={{justifyContent:'center'}}><h1 style={{textAlign:'center'}}>Listo</h1></header><main className="sfr-main"><div style={{textAlign:'center'}}><span className="sfr-av" style={{width:72,height:72,margin:'0 auto 10px',background:'#E6F5EE',color:'#12704B'}}><Ico name="check" size={36}/></span><h2 style={{fontSize:24,margin:0}}>Tu requisición ya se envió</h2><p className="sfr-mut2">No tienes que hacer nada por ahora.</p></div>
      <div className="sfr-card"><div className="sfr-mut">Folio{d.is_test?' de prueba':''}</div><div style={{fontSize:24,fontWeight:900}}>{d.folio}</div><div className="sfr-row" style={{marginTop:6}}><span className="t">{d.name}</span><span className="m">{money(d.total)}</span></div>{a&&<div style={{marginTop:12}}><Person p={a} sub={'La revisará · '+a.name+', autorizador'}/></div>}</div>
      <section className="sfr-card"><h2>Qué sigue</h2>{[['La enviaste','',1],['El autorizador la revisa','Te avisaremos cuando responda.',2],['Si la aprueba, haces la compra','Pide y guarda tu comprobante.',3],['Subes la foto del comprobante','Finanzas lo revisa y se cierra.',4]].map(([t,s,n])=><div key={n} className={'sfr-step'+(n===1?' done':n===2?' now':'')} style={{marginBottom:12}}><span className="n">{n===1?<Ico name="check" size={16}/>:n}</span><div><div style={{fontWeight:800}}>{t}{n===2&&<span className="sfr-mut"> · Ahora</span>}</div>{s&&<div className="sfr-mut">{s}</div>}</div></div>)}</section></main>
      <div className="sfr-foot"><Btn onClick={nav.close}>Volver a Inicio</Btn><Btn kind="sec" onClick={()=>nav.reset({name:'mine'})}>Ver mis requisiciones</Btn></div></>;
  }

  // ───────────── Detalle (requiere información · comprobantes · seguimiento · autorizar) ─────────────
  function useDetail(id){const d=useLoad(()=>R().command('GET',{id}),[id]);return d;}
  function Detail({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [sheet,setSheet]=useState(null);
    useEffect(()=>{if(r&&route.concept){const el=document.getElementById('sfr-c-'+route.concept);if(el){el.scrollIntoView({block:'center'});el.classList.add('sfr-hl');setTimeout(()=>el.classList.remove('sfr-hl'),2400);}}},[r&&r.id]);
    if(!r)return <><Head title="Detalle" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error} retry={d.reload}/>:<Loading/>}</main></>;
    const mode=route.mode||(r.mine?'own':r.can.decide?'decide':(r.can.classify||r.can.notice||r.can.review_receipts)?'follow':'view');
    const act=async(action,data,ok)=>{const x=await R().command(action,data);if(x&&x.id===r.id&&x.concepts&&x.messages)d.set(x);else await d.reload();nav.refreshHome();if(ok)nav.toast(ok);return x;};
    const ctx={nav,r,d,act,setSheet,mode};
    const body=mode==='decide'?<Decide {...ctx} route={route}/>:mode==='follow'?<Follow {...ctx}/>:<Own {...ctx}/>;
    return <>{body}{sheet}</>;
  }
  function Summary({r,children}){const appr=r.counts.approved>0;
    return <section className="sfr-card"><Person p={r.requester} sub={r.requester_secretariat}/>{r.secretariat&&r.secretariat.name!==r.requester_secretariat&&<div className="sfr-mut" style={{marginTop:6}}>Para: {r.secretariat.name}</div>}
      <div style={{fontSize:20,fontWeight:900,marginTop:12}}>{r.name}</div><div className="sfr-mut">{r.folio}{r.submitted_at&&' · '+(daysAgo(r.submitted_at)<=0?'llegó hoy':'enviada el '+shortDate(r.submitted_at))}{r.is_test&&' · prueba'}</div>
      <div className="sfr-sum tot" style={{borderTop:'none',paddingTop:6}}><span>Total con IVA</span><span>{money(r.total)}</span></div>{appr&&r.approved_total!==r.total&&<div className="sfr-mut">Aprobado: {money(r.approved_total)}</div>}
      <div className="sfr-kv" style={{marginTop:10}}><div><b>Para qué es</b><span>{r.justification}</span></div><div><b>Para el día</b><span>{fullDate(r.needed_on)}</span></div>{r.beneficiaries!=null&&<div><b>Personas beneficiadas</b><span>{r.beneficiaries}</span></div>}<div><b>Partida</b><span>{r.budget_item&&r.budget_item.name}</span></div><div><b>Localidad</b><span>{r.locality}</span></div></div>{children}</section>;}
  const CSTATUS={pending:['Espera decisión','#FDF4E3','#7D5108'],approved:['Aprobado','#E6F5EE','#12704B'],rejected:['No aprobado','#FDEAEA','#B3261E'],removed:['Quitado','#EEF1F6','#5A6378']};
  function CStatus({c}){const s=CSTATUS[c.status];return <span className="sfr-badge" style={{background:s[1],color:s[2]}}>{s[0]}{c.added_after_approval&&' · gasto agregado'}</span>;}
  function QuoteButtons({c}){return c.quotes.length?c.quotes.map(f=><FileChip key={f.id} file={f}/>):<div className="sfr-mut">Sin cotización</div>;}
  function ConceptCard({c,children}){return <div id={'sfr-c-'+c.id} className="sfr-card" style={{display:'flex',flexDirection:'column',gap:6}}><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut2">{c.provider}</div><div className="sfr-mut">{line(c)}</div><div><CStatus c={c}/></div>
    {c.decision_note&&c.status!=='pending'&&<div className="sfr-quote">«{c.decision_note}»</div>}{c.removed_reason&&c.status==='removed'&&<div className="sfr-mut">Motivo: {c.removed_reason}</div>}{c.added_reason&&<div className="sfr-mut">Por qué no estaba: {c.added_reason}</div>}
    {c.comments.filter(x=>x.body!==c.decision_note).map(x=><div key={x.id} className="sfr-note info" style={{padding:'10px 12px'}}><b>{x.author&&x.author.name}:</b> {x.body}</div>)}{children}</div>;}
  function Timeline({r}){const s=r.state;const approvedBy=(r.concepts.find(c=>c.decided_by&&c.status==='approved')||{}).decided_by;
    const steps=[['Enviada',r.submitted_at&&shortDate(r.submitted_at),true],s==='info'?[(r.last_question&&r.last_question.author?r.last_question.author.name:'El autorizador')+' te preguntó algo','Ahora','now']:s==='review'?['El autorizador la revisa','Ahora','now']:s==='rejected'?['No se aprobó',r.decided_at&&shortDate(r.decided_at),true]:['Aprobada'+(approvedBy?' por '+approvedBy.name:''),r.decided_at&&shortDate(r.decided_at),true],
      ['Sube tus comprobantes',s==='approved'||s==='to_prove'?'Ahora':'',s==='approved'||s==='to_prove'?'now':['receipt_review','closed'].includes(s)],['Finanzas los revisa',s==='receipt_review'?'Ahora':'',s==='receipt_review'?'now':s==='closed'],['Cerrada','',s==='closed']];
    if(s==='rejected')steps.splice(2);
    return <section className="sfr-card">{steps.map(([t,w,st],i)=><div key={i} className={'sfr-step'+(st==='now'?' now':st?' done':'')} style={{marginBottom:i<steps.length-1?10:0}}><span className="n">{st&&st!=='now'?<Ico name="check" size={15}/>:i+1}</span><div style={{fontWeight:800}}>{t}{w&&<span className="sfr-mut"> · {w}</span>}</div></div>)}</section>;}
  function ChatPreview({r,nav}){const last=r.messages[r.messages.length-1];
    return <section><h2>Conversación</h2><div className="sfr-card">{last?<><Person p={last.author} sub={shortDate(last.created_at)+', '+timeText(last.created_at)}/><p style={{marginTop:8,fontSize:16,fontWeight:600}}>{last.body}</p></>:<p className="sfr-mut2">Aún no hay mensajes.</p>}<button className="sfr-link" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={16}/>Abrir conversación</button></div></section>;}
  function ChangeBanner({c,r,act,setSheet,nav}){const x=c.change;if(!x||x.status!=='pending')return null;
    const can=x.kind==='change'?r.can.decide_change:r.can.decide_remove;if(!can&&r.mine)return null;
    const what=x.kind==='change'?'cambiar':'quitar';
    return <div className="sfr-note warn"><div><b>{x.requested_by&&x.requested_by.name}</b> pide {what} este concepto autorizado.</div><div className="sfr-quote">«{x.reason}»</div>
      {x.kind==='change'&&<div className="sfr-mut2">Ahora: {Number(x.before.quantity)} × {money(x.before.unit_price)}{vatText(x.before.vat_rate)} = {money(x.before.total)} · Pide: {Number(x.new_quantity)} × {money(x.new_unit_price)}{vatText(x.new_vat_rate)} = {money(round2(round2(x.new_quantity*x.new_unit_price)*(1+Number(x.new_vat_rate))))}</div>}
      {x.files.map(f=><FileChip key={f.id} file={f}/>)}
      {can?<div className="sfr-btns" style={{marginTop:8}}><Btn kind="ok" onClick={()=>setSheet(<ApproveSheet nav={nav} title={'¿Aprobar el cambio?'} sub={c.description} total={null} who={x.requested_by&&x.requested_by.name} note={false} onClose={()=>setSheet(null)} onSign={p=>act('DECIDE_CHANGE',{change_id:x.id,decision:'approve',...p},'Listo: se aplicó el cambio.')}/>)}>{x.kind==='change'?'Aprobar cambio':'Aprobar quitar'}</Btn><Btn kind="dan" onClick={()=>setSheet(<ReasonSheet title="¿No aprobar el cambio?" ask="¿Por qué no lo apruebas?" examples={['El precio autorizado se mantiene','Hace falta una cotización nueva']} who={x.requested_by&&x.requested_by.name} cta="No aprobar" onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_CHANGE',{change_id:x.id,decision:'reject',note:t},'Se avisó que no se aprobó.')}/>)}>No aprobar</Btn></div>
      :<div className="sfr-mut2" style={{marginTop:6}}>Espera la decisión de quien autoriza cambios.</div>}</div>;}
  function Own({nav,r,d,act,setSheet,mode}){
    const own=r.mine;const reqs=r.messages.filter(x=>x.kind==='requirement'&&!x.resolved_at);const appr=r.concepts.filter(c=>c.status==='approved');const extra=r.concepts.filter(c=>c.added_after_approval&&c.status!=='approved'&&c.status!=='removed');
    const [busy,setBusy]=useState(false);
    const dup=async()=>{setBusy(true);try{const x=await R().command('DUPLICATE',{id:r.id,action_id:R().uuid()});nav.toast('Se creó una copia. Al enviarla recibe su propio folio.');nav.replace({name:'wizard',id:x.id,step:1});}catch(e){nav.toast(R().message(e));}finally{setBusy(false);}};
    return <><Head title="Detalle" onBack={nav.back}/><main className="sfr-main">
      <div><Badge state={r.state}/><div style={{fontSize:22,fontWeight:900,marginTop:8}}>{r.name}</div><div className="sfr-row"><span className="sfr-mut">{r.folio||'Aún sin folio'}{r.is_test&&' · prueba'}</span><span className="m">{money(r.total)}</span></div>{r.counts.approved>0&&r.approved_total!==r.total&&<div className="sfr-mut" style={{textAlign:'right'}}>Aprobado: {money(r.approved_total)}</div>}</div>
      {r.status==='submitted'&&<Timeline r={r}/>}
      {own&&r.info_open&&r.last_question&&<div className="sfr-note warn"><div><b>{r.last_question.author&&r.last_question.author.name}</b> te preguntó</div><div className="sfr-quote">«{r.last_question.body}»</div><div className="sfr-btns" style={{flexDirection:'column'}}>{r.can.edit&&<Btn kind="sec" icon="pencil" onClick={()=>nav.go({name:'correct',id:r.id})}>Corregir requisición</Btn>}<Btn kind="sec" icon="message" onClick={()=>nav.go({name:'chat',id:r.id})}>Responder en la conversación</Btn></div></div>}
      {own&&reqs.map(x=><div key={x.id} className="sfr-note warn"><div><b>{x.author&&x.author.name}</b> te pide algo</div>{x.concept&&<div className="sfr-mut2">Sobre «{x.concept}»</div>}<div className="sfr-quote">«{x.body}»</div><div className="sfr-btns" style={{flexDirection:'column'}}><Btn kind="ok" icon="check" onClick={()=>act('RESOLVE_REQUIREMENT',{message_id:x.id},'Listo: lo marcaste como atendido.')}>Ya lo atendí</Btn><Btn kind="sec" icon="message" onClick={()=>nav.go({name:'chat',id:r.id})}>Responder en la conversación</Btn></div></div>)}
      {r.status==='deleted'&&<div className="sfr-note err">Esta requisición está borrada.{r.can.undelete&&<div><button className="sfr-link" onClick={()=>act('UNDELETE',{id:r.id},'Recuperaste la requisición.')}>Recuperar requisición</button></div>}</div>}
      {appr.length>0&&own?<section><div className="sfr-row"><h2>Comprobantes</h2><span className="sfr-mut">{r.counts.proved} de {appr.length} listos</span></div><div className="sfr-list">{appr.map(c=><ConceptCard key={c.id} c={c}>
          {c.receipts.map(x=><Receipt key={x.id} x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet}/>)}
          {c.proof!=='accepted'&&c.proof!=='in_review'&&r.can.prove&&<Btn kind="sec" icon="upload" onClick={()=>nav.go({name:'receipt',id:r.id,concept_id:c.id})}>{c.receipts.length?'Subir otro comprobante':'Subir comprobante'}</Btn>}
          {c.change&&c.change.status==='pending'?<div className="sfr-mut2">Pediste {c.change.kind==='change'?'cambiarlo':'quitarlo'}: espera la decisión.</div>:r.can.request_change&&c.proof!=='accepted'&&<button className="sfr-link" onClick={()=>nav.go({name:'change',id:r.id,concept_id:c.id})}><Ico name="pencil" size={16}/>Pedir un cambio</button>}
          <ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></ConceptCard>)}
          {extra.map(c=><ConceptCard key={c.id} c={c}>{c.receipts.map(x=><Receipt key={x.id} x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet} locked/>)}</ConceptCard>)}</div>
        {r.can.prove&&<button className="sfr-link" onClick={()=>nav.go({name:'expense',id:r.id})}><Ico name="plus" size={16}/>Agregar un gasto que no estaba</button>}</section>
      :<section><h2>Conceptos</h2><div className="sfr-list">{r.concepts.filter(c=>c.status!=='removed'||!own).map(c=><ConceptCard key={c.id} c={c}><QuoteButtons c={c}/><ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></ConceptCard>)}</div></section>}
      {!own&&<Summary r={r}/>}
      {r.status!=='draft'&&r.can.message&&<ChatPreview r={r} nav={nav}/>}
      <div style={{display:'flex',flexDirection:'column',alignItems:'flex-start'}}><button className="sfr-link" onClick={()=>nav.go({name:'history',id:r.id})}><Ico name="clock" size={16}/>Historial de cambios</button>
        {r.can.duplicate&&<button className="sfr-link" disabled={busy} onClick={dup}><Ico name="copy" size={16}/>Duplicar requisición</button>}
        {r.can.delete&&r.status==='submitted'&&<button className="sfr-link" style={{color:'#B3261E'}} onClick={()=>setSheet(<ReasonSheet title="¿Borrar esta requisición?" ask="¿Por qué la borras?" examples={['Ya no se necesita','La hice por error','Voy a hacer otra']} info="Puedes recuperarla después. Queda en el historial." cta="Sí, borrar" danger onClose={()=>setSheet(null)} onSend={async t=>{await act('DELETE',{id:r.id,version:r.version,reason:t},'Borraste la requisición.');}}/>)}><Ico name="trash" size={16}/>Borrar requisición</button>}</div>
    </main></>;
  }
  const RECEIPT={in_review:['En revisión con Finanzas','#FDF4E3','#7D5108'],returned:['Devuelto','#FDEAEA','#B3261E'],accepted:['Aceptado','#E6F5EE','#12704B']};
  function Receipt({x,c,r,nav,act,setSheet,review,locked}){const s=locked&&x.status==='in_review'?(c.status==='pending'?['Espera que se autorice','#FDF4E3','#7D5108']:['No se autorizó','#EEF1F6','#5A6378']):RECEIPT[x.status]||RECEIPT.in_review;
    return <div style={{borderTop:'1px solid #E6EAF1',paddingTop:8,display:'flex',flexDirection:'column',gap:6}}>{x.files.map(f=><FileChip key={f.id} file={f}/>)}
      <div className="sfr-mut">{x.folio?'Folio '+x.folio:'Sin folio'} · {money(x.total)} · {shortDate(x.paid_on)} · {(PAY.find(p=>p.id===x.payment)||{}).label}{x.refund?' · reembolso':''}</div>
      <div><span className="sfr-badge" style={{background:s[1],color:s[2]}}>{s[0]}</span></div>
      {x.status==='returned'&&<div className="sfr-note err" style={{padding:'10px 12px'}}>Finanzas lo devolvió: «{[...(x.return_reasons||[]),x.return_note].filter(Boolean).join('. ')}»</div>}
      {r.mine&&r.can.prove&&!locked&&x.status!=='accepted'&&<div style={{display:'flex',gap:16}}><button className="sfr-link" onClick={()=>nav.go({name:'receipt',id:r.id,concept_id:c.id,receipt_id:x.id})}>Corregir</button><button className="sfr-link" onClick={()=>setSheet(<Sheet title="¿Quitar este comprobante?" onClose={()=>setSheet(null)}>{x.files.map(f=><div key={f.id} className="sfr-file"><Ico name="doc" size={18}/><span>{f.name}</span></div>)}<p className="sfr-mut2">Dejará de contar como comprobante de «{c.description}». Queda en el historial y Finanzas verá que lo quitaste.</p><div className="sfr-btns"><Btn kind="sec" onClick={()=>setSheet(null)}>Cancelar</Btn><Btn kind="dan" onClick={async()=>{try{await act('REMOVE_RECEIPT',{receipt_id:x.id},'Quitaste el comprobante.');setSheet(null);}catch(e){nav.toast(R().message(e));}}}>Sí, quitar</Btn></div></Sheet>)}>Quitar</button></div>}
      {review&&r.can.review_receipts&&x.status==='in_review'&&<div className="sfr-btns"><Btn kind="ok" icon="check" onClick={()=>act('REVIEW_RECEIPT',{receipt_id:x.id,receipt_version:x.version,decision:'accept'},'Comprobante aceptado.').catch(e=>nav.toast(R().message(e)))}>Aceptar</Btn><Btn kind="dan" onClick={()=>setSheet(<ReasonSheet title="Devolver comprobante" ask="¿Qué debe corregir?" examples={['La foto no se lee','Falta el PDF de la factura','Falta el archivo XML de la factura','El total no coincide','La factura no está a nombre del sindicato']} who={r.requester&&r.requester.name} cta="Devolver" danger onClose={()=>setSheet(null)} onSend={t=>act('REVIEW_RECEIPT',{receipt_id:x.id,receipt_version:x.version,decision:'return',note:t},'Se le avisó para que lo corrija.')}/>)}>Devolver</Btn></div>}</div>;}

  // ── hojas compartidas ──
  function ApproveSheet({nav,title,sub,total,who,note=true,onSign,onClose,onReject,extra}){
    const m=nav.home&&nav.home.member;const sig=useSig(m);const [t,setT]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(null),[showNote,setShowNote]=useState(false);
    const go=async()=>{setBusy(true);setErr(null);try{await onSign({...sig.payload(),...(t.trim()?{note:t.trim()}:{})});onClose();}catch(e){setErr(e);}finally{setBusy(false);}};
    return <Sheet title={title} onClose={onClose}>{sub&&<div className="sfr-mut2">{sub}</div>}{extra}{total!=null&&<div className="sfr-sum tot" style={{borderTop:'none'}}><span>Total que apruebas</span><span>{money(total)}</span></div>}
      <SignatureChoice member={m} {...sig}/>
      {note&&(showNote?<Field label={'Comentario para '+(who||'quien pidió')} id="sf-an"><textarea id="sf-an" className="sfr-input" maxLength={1000} value={t} onChange={e=>setT(e.target.value)}/></Field>:<button className="sfr-link" onClick={()=>setShowNote(true)}><Ico name="message" size={16}/>Agregar un comentario (opcional)</button>)}
      {who&&<p className="sfr-mut">{who} recibe un aviso.</p>}<ErrorNote error={err}/>
      <div className="sfr-btns"><Btn kind="sec" onClick={onClose}>Cancelar</Btn><Btn icon="sign" busy={busy} disabled={!sig.ready} onClick={go}>Aprobar y firmar</Btn></div>{onReject&&<button className="sfr-link" style={{alignSelf:'center',color:'#B3261E'}} onClick={onReject}>No aprobar este concepto</button>}</Sheet>;}
  function ReasonSheet({title,sub,ask,examples,who,info,cta,danger,onSend,onClose,optional}){
    const [t,setT]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(null),[miss,setMiss]=useState(false);
    const go=async()=>{if(!t.trim()&&!optional){setMiss(true);return;}setBusy(true);setErr(null);try{await onSend(t.trim());onClose();}catch(e){setErr(e);}finally{setBusy(false);}};
    return <Sheet title={title} onClose={onClose}>{sub&&<div className="sfr-mut2">{sub}</div>}<Field label={ask} hint="Toca un ejemplo o escribe el tuyo." error={miss?'Escribe el motivo.':null}>{examples&&<Suggest items={examples} onPick={x=>{setT(x);setMiss(false);}}/>}<textarea className="sfr-input" aria-label={ask} maxLength={1000} value={t} onChange={e=>{setT(e.target.value);setMiss(false);}}/></Field>
      {(info||who)&&<p className="sfr-mut">{info||(who+' lo leerá.')}</p>}<ErrorNote error={err}/><div className="sfr-btns"><Btn kind="sec" onClick={onClose}>Cancelar</Btn><Btn kind={danger?'dan':'pri'} busy={busy} onClick={go}>{cta}</Btn></div></Sheet>;}

  // ── Autorizar (09–20 · 24) ──
  function Decide({nav,r,act,setSheet,route}){
    const pend=r.concepts.filter(c=>c.status==='pending');const who=r.requester&&r.requester.name;
    const approveConcept=c=>setSheet(<ApproveSheet nav={nav} title={'¿Aprobar «'+c.description+'»?'} sub={r.name+' · '+r.folio} total={c.total} who={who} onClose={()=>setSheet(null)} onReject={()=>rejectConcept(c)} extra={<div className="sfr-mut">{line(c)} · {c.provider}</div>} onSign={p=>act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'approve',...p},'Aprobaste «'+c.description+'».')}/>);
    const rejectConcept=c=>setSheet(<ReasonSheet title={'¿No aprobar «'+c.description+'»?'} sub={r.name+' · '+money(c.total)} ask="¿Por qué no lo apruebas?" examples={['Falta la cotización','El precio es muy alto','No es necesario ahora']} info={who+' recibirá el motivo. Los demás conceptos de su requisición siguen igual.'} cta="No aprobar" danger onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'reject',note:t},'Listo: no aprobaste «'+c.description+'».')}/>);
    const comment=c=>setSheet(<ReasonSheet title={'Comentario sobre «'+c.description+'»'} sub={r.name+' · '+money(c.total)} ask={'¿Qué le quieres decir a '+who+'?'} examples={['Busca otra cotización','¿Puedes bajar la cantidad?','El precio se ve alto','Cuida el presupuesto de la partida']} info={who+' lo verá en este concepto y en la conversación de su requisición. El concepto sigue esperando tu decisión.'} cta="Enviar comentario" onClose={()=>setSheet(null)} onSend={t=>act('COMMENT_CONCEPT',{concept_id:c.id,text:t,client_id:R().uuid()},'Comentario enviado.')}/>);
    const approveAll=()=>setSheet(<ApproveSheet nav={nav} title="¿Aprobar esta requisición?" sub={r.name+' · '+r.folio} total={pend.reduce((a,c)=>a+Number(c.total),0)} who={who} onClose={()=>setSheet(null)} onSign={p=>act('DECIDE_REQUISITION',{id:r.id,decision:'approve',...p},'Aprobaste la requisición.')}/>);
    const info=()=>setSheet(<ReasonSheet title="Pedir información" sub={r.name+' · '+r.folio} ask="¿Qué necesitas saber?" examples={['¿Me mandas otra cotización?','Falta la cotización','¿Para cuántas personas es?']} info={who+' recibirá tu pregunta y la verá en la conversación.'} cta="Enviar pregunta" onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_REQUISITION',{id:r.id,decision:'info',text:t},'Le preguntaste a '+first(who)+'.')}/>);
    const reject=()=>setSheet(<ReasonSheet title="Rechazar requisición" sub={r.name+' · '+money(r.total)} ask="¿Por qué la rechazas?" examples={['No hay presupuesto en esta partida','El gasto no corresponde al sindicato','El monto es muy alto']} info={who+' recibirá el motivo. Puede hacer otra requisición.'} cta="Rechazar" danger onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_REQUISITION',{id:r.id,decision:'reject',note:t},'Rechazaste la requisición.')}/>);
    const pos=route.queue?route.queue.indexOf(r.id):-1;const next=pos>=0&&pos<route.queue.length-1?route.queue[pos+1]:null;
    return <><Head title="Revisar" sub={pos>=0?(pos+1)+' de '+route.queue.length:null} onBack={nav.back} right={<button className="sfr-icon" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <Summary r={r}/>{r.info_open&&<div className="sfr-note warn">Esperas su respuesta: «{r.last_question&&r.last_question.body}»</div>}
      <section><h2>{r.counts.all===1?'1 concepto':r.counts.all+' conceptos'}</h2><div className="sfr-list">{r.concepts.filter(c=>c.status!=='removed').map(c=><ConceptCard key={c.id} c={c}><QuoteButtons c={c}/>{c.status==='pending'&&<div style={{display:'flex',gap:16,flexWrap:'wrap'}}><button className="sfr-link" onClick={()=>approveConcept(c)}><Ico name="check" size={16}/>Aprobar</button><button className="sfr-link" onClick={()=>comment(c)}><Ico name="message" size={16}/>Comentar</button><button className="sfr-link" style={{color:'#B3261E'}} onClick={()=>rejectConcept(c)}><Ico name="close" size={16}/>No aprobar</button></div>}<ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/></ConceptCard>)}</div></section>
      {!pend.length&&<div className="sfr-note ok">Ya decidiste todos los conceptos.{next&&<div><button className="sfr-link" onClick={()=>nav.replace({...route,id:next})}>Siguiente requisición<Ico name="chevR" size={16}/></button></div>}</div>}</main>
      {pend.length>0&&<div className="sfr-foot"><Btn icon="sign" onClick={approveAll}>Aprobar</Btn><div className="sfr-btns"><Btn kind="sec" icon="message" disabled={r.info_open} onClick={info}>Pedir información</Btn><Btn kind="dan" onClick={reject}>Rechazar</Btn></div></div>}</>;
  }
  function Authorize({nav}){
    const [tab,setTab]=useState('req'),[flt,setFlt]=useState('all');
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope:'pending'});const oldest=[...l].sort((a,b)=>String(a.submitted_at).localeCompare(String(b.submitted_at)));const det=await Promise.all(oldest.slice(0,25).map(x=>R().command('GET',{id:x.id}).catch(()=>null)));return {reqs:oldest,det:det.filter(Boolean)};},[]);
    const [sheet,setSheet]=useState(null);
    const data=list.data;const none=!!data&&!data.reqs.length;
    const done=useLoad(async()=>{if(!none)return [];const [a,b]=await Promise.all([R().command('LIST',{scope:'approved'}),R().command('LIST',{scope:'rejected'})]);return [...a,...b].filter(x=>x.decided_at&&daysAgo(x.decided_at)===0);},[none]);const reqs=data?data.reqs:[];const queue=reqs.map(x=>x.id);
    const concepts=data?data.det.flatMap(r=>r.concepts.filter(c=>c.status==='pending').map(c=>({c,r}))):[];
    const shown=concepts.filter(({c})=>flt==='all'||(flt==='with'?c.quotes.length>0:c.quotes.length===0));
    const act=async(action,payload,ok)=>{await R().command(action,payload);nav.toast(ok);nav.refreshHome();await list.reload();};
    const sum=v=>v.reduce((a,x)=>a+Number(x),0);
    const approve=({c,r})=>setSheet(<ApproveSheet nav={nav} title={'¿Aprobar «'+c.description+'»?'} sub={r.name+' · '+r.folio} total={c.total} who={r.requester.name} extra={<div className="sfr-mut">{line(c)} · {c.provider}</div>} onClose={()=>setSheet(null)} onReject={()=>reject({c,r})} onSign={async p=>{await act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'approve',...p},'Aprobaste «'+c.description+'».');await nav.refreshHome();}}/>);
    const reject=({c,r})=>setSheet(<ReasonSheet title={'¿No aprobar «'+c.description+'»?'} sub={r.name+' · '+money(c.total)} ask="¿Por qué no lo apruebas?" examples={['Falta la cotización','El precio es muy alto','No es necesario ahora']} info={r.requester.name+' recibirá el motivo. Los demás conceptos de su requisición siguen igual.'} cta="No aprobar" danger onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_CONCEPT',{concept_id:c.id,concept_version:c.version,decision:'reject',note:t},'Listo.')}/>);
    const comment=({c,r})=>setSheet(<ReasonSheet title={'Comentario sobre «'+c.description+'»'} sub={r.name+' · '+money(c.total)} ask={'¿Qué le quieres decir a '+r.requester.name+'?'} examples={['Busca otra cotización','¿Puedes bajar la cantidad?','El precio se ve alto','Cuida el presupuesto de la partida']} info={r.requester.name+' lo verá en este concepto y en la conversación de su requisición. El concepto sigue esperando tu decisión.'} cta="Enviar comentario" onClose={()=>setSheet(null)} onSend={t=>act('COMMENT_CONCEPT',{concept_id:c.id,text:t,client_id:R().uuid()},'Comentario enviado.')}/>);
    const Chip=window.ChipBar;
    const empty=data&&(tab==='req'?!reqs.length:!concepts.length);
    let lastReq=null;
    return <><Head title="Por autorizar" onBack={nav.back}/><main className="sfr-main"><Chip items={[{id:'req',label:'Por requisición'},{id:'con',label:'Por concepto'}]} value={tab} onChange={setTab}/>
      <ErrorNote error={list.error} retry={list.reload}/>{!data?<Loading/>:empty?<><Empty icon="checkCircle" title={tab==='req'?'Ya no tienes nada por autorizar':'Ya no tienes conceptos por autorizar'} text="Te avisaremos cuando llegue otra requisición."/>{(done.data||[]).length>0&&<section><h2>Decididas hoy</h2><div className="sfr-list">{done.data.map(x=><button key={x.id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.id,mode:'view'})}><Badge state={x.state==='rejected'?'rejected':'approved'}/><span className="sfr-row" style={{marginTop:8}}><span className="t">{x.name}</span><span className="m">{money(x.total)}</span></span><span className="sfr-mut">{x.requester.name}</span></button>)}</div></section>}</>
      :tab==='req'?<><p className="sfr-mut2"><b>{reqs.length===1?'1 requisición espera tu decisión':reqs.length+' requisiciones esperan tu decisión'}</b><br/>Suman <b>{money(sum(reqs.map(x=>x.total)))}</b>. La más antigua va primero.</p>
        <div className="sfr-list">{reqs.map(x=><button key={x.id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.id,mode:'decide',queue})}><span className="sfr-mut" style={{fontWeight:800}}>{waitText(x.submitted_at)}</span><span className="sfr-row" style={{marginTop:6}}><span className="t">{x.name}</span><span className="m">{money(x.total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requester.name} · {x.secretariat.name}</span>{x.state==='info'&&<span className="sfr-badge" style={{background:STATE.info.bg,color:STATE.info.fg,marginTop:6}}>Requiere información</span>}{x.counts.missing_quote>0&&<span className="sfr-badge" style={{background:'#FFF0E0',color:'#8F4300',marginTop:6}}>Incompleta: falta {x.counts.missing_quote===1?'1 cotización':x.counts.missing_quote+' cotizaciones'}</span>}<span className="sfr-row" style={{marginTop:8}}><span className="sfr-mut">{x.folio}</span><span className="sfr-link" style={{padding:0,minHeight:0}}>Revisar<Ico name="chevR" size={16}/></span></span></button>)}</div></>
      :<><p className="sfr-mut2"><b>{concepts.length===1?'1 concepto espera tu decisión':concepts.length+' conceptos esperan tu decisión'}</b><br/>Suman <b>{money(sum(concepts.map(x=>x.c.total)))}</b>. Toca un concepto para aprobarlo.</p>
        <Chip items={[{id:'all',label:'Todos · '+concepts.length},{id:'with',label:'Con cotización · '+concepts.filter(x=>x.c.quotes.length).length},{id:'without',label:'Sin cotización · '+concepts.filter(x=>!x.c.quotes.length).length}]} value={flt} onChange={setFlt}/>
        <div className="sfr-list">{shown.map(x=>{const head=lastReq!==x.r.id;lastReq=x.r.id;return <React.Fragment key={x.c.id}>{head&&<div style={{marginTop:6}}><div className="sfr-row"><span className="t">{x.r.name}</span><span className="sfr-mut">{daysAgo(x.r.submitted_at)<=0?'Llegó hoy':daysAgo(x.r.submitted_at)===1?'Desde ayer':'Hace '+daysAgo(x.r.submitted_at)+' días'}</span></div><div className="sfr-mut">{x.r.requester.name} · {x.r.folio}</div><div className="sfr-mut">Para: {x.r.secretariat.name}, {dateText(x.r.needed_on)}</div></div>}
          <div className="sfr-card" role="button" tabIndex={0} style={{cursor:'pointer'}} onClick={e=>{if(e.target.closest('button'))return;approve(x);}} onKeyDown={e=>{if(e.key==='Enter')approve(x);}}><div className="sfr-row"><span className="t">{x.c.description}</span><span className="m">{money(x.c.total)}</span></div><div className="sfr-mut">{line(x.c)}</div><div className="sfr-mut2">{x.c.provider}</div>
            {x.c.comments.length>0&&<div className="sfr-note info" style={{padding:'8px 12px',marginTop:6}}>Tu comentario: «{x.c.comments[x.c.comments.length-1].body}»</div>}
            <div style={{display:'flex',gap:14,flexWrap:'wrap'}}>{x.c.quotes.length?x.c.quotes.slice(0,1).map(f=><QuoteLink key={f.id} f={f}/>):<span className="sfr-mut" style={{alignSelf:'center'}}>Sin cotización</span>}<button className="sfr-link" onClick={()=>comment(x)}>Comentar</button><button className="sfr-link" style={{color:'#B3261E'}} onClick={()=>reject(x)}>No aprobar</button></div></div></React.Fragment>;})}</div></>}
    </main>{tab==='req'&&reqs.length>0&&<div className="sfr-foot"><Btn onClick={()=>nav.go({name:'detail',id:reqs[0].id,mode:'decide',queue})}>Empezar a revisar</Btn></div>}{sheet}</>;
  }
  function QuoteLink({f}){const [b,setB]=useState(false);return <button className="sfr-link" disabled={b} onClick={async()=>{setB(true);try{const r=await R().open(f.id,false);window.open(r.url,'_blank','noopener');}catch(e){alert(R().message(e));}finally{setB(false);}}}><Ico name="eye" size={16}/>{b?'Abriendo…':'Cotización'}</button>;}

  // ── Listas: aprobadas · rechazadas · pendientes (solo ver) (21 · 23 · 35) ──
  function List({nav,route}){
    const [scope,setScope]=useState(route.scope),[q,setQ]=useState(''),[term,setTerm]=useState('');
    useEffect(()=>{const t=setTimeout(()=>setTerm(q.trim()),300);return()=>clearTimeout(t);},[q]);
    const list=useLoad(()=>R().command('LIST',{scope,q:term||undefined}),[scope,term]);
    const counts=(nav.home&&nav.home.counts)||{};const Chip=window.ChipBar;const items=list.data||[];
    const title=scope==='pending'?'Requisiciones pendientes':scope==='rejected'?'Requisiciones rechazadas':'Requisiciones aprobadas';
    return <><Head title={title} onBack={nav.back}/><main className="sfr-main">{scope!=='pending'&&<Chip items={[{id:'approved',label:'Aprobadas · '+(counts.approved||0)},{id:'rejected',label:'Rechazadas · '+(counts.rejected||0)}]} value={scope} onChange={setScope}/>}
      <input className="sfr-input" placeholder="Buscar" aria-label="Buscar" value={q} onChange={e=>setQ(e.target.value)}/>
      <ErrorNote error={list.error} retry={list.reload}/>{list.loading&&!list.data?<Loading/>:!items.length?<Empty icon="search" title={term?'No encontramos requisiciones':'No hay requisiciones aquí'}/>:<>
      <p className="sfr-mut2">{scope==='pending'?<><b>{items.length===1?'1 requisición espera autorización':items.length+' requisiciones esperan autorización'}</b><br/>Suman <b>{money(items.reduce((a,x)=>a+Number(x.total),0))}</b>. La más antigua va primero.</>:scope==='approved'?'Suman '+money(items.reduce((a,x)=>a+Number(x.approved_total),0))+'. La más reciente va primero.':'La más reciente va primero.'}</p>
      <div className="sfr-list">{(scope==='pending'?[...items].reverse():items).map(x=><button key={x.id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.id,mode:'view'})}>{scope==='pending'?<span className="sfr-mut" style={{fontWeight:800}}>{waitText(x.submitted_at)}</span>:<span style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}><Badge state={scope==='rejected'?'rejected':'approved'}/>{scope==='approved'&&<span className="sfr-mut">Ahora: {STATE[x.state].label}</span>}</span>}
        <span className="sfr-row" style={{marginTop:8}}><span className="t">{x.name}</span><span className="m">{money(scope==='approved'?x.approved_total:x.total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requester.name} · {x.secretariat.name}</span>
        {x.counts.missing_quote>0&&scope==='pending'&&<span className="sfr-badge" style={{background:'#FFF0E0',color:'#8F4300',marginTop:6}}>Incompleta: falta {x.counts.missing_quote===1?'1 cotización':x.counts.missing_quote+' cotizaciones'}</span>}
        <span className="sfr-row" style={{marginTop:8}}><span className="sfr-mut">{x.folio}{x.decided_at&&scope!=='pending'?' · '+whenText(scope==='rejected'?'Rechazada':'Aprobada',x.decided_at):''}</span><span className="sfr-link" style={{padding:0,minHeight:0}}>Ver<Ico name="chevR" size={16}/></span></span></button>)}</div></>}</main></>;
  }

  // ── Seguimiento (33 · 36 · 37 · 38 · 39 · 40 · 42) ──
  function Classify({nav}){
    const [tab,setTab]=useState('classify');const a=useLoad(()=>R().command('LIST',{scope:'classify'}),[]),b=useLoad(()=>R().command('LIST',{scope:'classified'}),[]);
    const items=(tab==='classify'?a.data:b.data)||[];const Chip=window.ChipBar;const waiting=(a.data||[]).filter(x=>x.open_requirements>0).length;
    return <><Head title="Requisiciones aprobadas" onBack={nav.back}/><main className="sfr-main"><Chip items={[{id:'classify',label:'Por clasificar · '+((a.data||[]).length)},{id:'classified',label:'Terminadas · '+((b.data||[]).length)}]} value={tab} onChange={setTab}/>
      <ErrorNote error={a.error||b.error} retry={()=>{a.reload();b.reload();}}/>{(tab==='classify'?a:b).loading&&!(tab==='classify'?a:b).data?<Loading/>:!items.length?(tab==='classify'?<Empty icon="folder" title="No tienes requisiciones por clasificar" text="Cuando se autorice otra requisición, aparecerá aquí."/>:<Empty icon="folder" title="Aún no hay requisiciones terminadas"/>)
      :<><p className="sfr-mut2"><b>{tab==='classify'?(items.length===1?'1 requisición autorizada por clasificar':items.length+' requisiciones autorizadas por clasificar'):(items.length===1?'1 requisición terminada':items.length+' requisiciones terminadas')}</b><br/>{tab==='classify'?'Clasifica cada concepto.'+(waiting?' '+(waiting===1?'1 espera':waiting+' esperan')+' respuesta a un aviso tuyo.':''):'Todos sus conceptos están clasificados.'}</p>
        <div className="sfr-list">{items.map(x=><button key={x.id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.id,mode:'follow'})}>{x.open_requirements>0&&<span className="sfr-badge" style={{background:'#FFF0E0',color:'#8F4300',marginBottom:8}}>Espera respuesta de {first(x.requester.name)}</span>}<span className="sfr-row"><span className="t">{x.name}</span><span className="m">{money(x.approved_total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requester.name} · {x.secretariat.name}</span><span className="sfr-mut" style={{display:'block'}}>{x.folio}{x.decided_at&&' · '+whenText('Autorizada',x.decided_at)}</span><span className="sfr-mut" style={{display:'block',marginTop:4,fontWeight:800}}>{x.counts.classified===x.counts.approved?'Todos los conceptos clasificados':x.counts.classified+' de '+(x.counts.approved===1?'1 concepto clasificado':x.counts.approved+' conceptos clasificados')}</span></button>)}</div></>}</main></>;
  }
  const CLS=[['expense_type','Tipo de gasto'],['description','Descripción'],['budget_type','Presupuesto'],['payment_type','Tipo de pago'],['payment_method','Forma de pago'],['refund','Reembolso'],['receipt_type','Comprobante']];
  function Follow({nav,r,act,setSheet}){
    const appr=r.concepts.filter(c=>c.status==='approved');const done=appr.filter(c=>c.classified_at).length;const pct=appr.length?Math.round(100*done/appr.length):0;
    const notices=r.messages.filter(x=>x.kind==='observation'||x.kind==='requirement');const approvedBy=(r.concepts.find(c=>c.decided_by&&c.status==='approved')||{}).decided_by;
    const name=first(r.requester&&r.requester.name);const [busy,setBusy]=useState(false);
    const remind=async()=>{setBusy(true);try{await R().command('REMIND',{id:r.id});nav.toast('Le recordamos a '+name+'.');}catch(e){nav.toast(R().message(e));}finally{setBusy(false);}};
    return <><Head title="Seguimiento" onBack={nav.back} right={<button className="sfr-icon" aria-label="Conversación" onClick={()=>nav.go({name:'chat',id:r.id})}><Ico name="message" size={22}/></button>}/><main className="sfr-main">
      <section className="sfr-card">{approvedBy&&<div className="sfr-mut" style={{fontWeight:800}}>Autorizada por {approvedBy.name}{r.decided_at&&' · '+shortDate(r.decided_at)}</div>}<div className="sfr-row" style={{marginTop:6}}><span className="t" style={{fontSize:20}}>{r.name}</span><span className="m">{money(r.approved_total)}</span></div><div className="sfr-mut">{r.folio}{r.is_test&&' · prueba'}</div>
        <div className="sfr-kv" style={{marginTop:10}}><div><b>Pidió</b><span>{r.requester&&r.requester.name}</span></div><div><b>Secretaría</b><span>{r.secretariat&&r.secretariat.name}</span></div>{r.requester_secretariat&&r.secretariat&&r.requester_secretariat!==r.secretariat.name&&<div><b>Secretaría de quien capturó</b><span>{r.requester_secretariat}</span></div>}<div><b>Partida</b><span>{r.budget_item&&r.budget_item.name}</span></div><div><b>Para el día</b><span>{dateText(r.needed_on)}</span></div></div>
        <div style={{marginTop:12}}><div className="sfr-row"><b>{done===appr.length?'Todos los conceptos clasificados':done+' de '+appr.length+' conceptos clasificados'}</b><span className="sfr-mut">{pct}%</span></div><div className="sfr-prog" style={{marginTop:6}}><i style={{transform:'scaleX('+(pct/100)+')'}}/></div></div></section>
      {notices.length>0&&<section><h2>Avisos que enviaste</h2><div className="sfr-list">{notices.map(x=><div key={x.id} className="sfr-card"><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><span className="sfr-badge" style={{background:x.kind==='requirement'?'#FFF0E0':'#E8F0FE',color:x.kind==='requirement'?'#8F4300':'#2456C7'}}>{x.kind==='requirement'?'Nuevo requerimiento':'Observación'}</span>{x.kind==='requirement'&&<span className="sfr-badge" style={x.resolved_at?{background:'#E6F5EE',color:'#12704B'}:{background:'#EEF1F6',color:'#3D4A66'}}>{x.resolved_at?'Atendido':'Espera a '+name}</span>}</div><div className="sfr-mut" style={{marginTop:6}}>{x.concept?'Sobre «'+x.concept+'» · ':''}{shortDate(x.created_at)}</div><div className="sfr-quote">«{x.body}»</div></div>)}</div></section>}
      <section><h2>Conceptos</h2><p className="sfr-mut" style={{marginTop:-8,marginBottom:10}}>Toca uno para clasificarlo</p><div className="sfr-list">{appr.map(c=><div key={c.id} id={'sfr-c-'+c.id} className="sfr-card" style={{display:'flex',flexDirection:'column',gap:6}}><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">{line(c)} · {c.provider}</div>
        <div><span className="sfr-badge" style={c.classified_at?{background:'#E6F5EE',color:'#12704B'}:{background:'#FDF4E3',color:'#7D5108'}}>{c.classified_at?'Clasificado':'Sin clasificar'}</span></div>
        {c.classified_at&&<div className="sfr-kv" style={{gridTemplateColumns:'1fr 1fr'}}>{CLS.map(([k,l])=><div key={k}><b>{l}</b><span>{(c.classification||{})[k]||'No aplica'}</span></div>)}</div>}
        <QuoteButtons c={c}/>{c.receipts.map(x=><Receipt key={x.id} x={x} c={c} r={r} nav={nav} act={act} setSheet={setSheet} review/>)}<ChangeBanner c={c} r={r} act={act} setSheet={setSheet} nav={nav}/>
        {r.can.classify&&<div style={{display:'flex',gap:16,flexWrap:'wrap'}}><button className="sfr-link" onClick={()=>nav.go({name:'classify_concept',id:r.id,concept_id:c.id})}><Ico name="folder" size={16}/>{c.classified_at?'Cambiar clasificación':'Clasificar'}</button>{r.can.notice&&<button className="sfr-link" onClick={()=>nav.go({name:'notice',id:r.id,concept_id:c.id})}><Ico name="bell" size={16}/>Avisar</button>}</div>}</div>)}</div></section>
      {r.can.notice&&<div style={{display:'flex',flexDirection:'column',alignItems:'flex-start'}}><button className="sfr-link" onClick={()=>nav.go({name:'notice',id:r.id})}><Ico name="bell" size={16}/>Avisar a {name} sobre toda la requisición</button>{['approved','to_prove'].includes(r.state)&&<button className="sfr-link" disabled={busy} onClick={remind}><Ico name="clock" size={16}/>Recordar a {name}</button>}<button className="sfr-link" onClick={()=>nav.go({name:'history',id:r.id})}><Ico name="clock" size={16}/>Historial de cambios</button></div>}
      {r.followup_done_at&&<div className="sfr-note ok">Seguimiento terminado.</div>}</main>
      {r.can.classify&&!r.followup_done_at&&<div className="sfr-foot"><Btn icon="check" disabled={!r.can.finish_followup} onClick={()=>act('FINISH_FOLLOWUP',{id:r.id},'Terminaste el seguimiento.').catch(e=>nav.toast(R().message(e)))}>Terminar seguimiento</Btn></div>}</>;
  }
  function ClassifyConcept({nav,route}){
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
    const S=({k})=>sug[k]?<span className="sfr-badge" style={{background:'#E8F0FE',color:'#2456C7',marginLeft:8,fontSize:13}}>Sugerido</span>:null;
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
    const list=useLoad(async()=>{const l=await R().command('LIST',{scope:'proofs'});const det=await Promise.all(l.slice(0,30).map(x=>R().command('GET',{id:x.id}).catch(()=>null)));return det.filter(Boolean).sort((a,b)=>String(a.needed_on).localeCompare(String(b.needed_on)));},[]);
    const items=list.data||[];const late=r=>r.needed_on&&r.needed_on<today();const shown=items.filter(r=>flt==='all'||(flt==='late'?late(r):r.counts.returned>0));
    const remind=async r=>{try{await R().command('REMIND',{id:r.id});nav.toast('Le recordamos a '+first(r.requester.name)+'.');}catch(e){nav.toast(R().message(e));}};
    const PS={missing:'Falta subirlo',in_review:'Subido',returned:'Devuelto',accepted:'Aceptado'};
    return <><Head title="Comprobaciones pendientes" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>{!list.data?<Loading/>:!items.length?<Empty icon="checkCircle" title="Todos subieron sus comprobantes" text="No hay comprobaciones pendientes."/>:<>
      <p className="sfr-mut2"><b>{items.length===1?'1 requisición sin todos sus comprobantes':items.length+' requisiciones sin todos sus comprobantes'}</b><br/>Ya se aprobaron, pero a quien las pidió le faltan comprobantes. La más atrasada va primero.</p>
      <Chip items={[{id:'all',label:'Todas · '+items.length},{id:'late',label:'Vencidas · '+items.filter(late).length},{id:'returned',label:'Con devueltos · '+items.filter(r=>r.counts.returned>0).length}]} value={flt} onChange={setFlt}/>
      <div className="sfr-list">{shown.map(r=>{const ap=r.concepts.filter(c=>c.status==='approved');const ok=ap.filter(c=>c.proof==='in_review'||c.proof==='accepted').length;const pct=ap.length?Math.round(100*ok/ap.length):0;return <div key={r.id} className="sfr-card" style={{display:'flex',flexDirection:'column',gap:6}}>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{r.needed_on&&<span className="sfr-badge" style={late(r)?{background:'#FDEAEA',color:'#B3261E'}:{background:'#FDF4E3',color:'#7D5108'}}>{(late(r)?'Venció el ':'Vence el ')+dateText(r.needed_on)}</span>}{r.counts.returned>0&&<span className="sfr-badge" style={{background:'#FDEAEA',color:'#B3261E'}}>{r.counts.returned===1?'1 devuelto':r.counts.returned+' devueltos'}</span>}</div>
        <div className="sfr-row"><span className="t">{r.name}</span><span className="m">{money(r.approved_total)}</span></div><div className="sfr-mut2">{r.requester.name} · {r.secretariat.name}</div><div className="sfr-mut">{r.folio}{r.decided_at&&' · '+whenText('Aprobada',r.decided_at)}</div>
        <div className="sfr-row"><b>{ok} de {ap.length} comprobantes</b><span className="sfr-mut">{pct}%</span></div><div className="sfr-prog"><i style={{transform:'scaleX('+(pct/100)+')'}}/></div>
        {ap.map(c=><div key={c.id} className="sfr-row" style={{fontSize:15}}><span style={{fontWeight:700}}>{c.description}</span><span className="sfr-mut" style={{color:c.proof==='returned'?'#B3261E':undefined}}>{PS[c.proof]}</span></div>)}
        <div className="sfr-btns" style={{marginTop:6}}><Btn kind="sec" onClick={()=>nav.go({name:'detail',id:r.id,mode:'follow'})}>Ver requisición</Btn><Btn kind="sec" icon="bell" onClick={()=>remind(r)}>Recordar a {first(r.requester.name)}</Btn></div></div>;})}</div></>}</main></>;
  }
  function Receipts({nav}){
    const list=useLoad(()=>R().command('LIST',{scope:'receipts'}),[]);const items=(list.data||[]);const wait=items.filter(x=>x.status==='in_review');
    return <><Head title="Comprobantes por revisar" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={list.error} retry={list.reload}/>{!list.data?<Loading/>:!wait.length?<Empty icon="checkCircle" title="No hay comprobantes por revisar" text="Te avisaremos cuando alguien suba uno."/>:
      <><p className="sfr-mut2"><b>{wait.length===1?'1 comprobante espera tu revisión':wait.length+' comprobantes esperan tu revisión'}</b><br/>El más antiguo va primero.</p><div className="sfr-list">{wait.map(x=><button key={x.receipt_id} className="sfr-item" onClick={()=>nav.go({name:'detail',id:x.requisition.id,mode:'follow',concept:x.concept.id})}><span className="sfr-mut" style={{fontWeight:800}}>{whenText('Subido',x.created_at)}</span><span className="sfr-row" style={{marginTop:6}}><span className="t">{x.concept.description}</span><span className="m">{money(x.total)}</span></span><span className="sfr-mut2" style={{display:'block'}}>{x.requisition.requester.name} · {x.requisition.name}</span><span className="sfr-mut">{x.requisition.folio} · {x.kind==='factura'?'Factura':'Ticket o nota'} · aprobado {money(x.concept.total)}</span></button>)}</div></>}</main></>;
  }

  // ── Comprobante · gasto agregado · cambio de algo autorizado (27 · 28 · 30) ──
  function ReceiptFields({f,set,errs}){return <>
    <Field label="¿Qué tienes?" error={errs.kind}><Options label="¿Qué tienes?" items={[{id:'factura',label:'Factura'},{id:'ticket',label:'Ticket o nota'}]} value={f.kind} onChange={v=>set('kind',v)}/></Field>
    {f.kind==='factura'&&<Field label="Folio de la factura" id="sf-fo" hint="Viene arriba a la derecha. Ej. A-1452"><input id="sf-fo" className="sfr-input" maxLength={60} value={f.folio} onChange={e=>set('folio',e.target.value)}/></Field>}
    <Field label="Total pagado" id="sf-to" error={errs.total}><input id="sf-to" className="sfr-input" inputMode="decimal" placeholder="$" value={f.total} onChange={e=>set('total',e.target.value.replace(/[^\d.]/g,''))}/></Field>
    <Field label="Fecha de pago" id="sf-pd" error={errs.paid_on}><input id="sf-pd" type="date" className="sfr-input" max={today()} value={f.paid_on} onChange={e=>set('paid_on',e.target.value)}/></Field>
    <Field label="¿Cómo pagaste?" error={errs.payment}><Options label="¿Cómo pagaste?" items={PAY} value={f.payment} onChange={v=>set('payment',v)}/></Field>
    <Field label="¿Hubo reembolso?" hint="Elige «Sí» si pagaste con tu dinero y Finanzas te lo tiene que devolver." error={errs.refund}><Options label="¿Hubo reembolso?" items={[{id:true,label:'Sí, pagué yo'},{id:false,label:'No'}]} value={f.refund} onChange={v=>set('refund',v)}/></Field></>;}
  function checkReceipt(f,files){const e={};if(!files.length)e.files='Falta el archivo.';if(!f.kind)e.kind='Elige si es factura o ticket.';if(!(num(f.total)>0))e.total='Escribe el total y la fecha que vienen en el comprobante.';if(!f.paid_on)e.paid_on='Escribe la fecha.';if(!f.payment)e.payment='Elige cómo pagaste.';if(f.refund===null)e.refund='Elige «Sí» o «No».';return e;}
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
    return <><Head title={old?'Corregir comprobante':'Subir comprobante'} onBack={nav.back}/><main className="sfr-main"><section className="sfr-card"><div className="sfr-mut">Comprobante de</div><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">Aprobado</div></section>
      <div className={errs.files?'sfr-field err':''}><Uploader requisitionId={r.id} kind="receipt" files={files} setFiles={x=>{setFiles(x);setErrs(e=>({...e,files:null}));}} multiple accept="application/pdf,image/*,.xml,application/xml,text/xml" label="Archivo"/><div className="sfr-mut">El PDF de la factura, o una foto donde se lean el total y la fecha.</div>{errs.files&&<div className="e">{errs.files}</div>}</div>
      <ReceiptFields f={f} set={set} errs={errs}/>
      {old&&<Field label="¿Qué corregiste?" hint="Finanzas lo verá en la conversación."><div className="sfr-opts">{['Cambié el archivo','Puse mal el total','Puse mal la fecha'].map(t=><button key={t} type="button" className="sfr-opt" aria-pressed={fix.includes(t)} onClick={()=>setFix(x=>x.includes(t)?x.filter(y=>y!==t):[...x,t])}>{t}</button>)}</div></Field>}
      <ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={send}>{old?'Guardar corrección':'Enviar comprobante'}</Btn></div></>;
  }
  function ExpenseForm({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [what,setWhat]=useState(''),[why,setWhy]=useState(''),[f,setF]=useState({kind:null,folio:'',total:'',paid_on:'',payment:null,refund:null}),[files,setFiles]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    if(!r)return <><Head title="Agregar un gasto" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const set=(k,v)=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:null}));};const authorizer=(r.readers.find(p=>!r.requester||p.id!==r.requester.id)||{}).name||'Quien autoriza';
    const send=async()=>{const e=checkReceipt(f,files);if(!what.trim())e.what='Escribe qué compraste.';if(!why.trim())e.why='Escribe por qué no estaba.';setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('ADD_EXPENSE',{requisition_id:r.id,description:what.trim(),reason:why.trim(),receipt:{kind:f.kind,folio:f.kind==='factura'?f.folio:'',total:num(f.total),paid_on:f.paid_on,payment:f.payment,refund:f.refund},file_ids:files.map(x=>x.id)});nav.toast('Lo enviaste para autorizar.');nav.refreshHome();nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    return <><Head title="Agregar un gasto" onBack={nav.back}/><main className="sfr-main"><p className="sfr-mut2">Es para algo que <b>no pediste</b> en la requisición. {authorizer} tiene que autorizarlo antes de que Finanzas lo revise.</p>
      <Field label="¿Qué compraste?" id="sf-w" error={errs.what}><input id="sf-w" className="sfr-input" maxLength={300} value={what} onChange={e=>{setWhat(e.target.value);setErrs(x=>({...x,what:null}));}}/></Field>
      <Field label="¿Por qué no estaba en la requisición?" id="sf-y" error={errs.why}><textarea id="sf-y" className="sfr-input" maxLength={1000} value={why} onChange={e=>{setWhy(e.target.value);setErrs(x=>({...x,why:null}));}}/></Field>
      <div className={errs.files?'sfr-field err':''}><Uploader requisitionId={r.id} kind="receipt" files={files} setFiles={x=>{setFiles(x);setErrs(e=>({...e,files:null}));}} multiple accept="application/pdf,image/*,.xml,application/xml,text/xml" label="Archivo"/><div className="sfr-mut">El PDF de la factura, o una foto donde se lean el total y la fecha.</div>{errs.files&&<div className="e">{errs.files}</div>}</div>
      <ReceiptFields f={f} set={set} errs={errs}/><ErrorNote error={error}/></main><div className="sfr-foot"><Missing n={Object.values(errs).filter(Boolean).length}/><Btn busy={busy} onClick={send}>Enviar para autorizar</Btn></div></>;
  }
  function ChangeForm({nav,route}){
    // Algo autorizado no se cambia directo: se pide y lo decide quien tenga el permiso de editar o quitar autorizados.
    const d=useDetail(route.id);const r=d.data;const c=r&&r.concepts.find(x=>x.id===route.concept_id);
    const [kind,setKind]=useState(null),[q,setQ]=useState(''),[p,setP]=useState(''),[v,setV]=useState(null),[why,setWhy]=useState(''),[files,setFiles]=useState([]),[errs,setErrs]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(null);
    useEffect(()=>{if(c){setQ(String(Number(c.quantity)));setP(String(Number(c.unit_price)));setV(Number(c.vat_rate));}},[c&&c.id]);
    if(!r||!c)return <><Head title="Pedir un cambio" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const send=async()=>{const e={};if(!kind)e.kind='Elige qué quieres hacer.';if(!why.trim())e.why='Escribe el motivo.';if(kind==='change'&&(!(num(q)>0)||!(num(p)>=0)))e.values='Revisa la cantidad y el precio.';setErrs(e);if(Object.keys(e).length)return;setBusy(true);setError(null);
      try{await R().command('REQUEST_CHANGE',{concept_id:c.id,kind,reason:why.trim(),...(kind==='change'?{quantity:num(q),unit_price:num(p),vat_rate:v}:{}),file_ids:files.map(x=>x.id)});nav.toast('Listo: se avisó a quien decide los cambios.');nav.back();}catch(x){setError(x);}finally{setBusy(false);}};
    const tot=round2(round2((num(q)||0)*(num(p)||0))*(1+(v||0)));
    return <><Head title="Pedir un cambio" onBack={nav.back}/><main className="sfr-main"><section className="sfr-card"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div><div className="sfr-mut">{line(c)} · Autorizado</div></section>
      <p className="sfr-mut2">Este concepto ya está autorizado. El cambio se aplica cuando lo apruebe quien decide los cambios; mientras, sigue como está.</p>
      <Field label="¿Qué quieres hacer?" error={errs.kind}><Options col label="¿Qué quieres hacer?" items={[{id:'change',label:'Cambiar cantidad o precio'},{id:'remove',label:'Quitar este concepto'}]} value={kind} onChange={x=>{setKind(x);setErrs(e=>({...e,kind:null}));}}/></Field>
      {kind==='change'&&<><Field label="Cantidad" id="sf-cq" error={errs.values}><input id="sf-cq" className="sfr-input" inputMode="decimal" value={q} onChange={e=>setQ(e.target.value.replace(/[^\d.]/g,''))}/></Field><Field label="Precio de cada pieza, sin IVA" id="sf-cp"><input id="sf-cp" className="sfr-input" inputMode="decimal" value={p} onChange={e=>setP(e.target.value.replace(/[^\d.]/g,''))}/></Field><Field label="IVA"><Options label="IVA" items={VAT} value={v} onChange={setV}/></Field><div className="sfr-sum tot"><span>Nuevo total</span><span>{money(tot)}</span></div><Uploader requisitionId={r.id} kind="quote" files={files} setFiles={setFiles} label="Cotización nueva (opcional)"/></>}
      <Field label="¿Por qué?" id="sf-cw" error={errs.why}><textarea id="sf-cw" className="sfr-input" maxLength={1000} value={why} onChange={e=>{setWhy(e.target.value);setErrs(x=>({...x,why:null}));}}/></Field>
      <ErrorNote error={error}/></main><div className="sfr-foot"><Btn busy={busy} onClick={send}>Enviar para que lo decidan</Btn></div></>;
  }
  // Corregir requisición cuando te preguntaron algo (antes de que se apruebe nada).
  function Correct({nav,route}){return <Wizard nav={nav} route={{...route,step:1}}/>;}

  // ── Conversación (17 · 31 · sin mensajes · no se envió · adjuntar) ──
  function Chat({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [t,setT]=useState(''),[failed,setFailed]=useState([]),[busy,setBusy]=useState(false),[attach,setAttach]=useState(false),[files,setFiles]=useState([]);const end=useRef(null);
    useEffect(()=>{end.current&&end.current.scrollIntoView({block:'end'});},[r&&r.messages.length,failed.length]);
    useEffect(()=>{const i=setInterval(()=>{if(!document.hidden)d.reload();},20000);return()=>clearInterval(i);},[route.id]);
    if(!r)return <><Head title="Conversación" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error}/>:<Loading/>}</main></>;
    const send=async(text,client=R().uuid(),fids=files.map(x=>x.id))=>{if(!text.trim())return;setBusy(true);setFailed(x=>x.filter(y=>y.client!==client));try{const x=await R().command('SEND_MESSAGE',{requisition_id:r.id,text:text.trim(),client_id:client,file_ids:fids});d.set(x);setT('');setFiles([]);}catch(e){setFailed(x=>[...x,{client,text,fids}]);setT('');}finally{setBusy(false);}};
    const others=r.readers.filter(p=>!r.mine||!r.requester||p.id!==r.requester.id).map(p=>p.name);
    const quick=r.mine?['Ya lo corregí','Lo subo hoy','¿Qué me falta?','Gracias']:['¿Me mandas otra cotización?','Ya la aprobé','Gracias'];
    const label={question:'Pregunta',comment:'Comentario',observation:'Observación',requirement:'Requerimiento'};let lastDay=null;
    return <><Head title="Conversación" sub={(r.folio||'')+' · '+r.name} onBack={nav.back}/><div style={{background:'#fff',padding:'0 16px 10px',borderBottom:'1px solid #E6EAF1'}} className="sfr-mut">Te leen: {r.mine?(others.length?others.join(' y ')+' y Finanzas':'Finanzas'):[r.requester&&r.requester.name,'Finanzas'].filter(Boolean).join(' y ')}</div>
      <main className="sfr-main" style={{gap:10}}>{r.submitted_at&&<div className="sfr-sys">{r.requester&&r.requester.name} envió la requisición · {shortDate(r.submitted_at)}, {timeText(r.submitted_at)}</div>}
        {!r.messages.length&&!failed.length&&<Empty icon="message" title="Aún no hay mensajes" text="Escribe aquí si tienes una duda sobre esta requisición. Todos los que la revisan leen lo mismo."/>}
        {r.messages.map(m=>{const day=dayKey(m.created_at);const head=day!==lastDay;lastDay=day;return <React.Fragment key={m.id}>{head&&<div className="sfr-sys">{daysAgo(m.created_at)===0?'Hoy':daysAgo(m.created_at)===1?'Ayer':shortDate(m.created_at)}</div>}<div className={'sfr-msg'+(m.mine?' me':'')}>{!m.mine&&<div style={{fontWeight:800,fontSize:14}}>{m.author&&m.author.name}</div>}{label[m.kind]&&<div className="k">{label[m.kind]}{m.concept?' · '+m.concept:''}</div>}<div>{m.body}</div>{m.files.map(f=><FileChip key={f.id} file={f}/>)}<div style={{fontSize:13,opacity:.75,textAlign:'right'}}>{timeText(m.created_at)}{m.mine&&m.read?' · Leído':''}</div></div></React.Fragment>;})}
        {failed.map(x=><div key={x.client} className="sfr-msg me" style={{opacity:.75}}><div>{x.text}</div><div style={{fontSize:13,fontWeight:800}}>No se envió · <button className="sfr-link" style={{color:'#fff',padding:0,minHeight:0}} onClick={()=>send(x.text,x.client,x.fids)}>Reintentar</button></div></div>)}<div ref={end}/></main>
      {r.can.message&&<div className="sfr-foot"><div className="sfr-opts" style={{flexWrap:'nowrap',overflowX:'auto'}}>{quick.map(q=><button key={q} className="sfr-opt" style={{flex:'0 0 auto'}} onClick={()=>send(q)}>{q}</button>)}</div>
        {files.map(f=><FileChip key={f.id} file={f} onRemove={()=>setFiles(x=>x.filter(y=>y.id!==f.id))}/>)}
        <div style={{display:'flex',gap:8}}><button className="sfr-icon" aria-label="Adjuntar" onClick={()=>setAttach(true)}><Ico name="link" size={20}/></button><input className="sfr-input" placeholder="Mensaje" aria-label="Mensaje" maxLength={2000} value={t} onChange={e=>setT(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!busy)send(t);}}/><button className="sfr-icon" style={{background:'#910022',color:'#fff'}} aria-label="Enviar" disabled={busy||!t.trim()} onClick={()=>send(t)}><Ico name="arrowR" size={20}/></button></div></div>}
      {attach&&<Sheet title="Adjuntar" onClose={()=>setAttach(false)}>{r.mine&&r.can.prove?<><div style={{fontWeight:800,fontSize:17}}>¿Es una factura o un ticket?</div><p className="sfr-mut2">Súbelo en su concepto para que cuente como comprobante. Aquí solo se ve en la conversación.</p><Btn onClick={()=>{setAttach(false);nav.replace({name:'detail',id:r.id});}}>Ir a mis comprobantes</Btn></>:null}<div style={{fontWeight:800}}>{r.mine&&r.can.prove?'Solo para la conversación':'Archivo para la conversación'}</div><Uploader requisitionId={r.id} kind="attachment" files={[]} setFiles={fn=>{setFiles(x=>fn(x));setAttach(false);}} label=" " multiple/><Btn kind="sec" onClick={()=>setAttach(false)}>Cancelar</Btn></Sheet>}</>;
  }
  // ── Historial de cambios ──
  const EVENT={DRAFT_CREATED:'Creó el borrador',SUBMITTED:'Envió la requisición',CORRECTED:'Corrigió la requisición',CONCEPT_ADDED:'Agregó un concepto',CONCEPT_CORRECTED:'Corrigió un concepto',CONCEPT_REMOVED:'Quitó un concepto',
    CONCEPT_APPROVED:'Aprobó',CONCEPT_REJECTED:'No aprobó',CONCEPT_COMMENTED:'Comentó',INFO_REQUESTED:'Pidió información',MESSAGE_SENT:'Escribió en la conversación',REQUIREMENT_RESOLVED:'Marcó un aviso como atendido',
    OBSERVATION_SENT:'Envió una observación',REQUIREMENT_SENT:'Envió un requerimiento',CLASSIFIED:'Clasificó',RECLASSIFIED:'Cambió la clasificación',FOLLOWUP_FINISHED:'Terminó el seguimiento',REMINDER_SENT:'Envió un recordatorio',
    RECEIPT_UPLOADED:'Subió un comprobante',RECEIPT_CORRECTED:'Corrigió un comprobante',RECEIPT_REMOVED:'Quitó un comprobante',RECEIPT_ACCEPTED:'Aceptó el comprobante',RECEIPT_RETURNED:'Devolvió el comprobante',
    EXPENSE_ADDED:'Agregó un gasto que no estaba',CHANGE_REQUESTED:'Pidió cambiar algo autorizado',REMOVAL_REQUESTED:'Pidió quitar algo autorizado',CHANGE_APPROVED:'Aprobó el cambio',REMOVAL_APPROVED:'Aprobó quitarlo',
    CHANGE_REJECTED:'No aprobó el cambio',REMOVAL_REJECTED:'No aprobó quitarlo',DELETED:'Borró la requisición',RESTORED:'Recuperó la requisición',DUPLICATED:'Creó esta copia',MIGRATED:'Se trajo de Glide'};
  function History({nav,route}){const h=useLoad(()=>R().command('HISTORY',{id:route.id}),[route.id]);
    return <><Head title="Historial de cambios" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={h.error} retry={h.reload}/>{!h.data?<Loading/>:<div className="sfr-card" style={{padding:'4px 16px'}}>{h.data.map(e=><div key={e.id} style={{padding:'12px 0',borderBottom:'1px solid #E6EAF1'}}><div style={{fontWeight:800}}>{(e.actor&&e.actor.name)||'Sistema'} · {EVENT[e.action]||e.action}{e.concept?' «'+e.concept+'»':''}{e.after&&e.after.self?' (se autoaprobó)':''}</div>{e.note&&<div className="sfr-mut2">«{e.note}»</div>}{e.action==='DUPLICATED'&&<div className="sfr-mut">Copia de {(e.before&&e.before.from)||'una requisición'}</div>}<div className="sfr-mut">{fullDate(e.created_at)}, {timeText(e.created_at)}</div></div>)}</div>}</main></>;}

  const SCREENS={mine:Mine,wizard:Wizard,sent:Sent,detail:Detail,chat:Chat,history:History,receipt:ReceiptForm,expense:ExpenseForm,change:ChangeForm,correct:Correct,authorize:Authorize,list:List,classify:Classify,classify_concept:ClassifyConcept,notice:Notice,proofs:Proofs,receipts:Receipts};
  window.SutifinanzasHome=SutifinanzasHome;
})();
