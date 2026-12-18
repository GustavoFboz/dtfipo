-- Run separately on QA or commercial. Keep all provider references inside PostgreSQL.
-- This checks the local ledger against the inbox. It cannot confirm bank settlement.
begin read only;
set local statement_timeout='6s';
set local lock_timeout='1s';
with payments as (
  select p.id, p.provider_environment env, p.provider_payment_id ref, p.subscription_id sid,
    p.clinic_id, p.checkout_intent_id, p.amount_cents, p.currency, p.period_start, p.period_end,
    lag(p.period_end) over(partition by p.provider_environment,p.subscription_id
      order by p.period_start,p.id) previous_end,
    count(*) over(partition by p.provider_environment,p.provider_payment_id) ledger_rows
  from public.billing_payments p where p.provider='asaas' and p.status='paid'
), results as (
  select p.*, s.status sub_status, s.billing_cycle, s.external_subscription_id is not null and
    s.clinic_id=p.clinic_id and s.billing_provider='asaas' as contract_ok,
    ci.id is not null and ci.amount_cents=p.amount_cents and ci.currency=p.currency and
      ci.plan_code=s.plan_code and ci.status='paid' and ci.provider_payment_id=p.ref and
      ci.clinic_id=p.clinic_id and ci.subscription_id=p.sid as checkout_ok,
    counts.*
  from payments p
  left join public.account_subscriptions s on s.id=p.sid and s.provider_environment=p.env
  left join public.checkout_intents ci on ci.id=p.checkout_intent_id and ci.provider_environment=p.env
  cross join lateral (
    select count(*) filter(where e.payload->>'source' is null and
        e.payload->>'subscriptionId'=s.external_subscription_id and
        e.payload->>'customerId'=s.external_customer_id and
        e.provider_event_id like 'evt\_%' escape '\' and e.processed_at is not null) as inbound,
      count(*) filter(where e.payload->>'source'='reconciliation') as recoveries
    from public.billing_events e
    where e.provider='asaas' and e.provider_environment=p.env and e.status='processed'
      and e.event_type in ('PAYMENT_RECEIVED','PAYMENT_CONFIRMED') and e.payload->>'paymentId'=p.ref
  ) counts
), environments as (
  select distinct provider_environment env from public.billing_worker_health
  union select env from payments
)
select env, count(id) as paid_rows, count(distinct sid) as contracts,
  count(id) filter(where checkout_ok) as checkout_matches,
  count(id) filter(where checkout_intent_id is null and period_start=previous_end
                     and period_end>period_start) as contiguous_renewals,
  count(id) filter(where contract_ok and inbound>0 and ledger_rows=1 and currency='BRL'
                     and amount_cents>0 and period_end>period_start) as linked_inbox,
  count(id) filter(where recoveries>0 and inbound>0 and ledger_rows=1) as recovered_once,
  count(id) filter(where ledger_rows>1) as duplicate_rows,
  count(distinct sid) filter(where sub_status='canceled') as canceled_contracts,
  (select count(*) from public.billing_events e where e.provider='asaas'
    and e.provider_environment=env and e.status='dead_letter') as review_items
from environments left join results using(env) group by env order by env;
rollback;
