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

describe("the restricted commercial build binds its billing APIs to one origin",()=>{
  const site="https://arcovya.com.br";
  function config(){
    vi.stubEnv("VITE_DF_INDEPENDENT","true");
    vi.stubEnv("VITE_DF_TARGET","commercial");
    vi.stubEnv("VITE_DF_PUBLIC_ORIGIN",site);
    vi.stubEnv("DF_PUBLIC_ORIGIN",site);
    vi.stubEnv("VITE_SUPABASE_URL","https://xasbsslwzwdqfswgdxoh.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY","sb_publishable_"+ "x".repeat(36));
  }
  afterEach(()=>{vi.resetModules();vi.unstubAllGlobals();});
  it.each(["checkout","document","plan-change","cancel","renewal"])("binds %s",action=>{
    config();
    expect(installedApi(`/api/billing/asaas-${action}`)).toBe(site+"/api/billing/asaas-"+action);
  });
  it.each([["VITE_DF_PUBLIC_ORIGIN",""],["VITE_DF_PUBLIC_ORIGIN","https://qa.arcovya.com.br"],
    ["VITE_DF_INDEPENDENT","false"],["DF_PUBLIC_ORIGIN","https://qa.arcovya.com.br"]])
    ("stops inconsistent commercial configuration for %s",(field,value)=>{
      config();vi.stubEnv(field,value);
      expect(()=>installedApi("/api/billing/asaas-checkout")).toThrow();
    });
  it.each([["VITE_DF_TARGET",""],["VITE_DF_PUBLIC_ORIGIN","https://qa.arcovya.com.br"],
    ["VITE_DF_INDEPENDENT","false"],["VITE_SUPABASE_URL","https://mylgxndzyojzvbitotal.supabase.co"],
    ["VITE_SUPABASE_PUBLISHABLE_KEY","invalid"]])
    ("prevents cross-project initialization for %s",async (field,value)=>{
      config();vi.stubEnv(field,value);
      const {supabase}=await import("../integrations/supabase/client");
      expect(()=>supabase.auth).toThrow(/inválida/);
    });
  it("initializes a commercial client without contacting the provider",async()=>{
    config();
    const fetch=vi.fn(()=>{throw new Error("NO_NETWORK");});
    vi.stubGlobal("fetch",fetch);
    const {supabase}=await import("../integrations/supabase/client");
    expect(supabase.auth).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
