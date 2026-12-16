-- Managed SQL session in QA only. All identities below are synthetic.
-- No persistent objects, application DML, permissions, provider calls or cron jobs.
begin;
set local statement_timeout='4s';
set local lock_timeout='1s';
set local search_path=pg_catalog,pg_temp;
create temporary table arcovya_pix_reservation (
  singleton boolean primary key check (singleton),
  clinic uuid not null,
  owner_id uuid not null,
  subscription_id uuid not null,
  customer text not null,
  cents integer not null check (cents=500),
  expires_at timestamptz not null,
  consumed_at timestamptz
) on commit drop;
create temporary table arcovya_pix_results (
  scenario text primary key, matches integer not null
) on commit drop;
do $exercise$
declare
  trial record;
  n integer;
  ref constant uuid := '11111111-1111-4111-8111-111111111111';
  actor constant uuid := '22222222-2222-4222-8222-222222222222';
  sub_id constant uuid := '33333333-3333-4333-8333-333333333333';
  other_id constant uuid := '44444444-4444-4444-8444-444444444444';
begin
  if auth.uid() is not null then raise exception 'USE_MANAGEMENT_SESSION'; end if;
  -- These are inputs of a simulation. No change to the actual policy in QA.
  insert into pg_temp.arcovya_pix_reservation values
    (true,ref,actor,sub_id,'cus_fixture',500,now()+interval '5 minutes',null);
  begin
    insert into pg_temp.arcovya_pix_reservation values
      (true,other_id,actor,sub_id,'cus_fixture',500,now()+interval '5 minutes',null);
    raise exception 'SECOND_RESERVATION';
  exception when unique_violation then null;
  end;
  for trial in
    select scenario,
      case when scenario='clinic' then other_id else ref end as clinic_id,
      case when scenario='owner' then other_id else actor end as actor_id,
      case when scenario='subscription' then other_id else sub_id end as local_id,
      case when scenario='customer' then 'cus_other' else 'cus_fixture' end as customer_id,
      case when scenario='price' then 501 else 500 end as requested,
      case when scenario='expired' then now()+interval '5 minutes' else clock_timestamp() end as attempted_at,
      scenario<>'public_sales' as paused, scenario='automatic' as automatic,
      case when scenario='count' then 2 else 1 end as payments, scenario<>'no_consent' as approved
    from unnest(array['clinic','owner','subscription','customer','price','expired',
      'public_sales','automatic','count','no_consent','first','retry']) with ordinality as s(scenario,idx)
    order by idx
  loop
    -- Single conditional write, never a SELECT followed by an unconditional UPDATE.
    update pg_temp.arcovya_pix_reservation set consumed_at=clock_timestamp()
      where singleton and consumed_at is null
        and clinic=trial.clinic_id and owner_id=trial.actor_id and subscription_id=trial.local_id
        and customer=trial.customer_id and cents=trial.requested and expires_at>trial.attempted_at
        and trial.paused is true and trial.automatic is false
        and trial.payments=1 and trial.approved is true;
    get diagnostics n=row_count;
    if n <> (case when trial.scenario='first' then 1 else 0 end) then
      raise exception 'UNEXPECTED_MATCH %',trial.scenario;
    end if;
    insert into pg_temp.arcovya_pix_results values (trial.scenario,n);
  end loop;
end $exercise$;
select count(*) as attempts, sum(matches) as reservations,
  count(*) filter(where matches=0) as denied,
  bool_and(matches=0) filter(where scenario='retry') as replay_blocked
from pg_temp.arcovya_pix_results;
rollback;
