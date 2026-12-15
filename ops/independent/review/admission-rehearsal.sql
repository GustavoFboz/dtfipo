-- No company, checkout, user, payment or invite rows are created in public tables.
-- Run only with a management connection that has no application user.
begin;
set local statement_timeout='4s';
set local lock_timeout='1s';
create temporary table arcovya_guard_clinic_probe(owner_id uuid) on commit drop;
create temporary table arcovya_guard_checkout_probe(marker integer) on commit drop;
create trigger test_invite before insert on pg_temp.arcovya_guard_clinic_probe for each row execute function public.beta_guard_new_clinic_insert();
create trigger test_pause before insert on pg_temp.arcovya_guard_checkout_probe for each row execute function public.beta_guard_checkout_intent_insert();
do $checks$
begin
 if auth.uid() is not null then raise exception 'requires actor-free session'; end if;
 begin
  insert into pg_temp.arcovya_guard_clinic_probe values(null);
  raise exception 'missing invite guard';
 exception when insufficient_privilege then
  if sqlerrm <> 'BETA_COMPANY_INVITATION_REQUIRED' then raise; end if;
 end;
 begin
  insert into pg_temp.arcovya_guard_checkout_probe values(1);
  raise exception 'missing sale guard';
 exception when insufficient_privilege then
  if sqlerrm <> 'BETA_NEW_CHECKOUTS_PAUSED' then raise; end if;
 end;
  begin
    perform public.beta_assert_new_checkout_handoff_allowed();
    raise exception 'missing handoff guard';
  exception when insufficient_privilege then
    if sqlerrm <> 'BETA_NEW_CHECKOUTS_PAUSED' then raise; end if;
  end;
end $checks$;
select 'BOTH_GUARDS_DENIED' as result, (select count(*) from pg_temp.arcovya_guard_clinic_probe) as admitted,(select count(*) from pg_temp.arcovya_guard_checkout_probe) as started;
rollback;
