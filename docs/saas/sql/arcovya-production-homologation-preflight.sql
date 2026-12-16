-- Read-only preflight. Run only against the independently verified Arcovya-Production project.
-- No authorization to charge is implied by this result.
BEGIN READ ONLY;
SELECT jsonb_build_object(
  'sales_paused', (SELECT new_checkout_intents_paused FROM public.beta_release_policy WHERE singleton),
  'invites_required', (SELECT company_invites_required FROM public.beta_release_policy WHERE singleton),
  'official_prices_ok', (SELECT count(*)=3 FROM public.billing_plans WHERE is_active AND (code,monthly_price_cents) IN (('company_initial',27900),('company_growth',44900),('company_advanced',74900))),
  'active_company_plan_count', (SELECT count(*) FROM public.billing_plans WHERE is_active AND account_scope='company'),
  'courtesy_plan_unchanged', (SELECT count(*)=1 FROM public.billing_plans WHERE code='arcovya_test_courtesy' AND NOT is_active AND monthly_price_cents=0),
  'events', (SELECT count(*) FROM public.billing_events),
  'payments', (SELECT count(*) FROM public.billing_payments),
  'checkouts', (SELECT count(*) FROM public.checkout_intents),
  'asaas_subscriptions', (SELECT count(*) FROM public.account_subscriptions WHERE billing_provider='asaas'),
  'active_cron', (SELECT count(*) FROM cron.job WHERE active),
  'production_worker_healthy_record', (SELECT count(*) FROM public.billing_worker_health WHERE provider_environment='production' AND status='ok')
) AS homologation_preflight;
ROLLBACK;
