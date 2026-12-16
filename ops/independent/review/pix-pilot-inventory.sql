-- Commercial inventory only. Aggregate output, no payloads or IDs.
-- A stored event does not prove origin, exclusive handling or approval to issue.
begin read only;
set local statement_timeout='4s';
set local lock_timeout='1s';
with receipts as (
  select count(*) as received,
    count(distinct provider_event_id) as distinct_ids,
    count(*) filter (where status='processed' and processed_at is not null) as processed,
    count(*) filter (where status='ignored') as ignored,
    count(*) filter (where status is null or status not in ('processed','ignored')) as review
  from public.billing_events
  where provider='asaas' and provider_environment='production'
)
select
  coalesce((select company_invites_required and new_checkout_intents_paused
            from public.beta_release_policy where singleton),false) as restricted,
  (select count(*) from public.clinics) as companies,
  (select count(*) from public.account_subscriptions s
   join public.billing_plans p on p.code=s.plan_code
   where p.monthly_price_cents=0 and not p.is_active
     and s.external_subscription_id is null and s.external_customer_id is null) as internal_free,
  (select count(*) from public.account_subscriptions
   where external_subscription_id is not null or external_customer_id is not null) as linked,
  (select count(*) from public.billing_plans where is_active and monthly_price_cents=500) as public_pilot_plans,
  (select count(*) from public.billing_provider_customers) as provider_customers,
  (select count(*) from public.checkout_intents) as checkouts,
  (select count(*) from public.billing_provider_operations) as operations,
  (select count(*) from public.billing_payments) as payments,
  (select count(*) from public.billing_events) as events_all,
  (select count(*) from public.billing_test_access where enabled_until>now()) as simulated_access,
  (select max(last_healthy_at) from public.billing_worker_health
   where provider_environment='production' and status='ok') as last_ok,
  receipts.*
from receipts;
rollback;
