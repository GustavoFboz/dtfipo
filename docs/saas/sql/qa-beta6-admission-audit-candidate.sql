-- Candidate for full disposable schema only. Reuses the existing Master
-- authenticated AAL2 + live Auth session boundary. No seed or policy activation.
BEGIN;
CREATE TABLE public.beta_admission_policy_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_user_id uuid NOT NULL,
 actor_session_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN ('policy_change','invite_issue','invite_revoke')),
 reason_code text NOT NULL CHECK(reason_code IN ('incident','maintenance','pilot_capacity','resume_after_review','qa_rehearsal','invite_management')),
 old_state jsonb,
 new_state jsonb,
 invite_sha256 text CHECK(invite_sha256 IS NULL OR invite_sha256 ~ '^[a-f0-9]{64}$'),
 occurred_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((action='policy_change' AND old_state IS NOT NULL AND new_state IS NOT NULL AND invite_sha256 IS NULL)
 OR (action IN ('invite_issue','invite_revoke') AND old_state IS NULL AND new_state IS NULL AND invite_sha256 IS NOT NULL))
);
ALTER TABLE public.beta_admission_policy_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.beta_admission_policy_audit FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.beta_admission_policy_audit TO service_role;
-- Avoid unaudited changes via public API/service role; DB owner remains a
-- privileged migration/recovery boundary. Legal flag remains DBA-only.
REVOKE UPDATE ON public.beta_release_policy FROM service_role;
REVOKE INSERT,UPDATE,DELETE ON public.beta_company_invites FROM service_role;
CREATE OR REPLACE FUNCTION public.beta_master_set_admission_policy(
 p_expected_invites boolean,p_expected_paused boolean,p_require_invites boolean,p_pause_sales boolean,p_reason_code text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $f$
DECLARE
 sid uuid; oldrow public.beta_release_policy%ROWTYPE; old_state jsonb; new_state jsonb;
BEGIN
 sid:=public.billing_cancel_master_identity();
 IF p_expected_invites IS NULL OR p_expected_paused IS NULL OR p_require_invites IS NULL OR p_pause_sales IS NULL
 OR p_reason_code IS NULL OR p_reason_code NOT IN ('incident','maintenance','pilot_capacity','resume_after_review','qa_rehearsal') THEN
  RAISE EXCEPTION 'BETA_POLICY_INVALID';
 END IF;
 SELECT * INTO oldrow FROM public.beta_release_policy WHERE singleton FOR UPDATE;
 IF NOT FOUND OR oldrow.company_invites_required IS DISTINCT FROM p_expected_invites
 OR oldrow.new_checkout_intents_paused IS DISTINCT FROM p_expected_paused THEN
  RAISE EXCEPTION 'BETA_POLICY_STALE';
 END IF;
 old_state:=jsonb_build_object('company_invites_required',oldrow.company_invites_required,'new_checkout_intents_paused',oldrow.new_checkout_intents_paused);
 new_state:=jsonb_build_object('company_invites_required',p_require_invites,'new_checkout_intents_paused',p_pause_sales);
 IF old_state=new_state THEN RETURN new_state; END IF;
 UPDATE public.beta_release_policy SET company_invites_required=p_require_invites,new_checkout_intents_paused=p_pause_sales,updated_at=now() WHERE singleton;
 INSERT INTO public.beta_admission_policy_audit(actor_user_id,actor_session_id,action,reason_code,old_state,new_state)
 VALUES(auth.uid(),sid,'policy_change',p_reason_code,old_state,new_state);
 RETURN new_state;
END $f$;
REVOKE ALL ON FUNCTION public.beta_master_set_admission_policy(boolean,boolean,boolean,boolean,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.beta_master_set_admission_policy(boolean,boolean,boolean,boolean,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.beta_master_issue_company_invite(p_email text,p_expires_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $f$
DECLARE sid uuid; normalized text; digest text;
BEGIN
 sid:=public.billing_cancel_master_identity();
 normalized:=lower(btrim(coalesce(p_email,'')));
 IF length(normalized)>254 OR normalized !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 OR p_expires_at IS NULL OR p_expires_at<=now() OR p_expires_at>now()+interval '30 days' THEN
  RAISE EXCEPTION 'BETA_INVITE_INVALID';
 END IF;
 digest:=encode(sha256(convert_to(normalized,'UTF8')),'hex');
 INSERT INTO public.beta_company_invites(email_sha256,expires_at) VALUES(digest,p_expires_at)
 ON CONFLICT(email_sha256) DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'BETA_INVITE_ALREADY_EXISTS'; END IF;
 INSERT INTO public.beta_admission_policy_audit(actor_user_id,actor_session_id,action,reason_code,invite_sha256)
 VALUES(auth.uid(),sid,'invite_issue','invite_management',digest);
 RETURN true;
END $f$;
REVOKE ALL ON FUNCTION public.beta_master_issue_company_invite(text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.beta_master_issue_company_invite(text,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.beta_master_revoke_company_invite(p_email text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $f$
DECLARE sid uuid; digest text;
BEGIN
 sid:=public.billing_cancel_master_identity();
 IF p_email IS NULL OR length(p_email)>254 THEN RAISE EXCEPTION 'BETA_INVITE_INVALID'; END IF;
 digest:=encode(sha256(convert_to(lower(btrim(p_email)),'UTF8')),'hex');
 UPDATE public.beta_company_invites SET expires_at=now()
 WHERE email_sha256=digest AND redeemed_by IS NULL AND (expires_at IS NULL OR expires_at>now());
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.beta_admission_policy_audit(actor_user_id,actor_session_id,action,reason_code,invite_sha256)
 VALUES(auth.uid(),sid,'invite_revoke','invite_management',digest);
 RETURN true;
END $f$;
REVOKE ALL ON FUNCTION public.beta_master_revoke_company_invite(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.beta_master_revoke_company_invite(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.beta_master_get_admission_policy()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $f$
DECLARE state jsonb;
BEGIN
 PERFORM public.billing_cancel_master_identity();
 SELECT jsonb_build_object('company_invites_required',company_invites_required,'new_checkout_intents_paused',new_checkout_intents_paused)
 INTO state FROM public.beta_release_policy WHERE singleton;
 IF state IS NULL THEN RAISE EXCEPTION 'BETA_POLICY_UNAVAILABLE'; END IF;
 RETURN state;
END $f$;
REVOKE ALL ON FUNCTION public.beta_master_get_admission_policy() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.beta_master_get_admission_policy() TO authenticated;
COMMIT;
