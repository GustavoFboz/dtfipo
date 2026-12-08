BEGIN;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beta_release_policy)<>1 OR EXISTS(SELECT 1 FROM public.beta_release_policy WHERE company_invites_required OR new_checkout_intents_paused OR legal_acceptance_required) THEN RAISE EXCEPTION 'DEFAULT_FLAGS_NOT_OFF'; END IF;
 IF EXISTS(SELECT 1 FROM public.saas_legal_document_versions) OR EXISTS(SELECT 1 FROM public.saas_legal_acceptance_receipts) OR EXISTS(SELECT 1 FROM public.beta_company_invites) THEN RAISE EXCEPTION 'UNAUTHORIZED_SEED'; END IF;
 IF public.beta_assert_new_checkout_handoff_allowed() IS DISTINCT FROM true OR public.beta_assert_checkout_legal_accepted(NULL,NULL) IS DISTINCT FROM true THEN RAISE EXCEPTION 'DORMANT_CHECKOUT_BLOCKED'; END IF;
 IF has_function_privilege('authenticated','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE') OR has_function_privilege('anon','public.beta_assert_new_checkout_handoff_allowed()','EXECUTE') THEN RAISE EXCEPTION 'PRIVILEGED_RPC_EXPOSED'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgname IN('beta_guard_new_clinic_insert','beta_guard_checkout_intent_insert') AND NOT tgisinternal)<>2 THEN RAISE EXCEPTION 'GATE_TRIGGERS_MISSING'; END IF;
 UPDATE public.beta_release_policy SET new_checkout_intents_paused=true;
 BEGIN
  PERFORM public.beta_assert_new_checkout_handoff_allowed();
  RAISE EXCEPTION 'PAUSE_NOT_ENFORCED';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE public.beta_release_policy SET legal_acceptance_required=true;
 BEGIN
  PERFORM public.beta_assert_checkout_legal_accepted(NULL,NULL);
  RAISE EXCEPTION 'LEGAL_GATE_NOT_ENFORCED';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'QA_BETA6_FULL_RESTORE_COMPATIBILITY_PASSED';
