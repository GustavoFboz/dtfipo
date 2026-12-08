-- READ ONLY. Run BEFORE publishing the matching application revision.
BEGIN READ ONLY;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beta_release_policy)<>1 OR EXISTS(
 SELECT 1 FROM public.beta_release_policy WHERE company_invites_required OR new_checkout_intents_paused OR legal_acceptance_required) THEN
  RAISE EXCEPTION 'BETA6_FLAGS_NOT_DORMANT';
 END IF;
 IF EXISTS(SELECT 1 FROM public.saas_legal_document_versions) OR EXISTS(SELECT 1 FROM public.saas_legal_acceptance_receipts)
 OR EXISTS(SELECT 1 FROM public.beta_company_invites) OR EXISTS(SELECT 1 FROM public.beta_admission_policy_audit) THEN
  RAISE EXCEPTION 'BETA6_UNEXPECTED_RECORDS';
 END IF;
 IF public.beta_assert_new_checkout_handoff_allowed() IS DISTINCT FROM true
 OR public.beta_assert_checkout_legal_accepted(NULL,NULL) IS DISTINCT FROM true
 OR EXISTS(SELECT 1 FROM public.list_effective_saas_legal_documents()) THEN
  RAISE EXCEPTION 'BETA6_DORMANT_HANDOFF_INVALID';
 END IF;
 IF has_function_privilege('anon','public.beta_master_set_admission_policy(boolean,boolean,boolean,boolean,text)','EXECUTE')
 OR has_function_privilege('authenticated','public.beta_assert_checkout_legal_accepted(uuid,uuid)','EXECUTE')
 OR has_function_privilege('anon','public.record_saas_legal_acceptance(uuid,text,uuid)','EXECUTE')
 OR NOT has_function_privilege('anon','public.list_effective_saas_legal_documents()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.beta_master_get_admission_policy()','EXECUTE')
 OR has_table_privilege('service_role','public.beta_release_policy','UPDATE')
 OR has_table_privilege('service_role','public.beta_company_invites','INSERT')
 OR has_column_privilege('authenticated','public.saas_legal_document_versions','approved_by','SELECT')
 OR has_table_privilege('authenticated','public.saas_legal_acceptance_receipts','SELECT') THEN
  RAISE EXCEPTION 'BETA6_PERMISSION_BOUNDARY_INVALID';
 END IF;
 IF EXISTS(SELECT 1 FROM public.account_subscriptions WHERE provider_environment='production')
 OR EXISTS(SELECT 1 FROM public.billing_events WHERE provider_environment='production')
 OR EXISTS(SELECT 1 FROM public.billing_provider_operations WHERE provider_environment='production') THEN
  RAISE EXCEPTION 'BETA6_PRODUCTION_DATA_PRESENT';
 END IF;
END $$;
SELECT 'BETA6_QA_POSTFLIGHT_OK' AS result,
 (SELECT count(*) FROM public.account_subscriptions WHERE provider_environment='sandbox') AS sandbox_subscriptions,
 (SELECT count(*) FROM public.billing_payments WHERE provider_environment='sandbox' AND status='paid') AS sandbox_paid_rows,
 (SELECT coalesce(sum(amount_cents),0) FROM public.billing_payments WHERE provider_environment='sandbox' AND status='paid') AS sandbox_paid_cents,
 (SELECT count(*) FROM public.billing_events WHERE provider_environment='sandbox') AS sandbox_events;
COMMIT;
