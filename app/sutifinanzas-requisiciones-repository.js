// H-SUTIFINANZAS-REQUISICIONES-001 · cliente del módulo de requisiciones.
// Todo pasa por la base de datos (sutifinanzas_command / sutifinanzas_admin_command): el navegador no
// decide permisos. Los archivos se suben con un enlace firmado de un solo uso que entrega el servidor.
(function(){
  'use strict';
  const db=()=>window.SutiSupabase.getClient();
  const BUCKET='sutifinanzas-requisiciones';
  const MAX=20971520;
  const TYPES={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif',xml:'application/xml'};
  const ALLOWED=new Set(Object.values(TYPES).concat(['text/xml']));
  const TEXT={
    SF_AUTH_REQUIRED:'Vuelve a iniciar sesión para continuar.',
    SF_ACCESS_DENIED:'No tienes acceso a las requisiciones. Pide que te den de alta en SUTIFINANZAS.',
    SF_VIEW_AS_DENIED:'Esta opción no está disponible para tu cuenta.',
    SF_REQUEST_DENIED:'Tu cuenta todavía no puede pedir gastos. Pide que te den de alta con tu secretaría.',
    SF_SECRETARIAT_REQUIRED:'Te falta una secretaría. Pide que la asignen en SUTIFINANZAS · Usuarios.',
    SF_SECRETARIAT_INVALID:'Esa secretaría ya no está disponible.',
    SF_CAPTURE_OTHER_DENIED:'Solo puedes pedir gastos para tu secretaría.',
    SF_BUDGET_ITEM_INVALID:'Esa partida ya no está disponible. Elige otra.',
    SF_CLAVE_INVALID:'Escribe la clave con números (por ejemplo, 32).',
    SF_EDIT_DENIED:'Esta requisición ya no se puede cambiar.',
    SF_CONCEPT_LOCKED:'Ese concepto ya se decidió y no se puede cambiar aquí.',
    SF_TOO_MANY_CONCEPTS:'Una requisición puede tener hasta 40 conceptos.',
    SF_CONCEPTS_REQUIRED:'Agrega al menos una cosa que vas a comprar.',
    SF_SUBMIT_DENIED:'Esta requisición ya se envió.',
    SF_SIGNATURE_REQUIRED:'Falta tu firma.',
    SF_DELETE_DENIED_AUTHORIZED:'Ya tiene algo autorizado: no se puede borrar.',
    SF_DELETE_DENIED:'Esta requisición no se puede borrar.',
    SF_UNDELETE_DENIED:'Esta requisición no está borrada.',
    SF_DUPLICATE_DENIED:'No puedes duplicar esta requisición.',
    SF_AUTHORIZE_DENIED:'No tienes permiso para autorizar.',
    SF_DECISION_DENIED:'Esta requisición ya no espera una decisión.',
    SF_ALREADY_DECIDED:'Alguien ya decidió esto. Actualizamos la pantalla.',
    SF_VERSION_CONFLICT:'Alguien más cambió esto mientras lo veías. Actualizamos la pantalla.',
    SF_MESSAGE_DENIED:'No puedes escribir en esta conversación.',
    SF_REVIEW_DENIED:'No tienes permiso para dar seguimiento.',
    SF_CLASSIFY_DENIED:'Solo se clasifican conceptos autorizados.',
    SF_CLASSIFY_PENDING:'Clasifica todos los conceptos autorizados antes de terminar.',
    SF_REMINDER_TOO_SOON:'Ya se le recordó hace poco. Puedes volver a recordarle en 12 horas.',
    SF_RECEIPT_DENIED:'No puedes subir comprobantes en este concepto.',
    SF_RECEIPT_LOCKED:'Ese comprobante ya fue aceptado y no se puede cambiar.',
    SF_RECEIPTS_DENIED:'No tienes permiso para revisar comprobantes.',
    SF_ALREADY_REVIEWED:'Ese comprobante ya se revisó.',SF_RECEIPT_NOT_READY:'Ese gasto aún no está autorizado. Finanzas lo revisa cuando se autorice.',
    SF_ADD_EXPENSE_DENIED:'Solo puedes agregar gastos a una requisición con algo autorizado.',
    SF_CHANGE_DENIED:'No puedes pedir cambios en este concepto.',
    SF_CHANGE_PENDING:'Ya hay una solicitud de cambio esperando respuesta.',
    SF_CHANGE_DECISION_DENIED:'No tienes permiso para decidir este cambio.',
    SF_FILE_DENIED:'No puedes subir archivos aquí.',
    SF_FILE_INVALID:'Sube un PDF, una foto (JPG, PNG, WEBP o HEIC) o un XML de hasta 20 MB.',
    SF_FILE_NOT_UPLOADED:'El archivo no terminó de subir. Intenta de nuevo.',
    SF_FILE_REQUIRED:'Falta el archivo del comprobante.',
    SF_TOO_MANY_FILES:'Esta requisición ya tiene demasiados archivos.',
    SF_UPLOAD_FAILED:'No se pudo subir el archivo. Revisa tu internet e intenta de nuevo.',
    SF_NOT_FOUND:'No encontramos esa requisición o ya no tienes acceso.',
    SF_ADMIN_DENIED:'No tienes acceso a esta pantalla del Admin.',
    SF_MANAGE_DENIED:'Solo quien administra SUTIFINANZAS puede hacer cambios aquí.',
    SF_EMAIL_INVALID:'Escribe un correo válido.',
    SF_EMAIL_NOT_FOUND:'Ese correo no es de ningún afiliado con cuenta en SutiApp.',
    SF_EMAIL_AMBIGUOUS:'Ese correo está en más de una ficha. Corrígelo en Afiliados.',
    SF_AFFILIATE_NOT_ACTIVE:'Esa persona no es afiliada activa.',
    SF_LAST_MANAGER:'Debe quedar al menos una persona que administre SUTIFINANZAS.',
    SF_SELF_REMOVAL_DENIED:'No puedes quitarte a ti.',
    SF_TEMPLATE_PLACEHOLDER_INVALID:'Usa solo {folio}, {requisicion}, {concepto}, {nombre}, {monto}, {motivo} o {texto}.',
    SF_QUOTE_REQUIRED:'Cada concepto necesita su cotización o la casilla «Aún no tengo cotización».',
    SF_CONCEPT_PROVED:'Finanzas ya aceptó un comprobante de ese concepto: ya no se puede cambiar.',
    SF_REQUISITION_CLOSED:'Esta requisición ya se cerró: no se le pueden agregar gastos.',
    SF_VAT_INVALID:'Revisa el IVA: escribe un porcentaje entero del 1 al 99.',
    SF_DOC_TYPE_INVALID:'Elige qué documento es: cotización, factura, ticket o nota, u otro.',
    SF_REASON_REQUIRED:'Pasa de lo programado: elige o escribe por qué la autorizas.',
    SF_DEADLINE_DENIED:'Solo se pone fecha límite a una requisición con algo autorizado.',
    SF_PROOFS_PENDING:'Faltan comprobantes por aceptar antes de terminar el seguimiento.',
    SF_REFUNDS_PENDING:'Falta registrar un reembolso antes de terminar el seguimiento.',
    SF_RETURNS_PENDING:'Falta registrar una devolución, o marcarla «No aplica», antes de terminar el seguimiento.',
    SF_REFUND_NOT_READY:'Primero acepta el comprobante correcto para poder registrar el reembolso.',
    SF_NOTHING_PENDING:'Ya no queda nada por registrar en este concepto. Actualizamos la pantalla.',
    SF_AMOUNT_INVALID:'Revisa el monto: debe ser mayor a cero y no pasar de lo que falta.',
    SF_SETTLEMENT_DENIED:'Esta requisición no admite reembolsos ni devoluciones.',
    SF_UNAVAILABLE:'No hay conexión con SUTIFINANZAS. Revisa tu internet e intenta de nuevo.',
  };
  const FIELDS={name:'el nombre de la requisición',planned_total:'el monto programado',needed_on:'el día que lo necesitas',budget_item_id:'la partida',locality:'la localidad',justification:'la justificación',
    description:'el concepto',quantity:'la cantidad',unit:'la unidad',unit_price:'el precio',vat_rate:'el IVA',total:'el total',paid_on:'la fecha de pago',kind:'el tipo',
    payment:'cómo pagaste',refund:'si hubo reembolso',reason:'el motivo',text:'el mensaje',note:'el motivo',reasons:'el motivo',title:'el título',body:'el texto',email:'el correo',
    expense_type:'el tipo de gasto',budget_type:'el tipo de presupuesto',payment_type:'el tipo de pago',payment_method:'la forma de pago',receipt_type:'el tipo de comprobante',receipt:'los datos del comprobante',due_on:'la fecha límite',
    method:'la forma de pago',recipient:'el destinatario',amount:'el monto'};
  class SFError extends Error{constructor(code,field){super(code);this.code=code;this.field=field||null;}}
  function wrap(error){
    const raw=String(error&&(error.message||error.code)||'');
    const m=/SF_[A-Z_]+(?::[a-z_]+)?/.exec(raw);
    if(!m)return new SFError(/network|fetch|Failed|timeout/i.test(raw)?'SF_UNAVAILABLE':'SF_UNAVAILABLE');
    const [code,field]=m[0].split(':');return new SFError(code,field);
  }
  function message(error){
    const e=error instanceof SFError?error:wrap(error);
    if(e.code==='SF_FIELD_REQUIRED')return 'Falta '+(FIELDS[e.field]||'un dato')+'.';
    if(e.code==='SF_FIELD_TOO_LONG')return 'El texto de '+(FIELDS[e.field]||'un dato')+' es muy largo.';
    if(e.code==='SF_NUMBER_INVALID'||e.code==='SF_DATE_INVALID'||e.code==='SF_CHOICE_INVALID'||e.code==='SF_ID_INVALID')return 'Revisa '+(FIELDS[e.field]||'los datos')+'.';
    return TEXT[e.code]||TEXT.SF_UNAVAILABLE;
  }
  async function command(action,data){
    const r=await db().rpc('sutifinanzas_command',{p_action:action,p_data:data||{}});
    if(r.error)throw wrap(r.error);
    return r.data;
  }
  async function admin(action,data){
    const r=await db().rpc('sutifinanzas_admin_command',{p_action:action,p_data:data||{}});
    if(r.error)throw wrap(r.error);
    return r.data;
  }
  // Sugerencias de partida por lo que se va a comprar: el servidor sólo devuelve números de partida ordenados.
  async function findItems(q){
    const r=await db().rpc('sutifinanzas_find_items',{p_q:String(q||'').slice(0,120)});
    if(r.error)throw wrap(r.error);
    return Array.isArray(r.data)?r.data:[];
  }
  // Interruptor «Mostrar en Inicio»: el servidor dice si está encendido y si esta persona ve la tarjeta.
  async function homeCard(){
    const r=await db().rpc('sutifinanzas_home_card');
    if(r.error)throw wrap(r.error);
    return r.data;
  }
  async function setHomeCard(shown){
    const r=await db().rpc('sutifinanzas_set_home_card',{p_shown:!!shown});
    if(r.error)throw wrap(r.error);
    return r.data;
  }
  async function edge(body){
    const r=await db().functions.invoke('sutifinanzas-requisiciones',{body});
    if(r.error){let detail=r.data;try{if(!detail||!detail.error)detail=await r.error.context.clone().json();}catch(_){}throw wrap({message:(detail&&detail.error)||'SF_UNAVAILABLE'});}
    return r.data;
  }
  function mimeOf(file){
    const t=String(file&&file.type||'').toLowerCase();
    if(ALLOWED.has(t))return t;
    const ext=String(file&&file.name||'').toLowerCase().split('.').pop();
    return TYPES[ext]||'';
  }
  function check(file){const mime=mimeOf(file);if(!file||!mime||!file.size||file.size>MAX)throw new SFError('SF_FILE_INVALID');return mime;}
  // kind: quote (cotización) · receipt (comprobante) · xml · attachment (sólo conversación)
  async function upload(requisitionId,kind,file){
    const mime=check(file);
    const prep=await edge({op:'upload',requisition_id:requisitionId,kind,name:String(file.name||'archivo').slice(0,180),mime,size:file.size});
    const up=await db().storage.from(BUCKET).uploadToSignedUrl(prep.path,prep.token,file,{contentType:mime});
    if(up.error)throw new SFError('SF_UPLOAD_FAILED');
    await command('FILE_READY',{file_id:prep.file_id});
    return {id:prep.file_id,name:file.name,mime,size:file.size,kind};
  }
  async function open(fileId,download){
    // Enlace de 5 minutos: se pide al tocar, nunca se guarda.
    const r=await edge({op:'view',file_id:fileId,download:!!download});
    return r;
  }
  const uuid=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^(crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4)).toString(16));
  const fmt=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2});
  const money=v=>fmt.format(Number(v||0));
  window.SutifinanzasRequisiciones=Object.freeze({command,admin,findItems,homeCard,setHomeCard,upload,open,message,uuid,money,mimeOf,SFError,MAX});
})();
