-- Test-only. Run on a clean, disposable restore; no provider requests.
-- Dates are relative to the test clock. No runtime function is replaced.
BEGIN;
SET LOCAL TIME ZONE 'UTC';
DO $test$
DECLARE
  n integer;
  cid uuid;
  sid uuid;
  ev public.billing_events%rowtype;
  due_date date;
  paid_end timestamptz;
  paid_start timestamptz;
  first_id text;
  next_id text;
  customer_id text;
  subscription_id text;
  event_ref text;
  receipt jsonb;
BEGIN
  FOREACH n IN ARRAY ARRAY[32,31] LOOP
    due_date := current_date + n;
    paid_end := due_date::timestamptz;
    paid_start := (due_date - interval '1 month')::timestamptz;
    first_id := 'pay_1_QACalendarFirst' || n;
    next_id := 'pay_1_QACalendarNext' || n;
    customer_id := 'cus_QACalendar' || n;
    subscription_id := 'sub_QACalendar' || n;
    INSERT INTO public.clinics(name,slug)
    VALUES ('QA calendar disposable '||n,'qa-calendar-disposable-'||n) RETURNING id INTO cid;
    INSERT INTO public.account_subscriptions(scope_type,clinic_id,plan_code,status,billing_day,
      current_period_start,current_period_end,billing_provider,provider_environment,external_customer_id,external_subscription_id)
    VALUES ('company',cid,'company_initial','active',26,paid_start,paid_end,'asaas','sandbox',customer_id,subscription_id)
    RETURNING id INTO sid;
    INSERT INTO public.billing_payments(subscription_id,clinic_id,amount_cents,currency,status,provider,provider_environment,provider_payment_id,paid_at,period_start,period_end)
    VALUES (sid,cid,24900,'BRL','paid','asaas','sandbox',first_id,now(),paid_start,paid_end);
    event_ref := 'evt_QACalendarOverdue' || n;
    PERFORM public.billing_receive_asaas_event('sandbox',event_ref,'PAYMENT_OVERDUE',jsonb_build_object('paymentId',next_id));
    PERFORM * FROM public.billing_claim_asaas_events('sandbox',10);
    SELECT * INTO STRICT ev FROM public.billing_events WHERE provider_event_id=event_ref;
    BEGIN
      PERFORM public.billing_apply_asaas_payment_lifecycle(ev.id,ev.lease_token,next_id,customer_id,subscription_id,24900,due_date,'OVERDUE');
      RAISE EXCEPTION 'QA_FUTURE_OVERDUE_UNEXPECTEDLY_ACCEPTED';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM <> 'BILLING_LIFECYCLE_OVERDUE_REVIEW_REQUIRED' THEN RAISE; END IF;
    END;
    IF (SELECT status FROM public.account_subscriptions WHERE id=sid) <> 'active'
       OR (SELECT count(*) FROM public.billing_payments WHERE subscription_id=sid) <> 1 THEN
      RAISE EXCEPTION 'QA_FUTURE_OVERDUE_CHANGED_PAID_ACCESS';
    END IF;
    event_ref := 'evt_QACalendarPaid' || n;
    PERFORM public.billing_receive_asaas_event('sandbox',event_ref,'PAYMENT_RECEIVED',jsonb_build_object('paymentId',next_id));
    PERFORM * FROM public.billing_claim_asaas_events('sandbox',10);
    SELECT * INTO STRICT ev FROM public.billing_events WHERE provider_event_id=event_ref;
    IF n=32 THEN
      BEGIN
        PERFORM public.billing_apply_asaas_payment_lifecycle(ev.id,ev.lease_token,next_id,customer_id,subscription_id,24900,due_date,'RECEIVED');
        RAISE EXCEPTION 'QA_32_DAY_GUARD_UNEXPECTEDLY_ACCEPTED';
      EXCEPTION WHEN SQLSTATE 'P0001' THEN
        IF SQLERRM <> 'BILLING_LIFECYCLE_PERIOD_REVIEW_REQUIRED' THEN RAISE; END IF;
      END;
      IF (SELECT current_period_end FROM public.account_subscriptions WHERE id=sid) IS DISTINCT FROM paid_end
         OR (SELECT count(*) FROM public.billing_payments WHERE subscription_id=sid) <> 1 THEN
        RAISE EXCEPTION 'QA_32_DAY_GUARD_MUTATED_LEDGER';
      END IF;
    ELSE
      receipt := public.billing_apply_asaas_payment_lifecycle(ev.id,ev.lease_token,next_id,customer_id,subscription_id,24900,due_date,'RECEIVED');
      IF receipt->>'effect' <> 'paid'
         OR (SELECT current_period_end FROM public.account_subscriptions WHERE id=sid) IS DISTINCT FROM (due_date+interval '1 month')::timestamptz
         OR (SELECT count(*) FROM public.billing_payments WHERE subscription_id=sid AND status='paid') <> 2 THEN
        RAISE EXCEPTION 'QA_31_DAY_RENEWAL_NOT_APPLIED';
      END IF;
    END IF;
    RAISE NOTICE 'QA calendar % days: expected behavior confirmed',n;
  END LOOP;
END $test$;
ROLLBACK;
SELECT 'QA_CALENDAR_31_32_BOUNDARY_PASSED' AS result;
