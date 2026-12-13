-- Tenant fences for permissive legacy policies. Restrict direct writes to access-control tables.
CREATE POLICY df_clinic_read ON public.clinics AS RESTRICTIVE FOR SELECT TO authenticated
 USING (owner_id=auth.uid() OR public.active_company_member(id,auth.uid()));
CREATE POLICY df_clinic_edit ON public.clinics AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (owner_id=auth.uid()) WITH CHECK (owner_id=auth.uid());
REVOKE INSERT,DELETE,UPDATE ON public.clinics FROM authenticated;
GRANT UPDATE(name) ON public.clinics TO authenticated;
REVOKE INSERT,DELETE,UPDATE ON public.user_roles,public.clinic_members,public.billing_plans,public.storage_products FROM authenticated;
REVOKE INSERT,DELETE ON public.profiles FROM authenticated;
REVOKE ALL ON public.backups,public.admin_logs FROM authenticated;
CREATE POLICY df_roles_scope ON public.user_roles AS RESTRICTIVE FOR SELECT TO authenticated
 USING(user_id=auth.uid() OR public.active_company_member(public.saas_company_current_id(),user_id));
CREATE POLICY df_members_scope ON public.clinic_members AS RESTRICTIVE FOR SELECT TO authenticated
 USING(user_id=auth.uid() OR public.active_company_member(clinic_id,auth.uid()));
CREATE POLICY df_list_scope ON public.case_checklists AS RESTRICTIVE TO authenticated
 USING(public.can_access_case(case_id)) WITH CHECK(public.can_access_case(case_id));
CREATE POLICY df_item_scope ON public.case_checklist_items AS RESTRICTIVE TO authenticated
 USING(EXISTS(SELECT 1 FROM public.case_checklists cl WHERE cl.id=checklist_id AND public.can_access_case(cl.case_id)))
 WITH CHECK(EXISTS(SELECT 1 FROM public.case_checklists cl WHERE cl.id=checklist_id AND public.can_access_case(cl.case_id)));
ALTER TABLE public.checklist_templates ADD COLUMN clinic_id uuid DEFAULT public.saas_company_current_id() NOT NULL REFERENCES public.clinics(id);
CREATE POLICY df_templates_scope ON public.checklist_templates AS RESTRICTIVE TO authenticated
 USING(public.saas_company_can_read(clinic_id)) WITH CHECK(public.saas_company_can_read(clinic_id));
CREATE INDEX df_templates_clinic_idx ON public.checklist_templates(clinic_id);
CREATE POLICY df_notifications_read ON public.notifications AS RESTRICTIVE FOR SELECT TO authenticated
 USING(recipient_id=auth.uid());
CREATE POLICY df_notifications_send ON public.notifications AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK(sender_id=auth.uid() AND (recipient_id=auth.uid() OR public.active_company_member(public.saas_company_current_id(),recipient_id)));
REVOKE ALL ON FUNCTION public.export_backup(), public.backend_schema_hash() FROM public,anon,authenticated;
-- No timer, URL or worker credential is provisioned during staging.
REVOKE EXECUTE ON FUNCTION public.billing_configure_database_scheduler(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.backups, public.admin_logs TO authenticated;
CREATE POLICY df_own_backups ON public.backups AS RESTRICTIVE TO authenticated USING (created_by=auth.uid()) WITH CHECK (created_by=auth.uid());
CREATE POLICY df_own_logs ON public.admin_logs AS RESTRICTIVE TO authenticated USING (actor_id=auth.uid()) WITH CHECK (actor_id=auth.uid());
-- Detach only this company's membership. Keep Auth, records and audit trails.
CREATE FUNCTION public.delete_team_member(p_user_id uuid,p_reason text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE cid uuid:=public.saas_company_current_id();
BEGIN
 IF auth.uid() IS NULL OR p_user_id IS NULL OR auth.uid()=p_user_id OR NOT public.saas_company_can_read(cid)
 OR NOT EXISTS(SELECT 1 FROM public.clinics WHERE id=cid AND owner_id=auth.uid())
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user_id AND clinic_id=cid AND NOT is_default_admin FOR UPDATE)
 OR EXISTS(SELECT 1 FROM public.clinics WHERE owner_id=p_user_id)
 OR EXISTS(SELECT 1 FROM public.platform_operators WHERE user_id=p_user_id)
 THEN RAISE EXCEPTION 'MEMBER_SCOPE_DENIED' USING ERRCODE='42501'; END IF;
 DELETE FROM public.company_member_sessions WHERE user_id=p_user_id AND clinic_id=cid;
 DELETE FROM public.clinic_members WHERE user_id=p_user_id AND clinic_id=cid;
 IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;
 DELETE FROM public.user_roles WHERE user_id=p_user_id;
 UPDATE public.profiles SET clinic_id=NULL,role='USER',account_type=NULL,account_subtype=NULL,is_default_admin=false
 WHERE id=p_user_id AND clinic_id=cid;
 INSERT INTO public.admin_logs(actor_id,action,entity,entity_id,metadata) VALUES(auth.uid(),'remove_member','clinic_members',p_user_id,jsonb_build_object('clinic_id',cid,'reason',left(p_reason,180)));
 RETURN jsonb_build_object('success',true);
END $$;
REVOKE ALL ON FUNCTION public.delete_team_member(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.delete_team_member(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.sync_case_participant_intervals(),public.df_default_grants_for_company_session_v035(),public.df_default_member_sessions_v035(),public.df_protect_company_founder_v035() FROM public,anon,authenticated;
ALTER FUNCTION public.case_flow_key(boolean,boolean) SET search_path=pg_catalog,public;
ALTER FUNCTION public.df_touch_updated_at() SET search_path=pg_catalog,public;
ALTER FUNCTION public.subscription_access_mode(text,timestamptz,timestamptz) SET search_path=pg_catalog,public;
ALTER FUNCTION public.touch_clinical_updated_at() SET search_path=pg_catalog,public;
ALTER FUNCTION public.workflow_default_stages(text) SET search_path=pg_catalog,public;
ALTER FUNCTION public.workflow_stage_semantic_key(text,integer) SET search_path=pg_catalog,public;
-- Native schema stays under Supabase control. Subscribe only to application tables.
ALTER PUBLICATION supabase_realtime ADD TABLE public.case_attachments,public.case_types_link,public.clinic_members,
 public.company_member_sessions,public.company_sessions,public.doctors,public.model_annotations,public.patients,public.storage_files;
DO $acl$
DECLARE n text;
BEGIN
 FOR n IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
  EXECUTE format('REVOKE TRUNCATE,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.%I FROM PUBLIC,anon,authenticated,service_role',n);
 END LOOP;
 IF (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity)<>130 OR
 (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>130 OR
 (SELECT count(*) FROM pg_policies WHERE schemaname='storage')<>31 OR
 (SELECT count(*) FROM storage.buckets WHERE NOT public)<>5 OR
 (SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime')<>13 OR
 EXISTS(SELECT FROM public.patients) OR EXISTS(SELECT FROM public.clinics) OR EXISTS(SELECT FROM public.billing_payments) OR
 EXISTS(SELECT FROM public.platform_operators) OR EXISTS(SELECT FROM public.billing_database_scheduler) OR
 EXISTS(SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relname<>'billing_plans' AND
 has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) OR
 has_function_privilege('authenticated','public.billing_receive_asaas_event(text,text,text,jsonb)','EXECUTE') THEN
 RAISE EXCEPTION 'Installation invariants not satisfied';
 END IF;
END $acl$;
