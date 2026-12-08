-- Support the Asaas November 2026 payment ID format. Payment identifiers
-- remain opaque. Do not change provider ownership, amount, or access checks.
DO $migration$
DECLARE
  signature text;
  target regprocedure;
  original_definition text;
  updated_definition text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'public.billing_apply_asaas_initial_payment(uuid,uuid,text,text,text,integer,date,text)',
    'public.billing_apply_asaas_payment_lifecycle(uuid,uuid,text,text,text,integer,date,text)',
    'public.billing_mark_asaas_checkout_ready(uuid,uuid,text,text,text,text,text)',
    'public.billing_suspend_asaas_expired_grace(uuid,text,text,text,text,text)',
    'public.platform_master_close_external_sandbox_test(text,text,text,boolean)',
    'public.saas_register_fixture_reconciliation_resource(uuid,uuid,text)'
  ] LOOP
    target := to_regprocedure(signature);
    IF target IS NULL THEN
      RAISE EXCEPTION 'Missing payment ID compatibility function: %', signature;
    END IF;
    original_definition := pg_get_functiondef(target);
    updated_definition := replace(original_definition, 'pay_[A-Za-z0-9]', 'pay_[A-Za-z0-9_]');
    IF original_definition = updated_definition THEN
      IF strpos(original_definition, 'pay_[A-Za-z0-9_]') = 0 THEN
        RAISE EXCEPTION 'Unexpected payment ID validation: %', signature;
      END IF;
    ELSE
      EXECUTE updated_definition;
    END IF;
  END LOOP;
END
$migration$;

ALTER TABLE public.saas_fixture_reconciliation_resources
  DROP CONSTRAINT IF EXISTS saas_fixture_reconciliation_resources_payment_id_check;
ALTER TABLE public.saas_fixture_reconciliation_resources
  ADD CONSTRAINT saas_fixture_reconciliation_resources_payment_id_check
  CHECK (payment_id ~ '^pay_[A-Za-z0-9_]+$');

NOTIFY pgrst, 'reload schema';
