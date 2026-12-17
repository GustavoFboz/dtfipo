// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route as ResetRoute } from "./auth.reset";
import { Route as AuthRoute } from "./auth";
import { Route as ForgotRoute } from "./auth.forgot";

const mocks = vi.hoisted(() => ({
  update: vi.fn(), signin: vi.fn(), signup: vi.fn(), navigate: vi.fn(),
  reset: vi.fn(), session: vi.fn(), finalize: vi.fn(), redirect: vi.fn(() => new Error("REDIRECT")), child: false,
  assurance: vi.fn(), factors: vi.fn(), verify: vi.fn(),
  error: vi.fn(), success: vi.fn(),
  papers: { isSuccess:false,isError:false,isFetching:false,isPending:false,data:[] as Record<string,unknown>[], refetch:vi.fn() },
  plans: { data: [] as Record<string, unknown>[], isPending: false },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { updateUser: mocks.update, signInWithPassword: mocks.signin, signUp: mocks.signup, resetPasswordForEmail: mocks.reset, getSession: mocks.session, mfa: { getAuthenticatorAssuranceLevel: mocks.assurance, listFactors: mocks.factors, challengeAndVerify: mocks.verify } } },
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<object>(),
  createFileRoute: () => (options: unknown) => options,
  useNavigate: () => mocks.navigate, useSearch: () => ({}), redirect: mocks.redirect,
  useChildMatches: () => mocks.child, Outlet: () => createElement("div", null, "Recovery child"),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => createElement("a", { href: to }, children),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: ({queryKey}:{queryKey:string[]}) => queryKey[0] === "public-effective-legal-documents" ? mocks.papers : mocks.plans }));
vi.mock("@/lib/subscriptions", () => ({
  fetchBillingPlans: vi.fn(), finalizePendingOnboarding: mocks.finalize, validateCompanyInviteCode: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement; let root: Root;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.child = false;
  Object.assign(mocks.papers,{isSuccess:false,isError:false,isFetching:false,isPending:false,data:[]});
  mocks.finalize.mockResolvedValue(undefined);
  mocks.reset.mockResolvedValue({ error: null });
  mocks.session.mockResolvedValue({ data: { session: { user: { id: "fixture" } } } });
  mocks.update.mockResolvedValue({ error: null });
  mocks.assurance.mockReset().mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null });
  mocks.factors.mockReset().mockResolvedValue({ data: { totp: [{ id: "factor-fixture", status: "verified" }] }, error: null });
  mocks.verify.mockReset().mockResolvedValue({ error: null });
  mocks.signin.mockResolvedValue({ error: { message: "Login refused by fixture" } });
  mocks.plans.data = [{ code: "company_initial", name: "Inicial", monthly_price_cents: 100, max_sessions: 1, max_members: 8, storage_bytes: 25 * 2 ** 30, currency: "BRL", account_scope: "company" }];
  mocks.plans.isPending = false;
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
async function render(route: unknown) {
  const component = (route as { component: React.ComponentType & { preload?: () => Promise<unknown> } }).component;
  await component.preload?.();
  await act(async () => root.render(createElement(component)));
}
async function fill(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
async function submit() {
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}
async function signupTab() {
  const button = [...host.querySelectorAll("button")].find((el) => el.textContent === "Criar conta")!;
  await act(async () => button.click());
}

describe("password boundaries in the actual auth forms", () => {
  it.each(["abcdef", "abcdefg", "😀😀😀😀"])("rejects %s before Auth even if native form validation is bypassed", async (password) => {
    await render(ResetRoute);
    expect(host.querySelector("input")!.minLength).toBe(8);
    await fill(host.querySelector("input")!, password); await submit();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("A senha deve ter pelo menos 8 caracteres.");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it("sends an eight-character credential unchanged and confirms only an Auth success", async () => {
    await render(ResetRoute); await fill(host.querySelector("input")!, " 123456 "); await submit();
    expect(mocks.update).toHaveBeenCalledWith({ password: " 123456 " });
    expect(mocks.success).toHaveBeenCalled(); expect(mocks.navigate).toHaveBeenCalled();
  });
  it.each(["reply", "throw"])("restores the submit button after Auth failure: %s", async (failure) => {
    if (failure === "reply") mocks.update.mockResolvedValue({ error: { message: "Auth unavailable" } });
    else mocks.update.mockRejectedValue(new Error("Network failed"));
    await render(ResetRoute); await fill(host.querySelector("input")!, "abcdefgh"); await submit();
    expect(mocks.error).toHaveBeenCalled(); expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });
  it("lets an existing short credential reach Auth instead of blocking legacy login in the browser", async () => {
    await render(AuthRoute);
    const password = host.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!;
    expect(password.hasAttribute("minlength")).toBe(false);
    await fill(password, "abcdef"); await fill(host.querySelector<HTMLInputElement>('input[type="email"]')!, "fixture@example.invalid");
    await submit(); expect(mocks.signin).toHaveBeenCalledWith({ email: "fixture@example.invalid", password: "abcdef" });
  });
  it("applies the same short-password guard to signup before account creation", async () => {
    await render(AuthRoute); await signupTab();
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="name"]')!, "Fixture User");
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!, "abcdefg");
    await submit(); expect(mocks.signup).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("A senha deve ter pelo menos 8 caracteres.");
  });
});

describe("authoritative signup plan amounts", () => {
  it.each([100, 1250])("shows the current backend amount %s rather than a former hardcoded offer", async (amount) => {
    mocks.plans.data[0].monthly_price_cents = amount;
    await render(AuthRoute); await signupTab();
    const expected = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(amount / 100) + "/mês";
    expect(host.textContent).toContain(expected); expect(host.textContent).not.toContain("249/mês");
  });
  it.each(["missing", "duplicate", "zero", "scope", "currency"])("rejects %s company offers before sending a signup", async reason => {
    const rows = mocks.plans.data;
    if (reason === "missing") rows.length = 0;
    if (reason === "duplicate") rows.push({ ...rows[0] });
    if (reason === "zero") rows[0].monthly_price_cents = 0;
    if (reason === "scope") rows[0].account_scope = "staff";
    if (reason === "currency") rows[0].currency = "USD";
    await render(AuthRoute); await signupTab();
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="name"]')!, "Fixture User");
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!, "Synthetic123456");
    await submit();
    expect(mocks.error).toHaveBeenCalledWith("Aguarde um plano válido antes de criar a empresa.");
    expect(mocks.signup).not.toHaveBeenCalled();
  });
  it("does not invent a price while the plan catalogue is unavailable", async () => {
    mocks.plans.data = []; await render(AuthRoute); await signupTab();
    expect(host.textContent).toContain("Valor indisponível"); expect(host.textContent).not.toContain("249/mês");
  });
});


describe("independent platform operator", () => {
  it("uses the server decision even when an old company link requested the hub", async () => {
    mocks.finalize.mockResolvedValue({ success: true, platform_operator: true });
    const load = (AuthRoute as unknown as { beforeLoad: (args: unknown) => Promise<void> }).beforeLoad;
    await expect(load({ search: { returnTo: "/hub" }, location: { pathname: "/auth" } })).rejects.toThrow("REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith({ to: "/master" });
  });
  it.each([[true, "/master"], [false, "/"], [undefined, "/"]] as const)("routes the confirmed login for operator=%s", async (operator, to) => {
    mocks.signin.mockResolvedValue({ error: null });
    mocks.finalize.mockResolvedValue({ success: true, platform_operator: operator });
    await render(AuthRoute);
    await fill(host.querySelector<HTMLInputElement>('input[type="email"]')!, "fixture@example.invalid");
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!, "synthetic");
    await submit();
    expect(mocks.navigate).toHaveBeenCalledWith({ to, replace: true });
  });
});

describe("recovery routing", () => {
  it("renders the child outlet instead of login when a recovery route matches", async () => {
    mocks.child = true;
    await render(AuthRoute);
    expect(host.textContent).toContain("Recovery child");
    expect(host.querySelector('input[autocomplete="current-password"]')).toBeNull();
  });
  it.each(["/auth/forgot", "/auth/reset", "/auth/reset/"])("does not redirect recovery route %s even with a session", async (pathname) => {
    const beforeLoad = (AuthRoute as unknown as { beforeLoad: (args: unknown) => Promise<void> }).beforeLoad;
    await expect(beforeLoad({ search: {}, location: { pathname } })).resolves.toBeUndefined();
    expect(mocks.session).not.toHaveBeenCalled();
  });
  it("keeps the normal authenticated login redirect", async () => {
    const beforeLoad = (AuthRoute as unknown as { beforeLoad: (args: unknown) => Promise<void> }).beforeLoad;
    await expect(beforeLoad({ search: {}, location: { pathname: "/auth" } })).rejects.toThrow("REDIRECT");
  });
  it("requests recovery with the correct redirect", async () => {
    await render(ForgotRoute);
    await fill(host.querySelector("input")!, "fixture@example.invalid"); await submit();
    expect(mocks.reset).toHaveBeenCalledWith("fixture@example.invalid", { redirectTo: window.location.origin + "/auth/reset" });
    expect(mocks.success).toHaveBeenCalled();
  });
  it("recovers from a thrown network error without claiming success", async () => {
    mocks.reset.mockRejectedValue(new Error("network"));
    await render(ForgotRoute);
    await fill(host.querySelector("input")!, "fixture@example.invalid"); await submit();
    expect(mocks.error).toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });
});

describe("MFA password recovery", () => {
  async function startMfa() {
    mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null });
    await render(ResetRoute);
    await fill(host.querySelector("input")!, "new-password-123");
    await submit();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(host.querySelector("#recovery-mfa-code")).not.toBeNull();
  }
  it("requires a verified factor and AAL2 before updating the password", async () => {
    await startMfa();
    mocks.verify.mockImplementation(async () => {
      mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal2", nextLevel: "aal2" }, error: null });
      return { error: null };
    });
    await fill(host.querySelector<HTMLInputElement>("#recovery-mfa-code")!, "123456");
    await submit();
    expect(mocks.verify).toHaveBeenCalledWith({ factorId: "factor-fixture", code: "123456" });
    expect(mocks.update).toHaveBeenCalledWith({ password: "new-password-123" });
    expect(mocks.success).toHaveBeenCalled();
  });
  it("refuses an invalid authenticator code without updating the password", async () => {
    await startMfa();
    mocks.verify.mockResolvedValue({ error: { message: "invalid" } });
    await fill(host.querySelector<HTMLInputElement>("#recovery-mfa-code")!, "123456");
    await submit();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalled();
  });
  it("fails closed when verification does not elevate the session", async () => {
    await startMfa();
    await fill(host.querySelector<HTMLInputElement>("#recovery-mfa-code")!, "123456");
    await submit();
    expect(mocks.verify).toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("does not update after the recovery account changes", async () => {
    await startMfa();
    mocks.session.mockResolvedValue({ data: { session: { user: { id: "other-user" } } } });
    await fill(host.querySelector<HTMLInputElement>("#recovery-mfa-code")!, "123456");
    await submit();
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("refuses password updates when assurance cannot be checked", async () => {
    mocks.assurance.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    await render(ResetRoute);
    await fill(host.querySelector("input")!, "new-password-123");
    await submit();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

describe("documents before signup",()=>{
  const files=["saas_terms","privacy_notice","dpa"].map((document_kind,index)=>({
    document_kind,id:"74200000-0000-4000-8000-00000000004"+index,version_label:"2026-12-17-v1",
    body_markdown:"Texto fictício de homologação. ".repeat(5),body_sha256:"a".repeat(64),published_at:"2026-12-17T00:00:00Z",
  }));
  beforeEach(()=>{vi.stubEnv("VITE_SAAS_LEGAL_ACCEPTANCE_ENABLED","true");});
  afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
  it("shows all documents before personal fields, without checkboxes or implicit registration",async()=>{
    Object.assign(mocks.papers,{isSuccess:true,data:files});
    const create=vi.fn(()=>"blob:synthetic");
    const revoke=vi.fn();
    const OriginalURL=globalThis.URL;
    class DownloadURL extends OriginalURL {}
    Object.defineProperties(DownloadURL,{createObjectURL:{value:create},revokeObjectURL:{value:revoke}});
    vi.stubGlobal("URL",DownloadURL);
    try{
      await render(AuthRoute);
      expect(host.querySelector("details")).toBeNull();
      await signupTab();
      const form=host.querySelector("form")!;
      expect(form.querySelectorAll("details")).toHaveLength(3);
      expect(form.querySelectorAll("input[type=checkbox]")).toHaveLength(0);
      expect(form.innerHTML.indexOf("Documentos vigentes")).toBeLessThan(form.innerHTML.indexOf("Nome completo"));
      const links=[...form.querySelectorAll<HTMLAnchorElement>("a[download]")];
      expect(links.map(link=>link.download)).toEqual(files.map(f=>"Arcovya-"+f.document_kind+"-"+f.version_label+".txt"));
      expect(create).toHaveBeenCalledTimes(3);
      const blobs=create.mock.calls as unknown as [Blob][];
      expect(await blobs[0][0].text()).toBe(files[0].body_markdown);
      expect(mocks.signup).not.toHaveBeenCalled();
      await act(async()=>root.render(null));
      expect(revoke).toHaveBeenCalledTimes(3);
    }finally{vi.unstubAllGlobals();}
  });
  it("stops signup on changed versions, even when form submission is triggered directly",async()=>{
    Object.assign(mocks.papers,{isSuccess:true,data:files});
    mocks.papers.refetch.mockResolvedValue({isSuccess:true,data:[{...files[0],body_sha256:"b".repeat(64)},...files.slice(1)]});
    await render(AuthRoute);await signupTab();
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="name"]')!,"Fixture User");
    await fill(host.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!,"Synthetic123456");
    await submit();
    expect(mocks.signup).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("Os documentos mudaram. Confira as novas versões antes de continuar.");
  });
  it("offers a retry for unavailable documents without starting a registration",async()=>{
    mocks.papers.isError=true;
    await render(AuthRoute); await signupTab();
    const retry=host.querySelector<HTMLButtonElement>('[role="alert"] button')!;
    expect(retry.type).toBe("button");
    await act(async()=>retry.click());
    expect(mocks.papers.refetch).toHaveBeenCalledTimes(1);
    expect(mocks.signup).not.toHaveBeenCalled();
  });
});
