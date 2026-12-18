import {supabase} from "@/integrations/supabase/client";

/**
 * Deliberately dormant until approved legal documents and the reviewed database
 * migration are deployed. No existing checkout or account session is blocked.
 */
export const legalAcceptanceEnabled=()=>import.meta.env.VITE_SAAS_LEGAL_ACCEPTANCE_ENABLED==="true";

export type ApprovedLegalDocument={
  id:string; document_kind:"saas_terms"|"privacy_notice"|"dpa";
  version_label:string; body_markdown:string; body_sha256:string; published_at:string;
};
export type LegalAcceptanceReceipt={
  receipt_id:string; document_version_id:string; document_sha256:string;
  clinic_id:string; actor_id:string; accepted_at:string;
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digest=/^[a-f0-9]{64}$/;
export function requireApprovedDocument(doc:ApprovedLegalDocument){
  if(!doc || typeof doc.id!=="string" || !uuid.test(doc.id) ||
    typeof doc.body_sha256!=="string" || !digest.test(doc.body_sha256) ||
    typeof doc.version_label!=="string" || typeof doc.published_at!=="string" ||
    !["saas_terms","privacy_notice","dpa"].includes(doc.document_kind) ||
    !/^\d{4}-\d{2}-\d{2}-v\d+$/.test(doc.version_label) ||
    typeof doc.body_markdown!=="string" || doc.body_markdown.length<80 ||
    !Number.isFinite(Date.parse(doc.published_at)) || Date.parse(doc.published_at)>Date.now())
    throw new Error("SAAS_LEGAL_DOCUMENT_INVALID");
}
/** Match PostgreSQL sha256(convert_to(body_markdown,'UTF8')) byte for byte. */
export async function verifyLegalContent(doc:ApprovedLegalDocument){
  requireApprovedDocument(doc);
  if (!globalThis.crypto?.subtle) throw new Error("SAAS_LEGAL_DIGEST_UNAVAILABLE");
  const bytes=new TextEncoder().encode(doc.body_markdown);
  const hash=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  const actual=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,"0")).join("");
  if(actual!==doc.body_sha256)throw new Error("SAAS_LEGAL_CONTENT_MISMATCH");
}
export async function listPublishedLegalDocuments(
  enabled:boolean=legalAcceptanceEnabled()
):Promise<ApprovedLegalDocument[]>{
  if(!enabled)return [];
  const {data,error}=await supabase.from("saas_legal_document_versions" as never)
    .select("id,document_kind,version_label,body_markdown,body_sha256,published_at")
    .eq("status","published").order("published_at",{ascending:false});
  if(error)throw new Error("SAAS_LEGAL_DOCUMENTS_UNAVAILABLE");
  const docs=(data??[]) as unknown as ApprovedLegalDocument[];
  for(const doc of docs)await verifyLegalContent(doc);
  return docs;
}
export async function acceptPublishedLegalDocument(
  document:ApprovedLegalDocument,clinicId:string,
  enabled:boolean=legalAcceptanceEnabled(), isCurrent:()=>boolean=()=>true
):Promise<LegalAcceptanceReceipt>{
  if(!enabled)throw new Error("SAAS_LEGAL_NOT_APPROVED_FOR_USE");
  requireApprovedDocument(document);
  if(!uuid.test(clinicId))throw new Error("SAAS_LEGAL_CLINIC_INVALID");
  if(document.document_kind==="privacy_notice")throw new Error("SAAS_LEGAL_INFORMATION_ONLY");
  await verifyLegalContent(document);
  // The actual published document and actor/owner are independently checked
  // by the definer RPC. Client inputs can never select another clinic's owner.
  if(!isCurrent()) throw new Error("SAAS_LEGAL_REVIEW_REQUIRED");
  const {data,error}=await supabase.rpc("record_saas_legal_acceptance" as never,{
    p_document_version_id:document.id,
    p_expected_sha256:document.body_sha256,
    p_clinic_id:clinicId,
  } as never);
  if(error)throw new Error("SAAS_LEGAL_ACCEPTANCE_REJECTED");
  const r=data as unknown as LegalAcceptanceReceipt;
  if(!r || !uuid.test(r.receipt_id) || r.document_version_id!==document.id ||
    r.document_sha256!==document.body_sha256 || r.clinic_id!==clinicId ||
    !uuid.test(r.actor_id) || !Number.isFinite(Date.parse(r.accepted_at)))
    throw new Error("SAAS_LEGAL_RECEIPT_INVALID");
  return r;
}

/** Public, sanitized projection; does not expose approver identities or drafts. */
export async function listEffectiveLegalDocuments(enabled=legalAcceptanceEnabled()):Promise<ApprovedLegalDocument[]> {
  if(!enabled)return [];
  const {data,error}=await supabase.rpc("list_effective_saas_legal_documents" as never,{} as never);
  if(error || !Array.isArray(data))throw new Error("SAAS_LEGAL_DOCUMENTS_UNAVAILABLE");
  const docs=data as unknown as ApprovedLegalDocument[];
  if(data.length!==3)throw new Error("SAAS_LEGAL_DOCUMENTS_UNAVAILABLE");
  const kinds=new Set<string>();
  const ids=new Set<string>();
  for(const doc of docs){
    await verifyLegalContent(doc);
    if(ids.has(doc.id) || kinds.has(doc.document_kind))
      throw new Error("SAAS_LEGAL_DOCUMENT_INVALID");
    kinds.add(doc.document_kind);
    ids.add(doc.id);
  }
  return docs;
}
export function legalVersionSet(docs:readonly ApprovedLegalDocument[]){
  return docs.map(doc=>doc.document_kind+":"+legalDocumentSelectionKey(doc)).sort().join("|");
}
export function requiredCheckoutDocuments(docs:ApprovedLegalDocument[]):ApprovedLegalDocument[]{
  const required=["saas_terms","dpa"] as const;
  return required.map(kind=>{
    const matches=docs.filter(d=>d.document_kind===kind);
    if(matches.length!==1)throw new Error("SAAS_LEGAL_DOCUMENTS_UNAVAILABLE");
    requireApprovedDocument(matches[0]);return matches[0];
  });
}
export function legalDocumentSelectionKey(doc:ApprovedLegalDocument){return doc.id+":"+doc.body_sha256;}
/** Re-read current versions before any acceptance; no silent acceptance or stale version. */
export async function recordReviewedCheckoutDocuments(clinicId:string,reviewed:readonly string[],enabled=legalAcceptanceEnabled(),
  isCurrent:()=>boolean=()=>true, displayedVersions?:string){
  if(!enabled)return [];
  const latest=await listEffectiveLegalDocuments(true);
  if(!isCurrent() || (displayedVersions!==undefined && displayedVersions!==legalVersionSet(latest)))
    throw new Error("SAAS_LEGAL_REVIEW_REQUIRED");
  const docs=requiredCheckoutDocuments(latest);
  if(docs.some(d=>!reviewed.includes(legalDocumentSelectionKey(d))))
    throw new Error("SAAS_LEGAL_REVIEW_REQUIRED");
  const receipts:LegalAcceptanceReceipt[]=[];
  for(const doc of docs){
    const receipt=await acceptPublishedLegalDocument(doc,clinicId,true,isCurrent);
    if(!isCurrent() || (receipts.length && receipts[0].actor_id!==receipt.actor_id))
      throw new Error("SAAS_LEGAL_REVIEW_REQUIRED");
    receipts.push(receipt);
  }
  return receipts;
}
