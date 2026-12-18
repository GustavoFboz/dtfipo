-- Only hosted QA, one request, no external effects. An initial offer clone avoids repricing real rows.
begin;
set local lock_timeout='1s';
set local statement_timeout='15s';
do $offer$
declare
  actor uuid:=gen_random_uuid();
  rev uuid:=gen_random_uuid();
  tenant uuid;
  tag text:=replace(actor::text,'-','');
  offer record;
  sessions text[];
  req jsonb;
  replay jsonb;
  ctx jsonb;
  intent uuid;
  docs uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
  kinds text[]:=array['saas_terms','dpa','privacy_notice','saas_terms'];
  body text:=repeat('Exclusive QA content without legal effect. ',3);
  digest text:=encode(sha256(convert_to(body,'UTF8')),'hex');
  i int;
  contracts int:=0;
  refused int:=0;
begin
  if to_regnamespace('df_qa_onboarding_backup') is null
    or not exists(select 1 from public.billing_worker_health where provider_environment='sandbox')
    or exists(select 1 from public.billing_worker_health where provider_environment='production')
    or exists(select 1 from public.billing_events where provider_environment='production')
    or exists(select 1 from public.saas_legal_document_versions)
    or exists(select 1 from public.saas_legal_acceptance_receipts)
    or not exists(select 1 from public.beta_release_policy where singleton and not legal_acceptance_required
      and not new_checkout_intents_paused and not company_invites_required)
    then raise exception 'QA_ONLY_EMPTY_LEGAL_REGISTER'; end if;
  begin
    update public.beta_release_policy set legal_acceptance_required=true where singleton and
      not legal_acceptance_required and not new_checkout_intents_paused and not company_invites_required;
    if not found then raise exception 'QA_POLICY_CHANGED';end if;
    insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,encrypted_password,created_at,updated_at)
      select u,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
        'qa-offer-'||u||'@example.invalid',now(),'',now(),now() from unnest(array[actor,rev]) as test_users(u);
    insert into public.billing_plans
      (code,account_scope,name,monthly_price_cents,currency,max_sessions,max_members,storage_bytes,is_active)
      select 'qa_'||tag,'company','QA Initial',27900,'BRL',max_sessions,max_members,storage_bytes,true
      from public.billing_plans where code='company_initial' and monthly_price_cents=500 and is_active;
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor)::text,true);
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    set local role authenticated;
    req:=public.create_company_account('QA offer '||tag,'laboratory','QA Test','company_initial',array['laboratory']);
    reset role;
    tenant:=(req->>'clinic_id')::uuid;
    if tenant is null or req->>'success' is distinct from 'true' then raise exception 'QA_ACCOUNT_REQUIRED';end if;
    intent:=(req->'checkout'->>'checkout_intent_id')::uuid;
    -- First only Terms and DPA exist. Later the current notice becomes available.
    for i in 1..4 loop
      insert into public.saas_legal_document_versions
        (id,document_kind,version_label,body_markdown,body_sha256,status,approved_by,approval_reference,approved_at,published_at)
        values(docs[i],kinds[i],'2026-12-18-v'||i,body,digest,'published',rev,
          'QA_ONLY_NO_LEGAL_EFFECT',now()-interval '8 minutes',now()-(5-i)*interval '1 minute');
      if i<3 then
        set local role authenticated;
        perform public.record_saas_legal_acceptance(docs[i],digest,tenant);
        reset role;
      end if;
      if i=2 then
        begin
          set local role service_role;
          perform public.beta_assert_checkout_legal_accepted(intent,actor);
          raise exception 'QA_MISSING_NOTICE_ALLOWED';
        exception when insufficient_privilege then
          if sqlerrm<>'BETA_LEGAL_ACCEPTANCE_REQUIRED' then raise; end if;
          refused:=refused+1;
        end;
      elsif i=3 or i=4 then
        begin
          set local role authenticated;
          -- Identical hashes deliberately prove that version and kind matter.
          perform public.record_saas_legal_acceptance(case when i=3 then docs[3] else docs[1] end,digest,tenant);
          raise exception 'QA_NON_CONTRACT_OR_STALE_RECEIPT';
        exception when insufficient_privilege then
          if sqlerrm<>'SAAS_LEGAL_DOCUMENT_NOT_APPROVED' then raise; end if;
          refused:=refused+1;
        end;
        if i=4 then
          set local role authenticated;
          perform public.record_saas_legal_acceptance(docs[4],digest,tenant);
          reset role;
        end if;
      end if;
    end loop;
    if (select count(*) from public.saas_legal_acceptance_receipts)<>3
      or exists(select 1 from public.saas_legal_acceptance_receipts where document_version_id=docs[3])
      then raise exception 'QA_HISTORY_CHANGED';end if;
    for offer in select * from (values ('qa_'||tag,27900,1,8),
      ('company_growth',44900,2,20),('company_advanced',74900,3,50)) as t(code,cents,areas,members)
    loop
      sessions:=(array['laboratory','clinic','radiology'])[1:offer.areas];
      if not exists(select 1 from public.billing_plans p where p.code=offer.code and p.is_active
        and p.monthly_price_cents=offer.cents and p.max_sessions=offer.areas and p.max_members=offer.members)
        then raise exception 'QA_CATALOG_DRIFT';end if;
      set local role authenticated;
      req:=public.create_checkout_intent(offer.code,tenant,sessions);
      replay:=public.create_checkout_intent(offer.code,tenant,sessions);
      reset role;
      intent:=(req->>'checkout_intent_id')::uuid;
      if intent is null or req is distinct from replay or req->>'currency' is distinct from 'BRL'
        or (req->>'amount_cents')::int is distinct from offer.cents or req->>'plan_code' is distinct from offer.code
        or req->>'status' is distinct from 'pending'
        or (select count(*) from public.checkout_intents where clinic_id=tenant and status='pending')<>1
        then raise exception 'QA_OFFER_OR_RETRY'; end if;
      set local role service_role;
      if public.beta_assert_checkout_legal_accepted(intent,actor) is not true then raise exception 'QA_TERMS';end if;
      ctx:=public.billing_get_checkout_provisioning_context(intent,actor,'sandbox');
      reset role;
      if ctx->>'checkout_intent_id' is distinct from intent::text or ctx->>'clinic_id' is distinct from tenant::text
        or ctx->>'subscription_id' is distinct from req->>'subscription_id'
        or ctx->>'plan_code' is distinct from offer.code or ctx->>'currency' is distinct from 'BRL'
        or (ctx->>'amount_cents')::int is distinct from offer.cents or ctx->>'provider_environment' is distinct from 'sandbox'
        then raise exception 'QA_CONTEXT_MISMATCH';end if;
      -- A one-cent discrepancy on our uncommitted intent must prevent provisioning.
      begin
        update public.checkout_intents set amount_cents=offer.cents+1 where id=intent and clinic_id=tenant;
        set local role service_role;
        perform public.billing_get_checkout_provisioning_context(intent,actor,'sandbox');
        raise exception 'QA_AMOUNT_MISMATCH_ALLOWED';
      exception when raise_exception then
        if sqlerrm<>'BILLING_CHECKOUT_CONTRACT_MISMATCH' then raise; end if;
        refused:=refused+1;
      end;
      contracts:=contracts+1;
    end loop;
    if contracts<>3 or refused<>6 or exists(select 1 from public.billing_payments where clinic_id=tenant)
      then raise exception 'QA_OFFER_COUNTERS'; end if;
    raise exception using errcode='ZQ024',message='UNDO_QA_OFFERS';
  exception when sqlstate 'ZQ024' then
    if sqlerrm<>'UNDO_QA_OFFERS' then raise; end if;
  end;
  if exists(select 1 from auth.users where id in (actor,rev))
    or exists(select 1 from public.billing_plans where code='qa_'||tag)
    or exists(select 1 from public.clinics where id=tenant)
    or exists(select 1 from public.checkout_intents where clinic_id=tenant)
    or exists(select 1 from public.saas_legal_document_versions)
    or exists(select 1 from public.saas_legal_acceptance_receipts)
    or not exists(select 1 from public.beta_release_policy where singleton and not legal_acceptance_required)
    then raise exception 'QA_ROLLBACK_FAILED';end if;
end $offer$;
select 'QA_OFFERS_OK' result, 3 as amounts_verified,3 as retries,3 as wrong_prices_blocked,
  3 as legal_denials,0 as residual_fixtures;
rollback;
