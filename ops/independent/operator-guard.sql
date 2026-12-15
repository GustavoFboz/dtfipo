-- Only the independent QA database. Guard new links, without editing user or company data.
-- Run inside one transaction. Refuse drift and preserve the existing archive convention.
set local lock_timeout = '2s';
set local statement_timeout = '12s';
do $checks$
begin
 if not exists(select 1 from public.billing_worker_health where provider_environment='sandbox' and status='ok')
 or exists(select 1 from public.billing_events where provider_environment='production')
 or exists(select 1 from public.billing_payments where provider_environment='production')
 or exists(select 1 from public.account_subscriptions where provider_environment='production')
 or exists(select 1 from public.billing_database_scheduler where enabled)
 or exists(select 1 from pg_roles where rolname in ('anon','authenticated','service_role') and
 (has_schema_privilege(rolname,'df_qa_onboarding_backup','USAGE') or
  has_schema_privilege(rolname,'df_qa_duplicate_archive','USAGE')))
 then raise exception 'QA_REQUIRED'; end if;
end $checks$;

create table df_qa_onboarding_backup.operator_guard_v1 (
  entry text primary key, before_state jsonb not null, after_hash text, saved_at timestamptz not null default now()
);
alter table df_qa_onboarding_backup.operator_guard_v1 enable row level security;
revoke all on df_qa_onboarding_backup.operator_guard_v1 from public,anon,authenticated,service_role;

do $guard$
declare r record; olddef text; newdef text; clause text; anchor text;
begin
 if (select count(*) from public.platform_operators where enabled)<>1
 or not exists(select 1 from public.platform_operators o join auth.mfa_factors m on m.user_id=o.user_id
 where o.enabled and m.status='verified') then raise exception 'OPERATOR_PRECHECK'; end if;
 for r in select p.oid,p.proname,p.prosrc,p.proacl,m.fingerprint from (values
  ('public.finalize_pending_onboarding()'::regprocedure,'0616c7ab96eb3fcbcd914cf18ec88752'),
  ('public.create_company_account(text,text,text,text,text[])'::regprocedure,'8a1a0bff66faea9a7ed7f4a452a477ed'),
  ('public.create_professional_account(text,text,text)'::regprocedure,'d59889c9a75c2a708e7594187658c9ee'),
  ('public.request_join_clinic(uuid)'::regprocedure,'f967c52cf65749b7d2e8b7ebeae1595a')
 ) m(fn,fingerprint) join pg_proc p on p.oid=m.fn
 loop
   if md5(r.prosrc)<>r.fingerprint then raise exception 'FUNCTION_DRIFT'; end if;
   olddef:=pg_get_functiondef(r.oid);
   if r.proname='request_join_clinic' then
     anchor:='IF v_user IS NULL OR public.saas_company_current_id() IS NOT NULL THEN';
     clause:='IF EXISTS (SELECT 1 FROM public.platform_operators WHERE user_id=v_user AND enabled) THEN RETURN jsonb_build_object(''success'',false,''error'',''Operador exclusivo da plataforma.''); END IF; '||anchor;
   else
     anchor:='perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,20261213));';
     clause:=anchor||' if exists(select 1 from public.platform_operators where user_id=uid and enabled) then return '||
       case when r.proname='finalize_pending_onboarding'
       then 'jsonb_build_object(''success'',true,''nothing_pending'',true,''platform_operator'',true)'
       else 'jsonb_build_object(''success'',false,''error'',''Operador exclusivo da plataforma.'')' end||'; end if; ';
   end if;
   if (length(olddef)-length(replace(olddef,anchor,'')))<>length(anchor) then raise exception 'ANCHOR_DRIFT'; end if;
   newdef:=replace(olddef,anchor,clause);
   insert into df_qa_onboarding_backup.operator_guard_v1(entry,before_state)
     values (r.proname,jsonb_build_object('definition',olddef,'signature',r.oid::regprocedure::text,'hash',md5(olddef)));
   execute newdef;
   if (select proacl from pg_proc where oid=r.oid) is distinct from r.proacl then raise exception 'ACL_DRIFT'; end if;
   update df_qa_onboarding_backup.operator_guard_v1 set after_hash=md5(pg_get_functiondef(r.oid)) where entry=r.proname;
 end loop;
 if (select count(*) from df_qa_onboarding_backup.operator_guard_v1 where after_hash is not null)<>4 then
  raise exception 'GUARD_BACKUP_MISSING'; end if;
end $guard$;
