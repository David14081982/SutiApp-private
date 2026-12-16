/* Reporte JC de Ahorro (H-SAVINGS-JC-REPORT-001, H-SAVINGS-JC-EDITABLE-001, H-SAVINGS-JC-IMPORT-001). Excel generated server-side; grid captures are server writes. No browser cache or email. */
(function(){
 'use strict';
 const messages={SAVINGS_REPORT_DENIED:'No tienes permiso para generar reportes de Ahorro.',SAVINGS_JC_UNSUPPORTED_MOVEMENT:'Hay movimientos de Ahorro (por ejemplo, rendimientos) que este reporte todavía no muestra. No se generó el archivo.',SAVINGS_JC_RECONCILIATION_FAILED:'Los saldos no cuadran con los movimientos registrados. No se generó el archivo.',SAVINGS_JC_WITHDRAWAL_INVALID:'Hay un retiro sin fecha o importe válido. No se generó el archivo.',SAVINGS_CONTEXT_CHANGED:'Cambió la sesión. Vuelve a pulsar Reporte JC.',SAVINGS_JC_FILE_INVALID:'No se recibió un Excel válido. Intenta nuevamente.'};
 function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Hermosillo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 async function download(signal){
  const context=window.SavingsPanelRepository.contextKey();
  const result=await window.SutiSupabase.getClient().functions.invoke('savings-jc-report',{body:{},signal});
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  if(context!==window.SavingsPanelRepository.contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  if(result.error){let detail;try{detail=await result.error.context.clone().json();}catch(_){}throw Error(detail?.error||'SAVINGS_JC_UNAVAILABLE');}
  if(!(result.data instanceof Blob)||result.data.size<4)throw Error('SAVINGS_JC_FILE_INVALID');
  const signature=new Uint8Array(await result.data.slice(0,4).arrayBuffer());
  if(signature.join(',')!=='80,75,3,4')throw Error('SAVINGS_JC_FILE_INVALID');
  if(signal?.aborted||context!==window.SavingsPanelRepository.contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  const file=new Blob([result.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const href=URL.createObjectURL(file),link=document.createElement('a');
  link.href=href;link.download='Reporte_JC_Ahorro_'+today()+'.xlsx';link.rel='noopener';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
 }
 function explain(error){return messages[error?.message]||'No se pudo generar el Reporte JC. Intenta nuevamente; si persiste, revisa tus permisos y la conexión.';}
 // Editable grid (H-SAVINGS-JC-EDITABLE-001). The server owns every value; writes invalidate the panel's cached reads.
 async function call(name,args,signal){
  const context=window.SavingsPanelRepository.contextKey();
  let request=window.SutiSupabase.getClient().rpc(name,args);if(signal)request=request.abortSignal(signal);
  const {data,error}=await request;
  if(context!==window.SavingsPanelRepository.contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  // The code (e.g. 57014, the API time limit) lets the import retry with smaller batches.
  if(error){if(error.name==='AbortError')throw error;throw Object.assign(Error(error.message||'SAVINGS_JC_UNAVAILABLE'),{code:error.code||''});}
  return data;
 }
 function write(name,args){return call(name,args).finally(()=>window.SavingsPanelRepository.invalidate());}
 async function loans(pid){
  const context=window.SavingsPanelRepository.contextKey();
  const result=await window.SutiSupabase.getClient().functions.invoke('savings-jc-loans',{body:{participant_id:pid}});
  if(context!==window.SavingsPanelRepository.contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  if(result.error){let detail;try{detail=await result.error.context.clone().json();}catch(_){}throw Error(detail?.error||'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE');}
  const data=result.data&&result.data.data;if(!data||!Array.isArray(data.loans))throw Error('SAVINGS_LOAN_VERIFICATION_UNAVAILABLE');
  return data;
 }
 const editMessages={SAVINGS_JC_EDIT_DENIED:'Sin permiso para editar.',SAVINGS_REPORT_DENIED:'Sin permiso para ver el reporte.',SAVINGS_JC_AMOUNT_INVALID:'Importe no válido.',SAVINGS_JC_DATE_INVALID:'Fecha no válida.',SAVINGS_JC_CATEGORY_INVALID:'Tipo de retiro no válido.',SAVINGS_JC_WITHDRAWAL_READONLY:'Este retiro no se puede editar.',SAVINGS_JC_WITHDRAWAL_NOT_FOUND:'No se encontró el retiro. Actualiza el reporte.',SAVINGS_JC_PARTICIPANT_INVALID:'No se encontró a la persona. Actualiza el reporte.',SAVINGS_JC_ENROLLMENT_REQUIRED:'La persona no tiene plan de ahorro para esa fecha.',SAVINGS_IDEMPOTENCY_CONFLICT:'Se repitió una captura distinta. Vuelve a escribirla.',SAVINGS_CONTEXT_CHANGED:'Cambió la sesión. Actualiza el reporte.',SAVINGS_JC_RECONCILIATION_FAILED:'Los saldos no cuadran; no se guardó.',SAVINGS_JC_UNSUPPORTED_MOVEMENT:'Hay movimientos que el reporte no muestra; no se guardó.',SAVINGS_JC_CONTINUE_REQUIRED:'Elige si seguirá ahorrando.',SAVINGS_JC_REASON_REQUIRED:'Escribe el motivo del retiro extraordinario.',SAVINGS_JC_REASON_INVALID:'El motivo es demasiado largo.'};
 function explainEdit(error){return editMessages[error?.message]||'No se guardó. Revisa la conexión y vuelve a intentar.';}
 // Import (H-SAVINGS-JC-IMPORT-001): file problems and the server's answer for one amount.
 const importMessages={SAVINGS_JC_IMPORT_FILE_INVALID:'No se pudo leer el archivo. Debe ser un Excel (.xlsx).',SAVINGS_JC_IMPORT_TOO_LARGE:'El archivo es demasiado grande.',SAVINGS_JC_IMPORT_NO_FOLIO:'El archivo no tiene la columna «Folio».',SAVINGS_JC_IMPORT_NO_COLUMNS:'El archivo no tiene «Saldo inicial» ni columnas de fecha que se puedan importar.',SAVINGS_JC_EXCEL_UNAVAILABLE:'No se pudo cargar el lector de Excel. Revisa la conexión y vuelve a intentar.',SAVINGS_JC_IMPORT_PROCESS_DATE:'Fecha que no le corresponde a su proceso.',SAVINGS_JC_IMPORT_DUPLICATE:'Importe repetido.',SAVINGS_JC_IMPORT_INVALID:'Dato no válido.'};
 function explainImport(error){const code=typeof error==='string'?error:error?.message;return importMessages[code]||editMessages[code]||'No se pudo completar. Revisa la conexión y vuelve a intentar.';}
 window.SavingsJcRepository=Object.freeze({download,explain,explainEdit,explainImport,
  grid:signal=>call('get_admin_savings_jc_grid',{},signal),
  saveCell:c=>write('save_admin_savings_jc_cell',{p_participant_id:c.pid,p_date:c.date,p_amount:c.amount,p_client_action_id:c.key}),
  saveOpening:c=>write('save_admin_savings_jc_opening',{p_participant_id:c.pid,p_amount:c.amount,p_client_action_id:c.key}),
  // H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001: saving is delivering; «¿Seguirá ahorrando?» and the reason travel with it.
  saveWithdrawal:c=>write('save_admin_savings_jc_withdrawal',{p_participant_id:c.pid,p_ref:c.ref||null,p_date:c.date,p_amount:c.amount,p_category:c.category==null?null:c.category,
   p_continue_saving:typeof c.continueSaving==='boolean'?c.continueSaving:null,p_reason:c.reason||null,p_client_action_id:c.key}),
  // Overdue-loan warning (read only, never blocks): {loans:[{id,fund,status}], overdue}.
  loans:loans,
  setReviewed:c=>write('save_admin_savings_jc_reviewed',{p_participant_id:c.pid,p_reviewed:c.reviewed,p_client_action_id:c.key}),
  lookupFolios:folios=>call('lookup_admin_savings_jc_folios',{p_folios:folios}),
  // One batch of the file: [{pid, col: 'inicial' | 'YYYY-MM-DD', to, key}] → {results:[{i,status,code}], capture_effect}.
  applyImport:changes=>write('apply_admin_savings_jc_import',{p_changes:changes.map(c=>({pid:c.pid,col:c.col,amount:c.to,key:c.key}))})});
})();
