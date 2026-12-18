-- Hosted projects only. Use one atomic transaction. Stop on drift. Preserve roles, history and rollout flags.
set local lock_timeout='2s';
do $revision$
begin
  if encode(sha256(convert_to(pg_get_functiondef('public.record_saas_legal_acceptance(uuid,text,uuid)'::regprocedure),'UTF8')),'hex')
        is distinct from '6d9be2eb1469945723686062c49beb329ffca7f4682f6a7b9dac07ef3c302df4'
     or encode(sha256(convert_to(pg_get_functiondef('public.beta_assert_checkout_legal_accepted(uuid,uuid)'::regprocedure),'UTF8')),'hex')
        is distinct from '531c6bef8409b91de3c0ed4a8426bbec7cf4461fcc8bce581a140a07be54dc13'
    then raise exception 'REVIEW_LEGAL_FUNCTION_REVISION'; end if;
  if has_function_privilege('anon','public.record_saas_legal_acceptance(uuid,text,uuid)','EXECUTE')
    or not has_function_privilege('authenticated','public.record_saas_legal_acceptance(uuid,text,uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    or has_function_privilege('anon','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    or not has_function_privilege('service_role','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    then raise exception 'REVIEW_LEGAL_FUNCTION_GRANTS'; end if;
end $revision$;

CREATE OR REPLACE FUNCTION public.record_saas_legal_acceptance(p_document_version_id uuid, p_expected_sha256 text, p_clinic_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE v_actor uuid; v_document public.saas_legal_document_versions%ROWTYPE;
 v_receipt public.saas_legal_acceptance_receipts%ROWTYPE;
BEGIN
 v_actor:=auth.uid();
 IF auth.role() IS DISTINCT FROM 'authenticated' OR v_actor IS NULL OR
    p_clinic_id IS NULL OR p_expected_sha256 IS NULL OR
    p_expected_sha256 !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 -- The actual legal representative must be owner of the selected clinic.
 -- Caller-provided clinic_id NEVER grants membership or authority.
 IF NOT EXISTS(SELECT 1 FROM public.clinics c
   WHERE c.id=p_clinic_id AND c.owner_id=v_actor) THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 SELECT * INTO v_document FROM public.saas_legal_document_versions
 WHERE id=p_document_version_id AND status='published'
   AND document_kind IN ('saas_terms','dpa')
   AND body_sha256=p_expected_sha256 AND published_at<=now()
   AND id=(
     SELECT latest.id
     FROM public.saas_legal_document_versions AS latest
     WHERE latest.document_kind=saas_legal_document_versions.document_kind
       AND latest.status='published' AND latest.published_at<=now()
     ORDER BY latest.published_at DESC, latest.created_at DESC, latest.id DESC
     LIMIT 1
   );
 IF NOT FOUND THEN
  RAISE EXCEPTION 'SAAS_LEGAL_DOCUMENT_NOT_APPROVED' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.saas_legal_acceptance_receipts(
   document_version_id,actor_user_id,clinic_id,document_sha256)
 VALUES(v_document.id,v_actor,p_clinic_id,v_document.body_sha256)
 ON CONFLICT(document_version_id,actor_user_id,clinic_id) DO NOTHING;
 SELECT * INTO v_receipt FROM public.saas_legal_acceptance_receipts
 WHERE document_version_id=v_document.id AND actor_user_id=v_actor
   AND clinic_id=p_clinic_id;
 IF v_receipt.id IS NULL OR v_receipt.document_sha256<>v_document.body_sha256 THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_CONFLICT' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('receipt_id',v_receipt.id,'document_version_id',v_document.id,
    'document_sha256',v_receipt.document_sha256,'clinic_id',v_receipt.clinic_id,
    'actor_id',v_receipt.actor_user_id,'accepted_at',v_receipt.accepted_at);
END $function$;

CREATE OR REPLACE FUNCTION public.beta_assert_checkout_legal_accepted(p_checkout_intent_id uuid, p_actor_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_required boolean;
  v_clinic uuid;
  v_accepted integer;
BEGIN
  SELECT legal_acceptance_required INTO v_required
    FROM public.beta_release_policy WHERE singleton = true;
  IF v_required IS FALSE THEN RETURN true; END IF;
  -- Null/missing policy is a denial, never an implicit waiver.
  IF v_required IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;
  SELECT ci.clinic_id INTO v_clinic
  FROM public.checkout_intents ci
  JOIN public.clinics c ON c.id=ci.clinic_id
  WHERE ci.id=p_checkout_intent_id AND ci.user_id=p_actor_user_id
    AND c.owner_id=p_actor_user_id
    AND ci.status IN ('pending','provider_created');
  IF v_clinic IS NULL THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;

  -- Only the latest approved/published terms and DPA for this clinic/actor.
  -- A draft, a superseded version, another company's receipt, or just the
  -- privacy notice is insufficient. Last change wins only by approved dates.
  SELECT count(*) INTO v_accepted FROM (
    SELECT DISTINCT ON (document_kind) id, body_sha256
    FROM public.saas_legal_document_versions
    WHERE document_kind IN ('saas_terms','dpa') AND status='published'
      AND published_at <= now()
    ORDER BY document_kind, published_at DESC, created_at DESC, id DESC
  ) approved
  JOIN public.saas_legal_acceptance_receipts r
    ON r.document_version_id=approved.id AND r.document_sha256=approved.body_sha256
    AND r.actor_user_id=p_actor_user_id AND r.clinic_id=v_clinic;
  -- The information notice must be available, but is never a third consent.
  IF v_accepted IS DISTINCT FROM 2 OR NOT EXISTS(
    SELECT 1 FROM public.saas_legal_document_versions
    WHERE document_kind='privacy_notice' AND status='published' AND published_at<=now()
  ) THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;
  RETURN true;
END $function$;
do $revision$
begin
  if encode(sha256(convert_to(pg_get_functiondef('public.record_saas_legal_acceptance(uuid,text,uuid)'::regprocedure),'UTF8')),'hex')
        is distinct from 'a043d6c34702c51042d5f57e3eba86c2f4183820943a4776e7d13c22c14a8dd4'
     or encode(sha256(convert_to(pg_get_functiondef('public.beta_assert_checkout_legal_accepted(uuid,uuid)'::regprocedure),'UTF8')),'hex')
        is distinct from 'f65b3821390351f90ced05af729ece19d9be901573a2c49e13f6901b45079634'
    then raise exception 'REVIEW_LEGAL_FUNCTION_REVISION'; end if;
  if has_function_privilege('anon','public.record_saas_legal_acceptance(uuid,text,uuid)','EXECUTE')
    or not has_function_privilege('authenticated','public.record_saas_legal_acceptance(uuid,text,uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    or has_function_privilege('anon','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    or not has_function_privilege('service_role','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
    then raise exception 'REVIEW_LEGAL_FUNCTION_GRANTS'; end if;
end $revision$;
