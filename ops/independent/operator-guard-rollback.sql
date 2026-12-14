-- Before restoring code, reverse any dependent company repair, if applied.
set local lock_timeout='2s';
do $restore$
declare r record; ref regprocedure;
begin
 if (select count(*) from df_qa_onboarding_backup.operator_guard_v1 where entry<>'duplicate')<>4 or
 exists(select 1 from df_qa_onboarding_backup.operator_guard_v1 b join df_qa_duplicate_archive.companies a
 on b.entry='duplicate' and a.clinic_id=(b.before_state#>>'{clinic,id}')::uuid)
 then raise exception 'GUARD_REVIEW_REQUIRED'; end if;
 for r in select * from df_qa_onboarding_backup.operator_guard_v1 where entry<>'duplicate' loop
   ref:=(r.before_state->>'signature')::regprocedure;
   if md5(pg_get_functiondef(ref)) is distinct from r.after_hash
   or md5(r.before_state->>'definition') is distinct from r.before_state->>'hash'
   then raise exception 'FUNCTION_CHANGED_REVIEW'; end if;
   execute r.before_state->>'definition';
   if md5(pg_get_functiondef(ref)) is distinct from r.before_state->>'hash' then raise exception 'RESTORE_DEFINITION'; end if;
 end loop;
end $restore$;
