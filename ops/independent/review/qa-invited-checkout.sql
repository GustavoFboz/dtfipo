-- Hosted QA, run the entire file once. No provider, outbound email or network calls.
-- Only stricter policy values, private to this transaction. No committed change.
begin;
set local lock_timeout = '1s';
set local statement_timeout = '12s';
do $qa$
declare
  actor uuid:=gen_random_uuid();
  reviewer uuid:=gen_random_uuid();
  tenant uuid;
  checkout uuid;
  mail text:='qa-invite-'||actor||'@example.invalid';
  email_hash text:=encode(sha256(convert_to(mail,'UTF8')),'hex');
  docs uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
  kinds text[]:=array['saas_terms','dpa','privacy_notice','saas_terms'];
  txt text:=repeat('QA fixture only. No contractual effect. ',4);
  res jsonb;
  i integer;
  checks integer:=0;
  denied integer:=0;
  passed integer:=0;
begin
  if to_regnamespace('df_qa_onboarding_backup') is null
    or not exists(select 1 from public.billing_worker_health where provider_environment='sandbox')
    or exists(select 1 from public.billing_worker_health where provider_environment='production')
    or exists(select 1 from public.billing_events where provider_environment='production')
    or not exists(select 1 from public.beta_release_policy where singleton
         and not company_invites_required and not new_checkout_intents_paused)
    or exists(select 1 from public.billing_payments where provider_environment='production')
    then raise exception 'QA_ONLY'; end if;

  if not exists(select 1 from public.beta_release_policy where singleton and not legal_acceptance_required)
    or exists(select 1 from public.beta_company_invites)
    or exists(select 1 from public.saas_legal_document_versions)
    or exists(select 1 from public.saas_legal_acceptance_receipts)
    then raise exception 'QA_FRESH_POLICY_REQUIRED'; end if;
  begin
    update public.beta_release_policy set company_invites_required=true,legal_acceptance_required=true
      where singleton and not company_invites_required and not legal_acceptance_required and not new_checkout_intents_paused;
    if not found then raise exception 'QA_POLICY_CHANGED'; end if;
    insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,encrypted_password,created_at,updated_at)
      select u,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
        'qa-invite-'||u||'@example.invalid',now(),'',now(),now() from unnest(array[actor,reviewer]) as users(u);
    insert into public.saas_legal_document_versions
      (id,document_kind,version_label,body_markdown,body_sha256,status,approved_by,approval_reference,approved_at,published_at)
      select docs[n],kinds[n],'2026-12-17-v1',txt||n,encode(sha256(convert_to(txt||n,'UTF8')),'hex'),
        'published',reviewer,'QA_FIXTURE_ONLY_NO_LEGAL_EFFECT',now()-interval '3 minutes',now()-interval '2 minutes'
      from generate_series(1,3) n;
    set local role anon;
    if (select count(*) from public.list_effective_saas_legal_documents()
      where id=any(docs[1:3]) and body_sha256=encode(sha256(convert_to(body_markdown,'UTF8')),'hex'))<>3
      then raise exception 'QA_PUBLIC_DOCUMENTS'; end if;
    reset role;
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor)::text,true);
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    for i in 1..3 loop
      if i=2 then
        insert into public.beta_company_invites(email_sha256,expires_at) values(email_hash,now()-interval '1 minute');
      elsif i=3 then
        update public.beta_company_invites set expires_at=now()+interval '5 minutes'
          where email_sha256=email_hash and redeemed_at is null;
        if not found then raise exception 'QA_INVITATION_STATE'; end if;
      end if;
      set local role authenticated;
      res:=public.create_company_account('QA invited '||actor,'laboratory','QA Owner','company_initial',array['laboratory']);
      reset role;
      if i<3 then
        if res->>'error' is distinct from 'BETA_COMPANY_INVITATION_REQUIRED'
          or exists(select 1 from public.clinics where owner_id=actor)
          then raise exception 'QA_INVITE_NOT_REQUIRED'; end if;
        denied:=denied+1;
      end if;
    end loop;
    tenant:=(res->>'clinic_id')::uuid;
    if (res->>'success')::boolean is not true or tenant is null
      or not exists(select 1 from public.beta_company_invites where email_sha256=email_hash
                     and redeemed_by=actor and redeemed_at is not null)
      then raise exception 'QA_INVITED_COMPANY_FAILED'; end if;
    select id into strict checkout from public.checkout_intents
      where clinic_id=tenant and user_id=actor and status='pending';
    if exists(select 1 from public.saas_legal_acceptance_receipts) then raise exception 'QA_AUTOMATIC_RECEIPT'; end if;
    -- 1 empty, 2 terms only, 3 complete, 4 replaced terms, 5 reviewed again, 6 wrong actor.
    for i in 1..6 loop
      if i=4 then
        insert into public.saas_legal_document_versions
          (id,document_kind,version_label,body_markdown,body_sha256,status,approved_by,approval_reference,approved_at,published_at)
          values(docs[4],kinds[4],'2026-12-17-v2',txt||4,encode(sha256(convert_to(txt||4,'UTF8')),'hex'),
            'published',reviewer,'QA_FIXTURE_ONLY_NO_LEGAL_EFFECT',now()-interval '1 minute',now());
      elsif i in (2,3,5) then
        set local role authenticated;
        res:=public.record_saas_legal_acceptance(docs[i-1],encode(sha256(convert_to(txt||(i-1),'UTF8')),'hex'),tenant);
        reset role;
        if (res->>'actor_id')::uuid is distinct from actor or (res->>'document_version_id')::uuid is distinct from docs[i-1]
          then raise exception 'QA_RECEIPT_MISMATCH'; end if;
      end if;
      begin
        set local role service_role;
        if public.beta_assert_checkout_legal_accepted(checkout,case when i=6 then reviewer else actor end) is not true
          then raise exception 'QA_UNEXPECTED_NULL'; end if;
        reset role;
        if i not in (3,5) then raise exception 'QA_CHECKOUT_SHOULD_BE_DENIED'; end if;
        passed:=passed+1;
      exception when insufficient_privilege then
        if sqlerrm<>'BETA_LEGAL_ACCEPTANCE_REQUIRED' or i in (3,5) then raise; end if;
        denied:=denied+1;
      end;
      checks:=checks+1;
    end loop;
    if public.beta_assert_new_checkout_handoff_allowed() is not true then raise exception 'QA_HANDOFF'; end if;
    update public.beta_release_policy set new_checkout_intents_paused=true where singleton and not new_checkout_intents_paused;
    begin
      perform public.beta_assert_new_checkout_handoff_allowed();
      raise exception 'QA_STOP_FAILED';
    exception when insufficient_privilege then
      if sqlerrm<>'BETA_NEW_CHECKOUTS_PAUSED' then raise; end if;
      denied:=denied+1;
    end;
    if (select count(*) from public.saas_legal_acceptance_receipts where actor_user_id=actor)<>3
      or not exists(select 1 from public.checkout_intents where id=checkout and status='pending')
      or exists(select 1 from public.billing_payments where clinic_id=tenant) then raise exception 'QA_BILLING_STATE'; end if;
    raise exception using errcode='ZQ020',message='UNDO_INVITED_CHECKOUT';
  exception when sqlstate 'ZQ020' then
    if sqlerrm<>'UNDO_INVITED_CHECKOUT' then raise; end if;
  end;
  if checks<>6 or denied<>7 or passed<>2
    or exists(select 1 from auth.users where id in (actor,reviewer))
    or exists(select 1 from public.beta_company_invites where email_sha256=email_hash)
    or exists(select 1 from public.clinics where id=tenant)
    or exists(select 1 from public.account_subscriptions where clinic_id=tenant)
    or exists(select 1 from public.checkout_intents where id=checkout)
    or exists(select 1 from public.saas_legal_document_versions where id=any(docs))
    or exists(select 1 from public.saas_legal_acceptance_receipts where actor_user_id=actor)
    or not exists(select 1 from public.beta_release_policy where singleton and not company_invites_required
                   and not legal_acceptance_required and not new_checkout_intents_paused)
    then raise exception 'QA_ROLLBACK_FAILED'; end if;
end $qa$;
select 'QA_INVITED_CHECKOUT_OK' as result, 3 as documents_visible, 1 as invitation_redeemed,
       6 as receipt_checks, 2 as allowed_with_current_receipts, 7 as total_denied, 0 as fixtures_kept;
rollback;
