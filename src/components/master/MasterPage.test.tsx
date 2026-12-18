// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { MasterPage } from "./MasterPage";
import releaseProgress from "@/data/saas-master-launch-panel.json";

const client = vi.hoisted(() => ({
  auth: { getSession: vi.fn(), getUser: vi.fn(), onAuthStateChange: vi.fn(), mfa: {
    listFactors: vi.fn(), enroll: vi.fn(), challengeAndVerify: vi.fn(), getAuthenticatorAssuranceLevel: vi.fn(), unenroll: vi.fn(),
  } }, rpc: vi.fn(),
}));
const financial = vi.hoisted(() => ({ cancel: vi.fn() }));
vi.mock("@/lib/billing-cancel-request", () => ({ executeBillingCancellation: financial.cancel }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: client }));
vi.mock("@tanstack/react-router", async () => {
  const { createElement } = await import("react");
  return { Link: ({ to, children }: { to: string; children: React.ReactNode }) => createElement("a", { href: to }, children) };
});
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function session(ownerId = "operator", sessionId = "login-1", aal = "aal1"): Session {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  return { user: { id: ownerId }, expires_at,
    access_token: `test.${btoa(JSON.stringify({ sub: ownerId, session_id: sessionId, aal, exp: expires_at }))}.test` } as Session;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
const dashboard = { companies: [{ id: "private", name: "Empresa protegida", billing_exempt: false,
  plan_code: "company_initial", status: "active", current_period_end: null, provider_environment: "sandbox" }],
  queue: {}, recent_payments: [], generated_at: "test", review_events: [{ provider_event_id: "test-event", event_type: "PAYMENT_RECEIVED",
    provider_environment: "sandbox", status: "dead_letter", attempt_count: 1, received_at: "test" }] };
let current: Session | null;
let listeners: Set<(event: AuthChangeEvent, session: Session | null) => void>;
let verifiedFactor: boolean;
let pendingDashboard: ReturnType<typeof deferred<{ data: unknown; error: unknown }>> | null;
let pendingMfa: ReturnType<typeof deferred<void>> | null;
let pendingEnrollment: ReturnType<typeof deferred<void>> | null;
let host: HTMLDivElement;
let root: Root;
let cache: QueryClient;
let billingRequests: unknown[];
let dashboardResult: typeof dashboard;
const operationalHealth = { generated_at: "2026-10-04T01:00:00Z", environments: ["sandbox", "production"].map((environment) => ({
  environment, worker: null, queue: { waiting: 0, processing: 0, failed: 0, dead_letter: environment === "sandbox" ? 2 : 0,
    expired_leases: 0, late_due: 0, oldest_due_at: null }, checkout: { failed_24h: 0, uncertain: 0, expired_leases: 0 },
  subscriptions: { linked: environment === "sandbox" ? 1 : 0, reconciliation_late: 0, expired_grace: 0, paid_period_without_ledger: 0 },
})), storage: { reserved: 9, reserved_bytes: 1112944862, reserved_over_24h: 9 } };
function emit(event: AuthChangeEvent, next: Session | null) {
  current = next; listeners.forEach((listener) => listener(event, next));
}
const text = () => host.textContent ?? "";
function button(label: string) {
  const found = [...host.querySelectorAll("button")].find((item) => item.textContent?.includes(label));
  if (!found) throw new Error(`Missing button: ${label}`);
  return found;
}
async function settle() { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); }); }
async function click(label: string) { await act(async () => { button(label).click(); }); await settle(); }
async function fill(label: string, value: string) {
  const input = [...host.querySelectorAll("label")].find((item) => item.textContent?.includes(label))?.querySelector("input,textarea");
  if (!input) throw new Error(`Missing field: ${label}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function render() {
  await act(async () => { root.render(createElement(QueryClientProvider, { client: cache }, createElement(MasterPage))); });
  await settle();
}

beforeEach(() => {
  vi.clearAllMocks(); current = session(); listeners = new Set(); verifiedFactor = true;
  billingRequests = []; dashboardResult = dashboard; financial.cancel.mockReset();
  pendingDashboard = null; pendingMfa = null; pendingEnrollment = null;
  client.auth.getSession.mockImplementation(async () => ({ data: { session: current }, error: null }));
  client.auth.getUser.mockImplementation(async () => ({ data: { user: current?.user ?? null }, error: null }));
  client.auth.onAuthStateChange.mockImplementation((listener) => {
    listeners.add(listener); return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
  });
  client.auth.mfa.listFactors.mockImplementation(async () => ({ data: {
    totp: verifiedFactor ? [{ id: "factor", status: "verified" }] : [], all: [{ id: "factor", status: verifiedFactor ? "verified" : "unverified" }],
  }, error: null }));
  client.auth.mfa.enroll.mockImplementation(async () => {
    await pendingEnrollment?.promise;
    return { data: { id: "factor", totp: { qr_code: "<svg/>", secret: "only-test-setup-key" } }, error: null };
  });
  client.auth.mfa.challengeAndVerify.mockImplementation(async () => {
    const started = current!; await pendingMfa?.promise;
    const claims = JSON.parse(atob(started.access_token.split(".")[1]));
    emit("MFA_CHALLENGE_VERIFIED", session(started.user.id, claims.session_id, "aal2"));
    return { error: null };
  });
  client.auth.mfa.getAuthenticatorAssuranceLevel.mockImplementation(async () => ({
    data: { currentLevel: current ? JSON.parse(atob(current.access_token.split(".")[1])).aal : "aal1" }, error: null,
  }));
  client.rpc.mockImplementation((name) => {
    let ownerId = "";
    const delayed = pendingDashboard; pendingDashboard = null;
    const request = { setHeader(_name: string, value: string) {
      ownerId = JSON.parse(atob(value.split(".")[1])).sub; return request;
    }, abortSignal() { return request; }, then(resolve: (value: unknown) => void, reject: (reason: unknown) => void) {
      const response = delayed?.promise ?? Promise.resolve(ownerId === "operator"
        ? { data: name === "platform_master_close_external_sandbox_test" ? true
          : name === "platform_master_billing_change_requests" ? billingRequests
          : name === "platform_master_operational_health" ? operationalHealth : dashboardResult, error: null } : { data: null, error: new Error("PLATFORM_MASTER_FORBIDDEN") });
      return response.then(resolve, reject);
    } }; return request;
  });
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await act(async () => { root.unmount(); }); cache.clear(); host.remove();
});

describe("Master dashboard UI across accounts and sessions", () => {
  it("shows one launch percentage, full SaaS protocol and next steps only after Master authentication", async () => {
    await render();
    expect(text()).toContain("Protocolo SaaS");
    expect(text()).toContain(
      new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(releaseProgress.primary.percent) + "%"
    );
    expect(text()).not.toContain("94,06%");
    expect(text()).not.toContain("56,52%");
    expect(host.querySelectorAll('[role="progressbar"][aria-label="Progresso único do lançamento beta"]')).toHaveLength(1);
    expect(host.querySelector('[aria-label="Progresso único do lançamento beta"]')?.getAttribute("aria-valuenow"))
      .toBe(String(releaseProgress.primary.percent));
    expect(text()).toContain("Próximos avanços");
    expect(text()).toContain("Etapas do lançamento");
    expect(text()).toContain("Protocolo SaaS completo");
    expect(text()).toContain("13/23");
    expect(text()).toContain("18/23");
    expect(text()).toContain("0/8");
    expect(text()).toContain("3/13");
    expect(text()).toContain("Chrome em 18/12");
    expect(text()).toContain("Duas empresas fictícias em QA");
    expect(text()).toContain("um aviso de atraso sem assinatura para revisão");
    expect(text()).toContain("Controles jurídicos e operacionais verificados");
    expect(text()).not.toContain("Webhook comercial cadastrado e desativado");
    expect(text()).toContain("Arcovya e DentalFlow ativos no Asaas");
    expect(text()).toContain("Falta comprovar a primeira entrega autenticada");
    expect(text()).toContain("Cadastro bancário aprovado");
    expect(text()).toContain("O agendamento permanece desligado");
    expect(text()).toContain("sem emissão real");
    expect(text()).toContain("O servidor recusou a entrada sem convite");
    expect(text()).toContain("homologação separada e conta Master com MFA");
    expect(text()).toContain("Beta não publicado");
    await act(async () => emit("SIGNED_OUT", null));
    await settle();
    expect(host.querySelector('[aria-label="Painel único do Protocolo SaaS DentalFlow"]')).toBeNull();
  });

  it("refreshes the company status once after an authenticated cancellation without repeating the financial action", async () => {
    billingRequests = [{ id: "78000000-0000-4000-8000-000000000012", subscription_id: "78000000-0000-4000-8000-000000000011",
      kind: "cancel", status: "awaiting_provider", provider_environment: "sandbox", current_plan_name: "Inicial", current_amount_cents: 500,
      target_plan_name: null, target_amount_cents: null, currency: "BRL", paid_period_end: "2040-01-01T00:00:00Z",
      effective_not_before: "2040-01-01T00:00:00Z", created_at: "2026-10-28T23:35:00Z", withdrawn_at: null, clinic_name: "Empresa protegida" }];
    financial.cancel.mockImplementation(async () => {
      billingRequests = []; dashboardResult = { ...dashboard, companies: dashboard.companies.map(c => ({ ...c, status: "canceled" })) };
      return "completed";
    });
    await render(); const initialCalls = client.rpc.mock.calls.filter(([name]) => name === "platform_master_dashboard").length;
    await click("Revisar cancelamento"); await fill("Justificativa", "Homologação Sandbox com período pago preservado");
    await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()); await settle();
    expect(button("Confirmar cancelamento").disabled).toBe(true);
    await fill("Código de seis dígitos", "123456"); await click("Confirmar identidade"); await click("Confirmar cancelamento");
    expect(financial.cancel).toHaveBeenCalledTimes(1);
    expect(host.querySelector("tbody tr")?.textContent).toContain("canceled");
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_dashboard")).toHaveLength(initialCalls + 1);
    expect(text()).toContain("Renovação encerrada no Asaas; período pago preservado.");
    expect(text()).toContain("Nenhuma solicitação pendente.");
  });
  it("requires individual MFA and explicit manual-test confirmation before closing a review", async () => {
    await render(); await click("Revisar teste externo");
    await fill("Justificativa da revisão", "Manual Sandbox test checked in Asaas");
    expect(button("Concluir revisão do teste").disabled).toBe(true);
    await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()); await settle();
    expect(button("Concluir revisão do teste").disabled).toBe(true);
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_close_external_sandbox_test")).toHaveLength(0);
    await fill("Código de seis dígitos", "123456"); await click("Confirmar identidade");
    expect(button("Concluir revisão do teste").disabled).toBe(false);
    await click("Concluir revisão do teste");
    const calls = client.rpc.mock.calls.filter(([name]) => name === "platform_master_close_external_sandbox_test");
    expect(calls).toHaveLength(1);
    expect(calls[0][1]).toMatchObject({ p_environment: "sandbox", p_confirm_manual_external: true,
      p_event_id: "test-event", p_reason: "Manual Sandbox test checked in Asaas" });
    expect(text()).not.toContain("Encerrar teste externo: test-event");
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_replay_asaas_event")).toHaveLength(0);
  });
  it("clears external-test attestation and draft on a new login session", async () => {
    await render(); await click("Revisar teste externo");
    await fill("Justificativa da revisão", "External test reviewed by old session");
    await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()); await settle();
    await act(async () => emit("SIGNED_IN", session("operator", "login-2"))); await settle();
    expect(text()).not.toContain("Encerrar teste externo: test-event");
    await click("Revisar teste externo");
    expect(host.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(false);
    expect(host.querySelector<HTMLInputElement>('label input:not([type="checkbox"]):not([inputmode])')?.value).toBe("");
    expect(button("Concluir revisão do teste").disabled).toBe(true);
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_close_external_sandbox_test")).toHaveLength(0);
  });
  it("shows private operational alerts, refreshes them and clears them on logout", async () => {
    await render(); expect(text()).toContain("Acompanhamento operacional");
    expect(text()).toContain("2 evento(s) aguardando revisão manual");
    expect(text()).toContain("9 reserva(s) há mais de 24 horas");
    const calls = client.rpc.mock.calls.filter(([name]) => name === "platform_master_operational_health").length;
    await click("Atualizar indicadores");
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_operational_health")).toHaveLength(calls+1);
    await act(async () => emit("SIGNED_OUT", null)); await settle();
    expect(text()).not.toContain("9 reserva(s)"); expect(text()).not.toContain("Acompanhamento operacional");
  });
  it("shows billing instructions as pending review and removes them on logout", async () => {
    billingRequests = [{ id: "78000000-0000-4000-8000-000000000012", subscription_id: "78000000-0000-4000-8000-000000000011",
      kind: "change_plan", status: "awaiting_provider", provider_environment: "sandbox", current_plan_name: "Avançado", current_amount_cents: 74900,
      target_plan_name: "Crescimento", target_amount_cents: 44900, currency: "BRL", paid_period_end: "2040-01-01T00:00:00Z",
      effective_not_before: "2040-01-01T00:00:00Z", created_at: "2026-10-03T23:35:00Z", withdrawn_at: null, clinic_name: "Empresa da solicitação" }];
    await render(); expect(text()).toContain("Empresa da solicitação"); expect(text()).toContain("Troca para Crescimento");
    expect([...host.querySelectorAll("button")].some((b) => /Executar|Aprovar cancelamento/.test(b.textContent ?? ""))).toBe(false);
    await act(async () => emit("SIGNED_OUT", null)); await settle(); expect(text()).not.toContain("Empresa da solicitação");
  });
  it("confirms account MFA while still requiring separate confirmation for replay", async () => {
    await render(); expect(text()).toContain("Empresa protegida");
    await click("Configurar ou confirmar"); await fill("Código de seis dígitos", "123456"); await click("Confirmar identidade");
    expect(text()).toContain("Autenticador confirmado nesta sessão");
    await click("Revisar replay"); await fill("Justificativa", "Revisão autorizada somente para teste");
    expect(button("Enviar para revisão").disabled).toBe(true);
    expect(client.rpc.mock.calls.filter(([name]) => name === "platform_master_replay_asaas_event")).toHaveLength(0);
  });
  it("clears MFA confirmation, selected event and reason in a new session of the same account", async () => {
    await render(); await click("Configurar ou confirmar"); await fill("Código de seis dígitos", "123456"); await click("Confirmar identidade");
    await click("Revisar replay"); await fill("Justificativa", "Justificativa da sessão anterior");
    await fill("Código de seis dígitos", "654321");
    await act(async () => { emit("SIGNED_IN", session("operator", "login-2")); }); await settle();
    expect(text()).toContain("Empresa protegida");
    expect(text()).not.toContain("Autenticador confirmado nesta sessão"); expect(text()).not.toContain("Reprocessar test-event");
    expect(host.querySelector("textarea")).toBeNull();
    await click("Configurar ou confirmar"); expect(host.querySelector<HTMLInputElement>("input[inputmode=numeric]")?.value).toBe("");
  });
  it("removes privileged rows after switching to an unauthorized account", async () => {
    await render(); expect(text()).toContain("Empresa protegida");
    await act(async () => { emit("SIGNED_IN", session("other", "login-2")); }); await settle();
    expect(text()).toContain("Acesso Master indisponível"); expect(text()).not.toContain("Empresa protegida");
    expect(text()).not.toContain("Segurança da conta Master");
  });
  it("does not display a delayed dashboard response from the previous account", async () => {
    const oldRequest = deferred<{ data: unknown; error: unknown }>(); pendingDashboard = oldRequest;
    await render(); expect(text()).not.toContain("Empresa protegida");
    await act(async () => { emit("SIGNED_IN", session("other", "login-2")); }); await settle();
    await act(async () => { oldRequest.resolve({ data: dashboard, error: null }); }); await settle();
    expect(text()).toContain("Acesso Master indisponível"); expect(text()).not.toContain("Empresa protegida");
    expect(cache.getQueryCache().getAll().some((query) => query.state.data)).toBe(false);
  });
  it("does not reopen or confirm the dashboard after a late MFA success following logout", async () => {
    pendingMfa = deferred<void>(); await render(); await click("Configurar ou confirmar");
    await fill("Código de seis dígitos", "123456"); await click("Confirmar identidade");
    expect(client.auth.mfa.challengeAndVerify).toHaveBeenCalledOnce();
    await act(async () => { emit("SIGNED_OUT", null); }); await settle();
    await act(async () => { pendingMfa!.resolve(); }); await settle();
    expect(text()).toContain("Acesso Master indisponível");
    expect(text()).not.toContain("Empresa protegida"); expect(text()).not.toContain("Autenticador confirmado");
  });
  it("never renders an enrollment key returned after an account switch", async () => {
    verifiedFactor = false; pendingEnrollment = deferred<void>(); await render();
    await click("Configurar ou confirmar"); await click("Configurar autenticador");
    expect(client.auth.mfa.enroll).toHaveBeenCalledOnce();
    await act(async () => { emit("SIGNED_IN", session("other", "login-2")); pendingEnrollment!.resolve(); }); await settle();
    expect(host.querySelector("img")).toBeNull(); expect(host.querySelector("input[readonly]")).toBeNull();
    expect(host.innerHTML).not.toContain("only-test-setup-key");
  });
  it("keeps pending enrollment on a repeated sign-in event for the same session", async () => {
    verifiedFactor = false; await render(); await click("Configurar ou confirmar"); await click("Configurar autenticador");
    expect(host.querySelector("input[readonly]")).not.toBeNull();
    await act(async () => { emit("SIGNED_IN", session()); }); await settle();
    expect(host.querySelector("input[readonly]")).not.toBeNull(); expect(client.auth.mfa.enroll).toHaveBeenCalledOnce();
  });
});
