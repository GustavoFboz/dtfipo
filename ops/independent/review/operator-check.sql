-- DRAFT. Explicit review and successful round-trip rehearsal required before use.
-- Read-only verification through a transaction-scoped synthetic claims context.
-- Run in QA after the correction. No session tokens are created.
do $verify$
declare uid uuid; result jsonb; d uuid; saved text:=current_setting('request.jwt.claims',true);
begin
 select user_id into strict uid from public.platform_operators where enabled;
 select (before_state#>>'{clinic,id}')::uuid into strict d from df_qa_onboarding_backup.operator_guard_v1 where entry='duplicate';
 if not exists(select 1 from auth.mfa_factors where user_id=uid and status='verified')
 or exists(select 1 from public.profiles where id=uid and (clinic_id is not null or is_default_admin))
 or exists(select 1 from public.clinics where owner_id=uid)
 or exists(select 1 from public.clinic_members where user_id=uid)
 or exists(select 1 from public.user_roles where user_id=uid)
 or exists(select 1 from public.company_member_sessions where user_id=uid)
 or not exists(select 1 from df_qa_duplicate_archive.companies where clinic_id=d)
 or not exists(select 1 from public.checkout_intents where clinic_id=d and status='canceled' and provider_environment is null)
 then raise exception 'ISOLATION_FAILED'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated',
  'user_metadata',jsonb_build_object('pending_account_mode','company','pending_company_name','Synthetic'))::text,true);
 for i in 1..2 loop
   result:=public.finalize_pending_onboarding();
   if result is distinct from '{"success":true,"nothing_pending":true,"platform_operator":true}'::jsonb
   then raise exception 'ONBOARDING_REPEATED'; end if;
 end loop;
 if public.create_company_account('Synthetic','laboratorio','Synthetic')->>'error' is distinct from 'Operador exclusivo da plataforma.'
 or public.create_professional_account('Synthetic','OUTRO','')->>'error' is distinct from 'Operador exclusivo da plataforma.'
 or public.request_join_clinic(d)->>'error' is distinct from 'Operador exclusivo da plataforma.'
 or public.saas_company_current_id() is not null then raise exception 'OPERATOR_BOUNDARY'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub', (select snapshot->>'new_owner' from df_qa_onboarding_backup.master_company_transfer_20261214),'role','authenticated')::text,true);
 if public.finalize_pending_onboarding()->>'already_finalized' is distinct from 'true' or
 public.saas_company_current_id() is distinct from (select (snapshot->>'clinic_id')::uuid from df_qa_onboarding_backup.master_company_transfer_20261214)
 then raise exception 'OTHER_OWNER_CHANGED'; end if;
 perform set_config('request.jwt.claims',coalesce(saved,''),true);
end $verify$;
