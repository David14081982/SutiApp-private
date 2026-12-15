/* Server-owned private Savings review. No local financial authority. */
(function(){
 'use strict';
 let revision=0;
 const pending=new Map();
 const contextKey=()=>{const state=window.AffiliateAuth&&window.AffiliateAuth.getState();const admin=window.AdminRepository&&window.AdminRepository.getState();return JSON.stringify([state&&state.session&&state.session.user&&state.session.user.id,state&&state.affiliate&&state.affiliate.id,admin&&admin.assignment]);};
 function invalidate(){revision++;pending.clear();}
 async function rpc(name,args,signal){
  const context=contextKey(),write=!/^(get_|preview_)/.test(name);
  if(write)invalidate();
  try{
   let request=window.SutiSupabase.getClient().rpc(name,args);
   if(signal)request=request.abortSignal(signal);
   const {data,error}=await request;
   if(context!==contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
   if(error)throw error;return data;
  }finally{if(write)invalidate();}
 }
 function workspace(name,args,signal){
  const version=revision,key=JSON.stringify([contextKey(),version,name,args]);
  if(!signal&&pending.has(key))return pending.get(key);
  const promise=rpc(name,args,signal).then(data=>{if(version!==revision)throw Error('SAVINGS_DATA_CHANGED');return data;});
  if(signal)return promise;
  pending.set(key,promise);
  const clear=()=>{if(pending.get(key)===promise)pending.delete(key);};
  promise.then(clear,clear);return promise;
 }
 async function settlement(action,requestId,command,key){
  const context=contextKey(),write=action!=='PREVIEW';if(write)invalidate();
  let result;try{result=await window.SutiSupabase.getClient().functions.invoke('savings-settlement',{body:{action,request_id:requestId,command:command||{},key:key||null}});}finally{if(write)invalidate();}
  if(context!==contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  const {data,error}=result;
  if(error){let body;try{body=await error.context.clone().json();}catch(_){}throw Error(body&&body.error||'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE');}
  if(!data||data.error||!data.data)throw Error(data&&data.error||'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE');return data.data;
 }
 // H-SAVINGS-SAVER-REMOVAL-001: the Edge function checks the loans live and removes in one transaction.
 // An unreadable reply is reported as unconfirmed: the removal may have happened, the list is reloaded.
 async function removeParticipant(participantId){
  const context=contextKey();invalidate();
  let result;try{result=await window.SutiSupabase.getClient().functions.invoke('savings-saver-removal',{body:{participant_id:participantId}});}finally{invalidate();}
  if(context!==contextKey())throw Error('SAVINGS_CONTEXT_CHANGED');
  const {data,error}=result;
  if(error){let body;try{body=await error.context.clone().json();}catch(_){}throw Object.assign(Error(body&&body.error||'SAVINGS_REMOVAL_UNCONFIRMED'),{loans:Array.isArray(body&&body.loans)?body.loans:[]});}
  if(!data||data.error||!data.data||data.data.removed!==true)throw Error(data&&data.error||'SAVINGS_REMOVAL_UNCONFIRMED');return data.data;
 }
 window.SavingsPanelRepository=Object.freeze({
  contextKey,revision:()=>revision,invalidate,
  summary:(options={})=>workspace('get_admin_savings_workspace_summary',{},options.signal),
  people:(q={})=>workspace('get_admin_savings_workspace_people',{p_search:q.search||'',p_filter:q.filter||'todos',p_offset:q.offset||0,p_limit:q.limit||20},q.signal),
  person:q=>workspace('get_admin_savings_workspace_person',{p_participant_id:q.participantId,p_history_offset:q.historyOffset||0,p_history_limit:q.historyLimit||10},q.signal),
  list:q=>rpc('get_admin_savings_panel',{p_tab:q.tab,p_search:q.search||'',p_filter:q.filter||'todos',p_offset:q.offset||0,p_limit:20}),
  detail:(id,offset=0,limit=6)=>rpc('get_admin_savings_panel_detail',{p_record_id:id,p_history_offset:offset,p_history_limit:limit}),
  affiliate:id=>rpc('get_admin_savings_panel_affiliate',{p_affiliate_id:id}),
  request:id=>rpc('get_admin_savings_panel_request',{p_record_id:id}),
  neighbor:c=>rpc('get_admin_savings_panel_neighbor',{p_record_id:c.id,p_tab:c.tab,p_search:c.search||'',p_filter:c.filter||'todos',p_direction:c.direction}),
  reset:c=>rpc('admin_reset_savings_panel_discount',{p_record_id:c.id,p_version:c.version,p_field:c.field,p_observation:c.observation||null,p_client_action_id:c.key}),
  save:c=>rpc('admin_save_savings_panel',{p_record_id:c.id,p_version:c.version,p_changes:c.changes,p_status:c.status,p_observation:c.observation||null,p_client_action_id:c.key}),

  financial:(id,until=null)=>rpc('get_admin_savings_financial_account',{p_record_id:id,p_until:until}),
  reconciliation:date=>rpc('get_admin_savings_reconciliation',{p_date:date}),
  confirmReconciliation:c=>rpc('admin_confirm_savings_reconciliation',{p_date:c.date,p_rows:c.rows,p_confirmed:c.confirmed===true,p_key:c.key}),
  previewBalance:c=>rpc('preview_savings_balance_certification',{p_record_id:c.id,p_command:c.command}),
  confirmBalance:c=>rpc('admin_confirm_savings_balance',{p_record_id:c.id,p_command:c.command,p_fingerprint:c.fingerprint,p_client_action_id:c.key}),
  receipt:c=>rpc('admin_confirm_savings_receipt',{p_record_id:c.id,p_date:c.date,p_actual:c.actual,p_version:c.version,p_observation:c.observation||null,p_client_action_id:c.key}),
  adjustBalance:c=>rpc('admin_adjust_savings_balance',{p_record_id:c.id,p_capital:c.capital,p_yield:c.yield,p_version:c.version,p_observation:c.observation||null,p_client_action_id:c.key}),
  acceptSource:c=>rpc('admin_accept_savings_source',{p_record_id:c.id,p_observation_id:c.updateId,p_version:c.version,p_client_action_id:c.key}),
  publicationAccountPreview:id=>rpc('get_admin_savings_publication_account_preview',{p_participant_id:id}),
  publicationStatus:()=>rpc('get_admin_savings_publication_status',{}),
  publicationPreview:id=>rpc('get_admin_savings_publication_preview',{p_record_id:id}),
  publish:c=>rpc('admin_publish_savings',{p_version:c.version,p_fingerprint:c.fingerprint,p_confirmed:c.confirmed,p_client_action_id:c.key}),
  runtimeRequests:(folio=null)=>rpc('get_admin_savings_runtime_requests',{p_folio:folio}),
  operation:c=>c.command.kind==='SETTLE'?settlement('SETTLE',c.command.request_id,c.command,c.key):rpc('admin_save_savings_operation',{p_command:c.command,p_client_action_id:c.key}),
  checkWithdrawal:id=>settlement('PREVIEW',id),
  authorizeWithdrawal:c=>settlement('OVERRIDE',c.requestId,c.command,c.key),
  removeParticipant,
  revokeException:c=>rpc('admin_revoke_savings_exception',{p_event_id:c.eventId,p_reason:c.reason,p_key:c.key}),
  authorizeYieldOverride:c=>rpc('admin_authorize_savings_yield_override',{p_period_id:c.periodId,p_participant_id:c.participantId||null,p_reason:c.reason,p_justification:c.justification,p_confirmed:c.confirmed===true,p_key:c.key}),
  report:c=>rpc('get_admin_savings_period_report',{p_from:c.from,p_to:c.to}),
  nativeFinancial:(participantId,until=null)=>rpc('get_admin_savings_account',{p_participant_id:participantId,p_until:until}),
  nativeList:q=>rpc('get_admin_savings_native_accounts',{p_search:q.search||'',p_offset:q.offset||0,p_limit:20,p_filter:q.filter||'todos'}),
  nativeReceipt:c=>rpc('admin_confirm_savings_account_receipt',{p_participant_id:c.participantId,p_enrollment_id:c.enrollmentId,p_date:c.date,p_actual:c.actual,p_version:c.version,p_observation:c.observation||null,p_client_action_id:c.key}),
  scheduledContribution:c=>rpc('admin_set_savings_scheduled_contribution',{p_participant_id:c.participantId,p_enrollment_id:c.enrollmentId,p_date:c.date,p_amount:c.amount,p_version:c.version,p_observation:c.observation||null,p_client_action_id:c.key}),
 });
})();
