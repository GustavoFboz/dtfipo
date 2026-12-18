import type {AsaasCheckout,BillingPlan,CheckoutIntent,CompanySessionType} from "./subscriptions";

type Offer = Pick<BillingPlan,"code"|"currency"|"monthly_price_cents">;
const internalId = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

// An old render must never expose a link, profile or checked terms for a different offer.
export function checkoutScope(clinicId:string, plan:BillingPlan, sessions:CompanySessionType[]) {
  return JSON.stringify([clinicId,plan.code,plan.name,plan.currency,plan.monthly_price_cents,
    plan.max_members,plan.max_sessions,plan.storage_bytes,[...sessions].sort()]);
}
export function validCheckoutOffer(plan:BillingPlan, sessions:CompanySessionType[]) {
  return plan.account_scope==="company" && typeof plan.code==="string" && !!plan.code.trim() &&
    plan.currency==="BRL" && Number.isSafeInteger(plan.monthly_price_cents) && plan.monthly_price_cents>0 &&
    [plan.max_sessions,plan.max_members,plan.storage_bytes].every(n=>Number.isSafeInteger(n)&&n>0) &&
    plan.max_sessions<=3 && sessions.length>0 && sessions.length<=plan.max_sessions &&
    new Set(sessions).size===sessions.length && sessions.every(s=>["laboratory","clinic","radiology"].includes(s));
}
export function confirmIntent(plan:Offer,intent:CheckoutIntent) {
  if(!intent || !internalId.test(intent.checkout_intent_id) || !internalId.test(intent.subscription_id) ||
     intent.plan_code!==plan.code || intent.currency!=="BRL" || intent.currency!==plan.currency ||
     !Number.isSafeInteger(intent.amount_cents) || intent.amount_cents<=0 ||
     intent.amount_cents!==plan.monthly_price_cents ||
     !["pending","provider_created"].includes(intent.status)) {
    throw new Error("O pedido diverge do plano exibido. Atualize os planos e confira o histórico antes de tentar novamente.");
  }
}
export function confirmPaymentLink(intent:CheckoutIntent, result:AsaasCheckout) {
  const date=result?.dueDate;
  const start=typeof date==="string" && /^\d{4}-\d\d-\d\d$/.test(date) ? Date.parse(date+"T00:00:00Z") : NaN;
  if(!result || result.checkoutIntentId!==intent.checkout_intent_id ||
     result.currency!==intent.currency || result.amountCents!==intent.amount_cents ||
     result.paymentConfirmed!==false || !Number.isFinite(start) ||
     new Date(start).toISOString().slice(0,10)!==date) {
    throw new Error("Não foi possível vincular a cobrança ao pedido. Confira o histórico antes de pagar.");
  }
}
