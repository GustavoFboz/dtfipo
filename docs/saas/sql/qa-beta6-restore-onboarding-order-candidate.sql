-- Disposable QA restore compatibility candidate only.
-- Preserve the legacy privilege trigger and the current storage/profile guard.
-- Reorder existing account setup so a CEO membership precedes profile linkage.
-- No grants, flags, or authorization predicates are changed.
DO $fix$
DECLARE d text; p_start integer; m_start integer; s_start integer; patched text;
BEGIN
 SELECT pg_get_functiondef('public.create_company_account(text,text,text,text,text[])'::regprocedure) INTO STRICT d;
 p_start:=strpos(lower(d),'insert into public.profiles(id,full_name,role,account_subtype,account_type,is_default_admin,clinic_id)');
 m_start:=strpos(lower(d),'insert into public.clinic_members(clinic_id,user_id,role,status,invited_by,decided_by,decided_at,access_source)');
 s_start:=strpos(lower(d),'insert into public.account_subscriptions(scope_type,clinic_id,plan_code,status,billing_day)');
 IF p_start=0 OR m_start=0 OR s_start=0 OR s_start<=greatest(p_start,m_start) THEN RAISE EXCEPTION 'ONBOARDING_ORDER_UNRECOGNIZED'; END IF;
 IF m_start<p_start THEN RETURN; END IF;
 IF substring(d from m_start for s_start-m_start) NOT LIKE '%on conflict(clinic_id,user_id) do nothing;%' THEN RAISE EXCEPTION 'ONBOARDING_MEMBERSHIP_UNRECOGNIZED'; END IF;
 IF substring(d from p_start for m_start-p_start) NOT LIKE '%clinic_id=cid,updated_at=now();%' THEN RAISE EXCEPTION 'ONBOARDING_PROFILE_UNRECOGNIZED'; END IF;
 patched:=substring(d from 1 for p_start-1)||substring(d from m_start for s_start-m_start)||substring(d from p_start for m_start-p_start)||substring(d from s_start);
 EXECUTE patched;
END $fix$;
