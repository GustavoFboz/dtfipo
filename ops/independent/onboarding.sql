-- Patch for a fresh installation only. The caller must first verify the empty target.
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
  INSERT INTO public.profiles(id,full_name,email,role,is_default_admin,user_code)
  VALUES(NEW.id,coalesce(nullif(left(trim(NEW.raw_user_meta_data->>'full_name'),160),''),NEW.email),
         NEW.email,'USER',false,public.generate_user_code())
  ON CONFLICT(id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public,anon,authenticated;

-- Membership and company creation run within the authorized, transactional RPC.
DO $onboard$
DECLARE f text; a int; b int; c int;
BEGIN
 SELECT pg_get_functiondef('public.create_company_account(text,text,text,text,text[])'::regprocedure) INTO STRICT f;
 a := strpos(lower(f),'insert into public.profiles(id,full_name,role,account_subtype,account_type,is_default_admin,clinic_id)');
 b := strpos(lower(f),'insert into public.clinic_members(clinic_id,user_id,role,status,invited_by,decided_by,decided_at,access_source)');
 c := strpos(lower(f),'insert into public.account_subscriptions(scope_type,clinic_id,plan_code,status,billing_day)');
 IF NOT (0<a AND a<b AND b<c AND substring(f FROM b FOR c-b) LIKE '%on conflict(clinic_id,user_id) do nothing;%'
        AND substring(f FROM a FOR b-a) LIKE '%clinic_id=cid,updated_at=now();%') THEN RAISE EXCEPTION 'Unexpected onboarding function'; END IF;
 f:=substring(f FROM 1 FOR a-1)||substring(f FROM b FOR c-b)||substring(f FROM a FOR b-a)||
 $owner$ INSERT INTO public.user_roles(user_id,role) VALUES(uid,'admin') ON CONFLICT(user_id,role) DO NOTHING;
 UPDATE public.clinics SET invite_code=upper(encode(extensions.gen_random_bytes(8),'hex')) WHERE id=cid AND invite_code IS NULL;
 $owner$||substring(f FROM c);
 EXECUTE f;
END $onboard$;
ALTER TABLE public.clinics ADD CONSTRAINT clinics_company_type_check CHECK (company_type IN ('LAB','CLINIC','HYBRID','IPO','COMPANY'));
ALTER TABLE public.clinics ADD CONSTRAINT clinics_kind_check CHECK (kind IN ('consultorio','laboratorio','clinica','radiologia','empresa','clinic','laboratory','radiology'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS print_note_template text;
ALTER TABLE public.clinic_members ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.cases ADD COLUMN IF NOT EXISTS gross_amount numeric;
