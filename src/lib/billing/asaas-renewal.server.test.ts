import { describe, expect, it } from "vitest";

import { executeAsaasRenewalRequest, selectRenewalInvoice, parseRenewalPriceContext } from "./asaas-renewal.server";

const context = {
  subscription_id: "85c18580-3fa7-4fb0-8101-e0625f1fd875",
  external_subscription_id: "sub_EXPECTED",
  external_customer_id: "cus_EXPECTED",
  provider_environment: "sandbox" as const,
  monthly_price_cents: 24_900,
  current_period_end: "2026-10-29T00:00:00+00:00",
};

const validPayment = {
  id: "pay_RENEWAL",
  subscription: "sub_EXPECTED",
  customer: "cus_EXPECTED",
  value: 249,
  status: "PENDING",
  dueDate: "2026-10-29",
  invoiceUrl: "https://sandbox.asaas.com/i/renewal",
};

const validateUrl = (value: string) => {
  const url = new URL(value);
  if (url.hostname !== "sandbox.asaas.com") throw new Error("invalid Asaas URL");
  return url.toString();
};

describe("Asaas renewal invoice handoff", () => {
  it("keeps an issued invoice on its own period price while a later period has a new recurring price", () => {
    const periodContext = {...context, provider_price_cents: 44900, price_periods: [{effective_date:'2026-11-29',amount_cents:44900}]};
    expect(selectRenewalInvoice({context:periodContext,validateUrl,payments:[validPayment]})?.amountCents).toBe(24900);
    expect(selectRenewalInvoice({context:{...periodContext,current_period_end:'2026-11-29T00:00:00Z'},validateUrl,
      now:Date.parse('2026-11-20T00:00:00Z'),payments:[{...validPayment,dueDate:'2026-11-29',value:449}]})?.amountCents).toBe(44900);
    expect(()=>selectRenewalInvoice({context:{...periodContext,current_period_end:'2026-11-29T00:00:00Z'},validateUrl,
      now:Date.parse('2026-11-20T00:00:00Z'),payments:[{...validPayment,dueDate:'2026-11-29',value:249}]})).toThrow(/MISMATCH/);
  });
  it("rejects duplicate/invalid dates and noninteger prices in the private price context", () => {
    expect(()=>parseRenewalPriceContext({provider_amount_cents:44900,periods:[{effective_date:'2026-02-30',amount_cents:44900}]})).toThrow();
    expect(()=>parseRenewalPriceContext({provider_amount_cents:44900,periods:[{effective_date:'2026-11-29',amount_cents:44900},{effective_date:'2026-11-29',amount_cents:24900}]})).toThrow();
    expect(()=>parseRenewalPriceContext({provider_amount_cents:449.5,periods:[]})).toThrow();
  });
  it("requires an authenticated company manager before querying Asaas", async () => {
    const result = await executeAsaasRenewalRequest(
      new Request("https://dtfipo.lovable.app/api/billing/asaas-renewal", {
        method: "POST",
        headers: { origin: "https://dtfipo.lovable.app" },
      }),
      context.subscription_id,
    );
    expect(result).toEqual({
      ok: false,
      code: "BILLING_RENEWAL_FORBIDDEN",
      error: "Esta sessão não pode abrir a cobrança da empresa.",
      status: 403,
    });
  });
  it("opens only the next unpaid invoice on the same subscription", () => {
    expect(selectRenewalInvoice({
      context,
      validateUrl,
      payments: [
        { ...validPayment, id: "pay_INITIAL", status: "CONFIRMED", dueDate: "2026-09-29" },
        { ...validPayment, id: "pay_LATER", dueDate: "2026-11-29" },
        validPayment,
      ],
    })).toEqual({
      paymentId: "pay_RENEWAL",
      paymentUrl: "https://sandbox.asaas.com/i/renewal",
      dueDate: "2026-10-29",
      amountCents: 24_900,
      environment: "sandbox",
    });
  });

  it("does not offer an already paid or absent invoice", () => {
    expect(selectRenewalInvoice({
      context, validateUrl, payments: [{ ...validPayment, status: "CONFIRMED" }],
    })).toBeNull();
    expect(selectRenewalInvoice({ context, validateUrl, payments: [] })).toBeNull();
  });

  it("uses the actual provider day after a shifted boundary and returns that day", () => {
    const result = selectRenewalInvoice({context, validateUrl, now: Date.parse('2026-10-24T12:00:00Z'),
      payments: [{...validPayment,dueDate:'2026-10-30'}]});
    expect(result?.dueDate).toBe('2026-10-30');
    expect(result?.paymentId).toBe('pay_RENEWAL');
  });

  it("selects the earliest payable period and refuses excessive prepayment or overlaps", () => {
    const now=Date.parse('2026-10-24T12:00:00Z');
    expect(selectRenewalInvoice({context,validateUrl,now,payments:[{...validPayment,dueDate:'2026-11-23'},validPayment]})?.dueDate).toBe('2026-10-29');
    expect(selectRenewalInvoice({context,validateUrl,now,payments:[{...validPayment,dueDate:'2026-11-25'}]})).toBeNull();
    expect(selectRenewalInvoice({context,validateUrl,now,payments:[{...validPayment,dueDate:'2026-10-28'}]})).toBeNull();
    expect(()=>selectRenewalInvoice({context,validateUrl,now,payments:[{...validPayment,deleted:true}]})).toThrow(/MISMATCH/);
  });

  it("permits exactly the next consecutive invoice 32 calendar days early, without permitting gaps or 33 days", () => {
    const now = Date.parse("2026-12-14T16:30:00Z");
    const january = {...context, current_period_end:"2027-01-15T00:00:00Z"};
    const invoice = {...validPayment,dueDate:"2027-01-15"};
    expect(selectRenewalInvoice({context:january,validateUrl,now,payments:[invoice]})?.dueDate).toBe("2027-01-15");
    expect(selectRenewalInvoice({context:{...january,current_period_end:"2027-01-14T00:00:00Z"},validateUrl,now,payments:[invoice]})).toBeNull();
    expect(selectRenewalInvoice({context:{...january,current_period_end:"2027-01-16T00:00:00Z"},validateUrl,now,payments:[{...invoice,dueDate:"2027-01-16"}]})).toBeNull();
    expect(selectRenewalInvoice({context:january,validateUrl,now,payments:[{...invoice,dueDate:"2027-01-14"}]})).toBeNull();
  });

  it("does not replace an already settled renewal in the same period", () => {
    const paid = { ...validPayment, id: "pay_Settled", status: "RECEIVED" };
    expect(() => selectRenewalInvoice({ context, validateUrl, payments: [paid,validPayment] }))
      .toThrow(/AMBIGUOUS/);
    expect(selectRenewalInvoice({ context, validateUrl, now: Date.parse("2026-10-30T00:00:00Z"),
      payments: [paid, { ...validPayment, dueDate: "2026-11-29" }] })).toBeNull();
    expect(() => selectRenewalInvoice({ context, validateUrl,
      payments: [{ ...validPayment, value: 249.004 }] })).toThrow(/MISMATCH/);
  });

  it("blocks duplicate invoices, wrong amounts and payment URLs outside Asaas", () => {
    expect(() => selectRenewalInvoice({
      context, validateUrl, payments: [validPayment, { ...validPayment, id: "pay_DUPLICATE" }],
    })).toThrow(/AMBIGUOUS/);
    expect(() => selectRenewalInvoice({
      context, validateUrl, payments: [{ ...validPayment, value: 250 }],
    })).toThrow(/MISMATCH/);
    expect(() => selectRenewalInvoice({
      context, validateUrl, payments: [{ ...validPayment, invoiceUrl: "https://example.test/i/renewal" }],
    })).toThrow(/invalid Asaas URL/);
  });
});
