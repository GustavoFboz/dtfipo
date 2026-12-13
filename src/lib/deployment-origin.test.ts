import { afterEach, describe, expect, it, vi } from "vitest";
import { installedApi, validateDeploymentOrigin } from "./deployment-origin";

afterEach(() => vi.unstubAllEnvs());
describe("independent hosting", () => {
  it.each(["http://qa.example.org", "https://x.lovable.app", "https://qa.example.org/",
    "https://token@qa.example.org", "https://qa.example.org/path", "https://db.supabase.co",
    "https://qa.example.org?url=x", "https://localhost", ""])("rejects %s", value => {
      expect(() => validateDeploymentOrigin(value)).toThrow();
  });
  it.each(["checkout", "document", "plan-change", "cancel", "renewal"])("routes %s to QA", action => {
    vi.stubEnv("VITE_DF_INDEPENDENT", "true");
    vi.stubEnv("VITE_DF_PUBLIC_ORIGIN", "https://qa.example.org");
    expect(installedApi(`/api/billing/asaas-${action}`)).toBe(`https://qa.example.org/api/billing/asaas-${action}`);
  });
  it("never falls back to the former server", () => {
    vi.stubEnv("VITE_DF_INDEPENDENT", "true");
    vi.stubEnv("VITE_DF_PUBLIC_ORIGIN", "");
    vi.stubEnv("DF_PUBLIC_ORIGIN", "");
    expect(() => installedApi("/api/billing/asaas-checkout")).toThrow();
  });
});
