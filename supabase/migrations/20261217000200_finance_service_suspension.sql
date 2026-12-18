begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
-- H-FINANCE-SERVICE-SUSPENSION-001 · Suspensión temporal de los servicios de Finanzas
-- (owner decisions 2026-12-17). While the staff is on vacation every Finanzas service is closed
-- for new requests: loans, finance programs, memberships, payroll requests and Suti Farma.
-- Ahorrar and Invertir keep working (their requests never reach program_requests nor Farma).
-- The Finanzas · Solicitudes team (program_requests.read/.write inside the «finanzas» module)
-- turns it on and off by hand, edits the notice and lets single affiliates use every service.
-- Additive: the per-person block (public.enforce_finance_request_block) is not touched; this H
-- adds a sibling BEFORE INSERT trigger with the same scope. Off by default (active=false).

-- 0. Drift guard -------------------------------------------------------------------------------
do $guard$
begin
 if current_user<>'postgres' then raise exception 'H_FIN_SUSPENSION_OWNER_REQUIRED';end if;
 if to_regnamespace('finance_suspension_private') is not null
  or to_regprocedure('public.get_self_finance_suspension()') is not null then
  raise exception 'H_FIN_SUSPENSION_ALREADY_INSTALLED';end if;
 if to_regclass('public.program_requests') is null or to_regclass('farma_private.requests') is null
  or to_regclass('public.affiliates') is null
  or to_regprocedure('public.get_effective_affiliate_id()') is null
  or to_regprocedure('public.has_admin_permission(text)') is null
  or to_regprocedure('public.admin_module_boundary(text[],text)') is null then
  raise exception 'H_FIN_SUSPENSION_DEPENDENCY_MISSING';end if;
 -- The request scope below is copied from this function, exactly as reviewed on 2026-12-17.
 if md5(pg_get_functiondef('public.enforce_finance_request_block()'::regprocedure))<>'8a9d85a56d462622e8ec69a37422ccdb' then
  raise exception 'H_FIN_SUSPENSION_DRIFT:enforce_finance_request_block';end if;
end $guard$;

-- 1. Private storage (never exposed to the API roles) ------------------------------------------
create schema finance_suspension_private authorization postgres;
revoke all on schema finance_suspension_private from public,anon,authenticated,service_role;

create table finance_suspension_private.settings(
 id boolean primary key default true check(id),
 active boolean not null default false,
 title text not null check(length(btrim(title)) between 1 and 160),
 message text not null check(length(btrim(message)) between 1 and 1500),
 resume_on date check(resume_on is null or isfinite(resume_on)),
 closing text not null default '' check(length(closing)<=300),
 signature text not null default '' check(length(signature)<=160),
 version integer not null default 1 check(version>0),
 updated_at timestamptz not null default clock_timestamp(),
 updated_by uuid
);
insert into finance_suspension_private.settings(id,active,title,message,resume_on,closing,signature) values(
 true,false,'SERVICIOS TEMPORALMENTE SUSPENDIDOS',
 'Informamos que los servicios de SUTISSSTESON se encuentran temporalmente fuera de servicio.',
 date '2027-01-11','Agradecemos su comprensión.','Secretaría de Finanzas');

-- One open exception per affiliate; removing it keeps the row (revoked_at) as history.
create table finance_suspension_private.exceptions(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references public.affiliates(id) on delete restrict,
 numero_control text,
 granted_at timestamptz not null default clock_timestamp(),
 granted_by uuid not null,
 revoked_at timestamptz,
 revoked_by uuid,
 check((revoked_at is null)=(revoked_by is null))
);
create unique index finance_suspension_exceptions_one_open on finance_suspension_private.exceptions(affiliate_id) where revoked_at is null;

create table finance_suspension_private.events(
 id bigint generated always as identity primary key,
 actor_auth_user_id uuid not null,
 action text not null check(action in('ACTIVATE','DEACTIVATE','EDIT_NOTICE','GRANT_EXCEPTION','REVOKE_EXCEPTION')),
 affiliate_id uuid references public.affiliates(id) on delete restrict,
 before_state jsonb,
 after_state jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
revoke all on all tables in schema finance_suspension_private from public,anon,authenticated,service_role;

-- 2. Private helpers -----------------------------------------------------------------------------
create function finance_suspension_private.norm(p text) returns text
language sql immutable set search_path='' as $$
 select translate(lower(coalesce(p,'')),'áéíóúüñàèìòùäëïö','aeiouunaeiouaeio')
$$;

-- True when the suspension is on and the affiliate has no open exception (null affiliate = on).
create function finance_suspension_private.blocks(p_affiliate uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select s.active from finance_suspension_private.settings s where s.id),false)
  and not exists(select 1 from finance_suspension_private.exceptions e where e.affiliate_id=p_affiliate and e.revoked_at is null)
$$;

create function finance_suspension_private.notice() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',s.title,'message',s.message,'resume_on',s.resume_on,'closing',s.closing,'signature',s.signature)
 from finance_suspension_private.settings s where s.id
$$;

-- Same people who open Admin › Finanzas · Solicitudes (MODULE_PERMISSION finanzas = program_requests.read).
create function finance_suspension_private.allowed(p_action text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
  and public.has_admin_permission(case when p_action='write' then 'program_requests.write' else 'program_requests.read' end)
  and public.admin_module_boundary(array['finanzas'],case when p_action='write' then 'write' else 'read' end)
$$;

create function finance_suspension_private.admin_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'settings',jsonb_build_object('active',s.active,'title',s.title,'message',s.message,'resume_on',s.resume_on,
   'closing',s.closing,'signature',s.signature,'version',s.version,'updated_at',s.updated_at),
  'can_write',finance_suspension_private.allowed('write'),
  'exceptions',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'affiliate_id',e.affiliate_id,
     'full_name',coalesce(nullif(btrim(a.full_name),''),nullif(btrim(a.display_name),''),'Afiliado'),
     'numero_control',coalesce(a.numero_control,e.numero_control),'granted_at',e.granted_at) order by e.granted_at desc,e.id)
   from finance_suspension_private.exceptions e join public.affiliates a on a.id=e.affiliate_id where e.revoked_at is null),'[]'::jsonb))
 from finance_suspension_private.settings s where s.id
$$;

-- 3. Server-side enforcement (the UI is not security) ---------------------------------------------
create function finance_suspension_private.enforce_program_request() returns trigger
language plpgsql volatile security definer set search_path='' as $$
begin
 -- Same scope as public.enforce_finance_request_block(): loans, finance programs, memberships and
 -- payroll requests. Ordinary Marketplace and union-module requests stay open.
 if (new.program_id='prestamo' or new.program_item_id is not null or new.membership_offering_id is not null or new.financial_processing_status is not null)
  and finance_suspension_private.blocks(new.affiliate_id) then
  raise exception 'FINANCE_REQUEST_BLOCKED' using errcode='P0001',detail='FINANCE_SERVICE_SUSPENDED';
 end if;
 return new;
end $$;
create trigger zz_finance_service_suspension before insert on public.program_requests
 for each row execute function finance_suspension_private.enforce_program_request();

create function finance_suspension_private.enforce_farma_request() returns trigger
language plpgsql volatile security definer set search_path='' as $$
begin
 if finance_suspension_private.blocks(new.affiliate_id) then
  raise exception 'FINANCE_REQUEST_BLOCKED' using errcode='P0001',detail='FINANCE_SERVICE_SUSPENDED';
 end if;
 return new;
end $$;
create trigger zz_finance_service_suspension before insert on farma_private.requests
 for each row execute function finance_suspension_private.enforce_farma_request();

-- 4. RPC: affiliate app -----------------------------------------------------------------------------
create function public.get_self_finance_suspension() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'FINANCE_SUSPENSION_ACCESS_DENIED' using errcode='42501';end if;
 if not finance_suspension_private.blocks(public.get_effective_affiliate_id()) then return jsonb_build_object('suspended',false);end if;
 return jsonb_build_object('suspended',true,'notice',finance_suspension_private.notice());
end $$;

-- 5. RPC: Admin › Finanzas · Solicitudes ---------------------------------------------------------------
create function public.get_admin_finance_suspension() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not finance_suspension_private.allowed('read') then raise exception 'FINANCE_SUSPENSION_ACCESS_DENIED' using errcode='42501';end if;
 return finance_suspension_private.admin_state();
end $$;

create function public.set_admin_finance_suspension_active(p_expected_version integer,p_active boolean) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare old_row finance_suspension_private.settings; new_row finance_suspension_private.settings;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 if p_active is null then raise exception 'FINANCE_SUSPENSION_INVALID' using errcode='22023';end if;
 select * into old_row from finance_suspension_private.settings where id for update;
 if old_row.version is distinct from p_expected_version then raise exception 'FINANCE_SUSPENSION_VERSION_CHANGED' using errcode='40001';end if;
 if old_row.active=p_active then return finance_suspension_private.admin_state();end if;
 update finance_suspension_private.settings set active=p_active,version=version+1,updated_at=clock_timestamp(),updated_by=auth.uid()
  where id returning * into new_row;
 insert into finance_suspension_private.events(actor_auth_user_id,action,before_state,after_state)
  values(auth.uid(),case when p_active then 'ACTIVATE' else 'DEACTIVATE' end,to_jsonb(old_row),to_jsonb(new_row));
 return finance_suspension_private.admin_state();
end $$;

create function public.save_admin_finance_suspension_notice(p_expected_version integer,p_title text,p_message text,p_resume_on date,p_closing text,p_signature text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare old_row finance_suspension_private.settings; new_row finance_suspension_private.settings;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 if length(btrim(coalesce(p_title,''))) not between 1 and 160 or length(btrim(coalesce(p_message,''))) not between 1 and 1500
  or length(btrim(coalesce(p_closing,'')))>300 or length(btrim(coalesce(p_signature,'')))>160
  or (p_resume_on is not null and not isfinite(p_resume_on)) then
  raise exception 'FINANCE_SUSPENSION_NOTICE_INVALID' using errcode='22023';end if;
 select * into old_row from finance_suspension_private.settings where id for update;
 if old_row.version is distinct from p_expected_version then raise exception 'FINANCE_SUSPENSION_VERSION_CHANGED' using errcode='40001';end if;
 update finance_suspension_private.settings set title=btrim(p_title),message=btrim(p_message),resume_on=p_resume_on,
  closing=btrim(coalesce(p_closing,'')),signature=btrim(coalesce(p_signature,'')),
  version=version+1,updated_at=clock_timestamp(),updated_by=auth.uid()
  where id returning * into new_row;
 insert into finance_suspension_private.events(actor_auth_user_id,action,before_state,after_state)
  values(auth.uid(),'EDIT_NOTICE',to_jsonb(old_row),to_jsonb(new_row));
 return finance_suspension_private.admin_state();
end $$;

create function public.search_admin_finance_suspension_affiliates(p_query text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q text:=btrim(coalesce(p_query,'')); n text;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 if length(q)<2 or length(q)>120 then return '[]'::jsonb;end if;
 n:=finance_suspension_private.norm(q);
 return coalesce((select jsonb_agg(jsonb_build_object('affiliate_id',r.id,'full_name',r.name,'numero_control',r.numero_control,'has_access',r.has_access) order by r.exact desc,r.name)
  from (
   select a.id,coalesce(nullif(btrim(a.full_name),''),nullif(btrim(a.display_name),''),'Afiliado') as name,a.numero_control,
    btrim(coalesce(a.numero_control,''))=q as exact,
    exists(select 1 from finance_suspension_private.exceptions e where e.affiliate_id=a.id and e.revoked_at is null) as has_access
   from public.affiliates a
   where not a.is_archived and (
    (q ~ '^[0-9]+$' and btrim(coalesce(a.numero_control,'')) like q||'%')
    or (q !~ '^[0-9]+$' and not exists(select 1 from regexp_split_to_table(n,'\s+') t
         where t<>'' and position(t in finance_suspension_private.norm(coalesce(a.full_name,'')||' '||coalesce(a.display_name,'')))=0)))
   order by btrim(coalesce(a.numero_control,''))=q desc,2
   limit 20) r),'[]'::jsonb);
end $$;

create function public.grant_admin_finance_suspension_exception(p_affiliate_id uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare a public.affiliates; new_row finance_suspension_private.exceptions;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 select * into a from public.affiliates where id=p_affiliate_id and not is_archived;
 if a.id is null then raise exception 'FINANCE_SUSPENSION_AFFILIATE_NOT_FOUND' using errcode='22023';end if;
 insert into finance_suspension_private.exceptions(affiliate_id,numero_control,granted_by)
  values(a.id,a.numero_control,auth.uid())
  on conflict (affiliate_id) where revoked_at is null do nothing
  returning * into new_row;
 if new_row.id is not null then
  insert into finance_suspension_private.events(actor_auth_user_id,action,affiliate_id,after_state)
   values(auth.uid(),'GRANT_EXCEPTION',a.id,to_jsonb(new_row));
 end if;
 return finance_suspension_private.admin_state();
end $$;

create function public.revoke_admin_finance_suspension_exception(p_exception_id uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare old_row finance_suspension_private.exceptions; new_row finance_suspension_private.exceptions;
begin
 if not finance_suspension_private.allowed('write') then raise exception 'FINANCE_SUSPENSION_WRITE_DENIED' using errcode='42501';end if;
 select * into old_row from finance_suspension_private.exceptions where id=p_exception_id for update;
 if old_row.id is null or old_row.revoked_at is not null then return finance_suspension_private.admin_state();end if;
 update finance_suspension_private.exceptions set revoked_at=clock_timestamp(),revoked_by=auth.uid()
  where id=p_exception_id returning * into new_row;
 insert into finance_suspension_private.events(actor_auth_user_id,action,affiliate_id,before_state,after_state)
  values(auth.uid(),'REVOKE_EXCEPTION',old_row.affiliate_id,to_jsonb(old_row),to_jsonb(new_row));
 return finance_suspension_private.admin_state();
end $$;

-- 6. Privileges ------------------------------------------------------------------------------------------
revoke all on all functions in schema finance_suspension_private from public,anon,authenticated,service_role;
revoke all on function public.get_self_finance_suspension(),public.get_admin_finance_suspension(),
 public.set_admin_finance_suspension_active(integer,boolean),
 public.save_admin_finance_suspension_notice(integer,text,text,date,text,text),
 public.search_admin_finance_suspension_affiliates(text),
 public.grant_admin_finance_suspension_exception(uuid),
 public.revoke_admin_finance_suspension_exception(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_self_finance_suspension(),public.get_admin_finance_suspension(),
 public.set_admin_finance_suspension_active(integer,boolean),
 public.save_admin_finance_suspension_notice(integer,text,text,date,text,text),
 public.search_admin_finance_suspension_affiliates(text),
 public.grant_admin_finance_suspension_exception(uuid),
 public.revoke_admin_finance_suspension_exception(uuid) to authenticated;

notify pgrst,'reload schema';
commit;
