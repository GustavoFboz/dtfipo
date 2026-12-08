BEGIN;
-- Approved-looking text is synthetic, never an actual legal publication.
INSERT INTO public.saas_legal_document_versions(document_kind,version_label,body_markdown,body_sha256,status,approval_reference,approved_by,approved_at,published_at)
SELECT 'saas_terms',v,body,encode(sha256(convert_to(body,'UTF8')),'hex'),'published','synthetic test approval','70000000-0000-4000-8000-000000000001',now()-interval '2 days',stamp
FROM (VALUES ('2026-11-01-v1',repeat('synthetic old ',10),now()-interval '1 day'),('2026-11-02-v2',repeat('synthetic current ',10),now()),('2026-11-03-v3',repeat('synthetic future ',10),now()+interval '1 day')) AS a(v,body,stamp);
INSERT INTO public.saas_legal_document_versions(document_kind,version_label,body_markdown,body_sha256)
SELECT 'dpa','2026-11-01-v1',repeat('synthetic draft ',10),encode(sha256(convert_to(repeat('synthetic draft ',10),'UTF8')),'hex');
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.list_effective_saas_legal_documents())<>1 OR
 (SELECT version_label FROM public.list_effective_saas_legal_documents())<>'2026-11-02-v2' THEN RAISE EXCEPTION 'PUBLIC_DOCUMENT_FILTER_FAILED'; END IF;
 IF has_table_privilege('anon','public.saas_legal_document_versions','SELECT') OR
 has_column_privilege('authenticated','public.saas_legal_document_versions','approved_by','SELECT') OR
 has_column_privilege('authenticated','public.saas_legal_document_versions','approval_reference','SELECT') THEN RAISE EXCEPTION 'PRIVATE_LEGAL_METADATA_EXPOSED'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'QA_BETA6_PUBLIC_PROJECTION_PASSED';
