-- Run as one transaction in restricted QA only. Two ephemeral company owners.
-- The authenticated database role exercises RPCs and RLS, not a browser login.
-- No calls to the payment provider, no external credentials, no real records.
begin;
set local lock_timeout = '1s';
set local statement_timeout = '12s';
set local timezone = 'UTC';
do $qa$
declare
  actors uuid[] := array[gen_random_uuid(),gen_random_uuid()];
  tenants uuid[] := '{}';
  patients_qa uuid[] := array[gen_random_uuid(),gen_random_uuid()];
  cases_qa uuid[] := array[gen_random_uuid(),gen_random_uuid()];
  actor uuid;
  tenant uuid;
  pkey uuid;
  ckey uuid;
  payload jsonb;
  res jsonb;
  i integer;
  j integer;
  changed integer;
  completed integer := 0;
  denied integer := 0;
  retries integer := 0;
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
    for i in 1..2 loop
      actor:=actors[i];
      insert into auth.users(id,instance_id,aud,role,email,encrypted_password,created_at,updated_at)
        values(actor,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
               'qa-boundary-'||actor::text||'@example.invalid','',now(),now());
      perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor)::text,true);
      perform set_config('request.jwt.claim.sub',actor::text,true);
      perform set_config('request.jwt.claim.role','authenticated',true);
      set local role authenticated;
      if auth.uid() is distinct from actor or current_user<>'authenticated' then raise exception 'QA_ROLE'; end if;
      res:=public.create_company_account('QA boundary '||actor,'laboratory','QA Owner '||i,
                                       'company_initial',array['laboratory']);
      if (res->>'success')::boolean is not true then raise exception 'QA_ONBOARDING_FAILED'; end if;
      tenant:=(res->>'clinic_id')::uuid;
      if tenant is null or tenant=any(tenants) or tenant is distinct from public.saas_company_current_id()
        or public.company_has_operational_access(tenant) is not false then raise exception 'QA_SIGNUP_POLICY'; end if;
      tenants:=array_append(tenants,tenant);
      reset role;
      -- Fixture entitlement only. No existing account or checkout can match these IDs.
      update public.account_subscriptions s set status='active',current_period_end=current_date+30
        where s.clinic_id=tenant and s.status='pending_checkout'
        and exists(select 1 from public.clinics c where c.id=tenant and c.owner_id=actor);
      get diagnostics changed = row_count;
      if changed<>1 then raise exception 'QA_FIXTURE_STATE'; end if;
      set local role authenticated;
      if public.company_has_operational_access(tenant) is not true then raise exception 'QA_ACCESS'; end if;
      pkey:=gen_random_uuid(); ckey:=gen_random_uuid();
      payload:=jsonb_build_object('name','QA Example '||actor,'clinic_id',tenant);
      res:=public.create_patient_idempotent_v1(pkey,patients_qa[i],payload);
      if (res->>'id')::uuid is distinct from patients_qa[i] or (res->>'clinic_id')::uuid is distinct from tenant
        or public.create_patient_idempotent_v1(pkey,patients_qa[i],payload) is distinct from res
        then raise exception 'QA_PATIENT_CREATE'; end if;
      retries:=retries+1;
      payload:=jsonb_build_object('id',cases_qa[i],'patient_id',patients_qa[i],'case_label','QA '||i,
                                  'delivery_date',current_date+7,'arch','superior','notes','QA before');
      res:=public.create_case_idempotent_v1(ckey,payload);
      if (res#>>'{case,id}')::uuid is distinct from cases_qa[i] or
        public.create_case_idempotent_v1(ckey,payload) is distinct from res then raise exception 'QA_CASE_CREATE'; end if;
      retries:=retries+1;
      res:=public.get_case_bundle(cases_qa[i]);
      if (res#>>'{patient,id}')::uuid is distinct from patients_qa[i]
        or res->>'notes' is distinct from 'QA before' then raise exception 'QA_OPEN'; end if;
      update public.cases set notes='QA after '||i where id=cases_qa[i];
      get diagnostics changed = row_count;
      if changed<>1 or public.get_case_bundle(cases_qa[i])->>'notes' is distinct from 'QA after '||i
        then raise exception 'QA_EDIT'; end if;
      completed:=completed+1;
      reset role;
    end loop;

    for i in 1..2 loop
      j:=3-i; actor:=actors[i];
      perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor)::text,true);
      perform set_config('request.jwt.claim.sub',actor::text,true);
      set local role authenticated;
      if current_user<>'authenticated' or auth.uid() is distinct from actor
        or public.saas_company_current_id() is distinct from tenants[i]
        or public.get_case_bundle(cases_qa[i])->>'notes' is distinct from 'QA after '||i
        or not exists(select 1 from public.cases where id=cases_qa[i])
        or not exists(select 1 from public.patients where id=patients_qa[i])
        then raise exception 'QA_OWN_ACCESS'; end if;
      if public.get_case_bundle(cases_qa[j]) is not null
        or exists(select 1 from public.cases where id=cases_qa[j])
        or exists(select 1 from public.patients where id=patients_qa[j])
        then raise exception 'QA_FOREIGN_READ'; end if;
      denied:=denied+3;
      update public.cases set notes='QA denied' where id=cases_qa[j];
      get diagnostics changed = row_count;
      if changed<>0 then raise exception 'QA_FOREIGN_WRITE'; end if;
      denied:=denied+1;
      begin
        perform public.create_case_idempotent_v1(gen_random_uuid(),
          jsonb_build_object('patient_id',patients_qa[j],'delivery_date',current_date+7));
        raise exception 'QA_FOREIGN_PATIENT';
      exception when insufficient_privilege then
        if sqlerrm<>'CREATION_FORBIDDEN' then raise; end if;
        denied:=denied+1;
      end;
      reset role;
      if not exists(select 1 from public.cases where id=cases_qa[j]
        and patient_id=patients_qa[j] and notes='QA after '||j) then raise exception 'QA_DATA_CHANGED'; end if;
    end loop;
    if (select count(*) from public.clinical_creation_requests where actor_id=any(actors))<>4
      or (select count(*) from public.cases where patient_id=any(patients_qa))<>2
      or (select count(*) from public.patients where clinic_id=any(tenants))<>2
      then raise exception 'QA_DUPLICATES'; end if;
    raise exception using errcode='ZQ019',message='UNDO_SYNTHETIC_CASES';
  exception when sqlstate 'ZQ019' then
    if sqlerrm<>'UNDO_SYNTHETIC_CASES' then raise; end if;
  end;

  if completed<>2 or denied<>10 or retries<>4 or exists(select 1 from auth.users where id=any(actors))
    or exists(select 1 from public.profiles where id=any(actors))
    or exists(select 1 from public.clinics where id=any(tenants))
    or exists(select 1 from public.clinic_members where user_id=any(actors))
    or exists(select 1 from public.clinical_creation_requests where actor_id=any(actors))
    or exists(select 1 from public.patients where id=any(patients_qa))
    or exists(select 1 from public.cases where id=any(cases_qa))
    or exists(select 1 from public.checkout_intents where user_id=any(actors))
    or exists(select 1 from public.account_subscriptions where clinic_id=any(tenants))
    then raise exception 'QA_ROLLBACK_FAILED'; end if;
end $qa$;
select 'QA_CASE_BOUNDARY_OK' as result, 2 as cases_created_opened_edited,
       4 as idempotent_retries, 10 as foreign_operations_denied, 0 as fixtures_kept;
rollback;
