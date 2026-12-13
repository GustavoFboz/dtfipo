REVOKE EXECUTE ON FUNCTION public.export_backup() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.notify_proteticos_new_request() SET search_path = public, pg_catalog;
ALTER FUNCTION public.reverse_case_stock(uuid, uuid) SET search_path = public, pg_catalog;
ALTER FUNCTION public.consume_case_stock(uuid, uuid) SET search_path = public, pg_catalog;

DROP POLICY IF EXISTS clinics_insert_authed ON public.clinics;
CREATE POLICY clinics_insert_owner ON public.clinics FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()));

DROP POLICY IF EXISTS "Proteticos readable by authenticated" ON public.proteticos;
DROP POLICY IF EXISTS components_select_solicitante ON public.components;
DROP POLICY IF EXISTS cadistas_select_solicitante ON public.cadistas;
DROP POLICY IF EXISTS component_categories_select_solicitante ON public.component_categories;
DROP POLICY IF EXISTS case_types_select_solicitante ON public.case_types;
DROP POLICY IF EXISTS implant_systems_select_solicitante ON public.implant_systems;
DROP POLICY IF EXISTS scan_jigs_select_solicitante ON public.scan_jigs;
DROP POLICY IF EXISTS doctors_select_solicitante ON public.doctors;
DROP POLICY IF EXISTS tooth_colors_select_solicitante ON public.tooth_colors;
DROP POLICY IF EXISTS stock_items_select_solicitante ON public.stock_items;

DROP POLICY IF EXISTS avatars_authenticated_read ON storage.objects;
CREATE POLICY avatars_authenticated_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (
    (storage.foldername(name))[1] = (select auth.uid())::text
    OR public.can_access_user_avatar(public.patient_id_from_storage_path(name))
  ));