-- Candidate for isolated rehearsal, not an applied Lovable/Drizzle migration.
BEGIN;
-- PROPOSED SaaS legal acceptance schema, TESTED IN DISPOSABLE RESTORE ONLY.
-- DO NOT APPLY TO PRODUCTION UNTIL COUNSEL APPROVES REAL DOCUMENTS AND MIGRATION.
-- No records are seeded, published, accepted or charged by this script.
CREATE TABLE IF NOT EXISTS public.saas_legal_document_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 document_kind text NOT NULL CHECK(document_kind IN ('saas_terms','privacy_notice','dpa')),
 version_label text NOT NULL CHECK(version_label~'^[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+$'),
 body_markdown text NOT NULL CHECK(length(body_markdown) BETWEEN 80 AND 60000),
 body_sha256 text NOT NULL CHECK(body_sha256~'^[a-f0-9]{64}$'),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 approval_reference text,
 approved_by uuid REFERENCES auth.users(id),
 approved_at timestamptz,
 published_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT saas_legal_unique_version UNIQUE(document_kind,version_label),
 CONSTRAINT saas_legal_content_hash_match
  CHECK(body_sha256=encode(sha256(convert_to(body_markdown,'UTF8')),'hex')),
 CONSTRAINT saas_legal_publication_guard CHECK (
   status='draft' AND approval_reference IS NULL AND approved_by IS NULL
   AND approved_at IS NULL AND published_at IS NULL
   OR status='published' AND approval_reference IS NOT NULL AND length(btrim(approval_reference))>=16
   AND approved_by IS NOT NULL AND approved_at IS NOT NULL AND published_at IS NOT NULL
   AND published_at>=approved_at)
);
ALTER TABLE public.saas_legal_document_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saas_legal_document_versions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.saas_legal_document_versions TO authenticated;
CREATE POLICY saas_legal_only_published_to_authenticated
 ON public.saas_legal_document_versions FOR SELECT TO authenticated
 USING(status='published');

CREATE TABLE IF NOT EXISTS public.saas_legal_acceptance_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 document_version_id uuid NOT NULL REFERENCES public.saas_legal_document_versions(id),
 actor_user_id uuid NOT NULL REFERENCES auth.users(id),
 clinic_id uuid NOT NULL REFERENCES public.clinics(id),
 document_sha256 text NOT NULL CHECK(document_sha256~'^[a-f0-9]{64}$'),
 accepted_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(document_version_id,actor_user_id,clinic_id)
);
ALTER TABLE public.saas_legal_acceptance_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saas_legal_acceptance_receipts FROM PUBLIC,anon,authenticated,service_role;

-- Immutable issued versions and receipts, including when a privileged backend
-- would otherwise be allowed to edit rows. For corrections publish new version.
CREATE OR REPLACE FUNCTION public.saas_legal_forbid_history_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 RAISE EXCEPTION 'SAAS_LEGAL_HISTORY_IMMUTABLE' USING ERRCODE='42501';
END $$;
DROP TRIGGER IF EXISTS trg_saas_legal_versions_immutable ON public.saas_legal_document_versions;
CREATE TRIGGER trg_saas_legal_versions_immutable
 BEFORE UPDATE OR DELETE ON public.saas_legal_document_versions
 FOR EACH ROW EXECUTE FUNCTION public.saas_legal_forbid_history_mutation();
DROP TRIGGER IF EXISTS trg_saas_legal_receipts_immutable ON public.saas_legal_acceptance_receipts;
CREATE TRIGGER trg_saas_legal_receipts_immutable
 BEFORE UPDATE OR DELETE ON public.saas_legal_acceptance_receipts
 FOR EACH ROW EXECUTE FUNCTION public.saas_legal_forbid_history_mutation();
REVOKE ALL ON FUNCTION public.saas_legal_forbid_history_mutation()
 FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.record_saas_legal_acceptance(
 p_document_version_id uuid, p_expected_sha256 text, p_clinic_id uuid
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_actor uuid; v_document public.saas_legal_document_versions%ROWTYPE;
 v_receipt public.saas_legal_acceptance_receipts%ROWTYPE;
BEGIN
 v_actor:=auth.uid();
 IF auth.role() IS DISTINCT FROM 'authenticated' OR v_actor IS NULL OR
    p_clinic_id IS NULL OR p_expected_sha256 IS NULL OR
    p_expected_sha256 !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 -- The actual legal representative must be owner of the selected clinic.
 -- Caller-provided clinic_id NEVER grants membership or authority.
 IF NOT EXISTS(SELECT 1 FROM public.clinics c
   WHERE c.id=p_clinic_id AND c.owner_id=v_actor) THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 SELECT * INTO v_document FROM public.saas_legal_document_versions
 WHERE id=p_document_version_id AND status='published'
   AND body_sha256=p_expected_sha256 AND published_at<=now();
 IF NOT FOUND THEN
  RAISE EXCEPTION 'SAAS_LEGAL_DOCUMENT_NOT_APPROVED' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.saas_legal_acceptance_receipts(
   document_version_id,actor_user_id,clinic_id,document_sha256)
 VALUES(v_document.id,v_actor,p_clinic_id,v_document.body_sha256)
 ON CONFLICT(document_version_id,actor_user_id,clinic_id) DO NOTHING;
 SELECT * INTO v_receipt FROM public.saas_legal_acceptance_receipts
 WHERE document_version_id=v_document.id AND actor_user_id=v_actor
   AND clinic_id=p_clinic_id;
 IF v_receipt.id IS NULL OR v_receipt.document_sha256<>v_document.body_sha256 THEN
  RAISE EXCEPTION 'SAAS_LEGAL_ACCEPTANCE_CONFLICT' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('receipt_id',v_receipt.id,'document_version_id',v_document.id,
    'document_sha256',v_receipt.document_sha256,'clinic_id',v_receipt.clinic_id,
    'actor_id',v_receipt.actor_user_id,'accepted_at',v_receipt.accepted_at);
END $$;
REVOKE ALL ON FUNCTION public.record_saas_legal_acceptance(uuid,text,uuid)
 FROM PUBLIC,anon,service_role,authenticated;
GRANT EXECUTE ON FUNCTION public.record_saas_legal_acceptance(uuid,text,uuid) TO authenticated;

-- RLS, triggers and function are a software contract; NO approved document has
-- been created by these DDL statements. No legal signoff has been assumed.


-- Public projection: only current effective approved documents; never exposes
-- approval references, internal approver IDs, drafts or future publications.
REVOKE SELECT ON public.saas_legal_document_versions FROM authenticated;
GRANT SELECT (id,document_kind,version_label,body_markdown,body_sha256,published_at,status)
  ON public.saas_legal_document_versions TO authenticated;
DROP POLICY IF EXISTS saas_legal_only_published_to_authenticated ON public.saas_legal_document_versions;
CREATE POLICY saas_legal_only_published_to_authenticated
 ON public.saas_legal_document_versions FOR SELECT TO authenticated
 USING(status='published' AND published_at <= now());
CREATE OR REPLACE FUNCTION public.list_effective_saas_legal_documents()
RETURNS TABLE(id uuid,document_kind text,version_label text,body_markdown text,body_sha256 text,published_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $public_docs$
 SELECT DISTINCT ON (d.document_kind) d.id,d.document_kind,d.version_label,d.body_markdown,d.body_sha256,d.published_at
 FROM public.saas_legal_document_versions d
 WHERE d.status='published' AND d.published_at <= now()
 ORDER BY d.document_kind,d.published_at DESC,d.created_at DESC,d.id DESC;
$public_docs$;
REVOKE ALL ON FUNCTION public.list_effective_saas_legal_documents() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.list_effective_saas_legal_documents() TO anon,authenticated;

-- DentalFlow beta 6/8: PREPARATION ONLY. Do not deploy/enable without staged review.
-- Both toggles DEFAULT OFF: preserve all existing production onboarding/checkout.
-- Backend enforcement (not UI): company invitation via confirmed e-mail allowlist.
-- Pause denies new checkout_intents INSERTs and server-side Asaas checkout handoff
-- including old intents once server guard is deployed. Already-issued Asaas
-- payment URLs can remain payable; pausing does not cancel provider invoices.
CREATE TABLE IF NOT EXISTS public.beta_release_policy (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
  company_invites_required boolean NOT NULL DEFAULT false,
  new_checkout_intents_paused boolean NOT NULL DEFAULT false,
  legal_acceptance_required boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.beta_release_policy(singleton) VALUES (true)
ON CONFLICT (singleton) DO NOTHING;
ALTER TABLE public.beta_release_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.beta_release_policy FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.beta_release_policy TO service_role;

CREATE TABLE IF NOT EXISTS public.beta_company_invites (
  email_sha256 text PRIMARY KEY CHECK (email_sha256 ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz,
  redeemed_by uuid,
  redeemed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT beta_invite_redemption_consistency
    CHECK ((redeemed_by IS NULL AND redeemed_at IS NULL) OR
           (redeemed_by IS NOT NULL AND redeemed_at IS NOT NULL))
);
ALTER TABLE public.beta_company_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.beta_company_invites FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beta_company_invites TO service_role;

-- Executed for ALL clinic INSERTs, including direct RPC requests. The caller
-- does not supply clinic identity/email or a trusted client-side flag.
CREATE OR REPLACE FUNCTION public.beta_guard_new_clinic_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_required boolean;
  v_actor uuid := auth.uid();
  v_email text;
  v_verified timestamptz;
  v_hash text;
BEGIN
  SELECT company_invites_required INTO v_required
    FROM public.beta_release_policy WHERE singleton = true;
  IF v_required IS FALSE THEN RETURN NEW; END IF;
  -- Missing policy is a denial, not an open sign-up.
  IF v_actor IS NULL OR NEW.owner_id IS DISTINCT FROM v_actor THEN
    RAISE EXCEPTION 'BETA_COMPANY_INVITATION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT lower(btrim(email)), email_confirmed_at INTO v_email, v_verified
    FROM auth.users WHERE id = v_actor;
  IF v_email IS NULL OR v_verified IS NULL THEN
    RAISE EXCEPTION 'BETA_COMPANY_INVITATION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  v_hash := encode(sha256(convert_to(v_email, 'UTF8')), 'hex');

  -- Atomic one-time redemption, reverted with clinic INSERT if anything fails.
  UPDATE public.beta_company_invites
     SET redeemed_by = v_actor, redeemed_at = now()
   WHERE email_sha256 = v_hash AND redeemed_by IS NULL
     AND (expires_at IS NULL OR expires_at > now());
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BETA_COMPANY_INVITATION_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.beta_guard_new_clinic_insert() FROM PUBLIC;

DROP TRIGGER IF EXISTS beta_guard_new_clinic_insert ON public.clinics;
CREATE TRIGGER beta_guard_new_clinic_insert
BEFORE INSERT ON public.clinics FOR EACH ROW
EXECUTE FUNCTION public.beta_guard_new_clinic_insert();

-- The checkout server calls this RPC with service_role BEFORE any Asaas handoff
-- (including an already issued/pending checkout intent). Cannot be invoked by
-- public/anonymous clients. No change to webhooks, renewals or issued invoices.
CREATE OR REPLACE FUNCTION public.beta_assert_new_checkout_handoff_allowed()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $beta_handoff$
DECLARE v_paused boolean;
BEGIN
  SELECT new_checkout_intents_paused INTO v_paused
    FROM public.beta_release_policy WHERE singleton = true;
  IF v_paused IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'BETA_NEW_CHECKOUTS_PAUSED' USING ERRCODE = '42501';
  END IF;
  RETURN true;
END $beta_handoff$;
REVOKE ALL ON FUNCTION public.beta_assert_new_checkout_handoff_allowed() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.beta_assert_new_checkout_handoff_allowed() TO service_role;

-- Optional legal acceptance gate, DEFAULT OFF. Enable only after legal documents
-- are approved, published, displayed to customers and accepted in hosted QA.
-- This reads the proposed saas_legal_* tables ONLY when enabled; if they are
-- missing or unavailable, checkout fails closed. It never creates an acceptance.
CREATE OR REPLACE FUNCTION public.beta_assert_checkout_legal_accepted(
  p_checkout_intent_id uuid, p_actor_user_id uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $beta_legal$
DECLARE
  v_required boolean;
  v_clinic uuid;
  v_accepted integer;
BEGIN
  SELECT legal_acceptance_required INTO v_required
    FROM public.beta_release_policy WHERE singleton = true;
  IF v_required IS FALSE THEN RETURN true; END IF;
  -- Null/missing policy is a denial, never an implicit waiver.
  IF v_required IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;
  SELECT ci.clinic_id INTO v_clinic
  FROM public.checkout_intents ci
  JOIN public.clinics c ON c.id=ci.clinic_id
  WHERE ci.id=p_checkout_intent_id AND ci.user_id=p_actor_user_id
    AND c.owner_id=p_actor_user_id
    AND ci.status IN ('pending','provider_created');
  IF v_clinic IS NULL THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;

  -- Only the latest approved/published terms and DPA for this clinic/actor.
  -- A draft, a superseded version, another company's receipt, or just the
  -- privacy notice is insufficient. Last change wins only by approved dates.
  SELECT count(*) INTO v_accepted FROM (
    SELECT DISTINCT ON (document_kind) id, body_sha256
    FROM public.saas_legal_document_versions
    WHERE document_kind IN ('saas_terms','dpa') AND status='published'
      AND published_at <= now()
    ORDER BY document_kind, published_at DESC, created_at DESC, id DESC
  ) approved
  JOIN public.saas_legal_acceptance_receipts r
    ON r.document_version_id=approved.id AND r.document_sha256=approved.body_sha256
    AND r.actor_user_id=p_actor_user_id AND r.clinic_id=v_clinic;
  IF v_accepted IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'BETA_LEGAL_ACCEPTANCE_REQUIRED' USING ERRCODE='42501';
  END IF;
  RETURN true;
END $beta_legal$;
REVOKE ALL ON FUNCTION public.beta_assert_checkout_legal_accepted(uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.beta_assert_checkout_legal_accepted(uuid,uuid)
  TO service_role;

-- Intercepts new checkout intent INSERTs even if client bypasses React.
-- Existing paid subscriptions, invoices, and UPDATE processing are untouched.
CREATE OR REPLACE FUNCTION public.beta_guard_checkout_intent_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_paused boolean;
BEGIN
  SELECT new_checkout_intents_paused INTO v_paused
    FROM public.beta_release_policy WHERE singleton = true;
  IF v_paused IS NOT FALSE THEN
    RAISE EXCEPTION 'BETA_NEW_CHECKOUTS_PAUSED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.beta_guard_checkout_intent_insert() FROM PUBLIC;

DROP TRIGGER IF EXISTS beta_guard_checkout_intent_insert ON public.checkout_intents;
CREATE TRIGGER beta_guard_checkout_intent_insert
BEFORE INSERT ON public.checkout_intents FOR EACH ROW
EXECUTE FUNCTION public.beta_guard_checkout_intent_insert();

COMMENT ON TABLE public.beta_release_policy IS
  'Beta-only preparation. OFF by default. Never implies legal, financial or deployment approval.';

COMMIT;
