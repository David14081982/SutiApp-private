// H-SUTIFINANZAS-REQUISICIONES-001 · Requisiciones de SUTIFINANZAS: base del módulo (estilos, piezas, capa, Inicio, detalle, conversación e historial).
(function(){
  const {useState,useEffect,useRef,useCallback,useMemo}=React;
  const SFR=window.SutifinanzasReq=window.SutifinanzasReq||{screens:{}};
  const Decide=(p)=>React.createElement(SFR.Decide,p);
  const Follow=(p)=>React.createElement(SFR.Follow,p);
  const Own=(p)=>React.createElement(SFR.Own,p);
  const View=(p)=>React.createElement(SFR.View,p);
  const Prereview=(p)=>React.createElement(SFR.Prereview,p);
  const R=()=>window.SutifinanzasRequisiciones;
  const Ico=(p)=>React.createElement(window.Icon,p);
  const TZ='America/Hermosillo';
  const STATE={
    draft:{label:'Borrador',bg:'#E2E6EE',fg:'#3D4A66',icon:'pencil',next:'termínala y envíala.'},
    review:{label:'En revisión',bg:'#FEF0E0',fg:'#8F4300',icon:'clock',next:'tu jefe revisa lo programado y los datos.'},
    info:{label:'Requiere información',bg:'#FBEEF1',fg:'#910022',icon:'message',next:'responde lo que te preguntaron.'},
    approved:{label:'Autorizada',bg:'#E6F4EA',fg:'#1F6B3A',icon:'checkCircle',next:'haz la compra y guarda tu comprobante.'},
    to_prove:{label:'Por comprobar',bg:'#FBEEF1',fg:'#910022',icon:'receipt',next:'sube la foto o el PDF de tu comprobante.'},
    receipt_review:{label:'Comprobante en revisión',bg:'#FEF0E0',fg:'#8F4300',icon:'clock',next:'Finanzas revisa tu comprobante.'},
    closed:{label:'Cerrada',bg:'#E2E6EE',fg:'#3D4A66',icon:'check',next:'nada. Ya terminaste.'},
    rejected:{label:'Rechazada',bg:'#FDE8E8',fg:'#B71C1C',icon:'ban',next:'lee el motivo. Puedes hacer otra requisición.'},
    deleted:{label:'Borrada',bg:'#E2E6EE',fg:'#4F586C',icon:'trash',next:'puedes recuperarla.'},
  };
  // Etiquetas: naranja = espera a otra persona, vino = te toca, verde = bien, rojo = problema, gris = informativo.
  const TONE={gray:['#E2E6EE','#3D4A66'],warn:['#FEF0E0','#8F4300'],ok:['#E6F4EA','#1F6B3A'],red:['#FDE8E8','#B71C1C'],wine:['#FBEEF1','#910022']};

  const VAT=[{id:0.16,label:'16%'},{id:0.08,label:'8% frontera'},{id:0,label:'Sin IVA'}];
  const PAY=[{id:'efectivo',label:'Efectivo'},{id:'tarjeta',label:'Tarjeta'},{id:'transferencia',label:'Transferencia'}];
  const money=v=>R().money(v);
  const first=n=>String(n||'').trim().split(/\s+/)[0]||'';
  const num=v=>{const n=Number(String(v??'').replace(/[$,\s]/g,''));return Number.isFinite(n)?n:NaN;};
  const round2=v=>Math.round((v+Number.EPSILON)*100)/100;
  const qtyText=c=>{const q=Number(c.quantity);return (Number.isInteger(q)?q:q.toLocaleString('es-MX'))+' '+String(c.unit||'').toLowerCase()+(q===1?'':'s');};
  // IVA: 16 %, otro porcentaje (entero del 1 al 99) o sin IVA.
  const pctText=r=>(Math.round(Number(r)*10000)/100)+'%';
  const vatText=r=>Number(r)>0?' + IVA '+pctText(r):', sin IVA';
  const vatMode=r=>r==null||r===''?null:Number(r)===0.16?'16':Number(r)===0?'0':'otro';
  const vatOf=(mode,pct)=>mode==='16'?0.16:mode==='0'?0:mode==='otro'&&/^\d{1,2}$/.test(pct||'')&&Number(pct)>=1?Number(pct)/100:null;
  const DOCS=[{id:'cotizacion',label:'Cotización'},{id:'factura',label:'Factura'},{id:'ticket',label:'Ticket o nota'},{id:'otro',label:'Otro documento'}];
  const DOC_READY={cotizacion:'Cotización lista',factura:'Factura lista',ticket:'Ticket o nota listo',otro:'Documento listo'};
  const fileKind=f=>/pdf/.test(f.mime)?'PDF':/xml/.test(f.mime)?'XML':'Foto';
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
  // Fecha límite para comprobar (N10): vencida, en rojo; hoy o mañana («vence pronto»), en naranja. Sólo marca: no bloquea nada.
  function dueOf(due,left){if(!due)return {tone:'gray',text:'Sin fecha límite',none:true};
    const n=left!=null?Number(left):Math.round((new Date(due+'T12:00:00')-new Date(today()+'T12:00:00'))/86400000);
    return n<0?{tone:'red',text:'Venció el '+shortDate(due),late:true,n}:n===0?{tone:'warn',text:'Vence hoy',soon:true,n}:n===1?{tone:'warn',text:'Vence mañana',soon:true,n}:{tone:'gray',text:'Vence el '+shortDate(due),n};}
  function DueTag({due,left}){const x=dueOf(due,left);return <Tag tone={x.tone} icon="clock">{x.text}</Tag>;}

  // ───────────── estilos (sólo dentro de la capa del módulo) ─────────────
  const CSS=`.sfr{position:fixed;inset:0;z-index:10000;background:#F2F3F5;color:#14213D;font-family:Nunito,var(--font-family,system-ui),sans-serif;line-height:1.45;display:flex;justify-content:center}
.sfr *{box-sizing:border-box}.sfr :where(button,input,textarea,select){font:inherit;color:inherit}
.sfr-col{position:relative;width:100%;max-width:560px;height:100%;display:flex;flex-direction:column;background:#F2F3F5;overflow:hidden}
@media(min-width:900px){.sfr{background:rgba(20,33,61,.38)}.sfr-col{box-shadow:0 20px 60px -20px rgba(20,33,61,.6)}}
.sfr-screen{position:absolute;inset:0;display:flex;flex-direction:column;animation:sfr-in .22s cubic-bezier(.2,0,0,1) both}
@keyframes sfr-in{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.sfr-screen,.sfr-sheet,.sfr-back,.sfr-toast{animation:none!important}}
.sfr-head{flex:0 0 auto;background:#fff;border-bottom:1px solid #E6EAF1;padding:8px;padding-top:max(8px,env(safe-area-inset-top));display:grid;grid-template-columns:52px minmax(0,1fr) 52px;align-items:center;gap:4px;min-height:64px}
.sfr-head h1{margin:0;font-size:19px;font-weight:900;letter-spacing:-.01em;text-align:center;line-height:1.25}.sfr-head .sub{font-size:14px;font-weight:700;color:#5A6378;text-align:center}.sfr-head>.r{display:flex;justify-content:flex-end}
.sfr-icon{flex:0 0 auto;width:48px;height:48px;border:none;border-radius:14px;background:#EEF1F6;display:grid;place-items:center;cursor:pointer}.sfr-icon.bk{background:none;color:#910022}
.sfr-main{flex:1 1 0;min-height:0;overflow-y:auto;padding:22px 16px 28px;display:flex;flex-direction:column;gap:22px;scrollbar-width:none}
.sfr-foot{flex:0 0 auto;background:#fff;border-top:1px solid #E6EAF1;padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px}
.sfr h2{margin:0 0 12px;font-size:18px;font-weight:900;letter-spacing:-.01em}.sfr p{margin:0}
.sfr-card{background:#fff;border-radius:18px;padding:16px;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px}
.sfr-list{display:flex;flex-direction:column;gap:12px}
.sfr-item{width:100%;padding:16px;border:none;border-radius:18px;background:#fff;text-align:left;cursor:pointer;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px;display:block}
.sfr-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.sfr-row .t{font-size:17px;font-weight:800;line-height:1.3;min-width:0}.sfr-row .m{flex:0 0 auto;font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}
.sfr-mut{font-size:14px;font-weight:600;color:#5A6378}.sfr-mut2{font-size:15px;font-weight:600;color:#4F586C}
.sfr-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 11px 4px 8px;border-radius:99px;font-size:14px;font-weight:800}
.sfr-btn{min-height:54px;border:none;border-radius:14px;padding:8px 18px;font-weight:800;font-size:17px;line-height:1.25;display:flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;width:100%;text-align:center}
.sfr-btn.pri{background:#910022;color:#fff;box-shadow:0 10px 20px -12px rgba(145,0,34,.85)}
.sfr-btn.sec{background:#FBEEF1;color:#910022}.sfr-btn.gray{background:#E2E6EE;color:#14213D}.sfr-btn.dan{background:#FDEAEA;color:#B3261E}.sfr-btn.ok{background:#E6F5EE;color:#12704B}
.sfr-btn[disabled]{opacity:.5;cursor:default}.sfr-btns{display:flex;gap:10px}.sfr-btns>*{flex:1}
.sfr-link{border:none;background:none;padding:10px 0;min-height:44px;font-weight:800;font-size:15px;color:#910022;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.sfr-link.gray{color:#4F586C}
.sfr-todo{width:100%;min-height:76px;padding:14px 0;border:none;background:none;text-align:left;display:flex;align-items:center;gap:14px;cursor:pointer}
.sfr-todo+.sfr-todo{border-top:1px solid #E6EAF1}.sfr-todo .ic{flex:0 0 auto;width:46px;height:46px;border-radius:15px;background:#FBEEF1;color:#910022;display:grid;place-items:center}
.sfr-todo b{display:block;font-size:16px;font-weight:800;line-height:1.3}.sfr-todo span.d{display:block;font-size:15px;font-weight:600;color:#4F586C;line-height:1.4;margin-top:2px}
.sfr-field{display:flex;flex-direction:column;gap:6px}.sfr-field>label,.sfr-field>.l{font-size:16px;font-weight:800}.sfr-field .h{font-size:14px;font-weight:600;color:#5A6378}
.sfr-input{width:100%;min-height:54px;border:1.5px solid #C9D1DE;border-radius:14px;background:#fff;padding:12px 14px;font-size:17px;font-weight:600}
.sfr-input:focus-visible{outline:3px solid rgba(145,0,34,.25);border-color:#910022}textarea.sfr-input{min-height:96px;resize:vertical}
.sfr-field.err .sfr-input,.sfr-field.err .sfr-opts,.sfr-field.err .sfr-otro{border-color:#B71C1C}.sfr-field.err .sfr-input{background:#FFF7F7}.sfr-field .e{display:flex;align-items:flex-start;gap:6px;font-size:14px;font-weight:800;color:#B71C1C}.sfr-field .e svg{flex:0 0 auto;margin-top:2px}
.sfr-opts{display:flex;flex-wrap:wrap;gap:8px;border:1.5px solid transparent;border-radius:16px}.sfr-opts.g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.sfr-opts.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.sfr-opt{min-height:52px;padding:10px 14px;border:none;border-radius:14px;background:#EEF1F6;color:#14213D;font-size:16px;font-weight:800;cursor:pointer;text-align:center;line-height:1.25}
.sfr-opt[aria-pressed="true"]{background:#910022;color:#fff}
.sfr-opt.col{display:block;width:100%;text-align:left}.sfr-opt small{display:block;font-size:14px;font-weight:600;color:#5A6378;margin-top:2px}.sfr-opt[aria-pressed="true"] small{color:#F6DCE2}
.sfr-otro{display:flex;align-items:center;gap:2px;min-height:52px;padding:0 12px;border:1.5px solid #C9D1DE;border-radius:14px;background:#fff;cursor:text}.sfr-otro.on{border-color:#910022;background:#FBEEF1}.sfr-otro:focus-within{outline:3px solid rgba(145,0,34,.25)}
.sfr-otro input{flex:1;min-width:0;width:100%;border:none;background:none;padding:0;font-size:16px;font-weight:800;text-align:center;outline:none}.sfr-otro b{font-weight:800;color:#4F586C}
.sfr-sum{display:flex;justify-content:space-between;font-size:16px;font-weight:700;padding:4px 0}.sfr-sum.tot{font-size:19px;font-weight:900;border-top:1px solid #E6EAF1;margin-top:6px;padding-top:10px}
.sfr-person{display:flex;align-items:center;gap:12px}.sfr-av{flex:0 0 auto;width:44px;height:44px;border-radius:50%;background:#FBEEF1;color:#910022;display:grid;place-items:center;font-weight:900;font-size:15px}
.sfr-kv{display:grid;grid-template-columns:1fr;gap:10px}.sfr-kv div b{display:block;font-size:14px;font-weight:700;color:#5A6378}.sfr-kv div span{font-size:16px;font-weight:700}
.sfr-note{border-radius:18px;padding:14px 16px;font-size:15px;font-weight:700}.sfr-note.warn{background:#FFF0E0;color:#8F4300}.sfr-note.info{background:#E8F0FE;color:#2456C7}.sfr-note.err{background:#FDEAEA;color:#B3261E}.sfr-note.ok{background:#E6F5EE;color:#12704B}
.sfr-quote{font-size:16px;font-weight:700;font-style:italic;margin:6px 0}
.sfr-file{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1.5px solid transparent;border-radius:14px;background:#F5F7FA;font-size:15px;font-weight:700;min-width:0}.sfr-file>span:not([class]){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.sfr-file .k{flex:0 0 auto;width:44px;height:44px;border-radius:12px;background:#E6EAF1;color:#3D4A66;display:grid;place-items:center;font-size:14px;font-weight:900}
.sfr-file .nm{flex:1;min-width:0;display:flex;flex-direction:column}.sfr-file .nm b{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sfr-file .nm b.x{text-decoration:line-through;color:#5A6378}
.sfr-file .nm small{font-size:14px;font-weight:700;color:#4F586C}.sfr-file .nm small.ok{color:#1F6B3A}.sfr-file.okb{background:#fff;border-color:#1F6B3A}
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
.sfr-acc{background:#fff;border-radius:20px;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px}
.sfr-acc-h{width:100%;min-height:78px;padding:14px 16px;border:none;border-radius:20px;background:#fff;display:flex;align-items:center;gap:14px;text-align:left;cursor:pointer}
.sfr-acc-h:focus-visible,.sfr-hc:focus-visible,.sfr-seg button:focus-visible,.sfr-rowlink:focus-visible,.sfr-more:focus-visible,.sfr-new:focus-visible{outline:2px solid #910022;outline-offset:2px}
.sfr-acc-ic{flex:0 0 auto;width:50px;height:50px;border-radius:16px;background:#fff;color:#910022;display:grid;place-items:center;box-shadow:0 10px 22px -6px rgba(145,0,34,.3),0 6px 14px -4px rgba(20,33,61,.18)}
.sfr-shim{position:relative;display:block;overflow:hidden;-webkit-mask:var(--icono) center/contain no-repeat;mask:var(--icono) center/contain no-repeat}
.sfr-shim i{position:absolute;top:0;left:0;width:300%;height:100%;background:linear-gradient(110deg,#910022 40%,#ff9db3 50%,#910022 60%);transform:translateX(-66.6667%);animation:sfr-shim 2s ease-in-out infinite}
@keyframes sfr-shim{0%,12%{transform:translateX(-66.6667%)}52%,100%{transform:translateX(0)}}
.sfr-shim.still i{animation:none}
@media (prefers-reduced-motion:reduce){.sfr-shim i{animation:none}}
.sfr-acc-t{display:block;font-size:16px;font-weight:800;line-height:1.3}.sfr-acc-s{display:block;margin-top:1px;font-size:14px;font-weight:600;line-height:1.35;color:#4F586C}
.sfr-acc-p{padding:4px 16px 12px}.sfr-acc-p[hidden]{display:none}
.sfr-va-box{margin-top:14px;padding-top:12px;border-top:1px solid #E6EAF1}
.sfr-va-h{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;color:#14213D}
.sfr-va-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin-top:10px}
.sfr .sfr-va-opts button{min-height:48px;padding:6px 8px;border:1.5px solid #C9CFDB;border-radius:14px;background:#fff;color:#14213D;font-size:15px;font-weight:800;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;cursor:pointer;min-width:0}
.sfr .sfr-va-opts button[aria-pressed="true"]{border-color:#910022;background:#FBEEF1;color:#910022}
.sfr-va-opts small{display:block;max-width:100%;margin-top:2px;font-size:14px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sfr-va-list{margin-top:8px;max-height:300px;overflow-y:auto;overscroll-behavior:contain;border:1px solid #E6EAF1;border-radius:14px;padding:0 12px}
.sfr-va-list small{display:block;font-size:14px;font-weight:600;color:#4F586C}
.sfr-va-note{margin:10px 0 0;font-size:14px;font-weight:600;color:#4F586C}
.sfr-va-bar{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:8px 12px 8px 16px;padding-top:max(8px,env(safe-area-inset-top));background:#FBEEF1;color:#910022;border-bottom:1px solid #F1D2DA;font-size:15px;font-weight:800}
.sfr-va-bar .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sfr .sfr-va-bar button{min-height:44px;padding:0 16px;border:1.5px solid #910022;border-radius:12px;background:#fff;color:#910022;font-size:15px;font-weight:800;cursor:pointer}
.sfr-stage{position:relative;flex:1 1 0;min-height:0}.sfr-stage .sfr-head{padding-top:8px}
.sfr .sfr-test{width:100%;display:flex;align-items:center;gap:12px;min-height:56px;padding:6px 16px;border:none;text-align:left;color:#14213D;font:inherit;cursor:pointer}.sfr-test b{flex:1;font-size:16px}
.sfr-pop{position:absolute;background:#fff;border-radius:20px;padding:14px 16px 12px;overflow-y:auto;overscroll-behavior:contain;outline:none;box-shadow:0 22px 44px -14px rgba(20,33,61,.42),0 6px 16px -6px rgba(20,33,61,.18)}
.sfr .sfr-new{width:100%;min-height:48px;margin:0 0 10px;padding:0 14px;border:none;border-radius:14px;background:#FBEEF1;color:#910022;display:flex;align-items:center;justify-content:center;gap:8px;font-size:16px;font-weight:800;cursor:pointer}
.sfr-seg{display:grid;gap:4px;background:#EEF1F6;border-radius:18px;padding:4px;margin:4px 0 12px}
.sfr-seg button{min-height:60px;padding:4px 0;border:none;border-radius:14px;background:none;color:#3D4A66;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer}
.sfr-seg button.wide{flex-direction:row;gap:9px;padding:4px 6px}.sfr-seg button.wide span{text-align:left}
.sfr-seg button[aria-pressed="true"]{background:#910022;color:#fff}
.sfr-seg b{font-size:22px;font-weight:900;line-height:1.15;font-variant-numeric:tabular-nums}.sfr-seg span{font-size:14px;font-weight:700;line-height:1.25;text-align:center}
.sfr-seg.four{margin-left:-10px;margin-right:-10px;gap:3px}
.sfr-seg.four span{letter-spacing:-.2px}
.sfr-hc{width:100%;padding:0;border:1px solid #E6EAF1;border-radius:18px;background:#fff;overflow:hidden;text-align:left;cursor:pointer;display:block;box-shadow:rgba(20,33,61,.1) 0 6px 16px -10px}
.sfr-hc-h{display:block;background:#EEF1F6;padding:10px 14px}.sfr-hc-h .t,.sfr-hc-h .m{font-weight:900}
.sfr-hc-meta{display:block;font-size:14px;font-weight:600;color:#3D4A66}.sfr-hc-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.sfr-tag{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:99px;font-size:14px;font-weight:800;line-height:1.4}
.sfr-hc-r{min-height:64px;padding:6px 14px;display:flex;align-items:center;gap:10px;color:#14213D}.sfr-hc-r b{display:block;font-size:16px;font-weight:800;line-height:1.3}.sfr-hc-r .x{display:block;font-size:14px;font-weight:600;color:#4F586C}
.sfr-hc-total{display:block;margin:0 4px 12px}.sfr-hc-total .m{font-size:22px;font-weight:900}
.sfr .sfr-more{width:100%;min-height:48px;margin-top:4px;padding:6px 12px;border:none;border-radius:14px;background:none;color:#910022;font-size:16px;font-weight:800;cursor:pointer}
.sfr .sfr-rowlink{width:100%;min-height:56px;padding:0 2px;border:none;border-top:1px solid #E6EAF1;background:none;display:flex;align-items:center;gap:10px;text-align:left;font-size:16px;font-weight:800;color:#14213D;cursor:pointer}
.sfr-rows{padding:0 16px}.sfr-rows .sfr-rowlink:first-child{border-top:none}.sfr .sfr-rowlink.red{color:#B3261E}
.sfr-group{background:#fff;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:18px;box-shadow:rgba(20,33,61,.12) 0 6px 16px -10px,rgba(20,33,61,.04) 0 2px 5px}
.sfr-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.sfr-sel{position:relative;display:block}.sfr-sel select{appearance:none;-webkit-appearance:none;padding-right:44px;cursor:pointer}.sfr-sel .ch{position:absolute;right:14px;top:0;bottom:0;display:flex;align-items:center;pointer-events:none}
.sfr-money{position:relative;display:block}.sfr-money>b{position:absolute;left:14px;top:0;bottom:0;display:flex;align-items:center;font-size:17px;font-weight:700;color:#4F586C;pointer-events:none}.sfr-money .sfr-input{padding-left:32px}
.sfr-miss{font-size:15px;font-weight:800;color:#B71C1C;text-align:center}
.sfr-picked{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1.5px solid #1F6B3A;border-radius:14px;background:#fff}.sfr-picked>.ic{flex:0 0 auto;display:grid;color:#1F6B3A}
.sfr-pick{border:1.5px solid #E6EAF1;border-radius:14px;padding:2px 14px;max-height:260px;overflow-y:auto}
.sfr-steps3{flex:0 0 auto;background:#fff;border-bottom:1px solid #E6EAF1;margin-top:-1px;padding:2px 16px 0}
.sfr-bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.sfr-bar i{display:block;height:6px;border-radius:99px;background:#E2E6EE}.sfr-bar i.on{background:#910022}
.sfr-saved{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}.sfr-saved .ok{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:800;color:#1F6B3A}
.sfr-hero{border-radius:22px;padding:18px 16px;color:#fff;background:linear-gradient(150deg,#B0153A 0%,#910022 55%,#6E0019 100%);box-shadow:0 14px 28px -16px rgba(145,0,34,.8)}
.sfr-hero .chip{display:inline-flex;align-items:center;gap:6px;margin-bottom:8px;padding:4px 12px;border-radius:99px;background:rgba(0,0,0,.24);font-size:14px;font-weight:800}
.sfr-hero .n{font-size:17px;font-weight:800;line-height:1.3}.sfr-hero .big{font-size:34px;font-weight:900;line-height:1.15;letter-spacing:-.01em;font-variant-numeric:tabular-nums}.sfr-hero .s{font-size:14px;font-weight:700;color:#FBE3E9}
.sfr-hero-t{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}.sfr-hero-t>div{background:rgba(255,255,255,.14);border-radius:14px;padding:10px 12px}
.sfr-hero-t b{display:block;font-size:14px;font-weight:700;color:#FBE3E9}.sfr-hero-t span{display:block;font-size:20px;font-weight:900;font-variant-numeric:tabular-nums}
/* Firma: el recuadro es el de toda la app (signature.jsx, sin cambios); dentro de Requisiciones su texto gris se oscurece para que se lea bien (contraste 4.5:1). */
.sfr-sigpad{--ink-3:#454F63}
.sfr-hero-v{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:10px;background:rgba(255,255,255,.14);border-radius:14px;padding:10px 12px}.sfr-hero-v b{font-size:14px;font-weight:700;color:#FBE3E9}.sfr-hero-v span{font-size:20px;font-weight:900;font-variant-numeric:tabular-nums}
.sfr-fv{display:block;margin-top:2px;font-size:14px;font-weight:800;color:#14213D;font-variant-numeric:tabular-nums}
.sfr-sec{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 4px 10px}.sfr-sec h2{margin:0}.sfr-sec .c{font-size:15px;font-weight:800;color:#4F586C}
.sfr-search{position:relative;display:block}.sfr-search .ic{position:absolute;left:14px;top:0;bottom:0;display:flex;align-items:center;color:#5A6378;pointer-events:none}.sfr-search .sfr-input{padding-left:44px;padding-right:52px}
.sfr-search .x{position:absolute;right:3px;top:3px;width:48px;height:48px;border:none;border-radius:12px;background:none;color:#4F586C;display:grid;place-items:center;cursor:pointer}
.sfr-rq{width:100%;padding:0;border:1px solid #E6EAF1;border-radius:18px;background:#fff;overflow:hidden;text-align:left;cursor:pointer;display:block;box-shadow:rgba(20,33,61,.1) 0 6px 16px -10px}
.sfr-rq-in{display:block}.sfr-rq-st{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 14px;font-size:14px;font-weight:800}.sfr-rq-st .l{display:inline-flex;align-items:center;gap:6px}
.sfr-rq-b{display:flex;gap:12px;align-items:flex-start;padding:12px 14px 4px}.sfr-rq-ic{flex:0 0 auto;width:46px;height:46px;border-radius:14px;background:#EEF1F6;color:#3D4A66;display:grid;place-items:center}
.sfr-rq-t{display:block;font-size:17px;font-weight:800;line-height:1.3}.sfr-rq-m{display:block;font-size:24px;font-weight:900;line-height:1.2;font-variant-numeric:tabular-nums}
.sfr-rq-d{display:block;padding:2px 14px 12px;font-size:14px;font-weight:600;color:#3D4A66}
.sfr-rq-f{display:flex;align-items:center;gap:10px;min-height:52px;padding:8px 14px;border-top:1px solid #E6EAF1;font-size:15px;font-weight:700;color:#3D4A66}.sfr-rq-f.turn{color:#910022;font-weight:800}
.sfr-cc{background:#fff;border-radius:18px;overflow:hidden;box-shadow:rgba(20,33,61,.16) 0 6px 16px -8px,rgba(20,33,61,.05) 0 2px 5px}.sfr-main>.sfr-cc{flex-shrink:0}
.sfr-cc-h{background:#F3F5F9;padding:12px 16px;display:flex;flex-direction:column;gap:3px}.sfr-cc-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.sfr-cc-b{padding:12px 16px;display:flex;flex-direction:column;gap:8px}.sfr-cc-b:empty{display:none}
.sfr-cr{padding:12px 0;border-top:1px solid #E6EAF1;display:flex;flex-direction:column;gap:2px}.sfr-cc-b>.sfr-cr:first-child{border-top:none;padding-top:2px}
.sfr-doc{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:800}.sfr-doc.ok{color:#1F6B3A}.sfr-doc.bad{color:#B71C1C}
.sfr-cr-a{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.sfr-cr-a>span:last-child{display:flex;gap:18px}
.sfr .sfr-add{width:100%;min-height:52px;border:none;border-top:1px solid #E6EAF1;background:none;color:#910022;display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;cursor:pointer;padding:0}
.sfr-ups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sfr-ups.one{grid-template-columns:1fr}
.sfr .sfr-up{min-height:84px;padding:10px 8px;border:none;border-radius:14px;background:#FBEEF1;color:#910022;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:16px;font-weight:800;line-height:1.25;cursor:pointer;text-align:center}
.sfr-rc{border-top:1px solid #E6EAF1;padding-top:10px;display:flex;flex-direction:column;gap:6px}.sfr-cc-b>.sfr-rc:first-child{border-top:none;padding-top:0}
.sfr-rc-a{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid #E6EAF1;margin-top:2px}.sfr-rc-a .sfr-link{justify-content:center}
.sfr-calc .sfr-sum{padding:0;font-size:15px;color:#3D4A66}.sfr-calc .sfr-sum.tot{border:none;margin:2px 0 0;padding:0;color:#14213D;font-size:19px;align-items:baseline}.sfr-calc .sfr-sum.tot span:last-child{font-size:26px}
.sfr-kv2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 14px}.sfr-kv2 b{display:block;font-size:14px;font-weight:600;color:#5A6378}.sfr-kv2 span{display:block;font-size:16px;font-weight:800}.sfr-kv2 .full{grid-column:1/-1;border-top:1px solid #E6EAF1;padding-top:10px}
.sfr-tl-i{position:relative;display:flex;gap:12px;padding-bottom:14px}.sfr-tl-i:last-child{padding-bottom:0}
.sfr-tl-i::before{content:'';position:absolute;left:12px;top:26px;bottom:0;width:2px;background:#C9D1DE}.sfr-tl-i:last-child::before{display:none}.sfr-tl-i.done::before{background:#910022}
.sfr-tl-d{flex:0 0 auto;width:26px;height:26px;border-radius:50%;border:2px solid #B7C0CF;background:#fff;color:#fff;display:grid;place-items:center}
.sfr-tl-i.done .sfr-tl-d{background:#910022;border-color:#910022}.sfr-tl-i.now .sfr-tl-d{background:#910022;border-color:#910022;box-shadow:inset 0 0 0 5px #fff}
.sfr-tl-x{flex:1;min-width:0;padding-top:2px}.sfr-tl-r{display:flex;align-items:baseline;gap:8px}.sfr-tl-t{flex:1;min-width:0;font-size:16px;font-weight:700;color:#3D4A66;line-height:1.3}
.sfr-tl-i.done .sfr-tl-t{color:#14213D}.sfr-tl-i.now .sfr-tl-t{color:#14213D;font-weight:900}.sfr-tl-w{flex:0 0 auto;font-size:14px;font-weight:700;color:#5A6378}.sfr-tl-i.now .sfr-tl-w{color:#8F4300}
.sfr-tl-s{font-size:14px;font-weight:600;color:#4F586C;margin-top:2px}
.sfr-okc{width:76px;height:76px;margin:0 auto 12px;border-radius:50%;background:#DDF2E4;color:#1F6B3A;display:grid;place-items:center}
.sfr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sfr-confetti{position:absolute;inset:0;z-index:35;pointer-events:none;overflow:hidden}.sfr-confetti i{position:absolute;top:-18px;animation:sfr-confetti .9s cubic-bezier(.2,.65,.3,1) both}
@keyframes sfr-confetti{0%{transform:translate3d(0,-24px,0) rotate(0);opacity:0}9%{opacity:1}100%{transform:translate3d(var(--d),105vh,0) rotate(620deg);opacity:0}}
@media(prefers-reduced-motion:reduce){.sfr-confetti{display:none}}
.sfr-tabs{flex:0 0 auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background:#fff;border-bottom:1px solid #E6EAF1;margin-top:-1px}
.sfr .sfr-tabs button{min-height:54px;border:none;background:none;font-size:16px;font-weight:800;color:#3D4A66;cursor:pointer;box-shadow:inset 0 -3px 0 transparent}
.sfr .sfr-tabs button[aria-selected="true"]{color:#910022;box-shadow:inset 0 -3px 0 #910022}.sfr-tabs button:focus-visible{outline:2px solid #910022;outline-offset:-2px}
.sfr-tot{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin:0 4px}.sfr-tot b{display:block;font-size:16px;font-weight:900}.sfr-tot .m{flex:0 0 auto;font-size:26px;font-weight:900;line-height:1.15;font-variant-numeric:tabular-nums}
.sfr-alert{border-radius:18px;padding:14px 16px;background:#FDE8E8;font-size:15px;font-weight:600}.sfr-alert>b{display:flex;align-items:center;gap:6px;margin-bottom:2px;color:#B71C1C;font-size:16px;font-weight:900}
.sfr-kvr{display:flex;justify-content:space-between;gap:12px;padding:3px 0;font-size:16px;font-weight:700}.sfr-kvr .m{flex:0 0 auto;font-variant-numeric:tabular-nums}
.sfr-kvr.tot{border-top:1px solid #E6EAF1;margin-top:8px;padding-top:10px;font-weight:900}.sfr-kvr.red{color:#B71C1C}.sfr-kvr.ok{color:#1F6B3A}
.sfr-chk{display:flex;align-items:center;gap:10px;min-height:48px;font-size:16px;font-weight:700}.sfr-chk+.sfr-chk{border-top:1px solid #E6EAF1}.sfr-chk>svg{flex:0 0 auto}.sfr-chk.ok>svg{color:#1F6B3A}.sfr-chk.warn{color:#8F4300}
.sfr-box{background:#F3F5F9;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:2px}.sfr-box .l{display:flex;align-items:center;gap:6px;margin-top:4px;font-size:14px;font-weight:800}.sfr-box .l.red{color:#B71C1C}.sfr-box .l.ok{color:#1F6B3A}
.sfr-icon.wine{background:#FBEEF1;color:#910022}
.sfr-done{background:#E6F4EA;border-radius:22px;padding:26px 16px;text-align:center}.sfr-done .c{width:60px;height:60px;margin:0 auto 12px;border-radius:50%;background:#1F6B3A;color:#fff;display:grid;place-items:center}
.sfr-done b{display:block;font-size:19px;font-weight:900}.sfr-done p{margin-top:4px!important;font-size:15px;font-weight:600;color:#3D4A66}
.sfr-sig-h{display:flex;justify-content:space-between;align-items:center;gap:10px}.sfr-sig.ok{min-height:64px;border:1.5px solid #1F6B3A;background:#F5FBF7;color:#1F6B3A;display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800}
.sfr .sfr-mini{flex:0 0 auto;white-space:nowrap;min-height:48px;padding:6px 16px;border:none;border-radius:14px;background:#FBEEF1;color:#910022;font-size:16px;font-weight:800;cursor:pointer}
.sfr-cg-r{padding:14px 16px;border-top:1px solid #E6EAF1;display:flex;flex-direction:column;gap:8px}.sfr-cg-r:first-child{border-top:none}
.sfr-cg-t{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.sfr-cg-t>div:first-child{flex:1;min-width:0}.sfr-cg-t>div:last-child{flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.sfr-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:center}.sfr-acts>*{justify-content:center;text-align:center}.sfr-acts .gray{color:#4F586C}.sfr-acts .warn{font-size:15px;font-weight:800;color:#8F4300}
.sfr-dec{width:100%;padding:12px 0;border:none;border-top:1px solid #E6EAF1;background:none;display:flex;justify-content:space-between;align-items:center;gap:12px;text-align:left;cursor:pointer}.sfr-dec:first-child{border-top:none}
.sfr-view{position:absolute;inset:0;z-index:45;background:rgba(20,33,61,.97);display:flex;flex-direction:column;animation:sfr-fade .2s ease both}
.sfr-view-h{display:flex;align-items:flex-start;gap:12px;padding:12px 16px;padding-top:max(12px,env(safe-area-inset-top));color:#fff}.sfr-view-h b{display:block;font-size:18px;font-weight:900;line-height:1.25}.sfr-view-h small{display:block;font-size:14px;font-weight:700;color:#D5DBE6;word-break:break-all}
.sfr .sfr-view-h button{flex:0 0 auto;width:auto;min-height:48px;padding:6px 18px;border:none;border-radius:14px;background:#fff;color:#910022;font-size:16px;font-weight:800;cursor:pointer}
.sfr-view-b{flex:1;min-height:0;overflow:auto;padding:4px 16px calc(20px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}.sfr-view-b img{max-width:100%;height:auto;margin:0 auto;border-radius:12px;background:#fff}
.sfr-view-b iframe{flex:1;width:100%;min-height:70vh;border:none;border-radius:12px;background:#fff}.sfr-view-b .sfr-mut{color:#D5DBE6;text-align:center}
@media(prefers-reduced-motion:reduce){.sfr-view{animation:none!important}}
/* etapa 4 · Finanzas: aviso gris («sin tu revisión»), motivo de quien autorizó en naranja y separador de cifras */
.sfr-note.gray{background:#EEF1F6;color:#3D4A66}
.sfr-alert.warn{background:#FFF0E0}.sfr-alert.warn>b{color:#8F4300}
.sfr-sep{border-top:1px solid rgba(143,67,0,.2);margin-top:10px;padding-top:8px}
`;

  // ───────────── piezas pequeñas ─────────────
  function Badge({state,label}){const s=STATE[state]||STATE.review;return <span className="sfr-badge" style={{background:s.bg,color:s.fg}}><Ico name={s.icon} size={15}/>{label||s.label}</span>;}
  function Head({title,sub,onBack,right}){return <header className="sfr-head">{onBack?<button className="sfr-icon bk" aria-label="Regresar" onClick={onBack}><Ico name="chevL" size={26}/></button>:<span/>}<div style={{minWidth:0}}><h1>{title}</h1>{sub&&<div className="sub">{sub}</div>}</div><div className="r">{right}</div></header>;}
  function Btn({kind='pri',icon,children,busy,...rest}){return <button className={'sfr-btn '+kind} {...rest} disabled={rest.disabled||busy}>{icon&&<Ico name={icon} size={20}/>}{busy?'Un momento…':children}</button>;}
  function Field({label,hint,error,children,id}){return <div className={'sfr-field'+(error?' err':'')}>{label&&<label htmlFor={id}>{label}</label>}{hint&&<div className="h">{hint}</div>}{children}{error&&<div className="e" role="alert"><Ico name="info" size={16}/>{error}</div>}</div>;}
  function Select({id,value,onChange,items,placeholder,label}){return <span className="sfr-sel"><select id={id} className="sfr-input" aria-label={label} value={value==null?'':value} onChange={e=>onChange(e.target.value)}>{placeholder&&<option value="" disabled>{placeholder}</option>}{items.map(it=>{const o=typeof it==='object'?it:{id:it,label:it};return <option key={String(o.id)} value={o.id}>{o.label}</option>;})}</select><span className="ch" aria-hidden="true"><Ico name="chevD" size={20}/></span></span>;}
  function MoneyInput({id,value,onChange,label}){return <span className="sfr-money"><b aria-hidden="true">$</b><input id={id} className="sfr-input" inputMode="decimal" aria-label={label} value={value} onChange={e=>onChange(e.target.value.replace(/[^\d.]/g,''))}/></span>;}
  function VatPicker({mode,pct,setMode,setPct}){
    return <div className="sfr-opts g3" role="group" aria-label="Impuesto"><button type="button" className="sfr-opt" aria-pressed={mode==='16'} onClick={()=>setMode('16')}>IVA 16%</button>
      <label className={'sfr-otro'+(mode==='otro'?' on':'')}><input inputMode="numeric" maxLength={2} placeholder="Otro" aria-label="Otro porcentaje de IVA" value={pct} onFocus={()=>setMode('otro')} onChange={e=>{setPct(e.target.value.replace(/\D/g,'').slice(0,2));setMode('otro');}}/><b aria-hidden="true">%</b></label>
      <button type="button" className="sfr-opt" aria-pressed={mode==='0'} onClick={()=>setMode('0')}>Sin IVA</button></div>;}
  function Steps({items}){return <div>{items.map((x,i)=><div key={i} className={'sfr-tl-i'+(x.st==='now'?' now':x.st?' done':'')}><span className="sfr-tl-d" aria-hidden="true">{x.st&&x.st!=='now'&&<Ico name="check" size={14}/>}</span><div className="sfr-tl-x"><div className="sfr-tl-r"><span className="sfr-tl-t"><span className="sfr-sr">{x.st==='now'?'Ahora: ':x.st?'Hecho: ':'Después: '}</span>{x.t}</span>{x.w&&<span className="sfr-tl-w">{x.w}</span>}</div>{x.s&&<div className="sfr-tl-s">{x.s}</div>}</div></div>)}</div>;}
  // Confeti al enviar: el mismo de las demás solicitudes de la app. Sin movimiento reducido ni documento oculto.
  function Confetti(){const M=window.MOTION;if(!M||M.reduced()||M.frozen())return null;const colors=['#B9003B','#E2AA3B','#0E8A61','#314A7C','#F0A9BA'];
    return <div className="sfr-confetti" aria-hidden="true">{Array.from({length:42},(_,i)=><i key={i} style={{left:((i*37)%100)+'%',width:i%3===0?8:6,height:i%4===0?14:9,borderRadius:i%5===0?'50%':'2px',background:colors[i%colors.length],animationDelay:((i%14)*24+Math.floor(i/14)*720)+'ms','--d':(((i*29)%120)-60)+'px'}}/>)}</div>;}
  function Options({items,value,onChange,col,label,cls}){return <div className={'sfr-opts'+(cls?' '+cls:'')} role="group" aria-label={label}>{items.map(it=>{const o=typeof it==='object'?it:{id:it,label:it};return <button key={String(o.id)} type="button" className={'sfr-opt'+(col?' col':'')} aria-pressed={value===o.id} onClick={()=>onChange(o.id)}>{o.label}{o.hint&&<small>{o.hint}</small>}</button>;})}</div>;}
  function Person({p,sub}){return <div className="sfr-person"><span className="sfr-av" aria-hidden="true">{(p&&p.initials)||'·'}</span><div style={{minWidth:0}}><div style={{fontSize:17,fontWeight:800}}>{p&&p.name}</div>{sub&&<div className="sfr-mut">{sub}</div>}</div></div>;}
  function Sheet({title,onClose,children}){
    useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k);},[onClose]);
    return <div className="sfr-back" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><section className="sfr-sheet" role="dialog" aria-modal="true" aria-label={title}><div className="sfr-grab"/>{title&&<h3>{title}</h3>}{children}</section></div>;
  }
  function Loading(){return <div className="sfr-mut" role="status" style={{textAlign:'center',padding:30}}>Cargando…</div>;}
  function Empty({icon='checkCircle',title,text,children}){return <div style={{textAlign:'center',padding:'40px 14px',display:'flex',flexDirection:'column',alignItems:'center',gap:10}}><span className="sfr-todo" style={{justifyContent:'center',minHeight:0,padding:0}}><span className="ic" style={{width:64,height:64,borderRadius:22}}><Ico name={icon} size={30}/></span></span><div style={{fontSize:19,fontWeight:900}}>{title}</div>{text&&<p className="sfr-mut2">{text}</p>}{children}</div>;}
  function ErrorNote({error,retry}){if(!error)return null;return <div className="sfr-note err" role="alert">{R().message(error)}{retry&&<div><button className="sfr-link" onClick={retry}><Ico name="refresh" size={16}/>Intentar de nuevo</button></div>}</div>;}
  function Missing({n}){return n>0?<div className="sfr-miss" role="alert">{n===1?'Falta 1 dato. Está marcado en rojo.':'Faltan '+n+' datos. Están marcados en rojo.'}</div>:null;}
  function Suggest({items,onPick}){return <div className="sfr-opts">{items.map(t=><button key={t} type="button" className="sfr-opt" onClick={()=>onPick(t)}>{t}</button>)}</div>;}
  function SignatureChoice({member,sig,setSig,save,setSave}){
    // Primera vez: firma y opción de guardarla. Con firma guardada: se usa, o «Firmar de nuevo».
    const saved=member&&member.has_signature&&sig==='saved';
    return <div className="sfr-field">{saved?<><div className="sfr-sig-h"><span className="l" style={{fontSize:16,fontWeight:800}}>Tu firma</span><button className="sfr-link" onClick={()=>setSig('')}>Firmar de nuevo</button></div><div className="sfr-sig ok"><Ico name="checkCircle" size={22}/>Se usará tu firma guardada</div></>
      // La primera vez la firma se guarda siempre (orden del propietario, 2026-12-29); quien ya tiene una puede firmar distinto sin cambiarla.
      :<><div className="l">Tu firma</div><div className="sfr-sigpad"><window.SignaturePad value={sig&&sig!=='saved'?sig:''} onChange={setSig} label="Firma aquí con el dedo"/></div>{member&&member.has_signature?<label className="sfr-check"><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/>Guardar mi firma para las siguientes</label>:<div className="sfr-mut">Tu firma se guardará para las siguientes.</div>}{member&&member.has_signature&&<button className="sfr-link" onClick={()=>setSig('saved')}>Usar mi firma guardada</button>}</>}</div>;
  }
  function useSig(member){const [sig,setSig]=useState(member&&member.has_signature?'saved':'');const [save,setSave]=useState(true);const ready=sig==='saved'||/^data:image\/png;base64,/.test(sig||'');return {sig,setSig,save,setSave,ready,payload:()=>sig==='saved'?{signature:'saved'}:{signature:sig,save_signature:save||!(member&&member.has_signature)}};}
  function useLoad(fn,deps){
    const [s,setS]=useState({loading:true,data:null,error:null});const seq=useRef(0);
    const run=useCallback(async()=>{const n=++seq.current;setS(x=>({...x,loading:true,error:null}));try{const data=await fn();if(n===seq.current)setS({loading:false,data,error:null});return data;}catch(error){if(n===seq.current)setS(x=>({...x,loading:false,error}));}},deps);// eslint-disable-line
    useEffect(()=>{run();},[run]);
    return {...s,reload:run,set:data=>setS(x=>({...x,data}))};
  }
  // Archivo: cuadro con su tipo (Foto, PDF o XML), nombre, y Ver · Cambiar · Quitar según se permita.
  // Visor dentro de la app (decisión 23): la foto se ve aquí; el PDF también si el navegador sabe mostrarlo; si no
  // (la mayoría de los celulares), se abre en el visor del teléfono con un botón.
  function Viewer({file,title,onClose}){
    const [u,setU]=useState(null),[err,setErr]=useState(null);
    useEffect(()=>{let on=true;R().open(file.id,false).then(x=>{if(on)setU(x.url);}).catch(e=>{if(on)setErr(e);});return()=>{on=false;};},[file.id]);
    useEffect(()=>{const k=e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}};window.addEventListener('keydown',k,true);return()=>window.removeEventListener('keydown',k,true);},[onClose]);
    const img=/^image\//.test(file.mime||''),pdf=/pdf/.test(file.mime||'')&&navigator.pdfViewerEnabled===true;
    return <div className="sfr-view" role="dialog" aria-modal="true" aria-label={title||file.name}><div className="sfr-view-h"><div style={{flex:1,minWidth:0}}><b>{title||'Archivo'}</b><small>{file.name}</small></div><button onClick={onClose}>Cerrar</button></div>
      <div className="sfr-view-b">{err?<ErrorNote error={err}/>:!u?<div className="sfr-mut" role="status">Abriendo…</div>:img?<img src={u} alt={title||file.name}/>:pdf?<iframe src={u} title={title||file.name}/>
        :<div className="sfr-card" style={{display:'flex',flexDirection:'column',gap:12,textAlign:'center'}}><p className="sfr-mut2">Este archivo se abre en el visor de tu celular.</p><Btn icon="doc" onClick={()=>window.open(u,'_blank','noopener')}>Abrir {fileKind(file)}</Btn></div>}</div></div>;
  }
  function FileChip({file,onRemove,onChange,note,ok,strike,title}){const [view,setView]=useState(false);
    return <div className={'sfr-file'+(ok?' okb':'')}><span className="k" aria-hidden="true">{fileKind(file)}</span><span className="nm"><b className={strike?'x':''}>{file.name}</b>{note&&<small className={ok?'ok':''}>{note}</small>}</span><button className="sfr-link" style={{padding:'0 6px'}} onClick={()=>setView(true)}>Ver</button>{onChange&&<button className="sfr-link" style={{padding:'0 6px'}} onClick={onChange}>Cambiar</button>}{onRemove&&<button className="sfr-link" style={{padding:'0 6px'}} onClick={onRemove}>Quitar</button>}
      {view&&<Viewer file={file} title={title||(DOCS.find(x=>x.id===file.doc_type)||{}).label} onClose={()=>setView(false)}/>}</div>;}
  // Subida: no hay porcentaje de avance real, así que solo se dice «Subiendo archivo…».
  function useUpload({requisitionId,kind,multiple,setFiles,accept='application/pdf,image/*'}){
    const [up,setUp]=useState(null),[err,setErr]=useState(null);const pick=useRef(null),cam=useRef(null);
    const send=async list=>{for(const file of list){setErr(null);setUp(file.name);try{const k=kind==='receipt'&&/xml/.test(R().mimeOf(file))?'xml':kind;const f=await R().upload(requisitionId,k,file);setFiles(x=>multiple?[...x,f]:[f]);}catch(e){setErr(e);}finally{setUp(null);}}};
    const ch=e=>{const l=[...(e.target.files||[])];e.target.value='';if(l.length)send(l);};
    return {up,err,camera:()=>cam.current&&cam.current.click(),choose:()=>pick.current&&pick.current.click(),
      inputs:<><input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={ch}/><input ref={pick} type="file" accept={accept} multiple={multiple} hidden onChange={ch}/></>};
  }
  function UpButtons({u,camera=true}){return <div className={'sfr-ups'+(camera?'':' one')}>{camera&&<button type="button" className="sfr-up" onClick={u.camera}><Ico name="camera" size={24}/>Tomar foto</button>}<button type="button" className="sfr-up" onClick={u.choose}><Ico name={camera?'doc':'upload'} size={24}/>{camera?'Elegir PDF o foto':'Elegir archivo'}</button></div>;}
  function Uploading({name}){return <div className="sfr-file" role="status"><span className="k" aria-hidden="true"><Ico name="upload" size={18}/></span><span className="nm"><b>Subiendo archivo…</b><small>{name}</small></span></div>;}
  function UpError({err}){return err?<div className="e" role="alert"><Ico name="info" size={16}/>{R().message(err)}</div>:null;}
  function Uploader({requisitionId,kind,files,setFiles,label,hint,camera=true,multiple=false,accept}){
    const u=useUpload({requisitionId,kind,multiple,setFiles,accept});
    return <div className="sfr-field"><div className="l">{label||'Archivo'}</div>{hint&&<div className="h">{hint}</div>}{files.map(f=><FileChip key={f.id} file={f} onRemove={()=>setFiles(x=>x.filter(y=>y.id!==f.id))}/>)}
      {u.up?<Uploading name={u.up}/>:(multiple||!files.length)&&<UpButtons u={u} camera={camera}/>}
      {!multiple&&files.length>0&&!u.up&&<button className="sfr-link" onClick={u.choose}>Cambiar</button>}
      {u.inputs}<UpError err={u.err}/></div>;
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
    const top=stack[stack.length-1];const S=SFR.screens[top.name]||SFR.screens.mine;
    const size=host.app&&host.app.textPreference?host.app.textPreference.value:'normal';
    // «Ver como» activo: arriba de cada pantalla, a quién se está viendo y «Salir» (regresa a Inicio con la cuenta propia).
    const va=home&&home.view_as&&home.view_as.target?home.view_as:null;
    const screen=<div className="sfr-screen" key={stack.length+':'+top.name}><S nav={nav} route={top}/></div>;
    const exitVa=async()=>{try{const h=await R().command('VIEW_AS_END');setHome(h);window.dispatchEvent(new CustomEvent('sutifinanzas:home',{detail:h}));}catch(_){}setStack([]);};
    return <div className="sfr" data-text-size={size} data-notext="true"><style>{CSS}</style><div className="sfr-col">{va?<><div className="sfr-va-bar" role="status"><Ico name="eye" size={20}/><span className="t">Viendo como {viewAsLabel(va.target,va.shortcuts)}</span><button type="button" onClick={exitVa}>Salir</button></div><div className="sfr-stage">{screen}</div></>:screen}{toast&&<div key={toast.k} className="sfr-toast" role="status">{toast.t}</div>}</div></div>;
  }
  function openModule(route){ensureRoot();if(host.set)host.set(s=>[...s,route]);else host.pending=route;}

  // ───────────── Inicio: acordeón por tipo de persona (01 · 08 · 32 y estados) ─────────────
  // Cerrado al entrar. Al abrir, cada pestaña muestra hasta 3 tarjetas y «Ver las N» lleva a la lista completa,
  // para que el scroll de Inicio no se alargue. Las pestañas dependen de los permisos que devuelve la base.
  const HOME_MAX=3;
  const MINE_TABS=[{id:'rev',label:['En','revisión'],states:['draft','review','info']},{id:'comp',label:['Por','comprobar'],states:['approved','to_prove','receipt_review']},{id:'cer',label:['Cerradas'],states:['closed','rejected']}];
  function homeRole(p){if(!(p.has('authorize')||p.has('view_all')||p.has('review')))return 'requester';return p.has('authorize')||!p.has('review')?'boss':'finance';}
  function homeTabs(role,c,p){
    if(role==='boss')return [{id:'pend',label:['Requisiciones','Pendientes'],wide:true,count:c.pending||0,scope:'pending',asc:true,all:p.has('authorize')?{name:'authorize'}:{name:'list',scope:'pending'}},
      {id:'aut',label:['Requisiciones','Autorizadas'],wide:true,count:c.approved||0,scope:'approved',all:{name:'list',scope:'approved'}}];
    if(role==='finance')return [{id:'rev',label:['Por','revisar'],count:c.to_review!=null?c.to_review:(c.pending||0),scope:'pending',asc:true,unreviewed:true,all:{name:'to_review'}},
      {id:'comp',label:['Por','comprobar'],count:c.proofs||0,scope:'proofs',all:{name:'proofs'}},
      {id:'cla',label:['Por','clasificar'],count:c.to_classify||0,scope:'classify',all:{name:'classify'}},
      {id:'ree',label:['Reem-','bolsos'],count:c.refunds||0,scope:'refunds',all:{name:'refunds'}}];
    return MINE_TABS.map(t=>({...t,all:{name:'mine'}}));
  }
  const plural=(n,one,many)=>n+' '+(n===1?one:many);
  function homeSummary(role,tabs,c,p){
    const n=id=>(tabs.find(t=>t.id===id)||{}).count||0;
    if(role==='boss')return c.pending>0?(p.has('authorize')?plural(c.pending,'pendiente','pendientes')+' por autorizar':plural(c.pending,'pendiente','pendientes')):'Nada por autorizar';
    const parts=role==='finance'?[[n('rev'),'por revisar'],[n('comp'),'por comprobar'],[n('cla'),'por clasificar'],[n('ree'),'por reembolsar']]:[[n('comp'),'por comprobar'],[n('rev'),'en revisión']];
    const live=parts.filter(x=>x[0]>0).slice(0,2).map(x=>x[0]+' '+x[1]);
    return live.length?live.join(' · '):role==='finance'?'Sin pendientes':'Pide aquí lo que necesitas comprar o pagar';
  }
  // Valor final (decisión del 2026-12-29): lo que de verdad usó el proyecto. Aparece desde la primera devolución.
  function FinalValue({v}){return v==null?null:<div className="sfr-hero-v"><b>Valor final</b><span>{money(v)}</span></div>;}
  function FinalLine({v}){return v==null?null:<span className="sfr-fv">Valor final {money(v)}</span>;}
  function Tag({tone='gray',icon,children}){const t=TONE[tone]||TONE.gray;return <span className="sfr-tag" style={{background:t[0],color:t[1]}}>{icon&&<Ico name={icon} size={14}/>}{children}</span>;}
  function HomeCard({r,kind,go}){
    const st=STATE[r.state]||STATE.review,n=r.counts||{},who=(r.requester&&r.requester.name)||'',sec=(r.secretariat&&r.secretariat.name)||'';
    const conc=plural(n.all||0,'concepto','conceptos');
    const total=['approved','to_prove','receipt_review','closed'].includes(r.state)?r.approved_total:r.total;
    const tags=[];let meta,meta2,row,sub,subTone;
    const quote=n.missing_quote>0&&<Tag key="q" tone="warn" icon="info">{n.missing_quote===1?'Falta 1 cotización':'Faltan '+n.missing_quote+' cotizaciones'}</Tag>;
    const late=d=>daysAgo(d)>=3?'#8F4300':null;
    if(kind==='requester'){meta=(r.folio||'Aún sin folio')+' · '+conc;tags.push(<Badge key="s" state={r.state}/>);row=st.next.charAt(0).toUpperCase()+st.next.slice(1);sub=r.submitted_at?whenText('Enviada',r.submitted_at):'Aún sin enviar';}
    else if(kind==='pending'){meta=who+' · '+conc;if(quote)tags.push(quote);if(r.info_open)tags.push(<Tag key="i" tone="wine" icon="message">Esperando respuesta</Tag>);row='Revisar requisición';sub=waitText(r.submitted_at);subTone=late(r.submitted_at);}
    else if(kind==='approved'){meta=who+(sec?' · '+sec:'');meta2=(r.folio||'')+(r.decided_at?' · '+whenText('Autorizada',r.decided_at):'');row='Ahora: '+st.label.toLowerCase();}
    else if(kind==='proofs'){meta=who+' · '+conc;if(n.returned>0)tags.push(<Tag key="d" tone="red" icon="info">{n.returned===1?'1 comprobante devuelto':n.returned+' comprobantes devueltos'}</Tag>);row='Comprobantes';sub=(n.proved||0)+' de '+(n.approved||0)+' subidos';}
    else{meta=who+(sec?' · '+sec:'');row='Clasificar conceptos';sub=(n.classified||0)+' de '+plural(n.approved||0,'gasto clasificado','gastos clasificados');}
    return <button className="sfr-hc" onClick={()=>go(r.status==='draft'?{name:'wizard',id:r.id}:{name:'detail',id:r.id})}>
      <span className="sfr-hc-h"><span className="sfr-row"><span className="t">{r.name||'Sin nombre'}</span><span className="m">{money(total)}</span></span>
        <span className="sfr-hc-meta">{meta}</span>{meta2&&<span className="sfr-hc-meta">{meta2}</span>}<FinalLine v={r.final_value}/>{tags.length>0&&<span className="sfr-hc-tags">{tags}</span>}</span>
      <span className="sfr-hc-r"><span style={{flex:1,minWidth:0}}><b>{row}</b>{sub&&<span className="x" style={subTone?{color:subTone}:null}>{sub}</span>}</span><Ico name="chevR" size={17}/></span></button>;
  }
  // Reembolso en Inicio (32 · 61): lo que espera Finanzas o el comprobante correcto.
  function RefundHomeCard({x,go}){const r=x.requisition;const ready=Number(x.pending)>0;const rc=x.receipt||{};
    return <button className="sfr-hc" onClick={()=>go({name:'refunds'})}>
      <span className="sfr-hc-h"><span className="sfr-row"><span className="t">{x.concept.description}</span><span className="m">{money(ready?x.pending:rc.total)}</span></span>
        <span className="sfr-hc-meta">{r.requester&&r.requester.name} · {r.name}</span>
        {!ready&&<span className="sfr-hc-tags"><Tag tone="warn" icon="clock">{x.waiting==='returned'?'Espera el comprobante correcto':'Comprobante en revisión'}</Tag></span>}</span>
      <span className="sfr-hc-r"><span style={{flex:1,minWidth:0}}><b>{ready?'Registrar reembolso':x.waiting==='returned'?'Lo devolviste':'Revisa el comprobante'}</b></span><Ico name="chevR" size={17}/></span></button>;
  }
  // Brillo del icono de la tarjeta de Inicio (orden del propietario, 2026-12-29): el mismo dibujo del icono se usa como
  // máscara sobre un degradado que se mueve, así sólo brillan sus líneas; la caja blanca no cambia. Si el navegador no
  // sabe usar máscaras, queda el icono de siempre.
  function ShimmerIco({name,size}){
    const ref=useRef(null),[url,setUrl]=useState(null);
    React.useLayoutEffect(()=>{const s=ref.current&&ref.current.querySelector('svg');const C=window.CSS;
      if(!s||!C||!C.supports||!(C.supports('mask-image','url(x)')||C.supports('-webkit-mask-image','url(x)')))return;
      const c=s.cloneNode(true);c.removeAttribute('style');c.removeAttribute('aria-hidden');c.setAttribute('stroke','#000');
      setUrl('url("data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(c))+'")');},[]);
    const M=window.MOTION,still=!!(M&&M.reduced&&M.reduced());
    if(url)return <span className={'sfr-shim'+(still?' still':'')} aria-hidden="true" style={{width:size,height:size,'--icono':url}}><i/></span>;
    return <span ref={ref} aria-hidden="true" style={{display:'grid'}}><Ico name={name} size={size}/></span>;
  }
  // «Ver Requisiciones como» (orden del propietario, 2026-12-29): sólo la cuenta del propietario lo recibe del servidor,
  // que además vuelve a validar cada paso. Los accesos directos llevan el nombre de cada persona; «Usuario normal»
  // despliega la lista de las personas dadas de alta. Tocar el botón marcado regresa a la vista propia.
  const capWord=s=>s?s.charAt(0).toUpperCase()+s.slice(1).toLowerCase():'';
  function firstName(n,all){const w=String(n||'').trim().split(/\s+/).filter(Boolean);const one=capWord(w[0]||'');
    const same=(all||[]).filter(x=>capWord(String(x||'').trim().split(/\s+/)[0]||'')===one).length>1;return same?w.slice(0,2).map(capWord).join(' '):one;}
  function viewAsLabel(t,sc){if(!t)return '';const s=(sc||[]).find(x=>x.id===t.id);return s?firstName(s.name,(sc||[]).map(x=>x.name)):t.name;}
  function ViewAsBlock({va,onHome}){
    const [list,setList]=useState(null),[pick,setPick]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState(null);
    const t=va.target,sc=va.shortcuts||[],names=sc.map(s=>s.name),cur=t&&sc.find(s=>s.id===t.id),user=!!t&&!cur;
    const run=async(action,data)=>{setBusy(true);setErr(null);try{const h=await R().command(action,data||{});setPick(false);onHome(h);}catch(e){setErr(e);}finally{setBusy(false);}};
    const tapUser=async()=>{if(user){run('VIEW_AS_END');return;}if(pick){setPick(false);return;}setPick(true);setErr(null);
      if(!list){try{setList(await R().command('VIEW_AS_PEOPLE'));}catch(e){setErr(e);}}};
    return <div className="sfr-va-box" aria-busy={busy||undefined}>
      <div className="sfr-va-h"><Ico name="eye" size={20}/>Ver Requisiciones como</div>
      <div className="sfr-va-opts">
        <button type="button" aria-pressed={user} aria-expanded={user?undefined:pick} disabled={busy} onClick={tapUser}><span>Usuario normal</span>{user&&<small>{t.name}</small>}</button>
        {sc.map(s=>{const on=!!cur&&cur.id===s.id;return <button key={s.id} type="button" aria-pressed={on} disabled={busy} onClick={()=>run(on?'VIEW_AS_END':'VIEW_AS_START',on?{}:{member_id:s.id})}>{firstName(s.name,names)}</button>;})}
      </div>
      {pick&&<div className="sfr-va-list" role="group" aria-label="Elige a la persona">{!list?(err?null:<Loading/>):list.length===0?<p className="sfr-mut2" style={{padding:'10px 0'}}>No hay más personas dadas de alta.</p>
        :list.map(p=><button key={p.id} type="button" className="sfr-rowlink" disabled={busy} onClick={()=>run('VIEW_AS_START',{member_id:p.id})}><span style={{flex:1,minWidth:0}}><b>{p.full_name||p.name}</b>{p.secretariat&&<small>{p.secretariat}</small>}</span><Ico name="chevR" size={17}/></button>)}</div>}
      <ErrorNote error={err}/>
      <p className="sfr-va-note">Modo de prueba. Solo tú ves estas opciones.</p>
    </div>;
  }
  // placement 'lip' (orden del propietario, 2026-12-29): la tarjeta va en el lugar de la franja curva del encabezado
  // de Inicio, montada a media altura sobre su borde rojo, y se queda fija con él; al abrirla, su contenido flota encima de los anuncios, justo debajo de la barra, y se cierra
  // con la flecha, tocando fuera o con Esc. Sin tarjeta que mostrar, la franja queda como siempre (fallback).
  function SutifinanzasHome({app,placement,fallback}){
    const [h,setH]=useState(null);const [vis,setVis]=useState(null);host.app=app;
    const [open,setOpen]=useState(false),[tab,setTab]=useState(null),[lists,setLists]=useState({}),[mine,setMine]=useState(null);
    const panel=useRef(null);
    const lip=placement==='lip',bar=useRef(null),[pos,setPos]=useState(null);
    // Franja: se mide al abrir (y si cambia el tamaño de la ventana). Mientras está abierta, la capa transparente
    // recibe los toques de fuera, así que la página no se desplaza y la medida sigue siendo válida.
    React.useLayoutEffect(()=>{if(!lip)return;if(!open){setPos(null);return;}
      // Termina arriba de la barra de abajo; en un celular chico, si ahí no cabe, baja hasta el borde de la pantalla
      // (encima de esa barra) y lo que no quepa se desplaza dentro del menú.
      const place=()=>{const b=bar.current;if(!b)return;const r=b.getBoundingClientRect(),nav=document.querySelector('[data-app-bottom-nav]');
        const navTop=nav?nav.getBoundingClientRect().top:window.innerHeight,floor=navTop-r.bottom-20>=240?navTop-20:window.innerHeight-12;
        setPos({top:Math.round(r.bottom+8),left:Math.round(r.left),width:Math.round(r.width),max:Math.max(120,Math.round(floor-r.bottom-8))});};
      place();window.addEventListener('resize',place);
      const esc=e=>{if(e.key!=='Escape')return;setOpen(false);const x=bar.current&&bar.current.querySelector('button');if(x)x.focus();};
      document.addEventListener('keydown',esc);
      return()=>{window.removeEventListener('resize',place);document.removeEventListener('keydown',esc);};},[lip,open]);
    useEffect(()=>{if(lip&&open&&pos&&panel.current)panel.current.focus({preventScroll:true});},[lip,open,!!pos]);
    useEffect(()=>{ensureRoot();readHash();let live=true;
      R().command('HOME').then(x=>{if(live)setH(x);}).catch(()=>{});
      // «Mostrar en Inicio» (Admin › Permisos): si no se puede leer, la tarjeta se muestra como siempre.
      R().homeCard().then(x=>{if(live)setVis(x||{visible:true});}).catch(()=>{if(live)setVis({visible:true});});
      // Cuando algo cambia dentro del módulo, las pestañas se vuelven a leer.
      const on=e=>{setH(e.detail);setLists({});setMine(null);};window.addEventListener('sutifinanzas:home',on);return()=>{live=false;window.removeEventListener('sutifinanzas:home',on);};},[app&&app.user&&app.user.id]);
    const m=h&&h.member,p=new Set((m&&m.permissions)||[]),c=(h&&h.counts)||{};
    const role=homeRole(p);
    // Quien sólo pide: su propia lista da los números de las pestañas.
    useEffect(()=>{if(!m||role!=='requester'||mine)return;let live=true;R().command('LIST',{scope:'mine'}).then(x=>{if(live)setMine(x||[]);}).catch(e=>{if(live)setMine({error:e});});return()=>{live=false;};},[m&&m.id,role,mine]);
    const tabs=m?homeTabs(role,c,p).map(t=>role==='requester'?{...t,count:Array.isArray(mine)?mine.filter(r=>t.states.includes(r.state)).length:0}:t):[];
    const cur=tabs.find(t=>t.id===tab)||tabs.find(t=>t.count>0)||tabs[0];
    // Las demás personas: sólo se lee la pestaña abierta.
    useEffect(()=>{if(!open||!cur||role==='requester'||lists[cur.scope])return;let live=true;
      R().command('LIST',{scope:cur.scope}).then(x=>{if(live)setLists(s=>({...s,[cur.scope]:x||[]}));}).catch(e=>{if(live)setLists(s=>({...s,[cur.scope]:{error:e}}));});return()=>{live=false;};},[open,cur&&cur.scope,role,lists]);
    // Abrir: el contenido aparece con desvanecido (no se anima la altura). Con movimiento reducido, sin animar.
    useEffect(()=>{const M=window.MOTION;if(!open||!panel.current||!M||M.frozen())return;M.animate(panel.current,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:M.dur.normal,easing:M.ease.enter,fill:'none'});},[open,lip&&!!pos]);
    // Con «Ver como» la tarjeta siempre se muestra: es el único lugar para volver a la vista propia desde Inicio.
    const va=h&&h.view_as;
    if(!h||!m||(!va&&(!vis||vis.visible===false)))return fallback||null;
    if(!va&&role==='requester'&&!m.can_request)return fallback||null;
    const go=r=>openModule(r);const todo=(h.todo||[]).length;
    const M=window.MOTION,turn=M&&!M.reduced()&&!M.frozen()?'transform '+M.dur.normal+'ms '+M.ease.standard:'none';
    const raw=role==='requester'?mine:lists[cur.scope];const failed=raw&&raw.error;
    const items=Array.isArray(raw)?(role==='requester'?raw.filter(r=>cur.states.includes(r.state)):cur.asc?[...raw].sort((a,b)=>String(a.submitted_at||'').localeCompare(String(b.submitted_at||''))):raw).filter(r=>!(cur.unreviewed&&r.finance_reviewed)):null;
    const kind=role==='requester'?'requester':cur.scope==='classify'?'classify':cur.scope;
    const retry=()=>role==='requester'?setMine(null):setLists(s=>{const x={...s};delete x[cur.scope];return x;});
    const total=role==='boss'&&items&&items.length>0?items.reduce((a,r)=>a+Number(cur.id==='aut'?r.approved_total:r.total||0),0):null;
    const row=(label,onClick,key)=><button key={key} className="sfr-rowlink" onClick={onClick}><span style={{flex:1,minWidth:0}}>{label}</span><Ico name="chevR" size={17}/></button>;
    const extra=[];
    if(role==='finance'&&cur.id==='ree')extra.push(row('Devoluciones pendientes'+(c.returns>0?' ('+c.returns+')':''),()=>go({name:'returns'}),'rt'));
    if(role==='finance'&&cur.id==='comp'&&p.has('receipts'))extra.push(row('Comprobantes por revisar'+(c.receipts>0?' ('+c.receipts+')':''),()=>go({name:'receipts'}),'rc'));
    const foot=[];
    if(role==='finance')foot.push(row('Ver requisiciones autorizadas',()=>go({name:'list',scope:'approved'}),'ap'));
    if(role!=='requester'&&c.rejected>0)foot.push(row(c.rejected===1?'1 requisición rechazada':c.rejected+' requisiciones rechazadas',()=>go({name:'list',scope:'rejected'}),'rj'));
    if(role!=='requester'&&(m.can_request||todo>0))foot.push(row('Mis requisiciones',()=>go({name:'mine'}),'mi'));
    const head=<h2 style={{margin:0,fontSize:'inherit'}}><button type="button" className="sfr-acc-h" aria-expanded={open} aria-controls={!lip||open?'sfr-home-panel':undefined} onClick={()=>setOpen(o=>!o)}>
        <span className="sfr-acc-ic" aria-hidden="true"><ShimmerIco name="receipt" size={25}/></span>
        <span style={{flex:1,minWidth:0}}><span className="sfr-acc-t">Requisiciones</span><span className="sfr-acc-s">{homeSummary(role,tabs,c,p)}</span></span>
        <span aria-hidden="true" style={{display:'grid',color:'#4F586C',transform:open?'rotate(180deg)':'none',transition:turn}}><Ico name="chevD" size={20}/></span></button></h2>;
    const content=<>
        {m.can_request&&<button className="sfr-new" onClick={()=>go({name:'wizard',step:1})}><Ico name="plus" size={20}/>Nueva requisición</button>}
        <div className={"sfr-seg"+(tabs.length>3?" four":"")} role="group" aria-label="Requisiciones" style={{gridTemplateColumns:'repeat('+tabs.length+',minmax(0,1fr))'}}>
          {tabs.map(t=><button key={t.id} type="button" className={t.wide?'wide':''} aria-pressed={t.id===cur.id} onClick={()=>setTab(t.id)}><b>{t.count}</b><span>{t.label.map((x,i)=><React.Fragment key={i}>{i>0&&<br/>}{x}</React.Fragment>)}</span></button>)}</div>
        {total!=null&&<div className="sfr-hc-total"><span className="sfr-row"><span className="t">{cur.id==='aut'?'Total autorizado':'Total por autorizar'}</span><span className="m">{money(total)}</span></span><span className="sfr-mut">{cur.asc?'Por orden de llegada':'La más reciente va primero'}</span></div>}
        {extra}
        {failed?<ErrorNote error={raw.error} retry={retry}/>:!items?<Loading/>:items.length===0?<p className="sfr-mut2" style={{textAlign:'center',padding:'10px 4px 4px'}}>{cur.unreviewed&&raw.length?'Ya revisaste todas. Esperan la autorización.':'Aquí no hay nada por ahora.'}</p>
          :<div className="sfr-list">{items.slice(0,HOME_MAX).map(r=>kind==='refunds'?<RefundHomeCard key={r.concept.id} x={r} go={go}/>:<HomeCard key={r.id} r={r} kind={kind} go={go}/>)}</div>}
        {items&&(items.length>0||(cur.unreviewed&&raw.length>0))&&<button className="sfr-more" onClick={()=>go(cur.all)}>{role==='requester'?'Ver mis requisiciones':items.length>HOME_MAX?'Ver las '+items.length:'Ver la lista completa'}</button>}
        {foot.length>0&&<div style={{marginTop:4}}>{foot}</div>}
        {todo>0&&<div style={{textAlign:'center'}}><button className="sfr-link" onClick={()=>go({name:'mine'})}>{todo===1?'1 cosa te falta por hacer':todo+' cosas te faltan por hacer'}<Ico name="chevR" size={16}/></button></div>}
        {!h.enabled&&<div className="sfr-mut" style={{marginTop:10}}>Módulo apagado: sólo quien administra lo ve y los folios son de prueba.</div>}
        {va&&<ViewAsBlock va={va} onHome={x=>{setTab(null);window.dispatchEvent(new CustomEvent('sutifinanzas:home',{detail:x}));}}/>}
      </>;
    // En lugar de la franja curva (imagen 9 del propietario): la barra va montada sobre el borde del encabezado, con
    // la mitad de arriba sobre el rojo y la de abajo sobre el fondo, a todo lo ancho y sin borde. El contenido abierto
    // va en una capa propia sobre la app (debajo de la del módulo), porque el encabezado recorta lo que sale de él.
    if(lip)return <section className="sfr" style={{position:'relative',display:'block',zIndex:2,margin:'16px -18px 0',padding:'0 18px 12px',background:'linear-gradient(to bottom,transparent calc((100% - 12px) / 2),var(--bg) calc((100% - 12px) / 2))'}} data-sutifinanzas-home="true" aria-label="Requisiciones"><style>{CSS}</style>
      <div className="sfr-acc" ref={bar}>{head}</div>
      {open&&pos&&ReactDOM.createPortal(<div className="sfr" data-sutifinanzas-home-panel="true" style={{position:'fixed',inset:0,zIndex:9000,background:'none',display:'block'}} onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
        <div id="sfr-home-panel" ref={panel} className="sfr-pop" tabIndex={-1} role="region" aria-label="Requisiciones" style={{top:pos.top,left:pos.left,width:pos.width,maxHeight:pos.max}}>{content}</div></div>,document.body)}
    </section>;
    return <section className="sfr" style={{position:'static',display:'block',background:'none',zIndex:'auto',padding:'0 20px',marginBottom:18}} data-sutifinanzas-home="true" aria-label="Requisiciones"><style>{CSS}</style>
      <div className="sfr-acc">{head}<div id="sfr-home-panel" ref={panel} className="sfr-acc-p" hidden={!open}>{content}</div></div></section>;
  }

  // ───────────── Detalle (requiere información · comprobantes · seguimiento · autorizar) ─────────────
  function useDetail(id){const d=useLoad(()=>R().command('GET',{id}),[id]);return d;}
  function Detail({nav,route}){
    const d=useDetail(route.id);const r=d.data;const [sheet,setSheet]=useState(null);
    useEffect(()=>{if(r&&route.concept){const el=document.getElementById('sfr-c-'+route.concept);if(el){el.scrollIntoView({block:'center'});el.classList.add('sfr-hl');setTimeout(()=>el.classList.remove('sfr-hl'),2400);}}},[r&&r.id]);
    if(!r)return <><Head title="Detalle" onBack={nav.back}/><main className="sfr-main">{d.error?<ErrorNote error={d.error} retry={d.reload}/>:<Loading/>}</main></>;
    const mode=route.mode||(r.mine?'own':r.can.decide?'decide':r.can.finance_review?'prereview':(r.can.classify||r.can.notice||r.can.review_receipts)?'follow':'view');
    const act=async(action,data,ok)=>{const x=await R().command(action,data);if(x&&x.id===r.id&&x.concepts&&x.messages)d.set(x);else await d.reload();nav.refreshHome();if(ok)nav.toast(ok);return x;};
    const ctx={nav,r,d,act,setSheet,mode};
    const body=mode==='decide'?<Decide {...ctx} route={route}/>:mode==='prereview'?<Prereview {...ctx}/>:mode==='follow'?<Follow {...ctx}/>:mode==='view'&&!r.mine?<View {...ctx}/>:<Own {...ctx}/>;
    return <>{body}{sheet}</>;
  }
  function Summary({r,children}){const appr=r.counts.approved>0;
    return <section className="sfr-card"><Person p={r.requester} sub={r.requester_secretariat}/>{r.secretariat&&r.secretariat.name!==r.requester_secretariat&&<div className="sfr-mut" style={{marginTop:6}}>Para: {r.secretariat.name}</div>}
      <div style={{fontSize:20,fontWeight:900,marginTop:12}}>{r.name}</div><div className="sfr-mut">{r.folio}{r.submitted_at&&' · '+(daysAgo(r.submitted_at)<=0?'llegó hoy':'enviada el '+shortDate(r.submitted_at))}{r.is_test&&' · prueba'}</div>
      <div className="sfr-sum tot" style={{borderTop:'none',paddingTop:6}}><span>Total con IVA</span><span>{money(r.total)}</span></div>{appr&&r.approved_total!==r.total&&<div className="sfr-mut">Aprobado: {money(r.approved_total)}</div>}
      <div className="sfr-kv" style={{marginTop:10}}><div><b>Para qué es</b><span>{r.justification}</span></div><div><b>Para el día</b><span>{fullDate(r.needed_on)}</span></div>{r.beneficiaries!=null&&<div><b>Personas beneficiadas</b><span>{r.beneficiaries}</span></div>}<div><b>Partida</b><span>{r.budget_item&&r.budget_item.name}</span></div><div><b>Localidad</b><span>{r.locality}</span></div></div>{children}</section>;}
  const CSTATUS={pending:['Espera decisión','#FDF4E3','#7D5108'],approved:['Autorizado','#E6F5EE','#12704B'],rejected:['No autorizado','#FDEAEA','#B3261E'],removed:['Quitado','#EEF1F6','#5A6378']};
  function CStatus({c}){const s=CSTATUS[c.status];return <span className="sfr-badge" style={{background:s[1],color:s[2]}}>{s[0]}{c.added_after_approval&&' · gasto agregado'}</span>;}
  function QuoteButtons({c}){return c.quotes.length?c.quotes.map(f=><FileChip key={f.id} file={f} note={DOC_READY[f.doc_type]||null}/>):c.no_quote?null:<div className="sfr-mut">Sin cotización</div>;}
  // Tarjeta de concepto: encabezado gris con lo pedido y su estado; abajo, lo que toca hacer con él.
  function ConceptCard({c,children}){return <div id={'sfr-c-'+c.id} className="sfr-cc"><div className="sfr-cc-h"><div className="sfr-row"><span className="t">{c.description}</span><span className="m">{money(c.total)}</span></div>{c.provider&&<div className="sfr-mut2">{c.provider}</div>}<div className="sfr-mut">{line(c)}</div><div className="sfr-cc-tags"><CStatus c={c}/>{c.no_quote&&!c.quotes.length&&<Tag tone="warn" icon="info">Sin cotización</Tag>}</div></div>
    <div className="sfr-cc-b">{c.decision_note&&c.status!=='pending'&&<div className="sfr-quote">«{c.decision_note}»</div>}{c.removed_reason&&c.status==='removed'&&<div className="sfr-mut">Motivo: {c.removed_reason}</div>}{c.added_reason&&<div className="sfr-mut">Por qué no estaba: {c.added_reason}</div>}
    {c.comments.filter(x=>x.body!==c.decision_note).map(x=><div key={x.id} className="sfr-note info" style={{padding:'10px 12px'}}><b>{x.author&&x.author.name}:</b> {x.body}</div>)}{children}</div></div>;}
  function Timeline({r}){const s=r.state;const approvedBy=(r.concepts.find(c=>c.decided_by&&c.status==='approved')||{}).decided_by;const boss=(r.authorizers||[])[0];
    const steps=[['Enviada',r.submitted_at&&shortDate(r.submitted_at),true],s==='info'?[(r.last_question&&r.last_question.author?r.last_question.author.name:'El autorizador')+(r.last_question&&r.last_question.correction?' te pide corregirla':' te preguntó algo'),'Ahora','now']:s==='review'?[(boss?first(boss.name):'El autorizador')+' la revisa','Ahora','now']:s==='rejected'?['No se aprobó',r.decided_at&&shortDate(r.decided_at),true]:['Autorizada'+(approvedBy?' por '+approvedBy.name:''),r.decided_at&&shortDate(r.decided_at),true],
      ['Sube tus comprobantes',s==='approved'||s==='to_prove'?'Ahora':'',s==='approved'||s==='to_prove'?'now':['receipt_review','closed'].includes(s)],['Finanzas los revisa',s==='receipt_review'?'Ahora':'',s==='receipt_review'?'now':s==='closed'],['Cerrada','',s==='closed']];
    if(s==='rejected')steps.splice(2);
    return <section><h2>En qué va</h2><div className="sfr-card"><Steps items={steps.map(([t,w,st])=>({t,w,st}))}/></div></section>;}
  function ChatPreview({r,nav}){const last=r.messages[r.messages.length-1];
    return <section><h2>Conversación</h2><div className="sfr-card" style={{display:'flex',flexDirection:'column',gap:10}}>{last?<><Person p={last.author} sub={shortDate(last.created_at)+', '+timeText(last.created_at)}/><p style={{fontSize:16,fontWeight:600}}>{last.body}</p></>:<p className="sfr-mut2">Aún no hay mensajes.</p>}<Btn kind="sec" icon="message" onClick={()=>nav.go({name:'chat',id:r.id})}>Abrir conversación</Btn></div></section>;}
  function ChangeBanner({c,r,act,setSheet,nav}){const x=c.change;if(!x||x.status!=='pending')return null;
    const can=x.kind==='change'?r.can.decide_change:r.can.decide_remove;if(!can&&r.mine)return null;
    const what=x.kind==='change'?'cambiar':'quitar';
    return <div className="sfr-note warn"><div><b>{x.requested_by&&x.requested_by.name}</b> pide {what} este concepto autorizado.</div><div className="sfr-quote">«{x.reason}»</div>
      {x.kind==='change'&&<div className="sfr-mut2">Ahora: {Number(x.before.quantity)} × {money(x.before.unit_price)}{vatText(x.before.vat_rate)} = {money(x.before.total)} · Pide: {Number(x.new_quantity)} × {money(x.new_unit_price)}{vatText(x.new_vat_rate)} = {money(round2(round2(x.new_quantity*x.new_unit_price)*(1+Number(x.new_vat_rate))))}</div>}
      {x.files.map(f=><FileChip key={f.id} file={f}/>)}
      {can?<div className="sfr-btns" style={{marginTop:8}}><Btn kind="ok" onClick={()=>setSheet(<ApproveSheet nav={nav} title={'¿Aprobar el cambio?'} sub={c.description} total={null} who={x.requested_by&&x.requested_by.name} note={false} onClose={()=>setSheet(null)} onSign={p=>act('DECIDE_CHANGE',{change_id:x.id,decision:'approve',...p},'Listo: se aplicó el cambio.')}/>)}>{x.kind==='change'?'Aprobar cambio':'Aprobar quitar'}</Btn><Btn kind="dan" onClick={()=>setSheet(<ReasonSheet title="¿No aprobar el cambio?" ask="¿Por qué no lo apruebas?" examples={['El precio autorizado se mantiene','Hace falta una cotización nueva']} who={x.requested_by&&x.requested_by.name} cta="No aprobar" onClose={()=>setSheet(null)} onSend={t=>act('DECIDE_CHANGE',{change_id:x.id,decision:'reject',note:t},'Se avisó que no se aprobó.')}/>)}>No aprobar</Btn></div>
      :<div className="sfr-mut2" style={{marginTop:6}}>Espera la decisión de quien autoriza cambios.</div>}</div>;}
  // ── hojas compartidas ──
  function ApproveSheet({nav,title,sub,total,who,note=true,onSign,onClose,onReject,extra}){
    const m=nav.home&&nav.home.member;const sig=useSig(m);const [t,setT]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(null),[showNote,setShowNote]=useState(false);
    const go=async()=>{setBusy(true);setErr(null);try{await onSign({...sig.payload(),...(t.trim()?{note:t.trim()}:{})});onClose();}catch(e){setErr(e);}finally{setBusy(false);}};
    return <Sheet title={title} onClose={onClose}>{sub&&<div className="sfr-mut2">{sub}</div>}{extra}{total!=null&&<div className="sfr-sum tot" style={{borderTop:'none'}}><span>Total que apruebas</span><span>{money(total)}</span></div>}
      <SignatureChoice member={m} {...sig}/>
      {note&&(showNote?<Field label={'Comentario para '+(who||'quien pidió')} id="sf-an"><textarea id="sf-an" className="sfr-input" maxLength={1000} value={t} onChange={e=>setT(e.target.value)}/></Field>:<button className="sfr-link" onClick={()=>setShowNote(true)}><Ico name="message" size={16}/>Agregar un comentario (opcional)</button>)}
      {who&&<p className="sfr-mut">{who} recibe un aviso.</p>}<ErrorNote error={err}/>
      <div className="sfr-btns"><Btn kind="gray" onClick={onClose}>Cancelar</Btn><Btn icon="sign" busy={busy} disabled={!sig.ready} onClick={go}>Aprobar y firmar</Btn></div>{onReject&&<button className="sfr-link" style={{alignSelf:'center',color:'#B3261E'}} onClick={onReject}>No aprobar este concepto</button>}</Sheet>;}
  function ReasonSheet({title,sub,ask,examples,who,info,cta,danger,onSend,onClose,optional}){
    const [t,setT]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(null),[miss,setMiss]=useState(false);
    const go=async()=>{if(!t.trim()&&!optional){setMiss(true);return;}setBusy(true);setErr(null);try{await onSend(t.trim());onClose();}catch(e){setErr(e);}finally{setBusy(false);}};
    return <Sheet title={title} onClose={onClose}>{sub&&<div className="sfr-mut2">{sub}</div>}<Field label={ask} hint="Toca un ejemplo o escribe el tuyo." error={miss?'Escribe el motivo.':null}>{examples&&<Suggest items={examples} onPick={x=>{setT(x);setMiss(false);}}/>}<textarea className="sfr-input" aria-label={ask} maxLength={1000} value={t} onChange={e=>{setT(e.target.value);setMiss(false);}}/></Field>
      {(info||who)&&<p className="sfr-mut">{info||(who+' lo leerá.')}</p>}<ErrorNote error={err}/><div className="sfr-btns"><Btn kind="gray" onClick={onClose}>Cancelar</Btn><Btn kind={danger?'dan':'pri'} busy={busy} onClick={go}>{cta}</Btn></div></Sheet>;}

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
      {attach&&<Sheet title="Adjuntar" onClose={()=>setAttach(false)}>{r.mine&&r.can.prove?<><div style={{fontWeight:800,fontSize:17}}>¿Es una factura o un ticket?</div><p className="sfr-mut2">Súbelo en su concepto para que cuente como comprobante. Aquí solo se ve en la conversación.</p><Btn onClick={()=>{setAttach(false);nav.replace({name:'detail',id:r.id});}}>Ir a mis comprobantes</Btn></>:null}<div style={{fontWeight:800}}>{r.mine&&r.can.prove?'Solo para la conversación':'Archivo para la conversación'}</div><Uploader requisitionId={r.id} kind="attachment" files={[]} setFiles={fn=>{setFiles(x=>fn(x));setAttach(false);}} label=" " multiple/><Btn kind="gray" onClick={()=>setAttach(false)}>Cancelar</Btn></Sheet>}</>;
  }
  // ── Historial de cambios ──
  const EVENT={DRAFT_CREATED:'Creó el borrador',SUBMITTED:'Envió la requisición',CORRECTED:'Corrigió la requisición',CONCEPT_ADDED:'Agregó un concepto',CONCEPT_CORRECTED:'Corrigió un concepto',CONCEPT_REMOVED:'Quitó un concepto',
    CONCEPT_APPROVED:'Autorizó',CONCEPT_REJECTED:'No autorizó',OVER_PLANNED_APPROVED:'Autorizó aunque pasa de lo programado',CONCEPT_COMMENTED:'Comentó',INFO_REQUESTED:'Pidió información',MESSAGE_SENT:'Escribió en la conversación',REQUIREMENT_RESOLVED:'Marcó un aviso como atendido',
    OBSERVATION_SENT:'Envió una observación',REQUIREMENT_SENT:'Envió un requerimiento',CLASSIFIED:'Clasificó',RECLASSIFIED:'Cambió la clasificación',FOLLOWUP_FINISHED:'Terminó el seguimiento',REMINDER_SENT:'Envió un recordatorio',
    RECEIPT_UPLOADED:'Subió un comprobante',RECEIPT_CORRECTED:'Corrigió un comprobante',RECEIPT_REMOVED:'Quitó un comprobante',RECEIPT_ACCEPTED:'Aceptó el comprobante',RECEIPT_RETURNED:'Devolvió el comprobante',
    EXPENSE_ADDED:'Agregó un gasto que no estaba',CHANGE_REQUESTED:'Pidió cambiar algo autorizado',REMOVAL_REQUESTED:'Pidió quitar algo autorizado',CHANGE_APPROVED:'Aprobó el cambio',REMOVAL_APPROVED:'Aprobó quitarlo',
    CHANGE_REJECTED:'No aprobó el cambio',REMOVAL_REJECTED:'No aprobó quitarlo',DELETED:'Borró la requisición',RESTORED:'Recuperó la requisición',DUPLICATED:'Creó esta copia',MIGRATED:'Se trajo de Glide',PLANNED_CHANGED:'Cambió lo programado',
    FINANCE_REVIEWED:'La marcó como revisada',FINANCE_REVIEW_CLEARED:'La corrigió: vuelve a «Por revisar» de Finanzas',CORRECTION_REQUESTED:'Pidió corregirla',DEADLINE_SET:'Puso la fecha límite para comprobar',DEADLINE_CHANGED:'Cambió la fecha límite para comprobar',
    REFUND_REGISTERED:'Registró el reembolso',RETURN_REGISTERED:'Registró una devolución',RETURN_WAIVED:'Marcó una devolución «No aplica»',FOLLOWUP_REOPENED:'Volvió a abrir el seguimiento'};
  // Corregir y borrar dicen si era el reembolso, una devolución o un «No aplica».
  const evLabel=e=>{const k=(e.before&&e.before.kind)||(e.after&&e.after.kind);
    if(e.action==='SETTLEMENT_UPDATED')return k==='refund'?'Corrigió el reembolso':'Corrigió una devolución';
    if(e.action==='SETTLEMENT_REMOVED')return e.before&&e.before.waived?'Quitó «No aplica» de una devolución':k==='refund'?'Borró el reembolso':'Borró una devolución';
    return EVENT[e.action]||e.action;};
  const settleLine=x=>x.waived?money(x.amount):money(x.amount)+' · '+(SETTLE_METHOD[x.method]||'')+' · '+fullDate(x.paid_on)+' · '+x.recipient;
  const SETTLE_METHOD={transferencia:'Transferencia',efectivo:'Efectivo',cheque:'Cheque'};
  function History({nav,route}){const h=useLoad(()=>R().command('HISTORY',{id:route.id}),[route.id]);
    return <><Head title="Historial de cambios" onBack={nav.back}/><main className="sfr-main"><ErrorNote error={h.error} retry={h.reload}/>{!h.data?<Loading/>:<div className="sfr-card" style={{padding:'4px 16px'}}>{h.data.map(e=><div key={e.id} style={{padding:'12px 0',borderBottom:'1px solid #E6EAF1'}}><div style={{fontWeight:800}}>{(e.actor&&e.actor.name)||'Sistema'} · {evLabel(e)}{e.concept?' «'+e.concept+'»':''}{e.after&&e.after.self?' (se autoaprobó)':''}</div>{e.via&&<div className="sfr-mut">{e.via.test?'Lo hizo '+(e.via.name||'el administrador')+' en modo de prueba':'Lo hizo '+(e.via.name||'el administrador')+' en nombre de '+((e.actor&&e.actor.name)||'esta persona')}</div>}{e.note&&<div className="sfr-mut2">«{e.note}»</div>}{e.action==='DUPLICATED'&&<div className="sfr-mut">Copia de {(e.before&&e.before.from)||'una requisición'}</div>}{e.action==='PLANNED_CHANGED'&&e.after&&<div className="sfr-mut">{e.before&&e.before.planned_total!=null?'De '+money(e.before.planned_total)+' a '+money(e.after.planned_total):'Ahora: '+money(e.after.planned_total)}</div>}{e.action==='OVER_PLANNED_APPROVED'&&e.after&&<div className="sfr-mut">Lo programado: {money(e.before&&e.before.planned_total)} · Pasa por {money(e.after.over)}</div>}{(e.action==='REFUND_REGISTERED'||e.action==='RETURN_REGISTERED'||e.action==='SETTLEMENT_UPDATED'||e.action==='RETURN_WAIVED')&&e.after&&<div className="sfr-mut">{settleLine(e.action==='RETURN_WAIVED'?{...e.after,waived:true}:e.after)}</div>}{e.action==='SETTLEMENT_REMOVED'&&e.before&&<div className="sfr-mut">{settleLine(e.before)}</div>}{(e.action==='DEADLINE_SET'||e.action==='DEADLINE_CHANGED')&&e.after&&<div className="sfr-mut">{e.before&&e.before.due_on?'Del '+fullDate(e.before.due_on)+' al '+fullDate(e.after.due_on):'Hasta el '+fullDate(e.after.due_on)}</div>}<div className="sfr-mut">{fullDate(e.created_at)}, {timeText(e.created_at)}</div></div>)}</div>}</main></>;}

  Object.assign(SFR,{SETTLE_METHOD,RefundHomeCard,FinalValue,FinalLine,R,Ico,TZ,STATE,TONE,VAT,PAY,money,first,num,round2,qtyText,pctText,vatText,vatMode,vatOf,DOCS,DOC_READY,fileKind,line,dayKey,dateText,fullDate,shortDate,timeText,daysAgo,waitText,whenText,today,dueOf,DueTag,CSS,Badge,Head,Btn,Field,Select,MoneyInput,VatPicker,Steps,Confetti,Options,Person,Sheet,Loading,Empty,ErrorNote,Missing,Suggest,SignatureChoice,useSig,useLoad,Viewer,FileChip,useUpload,UpButtons,Uploading,UpError,Uploader,Tag,plural,host,readHash,rootEl,ensureRoot,Host,openModule,SutifinanzasHome,useDetail,Detail,Summary,CSTATUS,CStatus,QuoteButtons,ConceptCard,Timeline,ChatPreview,ChangeBanner,ApproveSheet,ReasonSheet,Chat,EVENT,History});
  Object.assign(SFR.screens,{detail:Detail,chat:Chat,history:History});
  window.SutifinanzasHome=SutifinanzasHome;
})();
