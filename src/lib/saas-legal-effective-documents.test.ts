import {beforeEach,describe,expect,it,vi} from "vitest";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc}}));
import {listEffectiveLegalDocuments,recordReviewedCheckoutDocuments,legalDocumentSelectionKey} from "./saas-legal-acceptance";
const clinic="74200000-0000-4000-8000-000000000010";
const doc=(kind:"saas_terms"|"dpa"|"privacy_notice",id:string)=>({id,document_kind:kind,version_label:"2026-12-08-v1",body_markdown:"Synthetic QA fixture. ".repeat(8),body_sha256:"a".repeat(64),published_at:"2026-11-01T00:00:00Z"});
const terms=doc("saas_terms","74200000-0000-4000-8000-000000000041"),dpa=doc("dpa","74200000-0000-4000-8000-000000000042");
beforeEach(()=>rpc.mockReset());
describe("effective documents and explicit checkout consent",()=>{
 it("stays dormant without requests by default when disabled",async()=>{
  await expect(listEffectiveLegalDocuments(false)).resolves.toEqual([]);
  await expect(recordReviewedCheckoutDocuments(clinic,[],false)).resolves.toEqual([]);
  expect(rpc).not.toHaveBeenCalled();
 });
 it("fails closed on unavailable or duplicate current versions",async()=>{
  rpc.mockResolvedValueOnce({data:null,error:{code:"503"}});
  await expect(listEffectiveLegalDocuments(true)).rejects.toThrow();
  rpc.mockResolvedValueOnce({data:[terms,terms],error:null});
  await expect(listEffectiveLegalDocuments(true)).rejects.toThrow();
 });
 it("rejects an absent, unchecked or changed DPA before any receipt",async()=>{
  rpc.mockResolvedValueOnce({data:[terms],error:null});
  await expect(recordReviewedCheckoutDocuments(clinic,[legalDocumentSelectionKey(terms)],true)).rejects.toThrow();
  rpc.mockResolvedValueOnce({data:[terms,{...dpa,body_sha256:"b".repeat(64)}],error:null});
  await expect(recordReviewedCheckoutDocuments(clinic,[terms,dpa].map(legalDocumentSelectionKey),true)).rejects.toThrow("SAAS_LEGAL_REVIEW_REQUIRED");
  expect(rpc.mock.calls.every(([name])=>name==="list_effective_saas_legal_documents")).toBe(true);
 });
 it("writes only explicitly reviewed current terms and DPA and checks receipts",async()=>{
  rpc.mockResolvedValueOnce({data:[terms,dpa],error:null});
  for(const d of [terms,dpa])rpc.mockResolvedValueOnce({data:{receipt_id:"74200000-0000-4000-8000-000000000050",document_version_id:d.id,document_sha256:d.body_sha256,clinic_id:clinic,actor_id:"74200000-0000-4000-8000-000000000001",accepted_at:"2026-12-08T00:00:00Z"},error:null});
  await expect(recordReviewedCheckoutDocuments(clinic,[terms,dpa].map(legalDocumentSelectionKey),true)).resolves.toHaveLength(2);
  expect(rpc).toHaveBeenCalledTimes(3);
  expect(rpc).toHaveBeenNthCalledWith(2,"record_saas_legal_acceptance",{p_document_version_id:terms.id,p_expected_sha256:terms.body_sha256,p_clinic_id:clinic});
 });
});
