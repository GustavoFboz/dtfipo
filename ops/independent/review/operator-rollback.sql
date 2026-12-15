-- DRAFT. Explicit review and successful round-trip rehearsal required before use.
-- Restore only the archived company and its links. Run inside one transaction.
set local timezone='UTC';
set local lock_timeout='2s';
set local statement_timeout='12s';
do $rollback$
declare op uuid; cid uuid; s jsonb; observed text; state_digest text;
begin
 select before_state,after_hash into strict s,observed from df_qa_onboarding_backup.operator_guard_v1
 where entry='duplicate' for update;
 op:=(s#>>'{profile,id}')::uuid; cid:=(s#>>'{clinic,id}')::uuid;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(op::text,20261213));
 lock table public.clinics,public.clinic_members,public.company_sessions,public.company_member_sessions,
   public.checkout_intents,public.user_roles,public.profiles,public.account_subscriptions in share row exclusive mode;
 select md5(jsonb_build_array(
 (select to_jsonb(t) from public.clinics t where id=cid),
 (select jsonb_agg(t) from public.company_sessions t where clinic_id=cid),
 (select jsonb_agg(t) from public.account_subscriptions t where clinic_id=cid),
 (select jsonb_agg(t) from public.checkout_intents t where clinic_id=cid),
 (select to_jsonb(t) from public.profiles t where id=op),
 (select to_jsonb(t) from public.platform_operators t where user_id=op),
 (select snapshot from df_qa_duplicate_archive.companies where clinic_id=cid)
 )::text) into state_digest;
 if observed is distinct from md5(s::text||state_digest)
 or (select count(*) from df_qa_onboarding_backup.operator_guard_v1)<>5
 or exists(select 1 from public.user_roles where user_id=op)
 or exists(select 1 from public.clinic_members where clinic_id=cid or user_id=op)
 or exists(select 1 from public.company_member_sessions where clinic_id=cid or user_id=op)
 or exists(select 1 from public.clinics where owner_id=op)
 or exists(select 1 from public.billing_payments where clinic_id=cid)
 then raise exception 'STATE_CHANGED_REVIEW'; end if;
 delete from df_qa_duplicate_archive.companies where clinic_id=cid and snapshot=(s-'roles'-'profile');
 if not found then raise exception 'ARCHIVE_CHANGED'; end if;
 update public.clinics set owner_id=op, invite_code=s#>>'{clinic,invite_code}' where id=cid;
 update public.account_subscriptions set status=s#>>'{subscriptions,0,status}',canceled_at=null where clinic_id=cid;
 update public.checkout_intents set status=s#>>'{checkout,0,status}' where clinic_id=cid;
 update public.company_sessions set status=s#>>'{sessions,0,status}' where clinic_id=cid;
 insert into public.clinic_members select * from jsonb_populate_recordset(null::public.clinic_members,s->'members');
 insert into public.company_member_sessions select * from jsonb_populate_recordset(null::public.company_member_sessions,s->'member_sessions')
 on conflict(clinic_id,user_id,session_type) do update set granted_by=excluded.granted_by,created_at=excluded.created_at,updated_at=excluded.updated_at;
 insert into public.user_roles select * from jsonb_populate_recordset(null::public.user_roles,s->'roles');
 update public.profiles p set clinic_id=v.clinic_id,role=v.role,account_type=v.account_type,
 account_subtype=v.account_subtype,is_default_admin=v.is_default_admin
 from jsonb_populate_record(null::public.profiles,s->'profile') v where p.id=op;
 if not exists(select 1 from public.profiles where id=op and clinic_id=cid)
 or not exists(select 1 from public.clinics where id=cid and owner_id=op)
 or not public.active_company_member(cid,op)
 or (select jsonb_agg(t) from public.user_roles t where user_id=op) is distinct from s->'roles'
 or (select jsonb_agg(t) from public.company_member_sessions t where clinic_id=cid) is distinct from s->'member_sessions'
 or (select jsonb_agg(t) from public.clinic_members t where clinic_id=cid) is distinct from s->'members'
 or (select to_jsonb(t)-'updated_at' from public.account_subscriptions t where clinic_id=cid) is distinct from ((s->'subscriptions'->0)-'updated_at')
 or (select to_jsonb(t)-'updated_at' from public.checkout_intents t where clinic_id=cid) is distinct from ((s->'checkout'->0)-'updated_at')
 then raise exception 'RESTORE_UNVERIFIED'; end if;
end $rollback$;
