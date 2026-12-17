import { describe, expect, it, vi } from "vitest";
import { AsaasApiError, AsaasClient, loadAsaasConfig, loadAsaasAdministrativeConfig, loadAsaasWorkerToken, loadAsaasReplayToken, loadAsaasProductionPreflightSecrets, type AsaasConfig } from "./asaas.server";

const sandboxEnv = {
  ASAAS_ENVIRONMENT: "sandbox",
  ASAAS_API_KEY: "$aact_hmlg_test_key_that_is_never_logged",
  ASAAS_WEBHOOK_TOKEN: "sandbox-webhook-token-with-at-least-32-characters",
  ASAAS_USER_AGENT: "DentalFlow/tests",
};
const stagedEnv = {
  ...sandboxEnv, ASAAS_PRODUCTION_ENABLED: "false",
  BILLING_WORKER_TOKEN: "sandbox-worker-fixture-not-a-real-secret-0123456789",
  BILLING_REPLAY_TOKEN: "sandbox-replay-fixture-not-a-real-secret-0123456789",
  ASAAS_PRODUCTION_API_KEY: "$aact_prod_fixture_not_a_real_key_0123456789",
  ASAAS_PRODUCTION_WEBHOOK_TOKEN: "production-webhook-fixture-not-a-real-secret-0123456789",
  BILLING_PRODUCTION_WORKER_TOKEN: "production-worker-fixture-not-a-real-secret-0123456789",
  BILLING_PRODUCTION_REPLAY_TOKEN: "production-replay-fixture-not-a-real-secret-0123456789",
};

function config(overrides: Partial<AsaasConfig> = {}): AsaasConfig {
  return { ...loadAsaasConfig(sandboxEnv), minRequestIntervalMs: 0, ...overrides };
}

describe("loadAsaasConfig", () => {
  it("aceita Sandbox e deriva somente a URL oficial", () => {
    const loaded = loadAsaasConfig(sandboxEnv);
    expect(loaded.environment).toBe("sandbox");
    expect(loaded.baseUrl).toBe("https://api-sandbox.asaas.com/v3");
  });

  it("falha fechado quando chave e ambiente divergem", () => {
    expect(() =>
      loadAsaasConfig({ ...sandboxEnv, ASAAS_API_KEY: "$aact_prod_key_that_must_not_be_used" }),
    ).toThrow(/não pertence/i);
  });

  it("mantém Produção bloqueada sem liberação explícita", () => {
    expect(() =>
      loadAsaasConfig({
        ...sandboxEnv,
        ASAAS_ENVIRONMENT: "production",
        ASAAS_API_KEY: "$aact_prod_test_key_that_is_never_logged",
      }),
    ).toThrow(/produção permanece bloqueado/i);
  });

  it("nunca inclui o segredo na mensagem de configuração", () => {
    const secret = "$aact_hmlg_super_secret_value";
    let message = "";
    try {
      loadAsaasConfig({ ...sandboxEnv, ASAAS_ENVIRONMENT: "production", ASAAS_API_KEY: secret });
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toContain(secret);
  });

  it("stages all Production secrets without changing the active Sandbox configuration or worker", () => {
    expect(loadAsaasConfig(stagedEnv)).toEqual(loadAsaasConfig(sandboxEnv));
    expect(loadAsaasWorkerToken(stagedEnv)).toBe(stagedEnv.BILLING_WORKER_TOKEN);
    expect(loadAsaasReplayToken(stagedEnv)).toBe(stagedEnv.BILLING_REPLAY_TOKEN);
    expect(loadAsaasProductionPreflightSecrets(stagedEnv)).toMatchObject({ apiKey: stagedEnv.ASAAS_PRODUCTION_API_KEY });
    expect(() => loadAsaasConfig({ ...stagedEnv, ASAAS_ENVIRONMENT: "production" })).toThrow(/produção permanece bloqueado/i);
  });

  it("selects the complete separate group only after explicit Production activation", () => {
    const env = { ...stagedEnv, ASAAS_ENVIRONMENT: "production", ASAAS_PRODUCTION_ENABLED: "true" };
    expect(loadAsaasConfig(env)).toMatchObject({ environment: "production", baseUrl: "https://api.asaas.com/v3",
      apiKey: env.ASAAS_PRODUCTION_API_KEY, webhookToken: env.ASAAS_PRODUCTION_WEBHOOK_TOKEN });
    expect(loadAsaasWorkerToken(env)).toBe(env.BILLING_PRODUCTION_WORKER_TOKEN);
    expect(loadAsaasReplayToken(env)).toBe(env.BILLING_PRODUCTION_REPLAY_TOKEN);
  });

  it("does not fill an incomplete Production group using generic Sandbox secrets", () => {
    const env: Record<string, string | undefined> = { ...stagedEnv, ASAAS_ENVIRONMENT: "production", ASAAS_PRODUCTION_ENABLED: "true" };
    delete env.ASAAS_PRODUCTION_WEBHOOK_TOKEN;
    expect(() => loadAsaasConfig(env)).toThrow(/ASAAS_PRODUCTION_WEBHOOK_TOKEN/);
    delete env.BILLING_PRODUCTION_WORKER_TOKEN;
    expect(() => loadAsaasWorkerToken(env)).toThrow(/BILLING_PRODUCTION_WORKER_TOKEN/);
  });

  it("retains the previously supported explicit generic Production layout", () => {
    const env = { ...sandboxEnv, ASAAS_ENVIRONMENT: "production", ASAAS_PRODUCTION_ENABLED: "true",
      ASAAS_API_KEY: stagedEnv.ASAAS_PRODUCTION_API_KEY, BILLING_WORKER_TOKEN: stagedEnv.BILLING_PRODUCTION_WORKER_TOKEN };
    expect(loadAsaasConfig(env).apiKey).toBe(stagedEnv.ASAAS_PRODUCTION_API_KEY);
    expect(loadAsaasWorkerToken(env)).toBe(stagedEnv.BILLING_PRODUCTION_WORKER_TOKEN);
  });

  it.each(["short", "a".repeat(256), "a".repeat(32) + " space", "$aact_prod_fake_key_as_webhook_token_0123456789"])(
    "refuses invalid webhook secrets without exposing them", (secret) => {
      let message = "";
      try { loadAsaasConfig({ ...sandboxEnv, ASAAS_WEBHOOK_TOKEN: secret }); }
      catch (error) { message = String(error); }
      expect(message).toContain("ASAAS_WEBHOOK_TOKEN"); expect(message).not.toContain(secret);
    });

  it("refuses a shared Sandbox/Production worker credential and a worker reused as a webhook", () => {
    expect(() => loadAsaasWorkerToken({ ...stagedEnv, ASAAS_ENVIRONMENT: "production",
      BILLING_PRODUCTION_WORKER_TOKEN: stagedEnv.BILLING_WORKER_TOKEN })).toThrow(/BILLING_PRODUCTION_WORKER_TOKEN/);
    expect(() => loadAsaasWorkerToken({ ...stagedEnv, BILLING_WORKER_TOKEN: sandboxEnv.ASAAS_WEBHOOK_TOKEN })).toThrow(/BILLING_WORKER_TOKEN/);
  });

  it("keeps operator replay separate from both workers, webhooks and the Sandbox replay credential", () => {
    const env = { ...stagedEnv, ASAAS_ENVIRONMENT: "production" };
    for (const token of [env.BILLING_PRODUCTION_WORKER_TOKEN, env.BILLING_WORKER_TOKEN,
      env.ASAAS_PRODUCTION_WEBHOOK_TOKEN, env.BILLING_REPLAY_TOKEN]) {
      expect(() => loadAsaasReplayToken({ ...env, BILLING_PRODUCTION_REPLAY_TOKEN: token })).toThrow(/BILLING_PRODUCTION_REPLAY_TOKEN/);
    }
  });

  it("refuses a Production webhook copied from Sandbox and a worker copied from the replay secret", () => {
    expect(() => loadAsaasProductionPreflightSecrets({ ...stagedEnv,
      ASAAS_PRODUCTION_WEBHOOK_TOKEN: stagedEnv.ASAAS_WEBHOOK_TOKEN })).toThrow(/ASAAS_PRODUCTION_WEBHOOK_TOKEN/);
    expect(() => loadAsaasWorkerToken({ ...stagedEnv, ASAAS_ENVIRONMENT: "production",
      BILLING_PRODUCTION_WORKER_TOKEN: stagedEnv.BILLING_PRODUCTION_REPLAY_TOKEN })).toThrow(/BILLING_PRODUCTION_WORKER_TOKEN/);
  });

  it("an invalid inactive Production group cannot change or block the active Sandbox credentials", () => {
    const env = { ...stagedEnv, ASAAS_PRODUCTION_API_KEY: "invalid-unused-production-key",
      ASAAS_PRODUCTION_WEBHOOK_TOKEN: stagedEnv.BILLING_WORKER_TOKEN,
      BILLING_PRODUCTION_WORKER_TOKEN: stagedEnv.BILLING_REPLAY_TOKEN,
      BILLING_PRODUCTION_REPLAY_TOKEN: stagedEnv.BILLING_WORKER_TOKEN };
    expect(loadAsaasConfig(env)).toEqual(loadAsaasConfig(sandboxEnv));
    expect(loadAsaasWorkerToken(env)).toBe(stagedEnv.BILLING_WORKER_TOKEN);
    expect(loadAsaasReplayToken(env)).toBe(stagedEnv.BILLING_REPLAY_TOKEN);
    expect(() => loadAsaasProductionPreflightSecrets(env)).toThrow(/ASAAS_PRODUCTION_API_KEY/);
  });
});

describe("explicit administrative environment", () => {
  const production = { ...stagedEnv, ASAAS_ENVIRONMENT: "production", ASAAS_PRODUCTION_ENABLED: "true" };
  it("uses only Sandbox credentials without changing the active Production runtime", () => {
    const source = Object.freeze({ ...production });
    expect(loadAsaasAdministrativeConfig("sandbox", source)).toMatchObject({
      environment: "sandbox", baseUrl: "https://api-sandbox.asaas.com/v3",
      apiKey: sandboxEnv.ASAAS_API_KEY, webhookToken: sandboxEnv.ASAAS_WEBHOOK_TOKEN,
      timeoutMs: 2500, maxGetRetries: 0,
    });
    expect(loadAsaasConfig(source).apiKey).toBe(stagedEnv.ASAAS_PRODUCTION_API_KEY);
    expect(loadAsaasWorkerToken(source)).toBe(stagedEnv.BILLING_PRODUCTION_WORKER_TOKEN);
    expect(source.ASAAS_ENVIRONMENT).toBe("production");
  });
  it.each([
    { ...production, ASAAS_API_KEY: undefined },
    { ...production, ASAAS_API_KEY: production.ASAAS_PRODUCTION_API_KEY },
    { ...production, ASAAS_WEBHOOK_TOKEN: undefined },
  ])("never fills an incomplete Sandbox group with Production secrets", source => {
    expect(() => loadAsaasAdministrativeConfig("sandbox", source)).toThrow();
  });
  it("cannot select Production while the regular runtime is Sandbox or blocked", () => {
    expect(() => loadAsaasAdministrativeConfig("production", { ...stagedEnv, ASAAS_PRODUCTION_ENABLED: "true" })).toThrow("ASAAS_ADMIN_ENVIRONMENT_MISMATCH");
    expect(() => loadAsaasAdministrativeConfig("production", { ...production, ASAAS_PRODUCTION_ENABLED: "false" })).toThrow();
  });
  it("retains the normal Production gates and rejects an unknown environment", () => {
    expect(loadAsaasAdministrativeConfig("production", production)).toEqual(loadAsaasConfig(production));
    expect(() => loadAsaasAdministrativeConfig("other" as never, production)).toThrow("ASAAS_ADMIN_ENVIRONMENT_MISMATCH");
  });
});

describe("AsaasClient", () => {
  it("busca assinatura por ID sem enviar corpo ou URL fornecida pelo webhook", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_ABC123");
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      return Response.json({ id: "sub_ABC123", customer: "cus_ABC123", status: "INACTIVE" });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.getSubscription("sub_ABC123")).resolves.toMatchObject({
      id: "sub_ABC123",
      status: "INACTIVE",
    });
    await expect(client.getSubscription("../payment")).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("envia os headers obrigatórios e filtra pela referência exata", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("access_token")).toBe(sandboxEnv.ASAAS_API_KEY);
      expect(headers.get("User-Agent")).toBe(sandboxEnv.ASAAS_USER_AGENT);
      return Response.json({
        data: [
          { id: "cus_ABC123", externalReference: "dentalflow:company:one" },
          { id: "cus_OTHER", externalReference: "other" },
        ],
      });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });

    const customers = await client.findCustomersByExternalReference("dentalflow:company:one");

    expect(customers.map((customer) => customer.id)).toEqual(["cus_ABC123"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "externalReference=dentalflow%3Acompany%3Aone",
    );
  });

  it("não chama o fetch global com AsaasClient como receptor", async () => {
    let client!: AsaasClient;
    const runtimeFetch = vi.fn(function (this: unknown, input: RequestInfo | URL) {
      if (this === client) throw new TypeError("Illegal invocation");
      expect(String(input)).toContain("externalReference=dentalflow%3Acompany%3Atest");
      return Promise.resolve(Response.json({ data: [] }));
    });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = runtimeFetch as typeof fetch;
    try {
      client = new AsaasClient(config({ maxGetRetries: 0 }));
      await expect(client.findCustomersByExternalReference("dentalflow:company:test")).resolves.toEqual([]);
      expect(runtimeFetch).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("obedece RateLimit-Reset antes do retry de GET", async () => {
    const wait = vi.fn(async () => undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { errors: [{ code: "too_many_requests", description: "Aguarde" }] },
          { status: 429, headers: { "RateLimit-Reset": "2" } },
        ),
      )
      .mockResolvedValueOnce(Response.json({ data: [] }));
    const client = new AsaasClient(config({ maxGetRetries: 1 }), {
      fetch: fetchMock as typeof fetch,
      sleep: wait,
      random: () => 0,
    });

    await expect(client.findCustomersByExternalReference("safe-reference")).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(2_000);
  });

  it("não repete POST após falha de rede inconclusiva", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("socket closed");
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });

    await expect(
      client.createCustomer({
        name: "Empresa Teste",
        cpfCnpj: "11222333000181",
        email: "financeiro@example.test",
        mobilePhone: "11999999999",
        address: "Rua Teste",
        addressNumber: "10",
        province: "Centro",
        postalCode: "01001000",
        externalReference: "dentalflow:company:test",
      }),
    ).rejects.toMatchObject({
      code: "ASAAS_NETWORK_ERROR",
      ambiguous: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("recusa URL base injetada", () => {
    expect(() => new AsaasClient(config({ baseUrl: "https://example.test/v3" }))).toThrow(
      /não corresponde/i,
    );
  });

  it("lista somente cobranças pertencentes à assinatura solicitada", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(
        "https://api-sandbox.asaas.com/v3/subscriptions/sub_SAFE123/payments",
      );
      return Response.json({
        hasMore: false, totalCount: 2, offset: 0,
        data: [
          {
            id: "pay_FIRST123",
            customer: "cus_SAFE123",
            subscription: "sub_SAFE123",
            invoiceUrl: "https://sandbox.asaas.com/i/safe-token",
          },
          {
            id: "pay_OTHER123",
            customer: "cus_SAFE123",
            subscription: "sub_OTHER123",
          },
        ],
      });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });

    await expect(client.listSubscriptionPayments("sub_SAFE123")).resolves.toEqual([
      expect.objectContaining({ id: "pay_FIRST123" }),
    ]);
  });

  it("aceita identificadores de pagamento antigos e novos, sem aceitar caminhos", async () => {
    const legacy = "pay_a1B2c3D4e5F6g7H8";
    const modern = "pay_1_a1B2c3D4e5F6g7";
    const mock = vi.fn(async () => Response.json({hasMore:false,data:[legacy,modern].map(id=>({id,customer:"cus_SAFE123",subscription:"sub_SAFE123"}))}));
    const client = new AsaasClient(config(), {fetch:mock as typeof fetch});
    await expect(client.listSubscriptionPayments("sub_SAFE123")).resolves.toEqual([
      expect.objectContaining({id:legacy}),expect.objectContaining({id:modern}),
    ]);
    const getMock=vi.fn(async()=>Response.json({id:modern,customer:"cus_SAFE123",subscription:"sub_SAFE123"}));
    const getClient=new AsaasClient(config(),{fetch:getMock as typeof fetch});
    await expect(getClient.getPayment(modern)).resolves.toMatchObject({id:modern});
    await expect(getClient.getPayment("pay_1_/../evil")).rejects.toThrow();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it("never issues a checkout URL from partial or inconsistent pages", async () => {
    for (const page of [{}, { hasMore: true }, { hasMore: false, offset: 10 },
      { hasMore: false, totalCount: 2 }]) {
      const fetchMock = vi.fn(async () => Response.json({ ...page, data: [
        { id: "pay_FIRST123", customer: "cus_SAFE123", subscription: "sub_SAFE123" },
      ] }));
      const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
      await expect(client.listSubscriptionPayments("sub_SAFE123")).rejects
        .toMatchObject({ code: "ASAAS_INITIAL_PAGE_REVIEW_REQUIRED" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("limita a conciliação a uma página recente da assinatura correta", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe("/v3/payments");
      expect(url.searchParams.get("subscription")).toBe("sub_SAFE123");
      expect(url.searchParams.get("dueDate[ge]")).toBe("2026-06-01");
      expect(url.searchParams.get("limit")).toBe("100");
      expect(url.searchParams.get("offset")).toBe("0");
      return Response.json({ hasMore: false, data: [
        { id: "pay_SAFE123", customer: "cus_SAFE123", subscription: "sub_SAFE123" },
      ] });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.listPaymentsForReconciliation("sub_SAFE123", "2026-06-01"))
      .resolves.toMatchObject([{ id: "pay_SAFE123" }]);
  });

  it("falha fechado quando a resposta da conciliação tem mais páginas ou outra assinatura", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({
      hasMore: true, data: [{ id: "pay_SAFE123", customer: "cus_SAFE123", subscription: "sub_SAFE123" }],
    })).mockResolvedValueOnce(Response.json({
      hasMore: false, data: [{ id: "pay_OTHER123", customer: "cus_SAFE123", subscription: "sub_OTHER123" }],
    }));
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.listPaymentsForReconciliation("sub_SAFE123", "2026-06-01"))
      .rejects.toMatchObject({ code: "ASAAS_RECONCILIATION_PAGE_INCOMPLETE" });
    await expect(client.listPaymentsForReconciliation("sub_SAFE123", "2026-06-01"))
      .rejects.toMatchObject({ code: "ASAAS_RECONCILIATION_OWNERSHIP_MISMATCH" });
  });

  it("consulta uma cobrança individual por GET antes de conciliar o webhook", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api-sandbox.asaas.com/v3/payments/pay_SAFE123");
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      return Response.json({
        id: "pay_SAFE123",
        customer: "cus_SAFE123",
        subscription: "sub_SAFE123",
      });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.getPayment("pay_SAFE123")).resolves.toMatchObject({ id: "pay_SAFE123" });
    await expect(client.getPayment("../../customers")).rejects.toThrow(/inválida/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("aceita somente a URL de fatura do mesmo ambiente", () => {
    const client = new AsaasClient(config());

    expect(client.validatePaymentUrl("https://sandbox.asaas.com/i/safe-token")).toBe(
      "https://sandbox.asaas.com/i/safe-token",
    );
    expect(() => client.validatePaymentUrl("https://www.asaas.com/i/prod-token")).toThrow(
      /fora do ambiente/i,
    );
    expect(() => client.validatePaymentUrl("https://example.test/i/fake")).toThrow(
      /fora do ambiente/i,
    );
  });
});


describe("recurring subscription update transport", () => {
  it("uses PUT and explicitly preserves already issued invoices", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://api-sandbox.asaas.com/v3/subscriptions/sub_SAFE123");
      expect(init?.method).toBe("PUT");
      expect(JSON.parse(String(init?.body))).toEqual({ value: 1, nextDueDate: "2026-11-01", updatePendingPayments: false });
      return Response.json({ id: "sub_SAFE123", customer: "cus_SAFE123", value: 1 });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.updateSubscription("sub_SAFE123", { value: 1, nextDueDate: "2026-11-01" })).resolves.toMatchObject({ value: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("inactivates recurrence without deleting invoices or sending a new price", async () => {
    const fetchMock = vi.fn(async (_: RequestInfo | URL, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toEqual({ status: "INACTIVE", updatePendingPayments: false });
      return Response.json({ id: "sub_SAFE123", customer: "cus_SAFE123", status: "INACTIVE" });
    });
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await client.updateSubscription("sub_SAFE123", { status: "INACTIVE" });
  });
  it.each([{}, { value: 0 }, { value: -1 }, { value: NaN }, { value: 1.001 },
    { nextDueDate: "2026-02-30" }, { nextDueDate: "not-a-date" }, { status: "ACTIVE" },
    { status: "INACTIVE", updatePendingPayments: true }, { customer: "cus_OTHER123" }])("rejects invalid or unsupported changes before HTTP: %j", async (input) => {
    const fetchMock = vi.fn();
    const client = new AsaasClient(config(), { fetch: fetchMock as typeof fetch });
    await expect(client.updateSubscription("sub_SAFE123", input as never)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(["network", "server", "empty", "invalid", "different", "body-read"])("requires reconciliation without repeating PUT after %s failure", async (kind) => {
    const fetchMock = vi.fn(async () => {
      if (kind === "network") throw new TypeError("socket closed");
      if (kind === "server") return Response.json({}, { status: 503 });
      if (kind === "empty") return new Response("");
      if (kind === "invalid") return Response.json({ id: "bad" });
      if (kind === "body-read") { const response = Response.json({}); vi.spyOn(response, "text").mockRejectedValue(new Error("body interrupted")); return response; }
      return Response.json({ id: "sub_OTHER123", customer: "cus_SAFE123" });
    });
    const client = new AsaasClient(config({ maxGetRetries: 4 }), { fetch: fetchMock as typeof fetch });
    await expect(client.updateSubscription("sub_SAFE123", { status: "INACTIVE" })).rejects.toMatchObject({ ambiguous: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Asaas hosted payment origins", () => {
  it("keeps provider invoice forms and rejects cross-environment or noncanonical links", () => {
    for (const environment of ["production", "sandbox"] as const) {
      const baseUrl = environment === "production" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
      const client = new AsaasClient(config({environment,baseUrl}));
      const origin = environment === "production" ? "https://www.asaas.com" : "https://sandbox.asaas.com";
      for (const suffix of ["/i/fake-token", "/i/invoice_2/", "/i/invoice_3?mode=preview"]) {
        expect(client.validatePaymentUrl(origin + suffix)).toBe(origin + suffix);
      }
      for (const link of [
        origin + ":8443/i/invoice", origin.replace("https://","https://user@") + "/i/invoice",
        origin + "/i/invoice/next", origin + "/i/../i/invoice", origin + "/i/a%2Fb",
        origin + "/i/test\n", origin + "/i/", origin.replace("https:", "http:") + "/i/fake",
        (environment === "production" ? "https://sandbox.asaas.com" : "https://www.asaas.com") + "/i/fake",
      ]) expect(() => client.validatePaymentUrl(link)).toThrow(AsaasApiError);
    }
  });
});
