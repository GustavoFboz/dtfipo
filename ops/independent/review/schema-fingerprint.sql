-- PostgreSQL 17, management connection. Catalogs and non-personal settings only. Use on source and isolated restore.
-- Compare equality per category with the same PostgreSQL version and patch set.
-- No service keys, user rows, object names from Storage or function bodies in output.
begin read only;
set local statement_timeout='10s';
set local lock_timeout='1s';
set local search_path=pg_catalog;
set local timezone='UTC';
set local datestyle='ISO, YMD';
set local extra_float_digits=3;
with roles(who) as (values ('anon'::name),('authenticated'::name),('service_role'::name)),
private_ns as (
 select n.oid,n.nspname from pg_namespace n where n.nspname ~ '^(arcovya_|df_qa_)'
), rels as (
 select c.oid, c.oid::regclass::text as relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.relreplident, c.relowner
 from pg_class c where (c.relnamespace='public'::regnamespace or c.relnamespace in (select oid from private_ns)) and c.relkind in ('r','p','v','m','f')
), funcs as (
 select p.oid, p.oid::regprocedure::text as name, p.proowner, p.prosecdef, p.proconfig, p.prokind
 from pg_proc p where (p.pronamespace='public'::regnamespace or p.pronamespace in (select oid from private_ns)) and p.prokind in ('f','p')
), facts(kind, k, v) as (
 select 'schema_access', n.nspname::text,jsonb_agg(jsonb_build_array(who,has_schema_privilege(who,n.oid,'USAGE'),has_schema_privilege(who,n.oid,'CREATE')) order by who::text collate "C")
 from pg_namespace n cross join roles where n.nspname in ('public','storage') or n.oid in (select oid from private_ns)
 group by n.nspname
 union all
 select 'bucket_settings',b.id::text,jsonb_build_array(b.public,b.file_size_limit,b.allowed_mime_types)
 from storage.buckets b
 union all
 select 'admission_settings',p.singleton::text,jsonb_build_array(p.company_invites_required,p.legal_acceptance_required,p.new_checkout_intents_paused)
 from public.beta_release_policy p
 union all
 select 'relations', r.relname::text, jsonb_build_array(relkind,relrowsecurity,relforcerowsecurity,relreplident,
  pg_get_userbyid(relowner),case when relkind in ('v','m') then pg_get_viewdef(oid) end) from rels r
 union all
 select 'columns', r.relname||'.'||a.attname, jsonb_build_array(a.attnum, format_type(a.atttypid,a.atttypmod),
  a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid))
 from rels r join pg_attribute a on a.attrelid=r.oid left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
 where a.attnum>0 and not a.attisdropped
 union all
 select 'constraints',r.relname||'.'||c.conname,jsonb_build_array(pg_get_constraintdef(c.oid),c.convalidated,c.condeferrable,c.condeferred)
 from pg_constraint c join rels r on r.oid=c.conrelid
 union all
 select 'indexes',i.indexrelid::regclass::text,jsonb_build_array(pg_get_indexdef(i.indexrelid),i.indisvalid,i.indisready)
 from pg_index i join rels r on r.oid=i.indrelid
 union all
 select 'enums',t.typname::text,jsonb_agg(e.enumlabel order by e.enumsortorder)
 from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typnamespace='public'::regnamespace group by t.typname
 union all
 select 'triggers',t.tgrelid::regclass::text||'.'||t.tgname,jsonb_build_array(pg_get_triggerdef(t.oid),t.tgenabled)
 from pg_trigger t join pg_proc p on p.oid=t.tgfoid
 where not t.tgisinternal and (t.tgrelid in (select oid from rels) or p.pronamespace='public'::regnamespace)
 union all
 select 'policies_'||schemaname,tablename||'.'||policyname,jsonb_build_array(permissive,roles,cmd,qual,with_check)
 from pg_policies where schemaname in ('public','storage') or schemaname in (select nspname from private_ns)
 union all
 select 'realtime',schemaname||'.'||tablename,jsonb_build_array(attnames,rowfilter)
 from pg_publication_tables where pubname='supabase_realtime'
 union all
 select 'routines',f.name,jsonb_build_array(pg_get_functiondef(f.oid),pg_get_userbyid(f.proowner)) from funcs f
 union all
 select 'execution', f.name,jsonb_agg(jsonb_build_array(who,has_function_privilege(who,f.oid,'EXECUTE')) order by who::text collate "C")
 from funcs f cross join roles group by f.name
 union all
 select 'table_access', r.relname::text,jsonb_agg(jsonb_build_array(who,priv,has_table_privilege(who,r.oid,priv)) order by who::text collate "C",priv collate "C")
 from rels r cross join roles cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) priv
 group by r.relname
 union all
 select 'column_grants',r.relname||'.'||a.attname,jsonb_agg(jsonb_build_array(coalesce(g.rolname::text,'PUBLIC'),ac.privilege_type,ac.is_grantable)
  order by g.rolname::text collate "C",ac.privilege_type collate "C",ac.is_grantable)
 from rels r join pg_attribute a on a.attrelid=r.oid cross join lateral aclexplode(a.attacl) ac
 left join pg_roles g on g.oid=ac.grantee
 where a.attnum>0 and not a.attisdropped group by r.relname,a.attname
), fingerprints as (
 select kind,k,encode(sha256(convert_to(jsonb_build_array(k,v)::text,'UTF8')),'hex') as digest from facts
)
select kind,count(*) as entries,encode(sha256(convert_to(string_agg(digest,'' order by k collate "C",digest collate "C"),'UTF8')),'hex') as sha256
from fingerprints group by kind order by kind collate "C";
rollback;
