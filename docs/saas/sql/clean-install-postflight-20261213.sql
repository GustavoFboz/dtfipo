-- Read-only gate for a NEW isolated installation after schema + beta migrations.
-- NEVER run the legacy restore against a populated target.
-- This does not create or enable billing, legal documents, or a Master user.
BEGIN READ ONLY;
SELECT
 (SELECT count(*) FROM auth.users) AS auth_users,
 (SELECT count(*) FROM public.clinics) AS companies,
 (SELECT count(*) FROM public.patients) AS patients,
 (SELECT count(*) FROM public.cases) AS cases,
 (SELECT count(*) FROM storage.objects) AS storage_objects,
 (SELECT count(*) FROM public.account_subscriptions) AS subscriptions,
 (SELECT count(*) FROM public.billing_payments) AS payments,
 (SELECT count(*) FROM public.billing_events) AS billing_events;
SELECT id, public, file_size_limit
FROM storage.buckets
WHERE id IN ('case-files','patient-files','patient-photos','dicom-files','avatars')
ORDER BY id;
SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid='public.clinics'::regclass
AND conname IN ('clinics_company_type_check','clinics_kind_check')
ORDER BY conname;
SELECT
 to_regprocedure('public.create_company_account(text,text,text,text,text[])') IS NOT NULL AS onboarding_present,
 to_regprocedure('public.beta_master_get_admission_policy()') IS NOT NULL AS master_controls_present,
 to_regprocedure('public.list_effective_saas_legal_documents()') IS NOT NULL AS legal_projection_present;
SELECT company_invites_required, legal_acceptance_required, new_checkout_intents_paused
FROM public.beta_release_policy WHERE singleton;
SELECT (SELECT count(*) FROM public.saas_legal_document_versions) AS legal_docs,
 (SELECT count(*) FROM public.saas_legal_acceptance_receipts) AS receipts,
 (SELECT count(*) FROM public.beta_company_invites) AS invites;
ROLLBACK;
