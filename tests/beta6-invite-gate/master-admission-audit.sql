-- Disposable restore only; synthetic operator, no real invitations or writes.
BEGIN;
INSERT INTO auth.users(id,instance_id,aud,role,email,encrypted_password,created_at,updated_at)
VALUES ('80900000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','beta6-ordinary@example.invalid','',now(),now()),
('80900000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','beta6-master@example.invalid','',now(),now());
INSERT INTO auth.sessions(id,user_id,created_at,updated_at,aal,not_after)
VALUES ('80900000-0000-4000-8000-000000000003','80900000-0000-4000-8000-000000000002',now(),now(),'aal2',now()+interval '1 hour');
INSERT INTO public.platform_operators(user_id,enabled,enrolled_by) VALUES('80900000-0000-4000-8000-000000000002',true,'disposable beta6');
DO $$ BEGIN
 IF has_table_privilege('service_role','public.beta_release_policy','UPDATE') OR has_table_privilege('service_role','public.beta_company_invites','INSERT')
 OR has_table_privilege('authenticated','public.beta_admission_policy_audit','SELECT') OR has_function_privilege('anon','public.beta_master_set_admission_policy(boolean,boolean,boolean,boolean,text)','EXECUTE') THEN RAISE EXCEPTION 'BETA_AUDIT_PERMISSION_LEAK'; END IF;
END $$;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','80900000-0000-4000-8000-000000000001','role','authenticated','aal','aal2','exp',floor(extract(epoch from now()))::bigint+3600)::text,true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN
  PERFORM public.beta_master_get_admission_policy();
  RAISE EXCEPTION 'ORDINARY_USER_READ_POLICY';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BILLING_CANCEL_FORBIDDEN' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.beta_master_set_admission_policy(false,false,true,true,'qa_rehearsal');
  RAISE EXCEPTION 'ORDINARY_USER_PAUSED_SALES';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BILLING_CANCEL_FORBIDDEN' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','80900000-0000-4000-8000-000000000002','role','authenticated','aal','aal1','session_id','80900000-0000-4000-8000-000000000003','exp',floor(extract(epoch from now()))::bigint+3600)::text,true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN
  PERFORM public.beta_master_set_admission_policy(false,false,true,true,'qa_rehearsal');
  RAISE EXCEPTION 'AAL1_PAUSED_SALES';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BILLING_CANCEL_MFA_REQUIRED' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','80900000-0000-4000-8000-000000000002','role','authenticated','aal','aal2','session_id','80900000-0000-4000-8000-000000000003','exp',floor(extract(epoch from now()))::bigint+3600)::text,true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF public.beta_master_get_admission_policy()->>'new_checkout_intents_paused'<>'false' THEN RAISE EXCEPTION 'INITIAL_READ_FAILED'; END IF;
 IF public.beta_master_set_admission_policy(false,false,true,true,'qa_rehearsal')->>'new_checkout_intents_paused'<>'true' THEN RAISE EXCEPTION 'PAUSE_FAILED'; END IF;
 BEGIN
  PERFORM public.beta_master_set_admission_policy(false,false,true,false,'resume_after_review');
  RAISE EXCEPTION 'STALE_POLICY_CHANGED';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BETA_POLICY_STALE' THEN RAISE; END IF; END;
 IF public.beta_master_set_admission_policy(true,true,true,false,'resume_after_review')->>'new_checkout_intents_paused'<>'false' THEN RAISE EXCEPTION 'RESUME_FAILED'; END IF;
 IF NOT public.beta_master_issue_company_invite('fixture-invite@example.invalid',now()+interval '1 day') THEN RAISE EXCEPTION 'ISSUE_FAILED'; END IF;
 BEGIN
  PERFORM public.beta_master_issue_company_invite('fixture-invite@example.invalid',now()+interval '1 day');
  RAISE EXCEPTION 'DUPLICATE_INVITE_ISSUED';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BETA_INVITE_ALREADY_EXISTS' THEN RAISE; END IF; END;
 IF NOT public.beta_master_revoke_company_invite('fixture-invite@example.invalid') THEN RAISE EXCEPTION 'REVOKE_FAILED'; END IF;
 IF public.beta_master_revoke_company_invite('fixture-invite@example.invalid') THEN RAISE EXCEPTION 'DUPLICATE_REVOCATION'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beta_admission_policy_audit)<>4 OR
 EXISTS(SELECT 1 FROM public.beta_admission_policy_audit WHERE actor_user_id<>'80900000-0000-4000-8000-000000000002' OR actor_session_id<>'80900000-0000-4000-8000-000000000003')
 OR EXISTS(SELECT 1 FROM public.beta_company_invites WHERE expires_at>now()) THEN RAISE EXCEPTION 'BETA_AUDIT_INVALID'; END IF;
 IF EXISTS(SELECT 1 FROM public.beta_release_policy WHERE legal_acceptance_required) THEN RAISE EXCEPTION 'LEGAL_GATE_CHANGED'; END IF;
END $$;
ROLLBACK;
SELECT 'QA_BETA6_MASTER_MFA_ADMISSION_AUDIT_PASSED';
