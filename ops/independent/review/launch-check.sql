-- Read-only. Run separately in QA and the restricted commercial project.
-- Results are counts and states. An empty queue is not proof of provider delivery.
begin read only;
set local statement_timeout='6s';
set local lock_timeout='1s';
with exceptions as (
  select payload->>'paymentId' as payment_key, payload->>'customerId' as customer_key,
         payload->>'subscriptionId' as contract_key, payload->>'externalReference' as reference
  from public.billing_events
  where provider='asaas' and provider_environment='sandbox' and status='dead_letter'
    and error_message='PAYMENT_SUBSCRIPTION_MISSING'
), reference_summary as (
  select count(*) as unassigned, count(*) filter (where
    exists(select 1 from public.billing_payments p where p.provider_payment_id=e.payment_key) or
    exists(select 1 from public.checkout_intents c where c.provider_payment_id=e.payment_key) or
    exists(select 1 from public.billing_provider_customers c where c.provider_customer_id=e.customer_key) or
    exists(select 1 from public.billing_provider_operations o where o.provider_resource_id=e.payment_key or o.external_reference=e.reference) or
    exists(select 1 from public.account_subscriptions s where s.external_subscription_id=e.contract_key or s.external_customer_id=e.customer_key) or
    exists(select 1 from public.billing_events x where x.status='processed' and x.payload->>'paymentId'=e.payment_key)
  ) as possible_matches
  from exceptions e
), inbox as (
  select count(*) filter(where provider_environment='sandbox') as qa_events,
    count(*) filter(where provider_environment='production') as commercial_events,
    count(*) filter(where status='processed') as processed,
    count(*) filter(where status='ignored') as ignored,
    count(*) filter(where status='dead_letter') as needs_review,
    count(*) filter(where status is null or status not in ('processed','ignored','dead_letter')) as open_events
  from public.billing_events
), policy as (
  select count(*)=1 as policy_present,
    count(*)=1 and bool_and(company_invites_required and new_checkout_intents_paused) as sales_restricted,
    count(*)=1 and bool_and(legal_acceptance_required) as acceptance_required
  from public.beta_release_policy where singleton
), plans as (
  select count(*) as active_company_plans,
    count(*) filter(where currency='BRL' and monthly_price_cents>0
      and max_sessions between 1 and 3 and max_members>0 and storage_bytes>0) as valid_values,
    min(storage_bytes) as min_plan_bytes,max(storage_bytes) as max_plan_bytes
  from public.billing_plans where is_active and account_scope='company'
)
select policy.*, inbox.*, reference_summary.*, plans.*,
  (select count(*) from public.checkout_intents) as checkouts,
  (select count(*) from public.billing_payments) as payments,
  (select count(distinct document_kind) from public.list_effective_saas_legal_documents()) as effective_kinds,
  (select count(*) from public.saas_legal_acceptance_receipts) as receipts,
  (select count(*) from pg_tables where schemaname='public' and not rowsecurity) as missing_rls,
  (select count(*) from storage.buckets where public) as public_buckets,
  (select count(*) from storage.objects) as objects,
  (select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects) as used_bytes,
  (select count(*) from storage.objects where metadata->>'size' is null) as unknown_sizes,
  (select max(last_healthy_at) from public.billing_worker_health where status='ok') as last_worker_ok
from policy cross join inbox cross join reference_summary cross join plans;
rollback;
