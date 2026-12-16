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

// The reservation is a trusted audit snapshot from the time of the claim, not
// the current inventory. This check never writes, consumes or issues a grant.
// The inbox stores identifiers, not a copy of the provider's invoice.
export function reviewPixReceipt(binding, readback, event, reservation) {
  check(reservation?.issueApproved === true && reservation.committed === true &&
        Number.isSafeInteger(reservation.consumedAt) &&
        reservation.consumedAt === reservation.clock?.now, "RESERVATION");
  const { policy, inventory, clock, proposed } = reservation;
  reviewPixPilot(policy, inventory, clock, proposed);
  const reference = "dentalflow:subscription:" + policy.subscription;
  check(binding?.owner === policy.owner && binding.clinic === policy.clinic &&
        binding.subscription === policy.subscription && binding.customer === policy.customer &&
        binding.dueDate === policy.dueDate && !inventory.excluded.includes(binding.contract) &&
        !inventory.excluded.includes(binding.invoice), "RESERVATION_LINK");
  check(binding?.environment === "production" && typeof binding.customer === "string" &&
        /^cus_[A-Za-z0-9]+$/.test(binding.customer) && typeof binding.contract === "string" &&
        /^sub_[A-Za-z0-9]+$/.test(binding.contract) && typeof binding.invoice === "string" &&
        /^pay_[A-Za-z0-9_]+$/.test(binding.invoice) && typeof binding.subscription === "string" &&
        uuid.test(binding.subscription), "BINDING");
  check(readback?.environment === "production" && readback.complete === true &&
        readback.totalCount === 1 && readback.hasMore === false &&
        readback.customer?.id === policy.customer && readback.customer.deleted === false &&
        readback.customer.externalReference === inventory.candidate.companyReference &&
        readback.subscription?.id === binding.contract &&
        readback.subscription.deleted === false &&
        readback.subscription.customer === binding.customer &&
        readback.subscription.externalReference === reference &&
        readback.subscription.value === 5 && readback.subscription.billingType === "PIX" &&
        readback.subscription.cycle === "MONTHLY" && readback.subscription.maxPayments === 1 &&
        readback.subscription.pixAutomaticAuthorizationMode === "DISABLED" &&
        Array.isArray(readback.payments) && readback.payments.length === 1, "READBACK");
  check(event?.environment === "production" && event.provider === "asaas" &&
        event.authenticated === true && event.persisted === true && event.source === "webhook" &&
        typeof event.provider_event_id === "string" && /^evt_[A-Za-z0-9&_-]{1,150}$/.test(event.provider_event_id) &&
        !event.provider_event_id.startsWith("evt_reconcile_") &&
        event.provider_event_id === event.deliveryId &&
        event.event_type === "PAYMENT_RECEIVED" && event.status === "processed" &&
        event.distinctLedgerEntries === 1 && event.ledgerPaymentId === binding.invoice &&
        event.payload?.paymentId === binding.invoice && event.payload.subscriptionId === binding.contract &&
        event.payload.customerId === policy.customer && event.payload.externalReference === reference, "RECEIPT");
  // Compare the complete subscription list with a separate GET of the payment.
  // Missing limits, unknown modes and links outside production stay unverified.
  for (const p of [readback.payments[0],readback.payment]) {
    check(p?.id === binding.invoice && p.subscription === binding.contract &&
          p.customer === binding.customer && p.value === 5 && p.billingType === "PIX" &&
          p.externalReference === reference && typeof p.invoiceUrl === "string" &&
          /^https:\/\/www\.asaas\.com\/i\/[A-Za-z0-9_-]+\/?$/.test(p.invoiceUrl) &&
          p.invoiceUrl === readback.payments[0].invoiceUrl &&
          p.dueDate === day(binding.dueDate) && p.status === "RECEIVED" && p.deleted === false, "MISMATCH");
  }
  return Object.freeze({ ...closed, receiptMatches:true });
}
