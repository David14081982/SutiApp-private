-- H-DOCUMENT-SIGNER-REMOVAL-001. Owner-authorized signer removal (2026-12-08).
-- Removal retires one person from the admin roster and from documents issued after it.
-- Signer versions, signature assets, records and issued PDFs are retained unchanged.
-- Any number of signers is valid, including none: the PDF then has no signer block.
begin;
set local lock_timeout='2s';
set local statement_timeout='60s';
alter table document_private.installation add column signer_removal_recovery jsonb;
create table document_private.signer_removals(
 person_id uuid primary key,
 signer_id uuid not null unique references document_private.signers(id),
 removed_by uuid not null,
 context_affiliate uuid,
 removed_at timestamptz not null default now());
alter table document_private.signer_removals enable row level security;
alter table document_private.signer_removals force row level security;
revoke all on document_private.signer_removals from public,anon,authenticated,service_role;
create trigger document_signer_removal_immutable before update or delete on document_private.signer_removals for each row execute function document_private.immutable();
do $signer_removal$
declare signature text; entry jsonb; saved jsonb:='{}'; patched jsonb:='{}'; patch jsonb; definition text; old_fragment text; hits integer; constraint_def text;
begin
 foreach signature in array array['public.document_generation_command(text,jsonb)','public.document_layout_persist(text,jsonb)','document_private.resolve_configuration_without_layout(text,text,timestamptz)'] loop
  select jsonb_build_object('definition',pg_get_functiondef(p.oid),'oid',p.oid,'owner',p.proowner,'acl',to_jsonb(p.proacl)) into entry from pg_proc p where p.oid=signature::regprocedure;
  if md5(replace(entry->>'definition',chr(13),''))<>(case signature when 'public.document_generation_command(text,jsonb)' then 'e3ff41ba07a09e1079eb341535142e94' when 'public.document_layout_persist(text,jsonb)' then 'ff800adc2362990f326a46818e0387ef' else 'b8f2c37c27a5f10bdaf02789a4893cb9' end) then raise exception 'DOCUMENT_SIGNER_REMOVAL_BASELINE_DRIFT: %',signature;end if;
  saved:=saved||jsonb_build_object(signature,entry);
 end loop;
 select pg_get_constraintdef(c.oid) into constraint_def from pg_constraint c where c.conrelid='document_private.configurations'::regclass and c.conname='configurations_signers_check';
 if constraint_def is distinct from $c$CHECK (((jsonb_typeof(signers) = 'array'::text) AND (jsonb_array_length(signers) > 0)))$c$ then raise exception 'DOCUMENT_SIGNER_REMOVAL_CONSTRAINT_DRIFT';end if;
 update document_private.installation set signer_removal_recovery=saved||jsonb_build_object('configurations_signers_check',constraint_def);

 -- [function, expected occurrences, exact fragment, replacement]
 for patch in select value from jsonb_array_elements(jsonb_build_array(
  -- Removal uses the existing signer-write permission plus configuration write (checked below).
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$when 'SAVE_SIGNER' then 'signers.write' when 'SAVE_CONFIGURATION' then 'config.write'$o$,
   $n$when 'SAVE_SIGNER' then 'signers.write' when 'REMOVE_SIGNER' then 'signers.write' when 'SAVE_CONFIGURATION' then 'config.write'$n$),
  -- Removed people leave the roster; their versions stay available for historical labels.
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$where not exists(select 1 from document_private.signers n where n.person_id=v.person_id and n.version>v.version)),'[]'),$o$,
   $n$where not exists(select 1 from document_private.signers n where n.person_id=v.person_id and n.version>v.version) and not exists(select 1 from document_private.signer_removals d where d.person_id=v.person_id)),'[]'),$n$),
  -- A removed person cannot be edited back into existence.
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$group_id:=coalesce(s.person_id,gen_random_uuid());perform pg_advisory_xact_lock(hashtextextended(group_id::text,0));$o$,
   $n$group_id:=coalesce(s.person_id,gen_random_uuid());perform pg_advisory_xact_lock(hashtextextended(group_id::text,0));
  if exists(select 1 from document_private.signer_removals d where d.person_id=group_id) then raise exception 'DOCUMENT_SIGNER_REMOVED';end if;$n$),
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$ elsif p_action='SAVE_CONFIGURATION' then$o$,
   $n$ elsif p_action='REMOVE_SIGNER' then
  -- Same lock order as SAVE_SIGNER (person, then scopes). Only new configuration versions are written.
  if not public.has_admin_permission('document_generation.config.write') then raise exception 'DOCUMENT_PERMISSION_DENIED' using errcode='42501';end if;
  select * into s from document_private.signers where id=(p_data->>'id')::uuid;
  if s.id is null then raise exception 'DOCUMENT_SIGNER_NOT_FOUND';end if;
  group_id:=s.person_id;perform pg_advisory_xact_lock(hashtextextended(group_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('document_layout_scopes',0));
  if exists(select 1 from document_private.signer_removals d where d.person_id=group_id) then raise exception 'DOCUMENT_SIGNER_REMOVED';end if;
  if exists(select 1 from document_private.signers n where n.person_id=group_id and n.version>s.version) then raise exception 'DOCUMENT_SIGNER_CHANGED';end if;
  insert into document_private.signer_removals(person_id,signer_id,removed_by,context_affiliate) values(group_id,s.id,uid,public.get_effective_affiliate_id());
  assignments:='[]';
  for config_row in select c.* from document_private.configurations c where not exists(select 1 from document_private.configurations n where n.program=c.program and n.document_type=c.document_type and (n.created_at,n.id)>(c.created_at,c.id)) and exists(select 1 from jsonb_array_elements(c.signers) x join document_private.signers o on o.id=(x->>'version_id')::uuid where o.person_id=group_id) order by c.program,c.document_type loop
   insert into document_private.configurations(program,document_type,template_id,follow_active,signers,valid_from,valid_until,created_by,created_at)
   values(config_row.program,config_row.document_type,config_row.template_id,config_row.follow_active,coalesce((select jsonb_agg(x.item order by x.position) from jsonb_array_elements(config_row.signers) with ordinality x(item,position) left join document_private.signers o on o.id=(x.item->>'version_id')::uuid where o.person_id is distinct from group_id),'[]'),config_row.valid_from,config_row.valid_until,uid,clock_timestamp());
   assignments:=assignments||jsonb_build_array(jsonb_build_object('program',config_row.program,'document_type',config_row.document_type));
  end loop;
  resource:=s.id;result:=jsonb_build_object('id',s.id,'configurations',assignments);
 elsif p_action='SAVE_CONFIGURATION' then$n$),
  -- Any number of signers is valid, including none (SAVE_CONFIGURATION and PREVIEW_CONFIG candidate).
  jsonb_build_array('public.document_generation_command(text,jsonb)',2,
   $o$ or jsonb_array_length(p_data->'signers')=0 then raise exception 'DOCUMENT_SIGNERS_REQUIRED'$o$,
   $n$ then raise exception 'DOCUMENT_SIGNERS_REQUIRED'$n$),
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$
   if jsonb_array_length(assignments)=0 then raise exception 'DOCUMENT_SIGNERS_REQUIRED';end if;$o$,
   ''),
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$if s.id is null or not s.enabled or s.person_id=any(ids) or length($o$,
   $n$if s.id is null or not s.enabled or s.person_id=any(ids) or exists(select 1 from document_private.signer_removals d where d.person_id=s.person_id) or length($n$),
  jsonb_build_array('public.document_generation_command(text,jsonb)',1,
   $o$     if not s.enabled or s.person_id=any(ids) or length($o$,
   $n$     if not s.enabled or s.person_id=any(ids) or exists(select 1 from document_private.signer_removals d where d.person_id=s.person_id) or length($n$),
  jsonb_build_array('public.document_layout_persist(text,jsonb)',1,
   $o$ or jsonb_array_length(p_data->'signers')=0 then raise exception 'DOCUMENT_SIGNERS_REQUIRED'$o$,
   $n$ then raise exception 'DOCUMENT_SIGNERS_REQUIRED'$n$),
  jsonb_build_array('public.document_layout_persist(text,jsonb)',1,
   $o$if signer.id is null or not signer.enabled or signer.person_id=any(persons) or length($o$,
   $n$if signer.id is null or not signer.enabled or signer.person_id=any(persons) or exists(select 1 from document_private.signer_removals d where d.person_id=signer.person_id) or length($n$),
  -- New PDFs never print a removed person, even from an older still-effective configuration.
  jsonb_build_array('document_private.resolve_configuration_without_layout(text,text,timestamptz)',1,
   $o$where v.enabled and v.valid_from<=day$o$,
   $n$where not exists(select 1 from document_private.signer_removals d where d.person_id=assigned.person_id) and v.enabled and v.valid_from<=day$n$),
  jsonb_build_array('document_private.resolve_configuration_without_layout(text,text,timestamptz)',1,
   $o$if coalesce(jsonb_array_length(s),0)<>jsonb_array_length(c.signers) then$o$,
   $n$if coalesce(jsonb_array_length(s),0)<>(select count(*) from jsonb_array_elements(c.signers) y left join document_private.signers o on o.id=(y->>'version_id')::uuid where o.id is null or not exists(select 1 from document_private.signer_removals d where d.person_id=o.person_id)) then$n$),
  jsonb_build_array('document_private.resolve_configuration_without_layout(text,text,timestamptz)',1,
   $o$'signers',s);$o$,
   $n$'signers',coalesce(s,'[]'::jsonb));$n$)
 )) loop
  signature:=patch->>0;old_fragment:=patch->>2;
  definition:=coalesce(patched->>signature,replace(saved#>>array[signature,'definition'],chr(13),''));
  hits:=(length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment);
  if hits<>(patch->>1)::integer then raise exception 'DOCUMENT_SIGNER_REMOVAL_FRAGMENT_DRIFT: % (%)',signature,left(old_fragment,60);end if;
  patched:=patched||jsonb_build_object(signature,replace(definition,old_fragment,patch->>3));
 end loop;
 -- CREATE OR REPLACE preserves OID, owner, ACL and every other action body.
 for signature,definition in select key,value#>>'{}' from jsonb_each(patched) loop execute definition;end loop;
 foreach signature in array array['public.document_generation_command(text,jsonb)','public.document_layout_persist(text,jsonb)','document_private.resolve_configuration_without_layout(text,text,timestamptz)'] loop
  select jsonb_build_object('oid',p.oid,'owner',p.proowner,'acl',to_jsonb(p.proacl)) into entry from pg_proc p where p.oid=signature::regprocedure;
  if entry is distinct from (saved->signature)-'definition' then raise exception 'DOCUMENT_SIGNER_REMOVAL_SECURITY_POSTCONDITION';end if;
  saved:=jsonb_set(saved,array[signature,'applied_hash'],to_jsonb(md5(replace(pg_get_functiondef(signature::regprocedure),chr(13),''))));
 end loop;
 update document_private.installation set signer_removal_recovery=saved||jsonb_build_object('configurations_signers_check',constraint_def);
end $signer_removal$;
alter table document_private.configurations drop constraint configurations_signers_check;
alter table document_private.configurations add constraint configurations_signers_check check(jsonb_typeof(signers)='array');
notify pgrst,'reload schema';
commit;
