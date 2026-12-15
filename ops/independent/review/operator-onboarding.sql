-- DRAFT. Explicit review and successful round-trip rehearsal required before use.
-- Only the independent QA database. Single-use repair of a duplicate after a verified transfer.
-- Run inside one transaction. Refuse drift and preserve the existing archive convention.
set local timezone='UTC';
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

do $operator$
declare
 op uuid; cid uuid; previous_id uuid; previous_owner uuid; created timestamptz;
 before_data jsonb; state_digest text; r record; clause text;
begin
 if (select count(*) from df_qa_onboarding_backup.operator_guard_v1
     where after_hash=md5(pg_get_functiondef((before_state->>'signature')::regprocedure)))<>4
 then raise exception 'GUARD_NOT_INSTALLED'; end if;
 select user_id into strict op from public.platform_operators where enabled for update;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(op::text,20261213));
 select (snapshot->>'clinic_id')::uuid, (snapshot->>'new_owner')::uuid into strict previous_id,previous_owner
 from df_qa_onboarding_backup.master_company_transfer_20261214 where (snapshot->>'old_owner')::uuid=op;
 if previous_owner=op or not exists(select 1 from public.clinics where id=previous_id and owner_id=previous_owner)
   or not exists(select 1 from auth.mfa_factors where user_id=op and status='verified') then
   raise exception 'TRANSFER_OR_MFA_UNVERIFIED'; end if;
 select c.id,c.created_at into strict cid,created
 from public.clinics c join public.profiles p on p.id=op and p.clinic_id=c.id
 join auth.users u on u.id=op join public.account_subscriptions s on s.clinic_id=c.id
 join df_qa_onboarding_backup.master_company_transfer_20261214 b on (b.snapshot->>'old_owner')::uuid=op
 where c.id<>previous_id and c.created_at>b.recorded_at and c.owner_id=op and not c.billing_exempt
 and c.created_at=c.updated_at and p.is_default_admin and p.role='CEO'
 and u.raw_user_meta_data->>'pending_account_mode'='company'
 and u.raw_user_meta_data->>'pending_company_name'=c.name
 and u.raw_user_meta_data->>'pending_company_plan'=s.plan_code
 and s.created_at=c.created_at and s.status='pending_checkout'
 and s.canceled_at is null and s.provider_environment is null and s.external_customer_id is null and s.external_subscription_id is null
 for update of c,p,s;
 -- Keep all write locks brief. Neither Auth nor the already transferred company is modified.
 lock table public.clinic_members,public.company_sessions,public.company_member_sessions,
   public.checkout_intents,public.user_roles in share row exclusive mode;
 if (select count(*) from public.clinics where owner_id=op)<>1
 or (select count(*) from public.clinic_members where user_id=op or clinic_id=cid)<>1
 or not exists(select 1 from public.clinic_members where user_id=op and clinic_id=cid and role='CEO' and created_at=created)
 or (select count(*) from public.profiles where clinic_id=cid)<>1
 or (select count(*) from public.user_roles where user_id=op)<>1
 or not exists(select 1 from public.user_roles where user_id=op and role='admin' and created_at=created)
 or (select count(*) from public.account_subscriptions where clinic_id=cid)<>1
 or (select count(*) from public.checkout_intents where clinic_id=cid)<>1
 or not exists(select 1 from public.checkout_intents ci join public.account_subscriptions s on s.id=ci.subscription_id
   where ci.user_id=op and ci.clinic_id=cid and s.clinic_id=cid and ci.status='pending'
   and ci.created_at=created and ci.provider_environment is null and ci.provider_payment_id is null
   and ci.provider_checkout_id is null and ci.provider_payment_url is null)
 or (select count(*) from public.company_member_sessions where clinic_id=cid or user_id=op)<>1
 or not exists(select 1 from public.company_member_sessions where clinic_id=cid and user_id=op and created_at=created)
 or (select count(*) from public.company_sessions where clinic_id=cid)<>1
 or not exists(select 1 from public.company_sessions where clinic_id=cid and created_at=created and status='active')
 or exists(select 1 from public.patients where clinic_id=cid)
 or exists(select 1 from public.storage_files where clinic_id=cid)
 or exists(select 1 from public.billing_provider_customers where clinic_id=cid)
 or exists(select 1 from public.billing_payments where clinic_id=cid)
 or exists(select 1 from public.company_billing_profiles where clinic_id=cid)
 or exists(select 1 from public.billing_change_requests where clinic_id=cid)
 or exists(select 1 from public.cadistas where clinic_id=cid)
 or exists(select 1 from public.doctors where clinic_id=cid)
 or exists(select 1 from public.proteticos where clinic_id=cid)
 then raise exception 'NOT_EMPTY_DUPLICATE'; end if;
 -- Reject non-default data from any other company-scoped table.
 for r in select c.relname from pg_class c join pg_attribute a on a.attrelid=c.oid
   where c.relnamespace='public'::regnamespace and c.relkind='r' and a.attname='clinic_id'
   and not a.attisdropped and c.relname not in ('profiles','clinic_members','account_subscriptions',
   'checkout_intents','company_sessions','company_member_sessions','stages','phases','workflow_settings',
   'workflow_templates','stage_assignments','phase_assignments','stage_return_reasons','clinic_role_permissions')
 loop
   execute format('select exists(select 1 from public.%I where clinic_id=$1)::text',r.relname) into clause using cid;
   if clause='true' then raise exception 'COMPANY_DATA_PRESENT %',r.relname; end if;
 end loop;
 select jsonb_build_object(
   'clinic', (select to_jsonb(t) from public.clinics t where id=cid),
   'members',(select jsonb_agg(t) from public.clinic_members t where clinic_id=cid),
   'sessions',(select jsonb_agg(t) from public.company_sessions t where clinic_id=cid),
   'member_sessions',(select jsonb_agg(t) from public.company_member_sessions t where clinic_id=cid),
   'subscriptions',(select jsonb_agg(t) from public.account_subscriptions t where clinic_id=cid),
   'checkout',(select jsonb_agg(t) from public.checkout_intents t where clinic_id=cid),
   'roles',(select jsonb_agg(t) from public.user_roles t where user_id=op),
   'profile',(select jsonb_build_object('id',id,'clinic_id',clinic_id,'role',role,'account_type',account_type,
      'account_subtype',account_subtype,'is_default_admin',is_default_admin) from public.profiles where id=op)
 ) into before_data;
 insert into df_qa_onboarding_backup.operator_guard_v1(entry,before_state) values ('duplicate',before_data);
 -- Only the empty, never sent local order. No provider call, no identity deletion.
 update public.checkout_intents set status='canceled' where clinic_id=cid and status='pending';
 update public.account_subscriptions set status='canceled',canceled_at=now() where clinic_id=cid and status='pending_checkout';
 update public.company_sessions set status='disabled' where clinic_id=cid;
 update public.clinics set owner_id=null,invite_code=null where id=cid;
 update public.profiles set clinic_id=null,role='USER',account_type=null,account_subtype=null,is_default_admin=false where id=op;
 delete from public.company_member_sessions where clinic_id=cid and user_id=op;
 delete from public.clinic_members where clinic_id=cid and user_id=op;
 delete from public.user_roles where user_id=op and role='admin' and created_at=created;
 insert into df_qa_duplicate_archive.companies(clinic_id,snapshot) values(cid,before_data-'roles'-'profile');
 select md5(jsonb_build_array(
 (select to_jsonb(t) from public.clinics t where id=cid),
 (select jsonb_agg(t) from public.company_sessions t where clinic_id=cid),
 (select jsonb_agg(t) from public.account_subscriptions t where clinic_id=cid),
 (select jsonb_agg(t) from public.checkout_intents t where clinic_id=cid),
 (select to_jsonb(t) from public.profiles t where id=op),
 (select to_jsonb(t) from public.platform_operators t where user_id=op),
 (select snapshot from df_qa_duplicate_archive.companies where clinic_id=cid)
 )::text) into state_digest;
 update df_qa_onboarding_backup.operator_guard_v1 set after_hash=md5(before_state::text||state_digest) where entry='duplicate';
 if (select count(*) from df_qa_onboarding_backup.operator_guard_v1 where after_hash is not null)<>5
 or exists(select 1 from public.clinics where owner_id=op)
 or exists(select 1 from public.clinic_members where user_id=op)
 or exists(select 1 from public.profiles where id=op and clinic_id is not null)
 or not exists(select 1 from public.clinics where id=previous_id and owner_id=previous_owner)
 or not exists(select 1 from public.platform_operators where enabled and user_id=op)
 then raise exception 'POSTCHECK'; end if;
end $operator$;
