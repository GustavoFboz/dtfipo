-- Restricted QA only. Run the entire file in one request. No provider calls.
-- No global queue claim. Only a freshly generated event can get a test lease.
-- Both the private subtransaction and the outer transaction must roll back.
begin;
set local lock_timeout = '1s';
set local statement_timeout = '12s';
set local timezone = 'UTC';
do $qa$
declare
  tag text := replace(gen_random_uuid()::text,'-','');
  actor uuid;
  stranger uuid := gen_random_uuid();
  tenant uuid;
  sid uuid;
  intent uuid;
  customer text;
  contract text;
  initial text;
  renewal text;
  eid text;
  invoice text;
  etype text;
  state text;
  step integer;
  e public.billing_events%rowtype;
  cfg record;
  amount integer;
  payload jsonb;
  due date;
  late date := current_date - 1;
  paid_through timestamptz := (late + interval '1 month')::timestamptz;
  completed integer := 0;
  denied integer := 0;
  ids uuid[] := array[stranger];
begin
  if to_regnamespace('df_qa_onboarding_backup') is null
    or not exists(select 1 from public.billing_worker_health where provider_environment='sandbox')
    or exists(select 1 from public.billing_worker_health where provider_environment='production')
    or exists(select 1 from public.billing_events where provider_environment='production')
    or not exists(select 1 from public.beta_release_policy where singleton
         and not company_invites_required and not new_checkout_intents_paused)
    or exists(select 1 from public.billing_payments where provider_environment='production')
    then raise exception 'QA_ONLY'; end if;

  begin
    -- The 279 BRL price uses a synthetic plan. Never change a real catalog row.
    insert into public.billing_plans
      (code,account_scope,name,monthly_price_cents,currency,max_sessions,max_members,storage_bytes,is_active)
    select 'qa_'||tag,'company','QA isolated offer',27900,'BRL',max_sessions,max_members,storage_bytes,true
    from public.billing_plans where code='company_initial' and is_active and account_scope='company';
    for cfg in
      select p.code,p.monthly_price_cents,p.storage_bytes from public.billing_plans p
      join (values ('company_initial',500),('qa_'||tag,27900),
            ('company_growth',44900),('company_advanced',74900)) v(code,cents)
        on p.code=v.code and p.monthly_price_cents=v.cents
      where p.account_scope='company' and p.currency='BRL' and p.is_active
      order by p.monthly_price_cents
    loop
      actor := gen_random_uuid(); tenant := gen_random_uuid(); sid := gen_random_uuid();
      intent := gen_random_uuid(); ids := array_append(ids,actor);
      amount := cfg.monthly_price_cents;
      customer := 'cus_'||tag||amount; contract := 'sub_'||tag||amount;
      initial := 'pay_1_'||tag||'a'||amount; renewal := 'pay_'||tag||'b'||amount;
      insert into auth.users(id,instance_id,aud,role,email,encrypted_password,created_at,updated_at)
        values(actor,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
               'qa-cycle-'||actor::text||'@example.invalid','',now(),now());
      insert into public.clinics(id,name,owner_id) values(tenant,'QA cycle '||tag,actor);
      insert into public.account_subscriptions
        (id,scope_type,clinic_id,plan_code,status,billing_day,billing_provider,provider_environment,
         external_customer_id,external_subscription_id,billing_cycle)
        values(sid,'company',tenant,cfg.code,'pending_checkout',15,'asaas','sandbox',customer,contract,'MONTHLY');
      insert into public.checkout_intents(id,user_id,clinic_id,subscription_id,plan_code,amount_cents,currency,status,expires_at)
        values(intent,actor,tenant,sid,cfg.code,amount,'BRL','pending',now()+interval '1 hour');
      begin
        perform public.billing_mark_asaas_checkout_ready(intent,stranger,'sandbox',customer,contract,initial,
                  'https://sandbox.asaas.com/i/'||tag);
        raise exception 'FOREIGN_CHECKOUT_ACCEPTED';
      exception when raise_exception then
        if sqlerrm<>'BILLING_CHECKOUT_FORBIDDEN' then raise; end if;
        denied:=denied+1;
      end;
      perform public.billing_mark_asaas_checkout_ready(intent,actor,'sandbox',customer,contract,initial,
                'https://sandbox.asaas.com/i/'||tag);
      if not exists(select 1 from public.account_subscriptions where id=sid and status='pending_checkout')
         or exists(select 1 from public.billing_payments where subscription_id=sid)
        then raise exception 'LINK_GRANTED_ACCESS'; end if;

      for step in 1..7 loop
        etype := (array['PAYMENT_RECEIVED','PAYMENT_CONFIRMED','PAYMENT_OVERDUE',
          'PAYMENT_RECEIVED','PAYMENT_CONFIRMED','SUBSCRIPTION_INACTIVATED','PAYMENT_REFUNDED'])[step];
        state := (array['RECEIVED','CONFIRMED','OVERDUE','RECEIVED','CONFIRMED','INACTIVE','REFUNDED'])[step];
        eid := 'evt_'||tag||'_'||amount||'_'||step;
        invoice := case when step<=2 then initial else renewal end;
        due := case when step<=2 then current_date else late end;
        payload := jsonb_build_object('subscriptionId',contract,'customerId',customer,
                    'externalReference','dentalflow:subscription:'||sid);
        if step<>6 then payload:=payload||jsonb_build_object('paymentId',invoice); end if;
        if public.billing_receive_asaas_event('sandbox',eid,etype,payload) is not true
           then raise exception 'EVENT_NOT_STORED'; end if;
        if public.billing_receive_asaas_event('sandbox',eid,etype,payload) is not false
           then raise exception 'DUPLICATE_EVENT_ACCEPTED'; end if;
        update public.billing_events as be set status='processing',attempt_count=1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '90 seconds'
          where provider='asaas' and provider_environment='sandbox' and provider_event_id=eid
            and status='received' and be.payload->>'subscriptionId'=contract
          returning * into strict e;

        if step in (1,3,4) then
          begin
            perform public.billing_apply_asaas_payment_lifecycle(e.id,e.lease_token,invoice,customer,contract,
                                                               amount-1,due,state);
            raise exception 'WRONG_AMOUNT_ACCEPTED';
          exception when raise_exception then
            if sqlerrm is distinct from (case when step=1 then 'BILLING_PAYMENT_INTENT_MISMATCH'
                                      else 'BILLING_LIFECYCLE_PLAN_MISMATCH' end) then raise; end if;
            denied:=denied+1;
          end;
          begin
            perform public.billing_apply_asaas_payment_lifecycle(e.id,e.lease_token,invoice,'cus_other',contract,
                                                               amount,due,state);
            raise exception 'WRONG_CUSTOMER_ACCEPTED';
          exception when raise_exception then
            if sqlerrm is distinct from (case when step=1 then 'BILLING_PAYMENT_OWNERSHIP_MISMATCH'
                                      else 'BILLING_LIFECYCLE_OWNERSHIP_MISMATCH' end) then raise; end if;
            denied:=denied+1;
          end;
        end if;

        if step=6 then
          perform public.billing_apply_asaas_subscription_lifecycle(e.id,e.lease_token,contract,customer,
                    'dentalflow:subscription:'||sid,amount,'MONTHLY',state);
        else
          perform public.billing_apply_asaas_payment_lifecycle(e.id,e.lease_token,invoice,customer,contract,
                                                             amount,due,state);
        end if;
        if not exists(select 1 from public.billing_events where id=e.id and status='processed'
                      and processed_at is not null and lease_token is null)
          then raise exception 'EVENT_NOT_PROCESSED'; end if;
        if step<=2 then
          if not exists(select 1 from public.checkout_intents where id=intent and status='paid')
             or not exists(select 1 from public.account_subscriptions where id=sid and status='active'
                           and current_period_end=current_date+interval '1 month')
             or (select count(*) from public.billing_payments where subscription_id=sid)<>1
            then raise exception 'FIRST_PERIOD_INVALID'; end if;
          if step=2 then
            -- Move only the fixture's paid-through boundary so the next bill is overdue.
            update public.billing_payments set period_start=late-interval '1 month',period_end=late
               where subscription_id=sid and provider_payment_id=initial;
            update public.account_subscriptions set current_period_start=late-interval '1 month',
              current_period_end=late where id=sid;
          end if;
        elsif step=3 then
          if not exists(select 1 from public.account_subscriptions where id=sid and status='past_due'
                        and grace_until=late+interval '7 days')
             or public.billing_suspend_asaas_expired_grace(sid,'sandbox',renewal,customer,contract,'OVERDUE') is not false
            then raise exception 'GRACE_FAILED'; end if;
          update public.account_subscriptions set grace_until=now()-interval '1 second' where id=sid;
          if public.billing_suspend_asaas_expired_grace(sid,'sandbox',renewal,'cus_other',contract,'OVERDUE') is not false
            then raise exception 'FOREIGN_SUSPENSION'; end if;
          denied:=denied+1;
          if public.billing_suspend_asaas_expired_grace(sid,'sandbox',renewal,customer,contract,'OVERDUE') is not true
            then raise exception 'SUSPENSION_FAILED'; end if;
          if not exists(select 1 from public.account_subscriptions where id=sid and status='suspended')
            then raise exception 'STATE_NOT_SUSPENDED'; end if;
        elsif step in (4,5) then
          if not exists(select 1 from public.account_subscriptions where id=sid and status='active'
                        and current_period_end=paid_through and grace_until is null)
            or (select count(*) from public.billing_payments where subscription_id=sid and status='paid'
                and amount_cents=amount and clinic_id=tenant)<>2
            then raise exception 'RENEWAL_FAILED'; end if;
        elsif step=6 then
          if not exists(select 1 from public.account_subscriptions where id=sid and status='canceled'
                        and current_period_end=paid_through and canceled_at is not null)
            then raise exception 'CANCEL_FAILED'; end if;
        elsif step=7 then
          if not exists(select 1 from public.account_subscriptions where id=sid and status='canceled'
                        and current_period_end=late)
            or not exists(select 1 from public.billing_payments where subscription_id=sid
                          and provider_payment_id=renewal and status='refunded')
            or (select count(*) from public.billing_payments where subscription_id=sid)<>2
            then raise exception 'REFUND_FAILED'; end if;
        end if;
      end loop;
      stranger:=actor;
      completed:=completed+1;
    end loop;
    if completed<>4 or denied<>32 then raise exception 'QA_COVERAGE_INCOMPLETE'; end if;
    raise exception using errcode='ZQ018',message='UNDO_SYNTHETIC_CYCLE';
  exception when sqlstate 'ZQ018' then
    if sqlerrm<>'UNDO_SYNTHETIC_CYCLE' then raise; end if;
  end;

  if completed<>4 or denied<>32 or exists(select 1 from auth.users where id=any(ids))
    or exists(select 1 from public.clinics where owner_id=any(ids))
    or exists(select 1 from public.billing_plans where code='qa_'||tag)
    or exists(select 1 from public.checkout_intents where user_id=any(ids))
    or exists(select 1 from public.account_subscriptions where position(tag in external_subscription_id)>0)
    or exists(select 1 from public.billing_events where position(tag in provider_event_id)>0)
    or exists(select 1 from public.billing_payments where position(tag in provider_payment_id)>0)
    then raise exception 'QA_ROLLBACK_FAILED'; end if;
end $qa$;
select 'QA_BILLING_CYCLE_OK' as result, 4 as simulated_contracts, 28 as events_processed,
       28 as duplicate_events_denied, 32 as invalid_requests_denied, 0 as fixtures_kept;
rollback;
