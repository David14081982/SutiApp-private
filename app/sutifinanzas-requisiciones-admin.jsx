// H-SUTIFINANZAS-REQUISICIONES-001 · Admin › SUTIFINANZAS › Usuarios · Permisos · Notificaciones · Secretarías · Claves presupuestales.
// Ver: registro de pantalla (module_visible) + frontera del módulo. Cambiar: además, permiso «manage».
// Todo se da de alta con el correo de la cuenta de SutiApp; la base de datos lo valida contra Afiliados.
(function(){
  const {useState,useEffect,useCallback}=React;
  const R=()=>window.SutifinanzasRequisiciones;
  const Ico=p=>React.createElement(window.Icon,p);
  const PERMS=[
    ['authorize','Autoriza requisiciones','Recibe cada requisición nueva y decide concepto por concepto, con su firma.'],
    ['view_all','Ve todas las requisiciones','Consulta pendientes, aprobadas y rechazadas sin decidir.'],
    ['review','Da seguimiento','Clasifica lo autorizado, envía observaciones y requerimientos, y termina el seguimiento.'],
    ['receipts','Revisa comprobantes','Acepta o devuelve los comprobantes que suben.'],
    ['edit_authorized','Decide cambios a lo autorizado','Recibe el aviso cuando alguien pide cambiar un concepto autorizado.'],
    ['delete_authorized','Decide quitar algo autorizado','Recibe el aviso cuando alguien pide quitar un concepto autorizado.'],
    ['capture_other','Pide gastos para otras secretarías','En el paso 1 ve «¿Para qué secretaría es?».'],
    ['manage','Administra SUTIFINANZAS','Da de alta personas, permisos, textos de los avisos, secretarías y claves presupuestales.'],
  ];
  const TITLES={sutifinanzas_usuarios:['Usuarios','Quién puede pedir gastos y de qué secretaría'],sutifinanzas_permisos:['Permisos','Quién autoriza, quién da seguimiento y quién revisa'],sutifinanzas_notificaciones:['Notificaciones','Textos de los avisos de requisiciones'],sutifinanzas_secretarias:['Secretarías','Clave Secretarias: de aquí se toman las secretarías'],sutifinanzas_claves:['Claves presupuestales','Claves Presupuestales: de aquí se toman las partidas']};
  const CSS=`.sfa{font-family:Nunito,var(--font-family,sans-serif);color:#14213D}.sfa-body{padding:20px;max-width:1180px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
.sfa-card{background:#fff;border-radius:20px;padding:18px;box-shadow:rgba(20,33,61,.12) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px}
.sfa h2{margin:0 0 6px;font-size:19px;font-weight:900}.sfa p{margin:0}.sfa .mut{font-size:14px;font-weight:600;color:#5A6378}
.sfa input,.sfa select,.sfa textarea{font:inherit;min-height:46px;border:1.5px solid #D5DBE6;border-radius:12px;padding:10px 12px;font-size:16px;font-weight:600;background:#fff;color:#14213D;box-sizing:border-box;max-width:100%}
.sfa textarea{min-height:72px;width:100%;resize:vertical}.sfa input:focus-visible,.sfa select:focus-visible,.sfa textarea:focus-visible{outline:3px solid rgba(145,0,34,.25);border-color:#910022}
.sfa-btn{min-height:46px;border:none;border-radius:12px;padding:0 16px;font-weight:800;font-size:15px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;justify-content:center}
.sfa-btn.pri{background:linear-gradient(145deg,#d11f3a,#910022);color:#fff}.sfa-btn.sec{background:#EEF1F6;color:#14213D}.sfa-btn.dan{background:#FDEAEA;color:#B3261E}.sfa-btn[disabled]{opacity:.5;cursor:default}
.sfa-form{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.sfa-form>input{flex:1 1 260px}
.sfa-table{width:100%;border-collapse:collapse}.sfa-table th{text-align:left;font-size:13px;font-weight:900;color:#5A6378;text-transform:uppercase;letter-spacing:.03em;padding:8px}.sfa-table td{padding:10px 8px;border-top:1px solid #E6EAF1;font-size:15px;font-weight:600;vertical-align:middle}.sfa-table td:first-child{min-width:170px}.sfa-table select{width:100%;min-width:260px;max-width:380px}
.sfa-ask{position:fixed;inset:0;z-index:80;background:rgba(20,33,61,.45);display:flex;align-items:center;justify-content:center;padding:20px}.sfa-ask>.sfa-card{max-width:460px;width:100%}
.sfa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}
.sfa-chip{display:inline-flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border-radius:99px;background:#EEF1F6;font-size:14px;font-weight:800;margin:0 6px 6px 0}
.sfa-chip button{border:none;background:#fff;border-radius:99px;min-height:30px;padding:0 10px;font-size:13px;font-weight:800;color:#B3261E;cursor:pointer}
.sfa-note{border-radius:14px;padding:12px 14px;font-size:15px;font-weight:700}.sfa-note.err{background:#FDEAEA;color:#B3261E}.sfa-note.ok{background:#E6F5EE;color:#12704B}.sfa-note.warn{background:#FFF0E0;color:#8F4300}
.sfa-tag{display:inline-block;border-radius:99px;padding:2px 10px;font-size:13px;font-weight:800;background:#FDEAEA;color:#B3261E}
@media(max-width:720px){.sfa-table thead{display:none}.sfa-table tr{display:block;border-top:1px solid #E6EAF1;padding:8px 0}.sfa-table td{display:block;border:none;padding:4px 0}.sfa-table td[data-l]{display:flex;align-items:center;gap:10px}.sfa-table td[data-l]::before{content:attr(data-l);font-size:13px;font-weight:900;color:#5A6378;text-transform:uppercase}}`;

  function useAdmin(screen){
    const [s,setS]=useState({loading:true,data:null,error:null});
    const load=useCallback(async()=>{setS(x=>({...x,loading:true,error:null}));try{setS({loading:false,data:await R().admin('ADMIN_STATE',{screen}),error:null});}catch(error){setS(x=>({...x,loading:false,error}));}},[screen]);
    useEffect(()=>{load();},[load]);
    return {...s,load};
  }
  function Note({error,ok,warn}){if(error)return <div className="sfa-note err" role="alert">{R().message(error)}</div>;if(warn)return <div className="sfa-note warn" role="status">{warn}</div>;if(ok)return <div className="sfa-note ok" role="status">{ok}</div>;return null;}

  function Users({st,run,manage}){
    const [email,setEmail]=useState(''),[sec,setSec]=useState(''),[can,setCan]=useState(true),[ask,setAsk]=useState(null);
    const add=async()=>{if(await run('ADMIN_ADD_MEMBER',{email:email.trim(),secretariat_id:sec?Number(sec):null,can_request:can},x=>x&&x.already?{warn:'Ese correo ya está dado de alta: '+x.name+'. Si algo está mal, corrígelo en la lista.'}:'Quedó dada de alta.')){setEmail('');setSec('');setCan(true);}};
    const members=st.members||[];
    return <>{manage&&<section className="sfa-card"><h2>Dar de alta</h2><p className="mut" style={{marginBottom:12}}>Escribe el correo con el que la persona entra a SutiApp. Sólo se aceptan afiliados activos.</p>
      <div className="sfa-form"><input type="email" aria-label="Correo" placeholder="correo@ejemplo.com" value={email} onChange={e=>setEmail(e.target.value)}/>
        <select aria-label="Secretaría" value={sec} onChange={e=>setSec(e.target.value)}><option value="">Secretaría…</option>{(st.secretariats||[]).map(s=><option key={s.id} value={s.id}>{s.clave} · {s.name}</option>)}</select>
        <label style={{display:'inline-flex',alignItems:'center',gap:10,fontWeight:800}}><window.Toggle on={can} onClick={()=>setCan(!can)} aria-label="Puede pedir gastos"/>Puede pedir gastos</label>
        <button className="sfa-btn pri" disabled={!email.trim()||(can&&!sec)} onClick={add}><Ico name="plus" size={18}/>Dar de alta</button></div>{can&&!sec&&email.trim()&&<p className="mut" style={{marginTop:8}}>Para pedir gastos necesita una secretaría.</p>}</section>}
      <section className="sfa-card"><h2>Personas dadas de alta · {members.length}</h2>{!members.length?<p className="mut">Aún no hay nadie dado de alta.</p>:
        <table className="sfa-table"><thead><tr><th>Persona</th><th>Secretaría</th><th>Pide gastos</th><th>Permisos</th><th></th></tr></thead><tbody>{members.map(m=><tr key={m.id}>
          <td><b>{m.name}</b>{m.numero_control&&<div className="mut">Control {m.numero_control}</div>}{!m.eligible&&<span className="sfa-tag">Ya no es afiliada activa</span>}</td>
          <td>{manage?<select aria-label={'Secretaría de '+m.name} value={m.secretariat&&m.secretariat.id||''} onChange={e=>run('ADMIN_UPDATE_MEMBER',{member_id:m.id,version:m.version,secretariat_id:e.target.value?Number(e.target.value):null},'Secretaría actualizada.')}><option value="">Sin secretaría</option>{(st.secretariats||[]).map(s=><option key={s.id} value={s.id}>{s.clave} · {s.name}</option>)}</select>:(m.secretariat&&m.secretariat.name)||'Sin secretaría'}</td>
          <td data-l="Pide gastos">{manage?<window.Toggle on={m.can_request} onClick={()=>run('ADMIN_UPDATE_MEMBER',{member_id:m.id,version:m.version,can_request:!m.can_request},'Listo.')} aria-label={'Pide gastos: '+m.name}/>:m.can_request?'Sí':'No'}</td>
          <td className="mut">{(m.permissions||[]).map(p=>(PERMS.find(x=>x[0]===p)||[p,p])[1]).join(', ')||'—'}</td>
          <td>{manage&&<button className="sfa-btn dan" onClick={()=>setAsk(m)}>Quitar</button>}</td></tr>)}</tbody></table>}</section>
      {ask&&<div className="sfa-ask"><section className="sfa-card" role="dialog" aria-modal="true" aria-label="Quitar persona"><h2>¿Quitar a {ask.name}?</h2><p className="mut">Ya no podrá pedir gastos y pierde sus permisos. Sus requisiciones y su historial se conservan.</p><div className="sfa-form" style={{marginTop:12}}><button className="sfa-btn sec" onClick={()=>setAsk(null)}>Cancelar</button><button className="sfa-btn dan" onClick={async()=>{if(await run('ADMIN_UPDATE_MEMBER',{member_id:ask.id,version:ask.version,active:false},'Se quitó a '+ask.name+'.'))setAsk(null);}}>Sí, quitar</button></div></section></div>}</>;
  }
  function Perms({st,run,manage}){
    const [mail,setMail]=useState({});const members=st.members||[];
    // «Mostrar en Inicio»: interruptor propio, fuera del estado del Admin. Se vuelve a leer tras cada cambio.
    const [card,setCard]=useState(null);
    useEffect(()=>{let live=true;R().homeCard().then(x=>{if(live)setCard(x);}).catch(()=>{if(live)setCard(null);});return()=>{live=false;};},[st]);
    const shown=!!(card&&card.shown);
    return <>{<section className="sfa-card"><h2>Requisiciones</h2><div style={{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>{manage?<window.Toggle size="lg" on={!!st.enabled} onClick={()=>run('ADMIN_SET_ENABLED',{enabled:!st.enabled},st.enabled?'Requisiciones apagadas.':'Requisiciones encendidas.')} aria-label="Requisiciones encendidas"/>:null}<b>{st.enabled?'Encendidas':'Apagadas'}</b></div>
      <p className="mut" style={{marginTop:8}}>{st.enabled?'Las personas dadas de alta ven la tarjeta en Inicio y los folios son REQ-AAAA-N.':'Sólo quien administra SUTIFINANZAS ve la tarjeta, para probar; los folios son PRUEBA-AAAA-N.'}</p>
      {card&&<div style={{borderTop:'1px solid #E6EAF1',marginTop:14,paddingTop:14}}><div style={{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>{manage?<window.Toggle size="lg" on={shown} onClick={()=>run(()=>R().setHomeCard(!shown),null,shown?'La tarjeta quedó oculta en Inicio.':'La tarjeta se muestra en Inicio.')} aria-label="Mostrar en Inicio"/>:null}<b>Mostrar en Inicio</b><span className="mut">{shown?'Se muestra':'Oculta'}</span></div>
        <p className="mut" style={{marginTop:8}}>{shown?'La tarjeta aparece en Inicio a las personas dadas de alta.':'La tarjeta no aparece en Inicio. Sólo la ve quien administra SUTIFINANZAS; con Tomar control ves lo mismo que la persona atendida. Las requisiciones siguen funcionando igual.'}</p></div>}</section>}
      <div className="sfa-grid">{PERMS.map(([k,label,hint])=>{const holders=members.filter(m=>(m.permissions||[]).includes(k));return <section key={k} className="sfa-card"><h2>{label}</h2><p className="mut" style={{marginBottom:10}}>{hint}</p>
        <div>{holders.length?holders.map(m=><span key={m.id} className="sfa-chip">{m.name}{manage&&<button aria-label={'Quitar a '+m.name+' de '+label} onClick={()=>run('ADMIN_REVOKE',{member_id:m.id,permission:k},'Se quitó el permiso.')}>Quitar</button>}</span>):<p className="mut">Nadie todavía.</p>}</div>
        {manage&&<div className="sfa-form" style={{marginTop:10}}><input type="email" aria-label={'Correo para '+label} placeholder="correo@ejemplo.com" value={mail[k]||''} onChange={e=>setMail(x=>({...x,[k]:e.target.value}))}/><button className="sfa-btn pri" disabled={!(mail[k]||'').trim()} onClick={async()=>{if(await run('ADMIN_GRANT',{email:mail[k].trim(),permission:k},x=>x&&x.already?{warn:x.name+' ya tenía este permiso.'}:'Permiso agregado.'))setMail(x=>({...x,[k]:''}));}}><Ico name="plus" size={18}/>Agregar</button></div>}</section>;})}</div></>;
  }
  // Secretarías y Claves presupuestales: agregar, editar y eliminar. Lo repetido se guarda y se marca.
  const LISTS={sutifinanzas_secretarias:{key:'secretariats',save:'ADMIN_SAVE_SECRETARIAT',del:'ADMIN_DELETE_SECRETARIAT',clave:'Clave secretaría',name:'Secretaría',one:'la secretaría'},
    sutifinanzas_claves:{key:'budget_items',save:'ADMIN_SAVE_BUDGET_ITEM',del:'ADMIN_DELETE_BUDGET_ITEM',clave:'Clave presupuestal',name:'Partida presupuestal (concepto de gasto)',one:'la partida'}};
  function Catalog({st,run,manage,screen}){
    const L=LISTS[screen];const list=st[L.key]||[];const next=String(list.reduce((a,x)=>Math.max(a,x.clave),0)+1);
    const [f,setF]=useState({clave:next,name:''}),[edit,setEdit]=useState(null),[ask,setAsk]=useState(null);
    useEffect(()=>{setF(x=>x.name?x:{clave:next,name:''});},[next]);
    const dupNote=x=>x&&(x.dup_clave||x.dup_name)?{warn:'Se guardó, pero '+(x.dup_clave&&x.dup_name?'la clave '+x.clave+' y el nombre ya existen':x.dup_clave?'la clave '+x.clave+' ya existe':'ese nombre ya existe')+' en otra fila. Corrígelo.'}:null;
    const add=async()=>{if(await run(L.save,{clave:f.clave.trim(),name:f.name},x=>dupNote(x)||'Se agregó.'))setF({clave:'',name:''});};
    const save=async()=>{if(await run(L.save,{id:edit.id,clave:String(edit.clave).trim(),name:edit.name},x=>dupNote(x)||'Cambios guardados.'))setEdit(null);};
    const dups=list.filter(x=>x.dup_clave||x.dup_name).length;
    const valid=v=>/^\s*\d{1,5}\s*$/.test(String(v.clave))&&Number(v.clave)>0&&v.name.trim();
    return <>{manage&&<section className="sfa-card"><h2>Agregar</h2><div className="sfa-form" style={{marginTop:8}}>
        <input style={{flex:'0 0 120px'}} inputMode="numeric" aria-label={L.clave} placeholder="Clave" value={f.clave} onChange={e=>setF(x=>({...x,clave:e.target.value}))}/>
        <input aria-label={L.name} placeholder={L.name} maxLength={160} value={f.name} onChange={e=>setF(x=>({...x,name:e.target.value}))}/>
        <button className="sfa-btn pri" disabled={!valid(f)} onClick={add}><Ico name="plus" size={18}/>Agregar</button></div></section>}
      {dups>0&&<div className="sfa-note warn" role="status">Hay {dups===1?'1 fila':dups+' filas'} con clave o nombre repetido. Corrígelas para que no se confundan.</div>}
      <section className="sfa-card"><h2>{TITLES[screen][0]} · {list.length}</h2>{!list.length?<p className="mut">La lista está vacía.</p>:
        <table className="sfa-table"><thead><tr><th>{L.clave}</th><th>{L.name}</th><th></th></tr></thead><tbody>{list.map(x=>{const e=edit&&edit.id===x.id;
          return <tr key={x.id}><td data-l={L.clave}>{e?<input style={{width:110}} inputMode="numeric" aria-label={L.clave} value={edit.clave} onChange={v=>setEdit(y=>({...y,clave:v.target.value}))}/>:<b>{x.clave}</b>}{!e&&x.dup_clave&&<> <span className="sfa-tag">Clave repetida</span></>}</td>
            <td>{e?<input style={{width:'100%'}} aria-label={L.name} maxLength={160} value={edit.name} onChange={v=>setEdit(y=>({...y,name:v.target.value}))}/>:x.name}{!e&&x.dup_name&&<> <span className="sfa-tag">Nombre repetido</span></>}</td>
            <td>{manage&&(e?<div className="sfa-form"><button className="sfa-btn pri" disabled={!valid(edit)} onClick={save}>Guardar</button><button className="sfa-btn sec" onClick={()=>setEdit(null)}>Cancelar</button></div>
              :<div className="sfa-form"><button className="sfa-btn sec" aria-label={'Editar '+x.name} onClick={()=>setEdit({id:x.id,clave:String(x.clave),name:x.name})}><Ico name="pencil" size={16}/>Editar</button><button className="sfa-btn dan" aria-label={'Eliminar '+x.name} onClick={()=>setAsk(x)}>Eliminar</button></div>)}</td></tr>;})}</tbody></table>}</section>
      {ask&&<div className="sfa-ask"><section className="sfa-card" role="dialog" aria-modal="true" aria-label={'Eliminar '+L.one}><h2>¿Eliminar «{ask.clave} · {ask.name}»?</h2><p className="mut">Deja de aparecer en la lista. Las requisiciones ya hechas conservan la clave y el nombre con que se capturaron.</p><div className="sfa-form" style={{marginTop:12}}><button className="sfa-btn sec" onClick={()=>setAsk(null)}>Cancelar</button><button className="sfa-btn dan" onClick={async()=>{if(await run(L.del,{id:ask.id},'Se eliminó «'+ask.name+'».')){setAsk(null);if(edit&&edit.id===ask.id)setEdit(null);}}}>Sí, eliminar</button></div></section></div>}</>;
  }
  const VARS=['{folio}','{requisicion}','{concepto}','{nombre}','{monto}','{motivo}','{texto}'];
  function Templates({st,run,manage}){
    const [edit,setEdit]=useState({});const list=st.templates||[];const groups=[...new Set(list.map(t=>t.audience))];
    return <><section className="sfa-card"><h2>Cómo escribir los avisos</h2><p className="mut">Puedes usar estos datos y SutiApp los llena al enviar: {VARS.join(' ')}. El título admite 100 caracteres y el texto 240.</p></section>
      {groups.map(g=><section key={g} className="sfa-card"><h2>Para: {g}</h2><div style={{display:'flex',flexDirection:'column',gap:16,marginTop:8}}>{list.filter(t=>t.audience===g).map(t=>{const v=edit[t.key]||{title:t.title,body:t.body};const changed=v.title!==t.title||v.body!==t.body;const custom=t.title!==t.default_title||t.body!==t.default_body;
        return <div key={t.key} style={{borderTop:'1px solid #E6EAF1',paddingTop:12,display:'flex',flexDirection:'column',gap:8}}>
          <label className="mut" htmlFor={'tt-'+t.key}>Título</label><input id={'tt-'+t.key} maxLength={100} disabled={!manage} value={v.title} onChange={e=>setEdit(x=>({...x,[t.key]:{...v,title:e.target.value}}))}/>
          <label className="mut" htmlFor={'tb-'+t.key}>Texto</label><textarea id={'tb-'+t.key} maxLength={240} disabled={!manage} value={v.body} onChange={e=>setEdit(x=>({...x,[t.key]:{...v,body:e.target.value}}))}/>
          {manage&&<div className="sfa-form"><button className="sfa-btn pri" disabled={!changed||!v.title.trim()||!v.body.trim()} onClick={async()=>{if(await run('ADMIN_SAVE_TEMPLATE',{key:t.key,title:v.title,body:v.body},'Texto guardado.'))setEdit(x=>{const n={...x};delete n[t.key];return n;});}}>Guardar</button>{custom&&<button className="sfa-btn sec" onClick={async()=>{if(await run('ADMIN_RESET_TEMPLATE',{key:t.key},'Se restauró el texto original.'))setEdit(x=>{const n={...x};delete n[t.key];return n;});}}>Restaurar original</button>}{changed&&<button className="sfa-btn sec" onClick={()=>setEdit(x=>{const n={...x};delete n[t.key];return n;})}>Deshacer</button>}</div>}
        </div>;})}</div></section>)}</>;
  }
  function SutifinanzasRequisicionesAdmin({app,screen,onBack,header}){
    const st=useAdmin(screen);const [busy,setBusy]=useState(false),[error,setError]=useState(null),[ok,setOk]=useState(''),[warn,setWarn]=useState('');
    const run=async(action,data,message)=>{if(busy)return false;setBusy(true);setError(null);setOk('');setWarn('');try{const res=typeof action==='function'?await action():await R().admin(action,data);const m=typeof message==='function'?message(res):message;if(m&&m.warn)setWarn(m.warn);else setOk(m||'Listo.');await st.load();return res||true;}catch(e){setError(e);if(e.code==='SF_VERSION_CONFLICT')await st.load();return false;}finally{setBusy(false);}};
    const [title,sub]=TITLES[screen]||TITLES.sutifinanzas_usuarios;const data=st.data;const manage=!!(data&&data.can_manage);
    return <section className="sfa" data-sutifinanzas-admin={screen} aria-busy={st.loading||busy}><style>{CSS}</style>
      {header?header({title,sub:'SUTIFINANZAS · '+sub}):<button className="sfa-btn sec" onClick={onBack}>Volver al Admin</button>}
      <div className="sfa-body">{st.error&&!data?<><Note error={st.error}/><button className="sfa-btn sec" onClick={st.load}><Ico name="refresh" size={18}/>Intentar de nuevo</button></>:!data?<p className="mut" role="status">Cargando…</p>:<>
        {!manage&&<div className="sfa-note warn">Sólo puedes ver. Para hacer cambios necesitas el permiso «Administra SUTIFINANZAS».</div>}
        <Note error={error} ok={ok} warn={warn}/>
        {screen==='sutifinanzas_permisos'?<Perms st={data} run={run} manage={manage}/>:screen==='sutifinanzas_notificaciones'?<Templates st={data} run={run} manage={manage}/>:LISTS[screen]?<Catalog key={screen} st={data} run={run} manage={manage} screen={screen}/>:<Users st={data} run={run} manage={manage}/>}</>}</div></section>;
  }
  window.SutifinanzasRequisicionesAdmin=SutifinanzasRequisicionesAdmin;
})();
