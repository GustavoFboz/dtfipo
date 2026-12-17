import {createHash} from "node:crypto";
import {beforeEach,describe,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>{
  const chain:{select:any;eq:any;order:any}={
    select:vi.fn(),eq:vi.fn(),order:vi.fn()
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  return {chain,from:vi.fn(()=>chain),rpc:vi.fn()};
});
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:mocks.from,rpc:mocks.rpc}}));
import {acceptPublishedLegalDocument,listPublishedLegalDocuments,listEffectiveLegalDocuments,legalDocumentSelectionKey,recordReviewedCheckoutDocuments,legalVersionSet} from "./saas-legal-acceptance";

const text="Teste de versão, com acentuação e quebras de linha.\r\n".repeat(4);
const hash=(body:string)=>createHash("sha256").update(body,"utf8").digest("hex");
const d={
  id:"74200000-0000-4000-8000-000000000040",
  document_kind:"saas_terms" as const,version_label:"2026-11-02-v1",
  body_markdown:text,
  body_sha256:hash(text),published_at:"2026-11-02T00:00:00Z"
};
const clinic="74200000-0000-4000-8000-000000000010";
const receipt={
  receipt_id:"74200000-0000-4000-8000-000000000050",
  document_version_id:d.id,document_sha256:d.body_sha256,clinic_id:clinic,
  actor_id:"74200000-0000-4000-8000-000000000001",
  accepted_at:"2026-11-02T00:10:00Z",
};
beforeEach(()=>{
  vi.clearAllMocks();
  mocks.chain.select.mockReturnValue(mocks.chain);
  mocks.chain.eq.mockReturnValue(mocks.chain);
  mocks.chain.order.mockResolvedValue({data:[d],error:null});
  mocks.rpc.mockResolvedValue({data:receipt,error:null});
});
describe("approved-only legal acceptance contract",()=>{
  it("does not contact Cloud when legal approval is not enabled",async()=>{
    await expect(listPublishedLegalDocuments(false)).resolves.toEqual([]);
    await expect(acceptPublishedLegalDocument(d,clinic,false)).rejects.toThrow("SAAS_LEGAL_NOT_APPROVED_FOR_USE");
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reads only published documents with valid version and digest",async()=>{
    await expect(listPublishedLegalDocuments(true)).resolves.toEqual([d]);
    expect(mocks.from).toHaveBeenCalledWith("saas_legal_document_versions");
    expect(mocks.chain.eq).toHaveBeenCalledWith("status","published");
    mocks.chain.order.mockResolvedValue({data:[{...d,body_sha256:"invalid"}],error:null});
    await expect(listPublishedLegalDocuments(true)).rejects.toThrow("SAAS_LEGAL_DOCUMENT_INVALID");
  });
  it("never accepts a draft, missing digest or forged clinic identifier",async()=>{
    await expect(acceptPublishedLegalDocument({...d,body_sha256:"0"},clinic,true))
      .rejects.toThrow("SAAS_LEGAL_DOCUMENT_INVALID");
    await expect(acceptPublishedLegalDocument(d,"fake",true))
      .rejects.toThrow("SAAS_LEGAL_CLINIC_INVALID");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("sends only immutable document id, expected digest and target clinic to checked RPC",async()=>{
    await expect(acceptPublishedLegalDocument(d,clinic,true)).resolves.toEqual(receipt);
    expect(mocks.rpc).toHaveBeenCalledWith("record_saas_legal_acceptance",{
      p_document_version_id:d.id,p_expected_sha256:d.body_sha256,p_clinic_id:clinic,
    });
  });
  it("denies server errors or forged returned receipt",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:null,error:{code:"42501"}});
    await expect(acceptPublishedLegalDocument(d,clinic,true)).rejects.toThrow("SAAS_LEGAL_ACCEPTANCE_REJECTED");
    mocks.rpc.mockResolvedValueOnce({data:{...receipt,clinic_id:"74200000-0000-4000-8000-000000000020"},error:null});
    await expect(acceptPublishedLegalDocument(d,clinic,true)).rejects.toThrow("SAAS_LEGAL_RECEIPT_INVALID");
  });
});

const privacy={...d,id:d.id.slice(0,-1)+"1",document_kind:"privacy_notice" as const};
const dpa={...d,id:d.id.slice(0,-1)+"2",document_kind:"dpa" as const};
const v2={...d,id:d.id.slice(0,-1)+"3",body_markdown:text+"v2",body_sha256:hash(text+"v2"),version_label:"2026-11-02-v2"};
const docs=[d,privacy,dpa];
const reviewed=[d,dpa].map(legalDocumentSelectionKey);
describe("current, byte-verified legal versions",()=>{
  it("makes no calls in dormant mode and never accepts a privacy notice",async()=>{
    await expect(listEffectiveLegalDocuments(false)).resolves.toEqual([]);
    await expect(recordReviewedCheckoutDocuments(clinic,reviewed,false)).resolves.toEqual([]);
    await expect(acceptPublishedLegalDocument(privacy,clinic,true)).rejects.toThrow("INFORMATION_ONLY");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("verifies the UTF-8 content before display and before the receipt request",async()=>{
    const changed={...d,body_markdown:text.replaceAll("\r\n","\n")};
    mocks.rpc.mockResolvedValueOnce({data:[changed,privacy,dpa],error:null});
    await expect(listEffectiveLegalDocuments(true)).rejects.toThrow("CONTENT_MISMATCH");
    await expect(acceptPublishedLegalDocument(changed,clinic,true)).rejects.toThrow("CONTENT_MISMATCH");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([
    {data:[d,dpa]}, {data:[d,privacy,privacy]}, {data:[d,privacy,{...dpa,id:d.id}]},
    {data:[d,{...privacy,published_at:"2999-12-01T00:00:00Z"},dpa]},
    {data:[]}, {data:null},
  ])("blocks incomplete, duplicate or future versions ($#)",async({data})=>{
    mocks.rpc.mockResolvedValueOnce({data,error:null});
    await expect(recordReviewedCheckoutDocuments(clinic,reviewed,true)).rejects.toThrow("SAAS_LEGAL");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("requires renewed review before the first write if either contract changed",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:[v2,dpa,privacy],error:null});
    expect(legalVersionSet(docs)).toBe(legalVersionSet([...docs].reverse()));
    expect(legalVersionSet(docs)).not.toBe(legalVersionSet([v2,dpa,privacy]));
    await expect(recordReviewedCheckoutDocuments(clinic,reviewed,true)).rejects.toThrow("REVIEW_REQUIRED");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("writes only the two explicitly reviewed contracts",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:docs,error:null}).mockResolvedValueOnce({data:receipt,error:null})
      .mockResolvedValueOnce({data:{...receipt,receipt_id:receipt.receipt_id.slice(0,-1)+"1",document_version_id:dpa.id},error:null});
    await expect(recordReviewedCheckoutDocuments(clinic,reviewed,true)).resolves.toHaveLength(2);
    expect(mocks.rpc.mock.calls.slice(1).map(call=>call[1].p_document_version_id)).toEqual([d.id,dpa.id]);
  });
});
