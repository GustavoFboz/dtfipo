import { describe, expect, it, vi } from "vitest";

import {
  assertSameCheckoutOffer,
  executeAsaasCheckoutRequest,
  selectInitialSubscriptionPayment,
} from "./asaas-checkout.server";
import type { AsaasClient, AsaasPayment } from "./asaas.server";

const client = {
  validatePaymentUrl: vi.fn((value: string) => {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "sandbox.asaas.com") {
      throw new Error("invalid payment url");
    }
    return url.toString();
  }),
} as unknown as Pick<AsaasClient, "validatePaymentUrl">;

describe("Asaas checkout payment selection", () => {
  it("seleciona somente a cobrança que corresponde à assinatura, cliente e valor", () => {
    const payments: AsaasPayment[] = [
      {
        id: "pay_WRONGCUSTOMER",
        customer: "cus_OTHER",
        subscription: "sub_EXPECTED",
        value: 199, status: "PENDING",
        dueDate: "2026-09-22",
        invoiceUrl: "https://sandbox.asaas.com/i/wrong-customer",
      },
      {
        id: "pay_WRONGVALUE",
        customer: "cus_EXPECTED",
        subscription: "sub_EXPECTED",
        value: 299, status: "PENDING",
        dueDate: "2026-09-22",
        invoiceUrl: "https://sandbox.asaas.com/i/wrong-value",
      },
      {
        id: "pay_EXPECTED",
        customer: "cus_EXPECTED",
        subscription: "sub_EXPECTED",
        value: 199, status: "PENDING",
        dueDate: "2026-09-22",
        invoiceUrl: "https://sandbox.asaas.com/i/expected",
      },
    ];

    expect(
      selectInitialSubscriptionPayment({
        payments,
        client,
        subscriptionId: "sub_EXPECTED",
        customerId: "cus_EXPECTED",
        amountCents: 19_900,
      }),
    ).toEqual({
      paymentId: "pay_EXPECTED",
      paymentUrl: "https://sandbox.asaas.com/i/expected",
      dueDate: "2026-09-22",
    });
  });

  it("recupera a cobrança no novo formato sem dispensar a validação do vínculo", () => {
    const id="pay_1_a1B2c3D4e5F6g7";
    expect(selectInitialSubscriptionPayment({
      payments:[{id,customer:"cus_EXPECTED",subscription:"sub_EXPECTED",value:5,status:"PENDING",dueDate:"2026-12-08",invoiceUrl:"https://sandbox.asaas.com/i/expected"}],
      client,subscriptionId:"sub_EXPECTED",customerId:"cus_EXPECTED",amountCents:500,
    })).toEqual({paymentId:id,paymentUrl:"https://sandbox.asaas.com/i/expected",dueDate:"2026-12-08"});
  });

  it("não entrega uma URL que falhe na validação do ambiente", () => {
    expect(() =>
      selectInitialSubscriptionPayment({
        payments: [
          {
            id: "pay_EXPECTED",
            customer: "cus_EXPECTED",
            subscription: "sub_EXPECTED",
            value: 199, status: "PENDING",
            dueDate: "2026-09-22",
            invoiceUrl: "https://example.test/i/fake",
          },
        ],
        client,
        subscriptionId: "sub_EXPECTED",
        customerId: "cus_EXPECTED",
        amountCents: 19_900,
      }),
    ).toThrow(/invalid payment url/i);
  });

  const initial: AsaasPayment = {
    id: "pay_1_initial", customer: "cus_EXPECTED", subscription: "sub_EXPECTED",
    value: 279, status: "PENDING", dueDate: "2026-12-18",
    invoiceUrl: "https://sandbox.asaas.com/i/initial",
  };
  const choose = (...payments: AsaasPayment[]) => selectInitialSubscriptionPayment({
    payments, client, subscriptionId: "sub_EXPECTED", customerId: "cus_EXPECTED", amountCents: 27900,
  });
  const later = { ...initial, id: "pay_next", dueDate: "2027-01-18" };

  it.each(["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH", "REFUNDED", "CHARGEBACK_REQUESTED", undefined])(
    "does not offer a closed or unverified first period (%s), or advance to the next",
    status => {
      expect(() => choose(later, { ...initial, status })).toThrow();
    },
  );
  it("blocks conflicting and duplicate invoices including an incomplete link", () => {
    expect(() => choose(initial, { ...initial, id: "pay_other" })).toThrow();
    expect(() => choose(initial, { ...initial, id: "pay_other", invoiceUrl: undefined })).toThrow();
    expect(() => choose(initial, { ...later, id: initial.id })).toThrow();
    expect(() => choose({ ...initial, value: 449 }, later)).toThrow();
    expect(choose({ ...initial, invoiceUrl: undefined }, later)).toBeNull();
  });
  it("rejects invalid calendar dates, deleted records, coerced and fractional amounts", () => {
    for (const patch of [{ dueDate: "2026-02-30" }, { deleted: true },
      { value: 279.004 }, { value: "279" as unknown as number }]) {
      expect(() => choose({ ...initial, ...patch })).toThrow();
    }
    expect(choose(later, { ...initial, status: "OVERDUE" })?.paymentId).toBe(initial.id);
  });

  it("retorna vazio enquanto a cobrança inicial ainda não existe", () => {
    expect(
      selectInitialSubscriptionPayment({
        payments: [],
        client,
        subscriptionId: "sub_EXPECTED",
        customerId: "cus_EXPECTED",
        amountCents: 19_900,
      }),
    ).toBeNull();
  });
});

describe("Asaas checkout transport boundary", () => {
  it("retorna erro JSON serializável quando a sessão não envia bearer token", async () => {
    const result = await executeAsaasCheckoutRequest(
      new Request("https://dtfipo.lovable.app/api/billing/asaas-checkout", {
        method: "POST",
        headers: { origin: "https://dtfipo.lovable.app" },
      }),
      "85c18580-3fa7-4fb0-8101-e0625f1fd875",
    );

    expect(result).toEqual({
      ok: false,
      error: "Sua sessão não permite gerenciar esta assinatura.",
      code: "BILLING_CHECKOUT_FORBIDDEN",
      status: 403,
    });
  });

  it("bloqueia origem externa antes de executar qualquer operação financeira", async () => {
    const result = await executeAsaasCheckoutRequest(
      new Request("https://dtfipo.lovable.app/api/billing/asaas-checkout", {
        method: "POST",
        headers: { origin: "https://malicious.example" },
      }),
      "85c18580-3fa7-4fb0-8101-e0625f1fd875",
    );

    expect(result).toEqual({
      ok: false,
      error: "Origem inválida.",
      code: "INVALID_REQUEST_ORIGIN",
      status: 403,
    });
  });
});

describe("oferta conferida antes da criação no Asaas", () => {
  const base = {subscription_id:"s", clinic_id:"c", plan_code:"company_growth",
    currency:"BRL", provider_environment:"sandbox" as const};
  const checkout = {...base, amount_cents:44900};
  const resolved = {...base, monthly_price_cents:44900};
  it("permite o mesmo contrato", () => expect(() => assertSameCheckoutOffer(checkout,resolved)).not.toThrow());
  it.each([{clinic_id:"d"},{subscription_id:"outra"},{plan_code:"company_advanced"},
    {monthly_price_cents:44901},{currency:"USD"},{provider_environment:"production" as const}])
    ("interrompe a divergência %#", delta => {
      expect(() => assertSameCheckoutOffer(checkout,{...resolved,...delta})).toThrow(/alterado/);
    });
});
