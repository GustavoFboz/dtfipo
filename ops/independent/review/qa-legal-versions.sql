-- Run as one request on isolated QA only. No network I/O, no checkout.
-- All fixtures are rolled back inside the exception block and again at the end.
begin;
set local lock_timeout='1s';
set local statement_timeout='8s';
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  visitor uuid := gen_random_uuid();
  own uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  terms uuid := gen_random_uuid();
  later uuid := gen_random_uuid();
  draft uuid := gen_random_uuid();
  future_version uuid := gen_random_uuid();
  content text := repeat('Synthetic QA fixture only. Not a contract. ',4);
  digest text := encode(sha256(convert_to(content,'UTF8')),'hex');
  revised text := encode(sha256(convert_to(content||'v2','UTF8')),'hex');
  one jsonb;
  again jsonb;
  two jsonb;
begin
  if to_regnamespace('df_qa_onboarding_backup') is null
    or not exists(select 1 from public.billing_worker_health where provider_environment='sandbox')
    or exists(select 1 from public.billing_worker_health where provider_environment='production')
    or exists(select 1 from public.billing_events where provider_environment='production')
    or not exists(select 1 from public.beta_release_policy where singleton and not company_invites_required and not legal_acceptance_required)
    or exists(select 1 from public.saas_legal_document_versions)
    or exists(select 1 from public.saas_legal_acceptance_receipts) then
    raise exception 'QA_PRECONDITION_FAILED';
  end if;
  begin
    insert into auth.users(id,instance_id,aud,role,email,encrypted_password,created_at,updated_at)
    select u,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
      'legal-'||u::text||'@example.invalid','',now(),now() from unnest(array[a,b,visitor]) as users(u);
    insert into public.clinics(id,name,owner_id) values
      (own,'QA legal A',a),(other,'QA legal B',b);
    insert into public.saas_legal_document_versions
      (id,document_kind,version_label,body_markdown,body_sha256,status,approved_by,approval_reference,approved_at,published_at)
    values (terms,'saas_terms','2026-12-17-v1',content,digest,'published',visitor,'QA_FIXTURE_ONLY_NO_LEGAL_EFFECT',now()-interval '2 minutes',now()-interval '1 minute'),
      (future_version,'saas_terms','2026-12-17-v3',content,digest,'published',visitor,'QA_FIXTURE_ONLY_NO_LEGAL_EFFECT',now(),now()+interval '2 days');
    insert into public.saas_legal_document_versions(id,document_kind,version_label,body_markdown,body_sha256)
      values(draft,'dpa','2026-12-17-v1',content,digest);
    if exists(select 1 from public.saas_legal_acceptance_receipts) then raise exception 'RETROACTIVE_RECEIPT'; end if;

    set local role anon;
    if (select count(*) from public.list_effective_saas_legal_documents())<>1
      or not exists(select 1 from public.list_effective_saas_legal_documents() d where id=terms and d.body_sha256=digest)
      then raise exception 'EFFECTIVE_LIST_WRONG'; end if;
    reset role;
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',a)::text,true);
    perform set_config('request.jwt.claim.sub',a::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    set local role authenticated;
    one:=public.record_saas_legal_acceptance(terms,digest,own);
    again:=public.record_saas_legal_acceptance(terms,digest,own);
    if one is distinct from again or one->>'receipt_id' is null or one->>'accepted_at' is null
       or one->>'document_version_id' is distinct from terms::text or one->>'actor_id' is distinct from a::text
       or one->>'clinic_id' is distinct from own::text or one->>'document_sha256' is distinct from digest
       then raise exception 'INCONSISTENT_RECEIPT'; end if;
    begin
      perform public.record_saas_legal_acceptance(terms,digest,other);
      raise exception 'FOREIGN_COMPANY_ACCEPTED';
    exception when insufficient_privilege then null; end;
    begin
      perform public.record_saas_legal_acceptance(terms,revised,own);
      raise exception 'WRONG_DIGEST_ACCEPTED';
    exception when insufficient_privilege then null; end;
    begin
      perform public.record_saas_legal_acceptance(draft,digest,own);
      raise exception 'DRAFT_ACCEPTED';
    exception when insufficient_privilege then null; end;
    begin
      perform public.record_saas_legal_acceptance(future_version,digest,own);
      raise exception 'FUTURE_VERSION_ACCEPTED';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.saas_legal_acceptance_receipts(document_version_id,actor_user_id,clinic_id,document_sha256)
        values(terms,b,other,digest);
      raise exception 'DIRECT_INSERT_ALLOWED';
    exception when insufficient_privilege then null; end;
    reset role;
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',visitor)::text,true);
    perform set_config('request.jwt.claim.sub',visitor::text,true);
    set local role authenticated;
    begin
      perform public.record_saas_legal_acceptance(terms,digest,own);
      raise exception 'NON_OWNER_ACCEPTED';
    exception when insufficient_privilege then null; end;
    reset role;
    insert into public.saas_legal_document_versions
      (id,document_kind,version_label,body_markdown,body_sha256,status,approved_by,approval_reference,approved_at,published_at)
    values (later,'saas_terms','2026-12-17-v2',content||'v2',revised,'published',visitor,'QA_FIXTURE_ONLY_NO_LEGAL_EFFECT',now(),now());
    if (select count(*) from public.saas_legal_acceptance_receipts)<>1
       or exists(select 1 from public.saas_legal_acceptance_receipts where document_version_id=later)
       then raise exception 'VERSION_ROLLOVER_INHERITED_ACCEPTANCE'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',a)::text,true);
    perform set_config('request.jwt.claim.sub',a::text,true);
    set local role authenticated;
    if (select count(*) from public.list_effective_saas_legal_documents())<>1
       or not exists(select 1 from public.list_effective_saas_legal_documents() d where id=later and d.body_sha256=revised)
       then raise exception 'STALE_PUBLIC_DOCUMENT'; end if;
    two:=public.record_saas_legal_acceptance(later,revised,own);
    reset role;
    if two->>'receipt_id' is null or two->>'receipt_id'=one->>'receipt_id'
      or two->>'document_sha256' is distinct from revised
      or (select count(*) from public.saas_legal_acceptance_receipts)<>2
      or not exists(select 1 from public.saas_legal_acceptance_receipts where document_version_id=terms and document_sha256=digest and id=(one->>'receipt_id')::uuid)
      then raise exception 'VERSION_HISTORY_MISMATCH'; end if;
    begin
      update public.saas_legal_acceptance_receipts set accepted_at=now() where document_version_id=terms and actor_user_id=a;
      raise exception 'MUTABLE_RECEIPT';
    exception when insufficient_privilege then
      if sqlerrm<>'SAAS_LEGAL_HISTORY_IMMUTABLE' then raise; end if;
    end;
    begin
      update public.saas_legal_document_versions set version_label='2026-12-17-v8' where id=terms;
      raise exception 'MUTABLE_VERSION';
    exception when insufficient_privilege then
      if sqlerrm<>'SAAS_LEGAL_HISTORY_IMMUTABLE' then raise; end if;
    end;
    raise exception using errcode='ZQ017', message='ROLLBACK_QA_FIXTURES';
  exception when sqlstate 'ZQ017' then
    if sqlerrm<>'ROLLBACK_QA_FIXTURES' then raise; end if;
  end;
  if exists(select 1 from auth.users where id in(a,b,visitor))
    or exists(select 1 from public.clinics where id in(own,other))
    or exists(select 1 from public.saas_legal_document_versions)
    or exists(select 1 from public.saas_legal_acceptance_receipts) then
    raise exception 'QA_ROLLBACK_FAILED';
  end if;
end $test$;
select 'QA_VERSIONED_ACCEPTANCE_OK' as result, 2 as synthetic_companies,
  2 as separate_receipts, 8 as denials, 0 as retained_fixtures;
rollback;
