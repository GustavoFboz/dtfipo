-- READ ONLY. Run exclusively against independently identified DentalFlow QA.
-- Do not infer QA identity solely from these data checks.
BEGIN READ ONLY;
DO $$ BEGIN
 IF to_regclass('public.clinics') IS NULL OR to_regclass('public.checkout_intents') IS NULL
 OR to_regprocedure('public.billing_cancel_master_identity()') IS NULL
 OR to_regclass('public.platform_operators') IS NULL THEN
  RAISE EXCEPTION 'BETA6_BASELINE_MISSING';
 END IF;
 IF EXISTS(SELECT 1 FROM public.account_subscriptions WHERE provider_environment='production')
 OR EXISTS(SELECT 1 FROM public.billing_provider_operations WHERE provider_environment='production')
 OR EXISTS(SELECT 1 FROM public.billing_events WHERE provider_environment='production') THEN
  RAISE EXCEPTION 'BETA6_PRODUCTION_DATA_PRESENT';
 END IF;
 IF to_regclass('public.beta_release_policy') IS NOT NULL
 OR to_regclass('public.beta_company_invites') IS NOT NULL
 OR to_regclass('public.saas_legal_document_versions') IS NOT NULL
 OR to_regclass('public.saas_legal_acceptance_receipts') IS NOT NULL
 OR to_regclass('public.beta_admission_policy_audit') IS NOT NULL THEN
  RAISE EXCEPTION 'BETA6_EXISTING_OR_PARTIAL_SCHEMA_REVIEW_REQUIRED';
 END IF;
END $$;
SELECT 'BETA6_QA_PREFLIGHT_OK' AS result,
 (SELECT count(*) FROM public.account_subscriptions WHERE provider_environment='sandbox') AS sandbox_subscriptions,
 (SELECT count(*) FROM public.billing_payments WHERE provider_environment='sandbox' AND status='paid') AS sandbox_paid_rows,
 (SELECT coalesce(sum(amount_cents),0) FROM public.billing_payments WHERE provider_environment='sandbox' AND status='paid') AS sandbox_paid_cents,
 (SELECT count(*) FROM public.billing_events WHERE provider_environment='sandbox') AS sandbox_events;
COMMIT;
