// Operator-side review only. No route, secrets, database client or provider adapter.
// Policy, catalog/ownership snapshot and clock must come from independent trusted
// sources. Never treat a positive comparison as an authorization to issue a charge.
import { isDeepStrictEqual } from "node:util";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const closed = Object.freeze({ issue: false, grantAccess: false, openSales: false });
function check(condition, code) {
  if (!condition) throw new Error(code);
}
function day(value) {
  check(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), "DATE");
  const parsed = new Date(value + "T00:00:00.000Z");
  check(Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === value, "DATE");
  return value;
}

// A new, segregated clinic must already exist in the reviewed inventory. Neither
// the Master, the courtesy tenant nor a previous subscription is a fallback.
function expected(policy, inventory, clock) {
  check(policy?.purpose === "review-single-pix" && policy?.currency === "BRL" &&
        policy.cents === 500 && policy.consumedAt === null, "SCOPE");
  check(Number.isSafeInteger(clock?.now) && Number.isSafeInteger(policy.validFrom) &&
        Number.isSafeInteger(policy.expiresAt) && policy.validFrom <= clock.now &&
        clock.now < policy.expiresAt, "WINDOW");
  check(day(policy.dueDate) >= day(clock.businessDate), "PAST_DUE");
  const { clinic, owner, subscription, customer } = policy;
  const ids = [clinic,owner,subscription];
  check(ids.every(id=>typeof id === "string" && uuid.test(id)) && new Set(ids).size === 3 &&
        typeof customer === "string" && /^cus_[A-Za-z0-9]+$/.test(customer), "IDENTITY");
  check(inventory?.environment === "production" && inventory.origin === "https://arcovya.com.br" &&
        inventory.salesPaused === true && inventory.inviteOnly === true &&
        inventory.workerScheduled === false && inventory.legacyPreserved === true, "BOUNDARY");
  const { candidate, excluded } = inventory;
  check(candidate?.clinic === clinic && candidate.owner === owner &&
        candidate.subscription === subscription && candidate.customer === customer &&
        candidate.companyReference === "dentalflow:company:" + clinic, "OWNERSHIP");
  check(candidate.pilotOnly === true && candidate.master === false && candidate.courtesy === false &&
        candidate.externalSubscription === null && candidate.existingCharges === 0 &&
        candidate.existingCheckouts === 0 && candidate.otherCustomerLinks === 0 &&
        candidate.pendingOperations === 0 && candidate.ambiguousWrite === false, "EXISTING");
  check(Array.isArray(excluded) && excluded.length > 0 &&
        excluded.every(id=>typeof id === "string" && id.length > 0 && ![...ids,customer].includes(id)),
        "PROTECTED");
  return {
    customer, externalReference:"dentalflow:subscription:" + subscription,
    billingType:"PIX", value:5, cycle:"MONTHLY", nextDueDate:policy.dueDate,
    maxPayments:1, pixAutomaticAuthorizationMode:"DISABLED",
  };
}

// Compare the whole proposed JSON body. Unknown fields (including card data,
// interest, fines, callback, split or automatic mandates) are never forwarded.
export function reviewPixPilot(policy, inventory, clock, proposed) {
  const body = expected(policy, inventory, clock);
  check(isDeepStrictEqual(proposed, body), "DRAFT");
  return Object.freeze({ ...closed, scopeMatches:true, cents:500, maxPayments:1, automatic:false });
}

// Compare one independently read invoice with an authenticated stored event.
// Only aggregate evidence leaves this comparison. A second installment, payment
// link, legacy contract, browser redirect or event alone cannot prove settlement.
export function reviewPixReceipt(binding, readback, event) {
  check(binding?.environment === "production" && typeof binding.customer === "string" &&
        /^cus_[A-Za-z0-9]+$/.test(binding.customer) && typeof binding.contract === "string" &&
        /^sub_[A-Za-z0-9]+$/.test(binding.contract) && typeof binding.invoice === "string" &&
        /^pay_[A-Za-z0-9_]+$/.test(binding.invoice) && typeof binding.subscription === "string" &&
        uuid.test(binding.subscription), "BINDING");
  check(readback?.environment === "production" && readback.complete === true &&
        readback.subscription?.id === binding.contract &&
        readback.subscription.customer === binding.customer &&
        readback.subscription.externalReference === "dentalflow:subscription:" + binding.subscription &&
        readback.subscription.value === 5 && readback.subscription.billingType === "PIX" &&
        readback.subscription.cycle === "MONTHLY" && readback.subscription.maxPayments === 1 &&
        readback.subscription.pixAutomaticAuthorizationMode === "DISABLED" &&
        Array.isArray(readback.payments) && readback.payments.length === 1, "READBACK");
  check(event?.environment === "production" && event.authenticated === true &&
        event.persisted === true && event.event === "PAYMENT_RECEIVED" &&
        event.distinctLedgerEntries === 1, "RECEIPT");
  for (const p of [readback.payments[0],event.payment]) {
    check(p?.id === binding.invoice && p.subscription === binding.contract &&
          p.customer === binding.customer && p.value === 5 && p.billingType === "PIX" &&
          p.dueDate === day(binding.dueDate) && p.status === "RECEIVED" && p.deleted === false, "MISMATCH");
  }
  return Object.freeze({ ...closed, receiptMatches:true });
}
