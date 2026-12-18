// Isolated test transports. No account, external request, browser storage or payment.
export const plans = [
  {
    "code": "company_initial",
    "name": "Empresa Inicial",
    "monthly_price_cents": 27900,
    "currency": "BRL",
    "max_sessions": 1,
    "max_members": 8,
    "storage_bytes": 26843545600,
    "account_scope": "company"
  },
  {
    "code": "company_growth",
    "name": "Empresa Crescimento",
    "monthly_price_cents": 44900,
    "currency": "BRL",
    "max_sessions": 2,
    "max_members": 20,
    "storage_bytes": 107374182400,
    "account_scope": "company"
  },
  {
    "code": "company_advanced",
    "name": "Empresa Avançado",
    "monthly_price_cents": 74900,
    "currency": "BRL",
    "max_sessions": 3,
    "max_members": 50,
    "storage_bytes": 536870912000,
    "account_scope": "company"
  }
] as const;
export const id=(n:number)=>"31000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const state={
  docs:[] as any[], receipts:[] as string[], intents:0, handoffs:0, errors:0,
  amountOffset:0, wrongLink:false, delayed:null as null|Promise<void>, foreign:false,
};
export const supabase={rpc: async (name:string,p:any)=>{
  if(name==="list_effective_saas_legal_documents")return {data:structuredClone(state.docs)};
  if(name!=="record_saas_legal_acceptance") throw new Error("unexpected transport");
  const doc=state.docs.find(d=>d.id===p.p_document_version_id);
  if(!doc || doc.body_sha256!==p.p_expected_sha256 || doc.document_kind==="privacy_notice")throw new Error("document mismatch");
  state.receipts.push(doc.id);
  return {data:{receipt_id:crypto.randomUUID(),document_version_id:doc.id,actor_id:id(9),clinic_id:p.p_clinic_id,
    document_sha256:doc.body_sha256,accepted_at:new Date().toISOString()}};
}};
export const COMPANY_SESSION_LABEL={laboratory:"Laboratório",clinic:"Clínica",radiology:"Radiologia"};
export const fetchBillingPlans=async()=>plans;
export const fetchCompanyBillingProfile=async (clinic:string)=>({
  clinic_id:state.foreign?id(120):clinic,configured:true,legal_name:state.foreign?"Foreign":"Fixture",tax_id_masked:"***",
});
let cents=0;
export async function createCheckoutIntent(code:string){
  state.intents++;
  cents=plans.find(p=>p.code===code)!.monthly_price_cents+state.amountOffset;
  if(state.delayed)await state.delayed;
  return {checkout_intent_id:id(7),subscription_id:id(8),plan_code:code,currency:"BRL",amount_cents:cents,status:"pending"};
}
export const createAsaasCheckout=async(key:string)=>{
  state.handoffs++;
  return {checkoutIntentId:state.wrongLink?id(99):key,subscriptionId:"sub_TEST",paymentId:"pay_TEST",
    paymentUrl:"https://example.invalid/",dueDate:"2027-01-03",currency:"BRL",amountCents:cents,
    environment:"sandbox",paymentConfirmed:false};
};
export const friendlyBillingError=()=>{state.errors++;return "Falha de teste";};
export const formatPlanPrice=(n:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n/100);
const blocked=()=>{throw new Error("unexpected side effect");};
export {blocked as finalizePendingOnboarding,blocked as validateCompanyInviteCode,blocked as upsertCompanyBillingProfile,blocked as openAsaasCheckoutPayment};
export const createFileRoute=()=> (config:unknown)=>config;
export const Link=()=>null, Outlet=()=>null, redirect=blocked, useChildMatches=()=>false;
export const useSearch=()=>({mode:"company"}),useNavigate=()=>blocked;
