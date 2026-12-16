-- For the isolated test cluster ONLY. Never a migration or an RPC.
-- The single synthetic grant is inserted by its test, never by this file.
begin;
do $$
begin
  if current_database() <> 'arcovya_pix_fixture'
     or current_setting('listen_addresses') <> ''
     or inet_server_addr() is not null
     or current_setting('cluster_name') <> 'arcovya_claim_fixture'
  then raise exception 'DISPOSABLE_CLUSTER_REQUIRED';
  end if;
end $$;
create schema arcovya_fixture;
revoke all on schema arcovya_fixture from public;
create table arcovya_fixture.grant_once (
  singleton boolean primary key check (singleton),
  clinic uuid not null,
  owner_id uuid not null,
  local_contract uuid not null,
  customer text not null check (customer='cus_fixture'),
  cents integer not null check (cents=500),
  max_payments integer not null check (max_payments=1),
  automatic boolean not null check (not automatic),
  sales_paused boolean not null check (sales_paused),
  approved_at timestamptz,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (approved_at < expires_at),
  check (consumed_at is null or
         (approved_at is not null and consumed_at >= approved_at and consumed_at < expires_at))
);
create function arcovya_fixture.claim(
  candidate uuid, actor uuid, local_id uuid, payer text, amount integer,
  installments integer, automatic_pix boolean
) returns boolean language plpgsql security invoker
set search_path = pg_catalog as $$
declare
  instant timestamptz;
begin
  -- Take the lock before sampling time. A waiter can outlive the approval.
  perform 1 from arcovya_fixture.grant_once where singleton for update;
  instant := clock_timestamp();
  update arcovya_fixture.grant_once set consumed_at = instant
   where singleton and consumed_at is null and sales_paused
     and approved_at <= instant and expires_at > instant
     and clinic=candidate and owner_id=actor and local_contract=local_id
     and customer=payer and cents=amount and max_payments=installments
     and automatic=automatic_pix;
  return found;
end $$;
revoke all on function arcovya_fixture.claim(uuid,uuid,uuid,text,integer,integer,boolean) from public;
commit;
