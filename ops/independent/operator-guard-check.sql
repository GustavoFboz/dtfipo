-- QA only. Run in a read-only transaction. Login labels are local to the transaction.
do $verify$
declare op uuid; uid uuid; result jsonb; saved text:=current_setting('request.jwt.claims',true);
begin
 select user_id into strict op from public.platform_operators where enabled;
 select (snapshot->>'new_owner')::uuid into strict uid from df_qa_onboarding_backup.master_company_transfer_20261214
 where (snapshot->>'old_owner')::uuid=op;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',op,'role','authenticated',
  'user_metadata',jsonb_build_object('pending_account_mode','company','pending_company_name','Synthetic'))::text,true);
 for i in 1..2 loop
   result:=public.finalize_pending_onboarding();
   if result is distinct from '{"success":true,"nothing_pending":true,"platform_operator":true}'::jsonb
   then raise exception 'ONBOARDING_REPEATED'; end if;
 end loop;
 if public.create_company_account('Synthetic','laboratorio','Synthetic')->>'error' is distinct from 'Operador exclusivo da plataforma.'
 or public.create_professional_account('Synthetic','OUTRO','')->>'error' is distinct from 'Operador exclusivo da plataforma.'
 or public.request_join_clinic(null)->>'error' is distinct from 'Operador exclusivo da plataforma.'
 then raise exception 'OPERATOR_BOUNDARY'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 if public.finalize_pending_onboarding()->>'already_finalized' is distinct from 'true' or
 public.saas_company_current_id() is distinct from (select (snapshot->>'clinic_id')::uuid from df_qa_onboarding_backup.master_company_transfer_20261214)
 then raise exception 'OTHER_OWNER_CHANGED'; end if;
 perform set_config('request.jwt.claims',coalesce(saved,''),true);
end $verify$;
