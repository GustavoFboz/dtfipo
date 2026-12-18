-- Read immediately before and after a separately authorized single run.
-- Only the timestamp of the health record leaves PostgreSQL. No job is started here.
begin read only;
set local statement_timeout='4s';
select clock_timestamp() as observed_at,
       (select count(*) from public.billing_worker_health where provider_environment='production') as rows,
       (select max(started_at) from public.billing_worker_health where provider_environment='production') as started_at,
       (select max(finished_at) from public.billing_worker_health where provider_environment='production') as finished_at,
       (select max(last_healthy_at) from public.billing_worker_health where provider_environment='production') as last_healthy_at,
       coalesce((select bool_and(status='ok') from public.billing_worker_health
                 where provider_environment='production'),false) as ok,
       (select count(*) from public.billing_events where provider_environment='production') as events,
       (select count(*) from public.billing_payments where provider_environment='production') as payments,
       coalesce((select company_invites_required and new_checkout_intents_paused
                 from public.beta_release_policy where singleton),false) as restricted;
rollback;
