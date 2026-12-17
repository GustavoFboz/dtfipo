import type { BillingPlan } from "./subscriptions";

const publicCodes = new Set(["company_initial", "company_growth", "company_advanced"]);

// Presentation only. A displayed offer never grants access or starts a checkout.
export function companyOffer(plans: readonly BillingPlan[] | undefined, code: string) {
  if (!publicCodes.has(code) || !Array.isArray(plans)) return undefined;
  const matches = plans.filter((p) => p?.code === code);
  if (matches.length !== 1) return undefined;
  const plan: BillingPlan = matches[0];
  if (plan.account_scope !== "company" || plan.currency !== "BRL" ||
      ![plan.monthly_price_cents, plan.max_sessions, plan.max_members, plan.storage_bytes]
        .every((value) => Number.isSafeInteger(value) && value > 0) ||
      plan.max_sessions > 3) return undefined;
  return plan;
}

export function displayStorage(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  // Match the binary quotas used in billing_plans. Never round up the offer.
  while (value >= 1024 && value % 1024 === 0 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return new Intl.NumberFormat("pt-BR").format(value) + " " + units[unit];
}
