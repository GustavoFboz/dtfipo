-- Independent Arcovya environment only. Already applied through the tracked
-- Supabase migration arcovya_qa_renewal_exact_next_cycle_32_days.
-- Manual, guarded reproduction: never execute against the legacy Lovable DB.
begin;
create schema if not exists df_qa_billing_backup;
revoke all on schema df_qa_billing_backup from public, anon, authenticated, service_role;
create table if not exists df_qa_billing_backup.renewal_guard_20261214 (
 function_name text primary key, definition text not null, fingerprint text not null, saved_at timestamptz not null default now()
);
alter table df_qa_billing_backup.renewal_guard_20261214 enable row level security;
revoke all on df_qa_billing_backup.renewal_guard_20261214 from public, anon, authenticated, service_role;
do $patch$
declare
 f regprocedure := 'public.billing_apply_asaas_payment_lifecycle(uuid,uuid,text,text,text,integer,date,text)'::regprocedure;
 old_def text := pg_get_functiondef(f);
 old_guard text := 'or v_end <= now() or p_due_date > current_date + 31 then';
 new_guard text := 'or v_end <= now()
        -- The exact next paid-through boundary may be 32 calendar days away
        -- when the initial monthly charge was paid one day before its due date.
        or (p_due_date > current_date + 31 and
            (v_start is distinct from v_sub.current_period_end or p_due_date > current_date + 32)) then';
 new_def text;
begin
 if has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('authenticated',f,'EXECUTE') or not has_function_privilege('service_role',f,'EXECUTE') then raise exception 'ACL_CHANGED'; end if;
 if md5(old_def) = '10ebf0147a3c599b6463ba7089ecd012' then
   if not exists(select 1 from df_qa_billing_backup.renewal_guard_20261214 where function_name=f::text and fingerprint='f142e2e67d410c62192a32c43a7ed796' and md5(definition)=fingerprint) then raise exception 'BACKUP_MISSING'; end if;
   return;
 end if;
 if md5(old_def) <> 'f142e2e67d410c62192a32c43a7ed796' then raise exception 'UNEXPECTED_LIFECYCLE_VERSION'; end if;
 if (length(old_def)-length(replace(old_def,old_guard,'')))/length(old_guard) <> 1 then raise exception 'UNEXPECTED_GUARD'; end if;
 insert into df_qa_billing_backup.renewal_guard_20261214(function_name,definition,fingerprint) values(f::text,old_def,md5(old_def));
 new_def := replace(old_def,old_guard,new_guard);
 execute new_def;
 if pg_get_functiondef(f) <> new_def then raise exception 'PATCH_VERIFICATION_FAILED'; end if;
 if has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('authenticated',f,'EXECUTE') or not has_function_privilege('service_role',f,'EXECUTE') then raise exception 'ACL_CHANGED'; end if;
end $patch$;
commit;
