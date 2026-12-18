-- Verify the landing page query as a visitor. This does not exercise browser rendering.
begin read only;
set local statement_timeout='6s';
set local role anon;
with catalog as (
  select code,account_scope,name,description,monthly_price_cents,currency,
         max_sessions,max_members,storage_bytes,features,display_order
    from public.billing_plans
    where is_active=true and account_scope='company' order by display_order
)
select code,account_scope,name,monthly_price_cents,currency,max_sessions,
       max_members,storage_bytes,display_order,
       (select count(*) from public.list_effective_saas_legal_documents()) docs
  from catalog order by display_order;
rollback;
