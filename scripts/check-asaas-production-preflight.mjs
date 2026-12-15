import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const workflow = fs.readFileSync(".github/workflows/saas-asaas-production-preflight.yml", "utf8");
assert(!/^  schedule:/m.test(workflow) && !workflow.includes("--request POST"));
assert(!workflow.includes("ASAAS_PRODUCTION_API_KEY") && !workflow.includes("api.asaas.com"));
const extract = (name) => {
  const step = workflow.split("      - name: ").find((part) => part.startsWith(name + "\n"));
  assert(step, `Missing readonly step: ${name}`);
  const block = step.slice(step.indexOf("        run: |\n") + "        run: |\n".length);
  const script = block.split("\n").filter((line) => line.startsWith("          ")).map((line) => line.slice(10)).join("\n");
  assert.equal(spawnSync("bash", ["-n"], { input: script }).status, 0, "Preflight Bash syntax is invalid.");
  return script;
};
const script = extract("Read staged Production credentials and account status");
const webhookScript = extract("Read Production webhook configuration for the active runtime");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dentalflow-production-preflight-"));
try {
  const bin = path.join(tmp, "bin"); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "curl"), `#!${process.execPath}
const fs=require('node:fs'),a=process.argv.slice(2);
if(a[a.indexOf('--request')+1]!=='GET')process.exit(42);
if(a.at(-1)!==process.env.FIXTURE_ENDPOINT)process.exit(43);
if(a[a.indexOf('--header')+1]!=='@-' || a.some(x=>x.includes(process.env.BILLING_PRODUCTION_WORKER_TOKEN)))process.exit(44);
if(fs.readFileSync(0,'utf8')!=='Authorization: Bearer '+process.env.BILLING_PRODUCTION_WORKER_TOKEN+'\\n')process.exit(45);
fs.writeFileSync(a[a.indexOf('--output')+1],process.env.FIXTURE_BODY);
process.stdout.write(process.env.FIXTURE_STATUS);
`); fs.chmodSync(path.join(bin, "curl"), 0o700);
  fs.writeFileSync(path.join(bin, "sleep"), "#!/bin/sh\nexit 0\n"); fs.chmodSync(path.join(bin, "sleep"), 0o700);
  const account = { general: "APPROVED", commercialInfo: "APPROVED", bankAccountInfo: "APPROVED", documentation: "APPROVED" };
  const healthy = { available: true, contract: "dentalflow-production-preflight-v2", environment: "production",
    checked_at: "2026-10-05T05:00:00Z", configuration_valid: true, credentials_valid: true, account,
    account_approved: true, account_setup_complete: true, runtime_environment: "sandbox", production_enabled: false,
    webhook_delivery_verified: false, financial_processing_invoked: false };
  const run = (body, status = "200", environment = "sandbox", enabled = "false") => spawnSync("bash", ["-c", script], { cwd: tmp, encoding: "utf8", timeout: 15_000,
    env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
      BILLING_PRODUCTION_WORKER_TOKEN: "fake-production-worker-fixture-not-a-real-secret-0123456789",
      BILLING_ENVIRONMENT: environment, BILLING_PRODUCTION_ENABLED: enabled,
      FIXTURE_BODY: JSON.stringify(body), FIXTURE_STATUS: status,
      FIXTURE_ENDPOINT: "https://dtfipo.lovable.app/api/billing/asaas-worker?check=production-setup" } });
  assert.equal(run(healthy).status, 0, "Readonly Production credential verification failed.");
  const activeAccount = { ...healthy, runtime_environment: "production", production_enabled: true };
  assert.equal(run(activeAccount, "200", "production", "true").status, 0, "Active Production was rejected.");
  assert.notEqual(run(activeAccount).status, 0, "Backend activation diverged from GitHub without a failure.");
  assert.notEqual(run(healthy, "200", "production", "true").status, 0, "Inactive backend was accepted for active GitHub.");
  assert.notEqual(run(activeAccount, "200", "production", "false").status, 0, "Production was accepted without explicit GitHub enablement.");
  assert.notEqual(run(healthy, "200", "invalid").status, 0);
  assert.equal(run({ ...healthy, private: "PRIVATE_ERROR_MARKER", account: { ...account, private: "APPROVED" } }).status, 0);
  assert(!fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8").includes("PRIVATE_ERROR_MARKER"));
  assert(!fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8").includes('"private"'));
  assert.equal(run({ ...healthy, account_setup_complete: false, account: { ...account, bankAccountInfo: "PENDING" } }).status, 0,
    "General approval was incorrectly rejected for pending banking information.");
  assert.notEqual(run({ ...healthy, account_approved: false, account_setup_complete: false,
    account: { ...account, general: "PENDING" } }).status, 0, "Valid key with pending general approval was accepted.");
  for (const body of [
    { ...healthy, environment: "sandbox" }, { ...healthy, credentials_valid: false },
    { ...healthy, contract: "dentalflow-production-preflight-v1" },
    { ...healthy, account_approved: true, account: { ...account, commercialInfo: "EXPIRED" } },
    { ...healthy, checked_at: "PRIVATE_ERROR_MARKER" }, { ...healthy, financial_processing_invoked: true },
    { ...healthy, account: { ...account, documentation: "private status" } },
  ]) {
    const result = run(body); assert.notEqual(result.status, 0, "Invalid or financial preflight payload was accepted.");
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
  }
  for (const status of ["401", "404", "502", "503"]) {
    const result = run({ error: "PRIVATE_ERROR_MARKER" }, status);
    assert.notEqual(result.status, 0); assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8")),
      { available: false, http_status: status, code: "UNCLASSIFIED", financial_processing_invoked: false,
        provider_http_status: null, transport_code: null });
  }
  for (const code of ["PRODUCTION_CONFIGURATION_FAILED", "PRODUCTION_CREDENTIAL_REFUSED",
    "PRODUCTION_PROVIDER_UNAVAILABLE", "PRODUCTION_STATUS_INVALID", "PRODUCTION_PREFLIGHT_TIMEOUT"]) {
    const result = run({ available: false, code, private: "PRIVATE_ERROR_MARKER" }, "502");
    assert.notEqual(result.status, 0); assert(result.stdout.includes(`code ${code}.`));
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8")),
      { available: false, http_status: "502", code, financial_processing_invoked: false,
        provider_http_status: null, transport_code: null });
  }
  for (const body of [{ code: "PRIVATE_ERROR_MARKER" }, ["PRODUCTION_CREDENTIAL_REFUSED"], null]) {
    const result = run(body, "502"); assert.notEqual(result.status, 0);
    assert(result.stdout.includes("code UNCLASSIFIED."));
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert(!fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8").includes("PRIVATE_ERROR_MARKER"));
  }
  for (const provider_http_status of [200, 400, 429, 503]) {
    const result = run({ code: "PRODUCTION_PROVIDER_UNAVAILABLE", provider_http_status,
      transport_code: "PRIVATE_ERROR_MARKER", error: "PRIVATE_ERROR_MARKER" }, "502");
    assert.notEqual(result.status, 0); assert(result.stdout.includes(`Provider HTTP ${provider_http_status}, transport NONE.`));
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8")).provider_http_status,
      provider_http_status);
  }
  for (const provider_http_status of ["PRIVATE_ERROR_MARKER", 429.5, 0, 600]) {
    const result = run({ code: "PRODUCTION_PROVIDER_UNAVAILABLE", provider_http_status,
      transport_code: "ENOTFOUND", error: "PRIVATE_ERROR_MARKER" }, "502");
    assert.notEqual(result.status, 0); assert(result.stdout.includes("Provider HTTP NONE, transport ENOTFOUND."));
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, "production-preflight.json"), "utf8")).provider_http_status, null);
  }
  const automated = ["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_OVERDUE", "PAYMENT_REFUNDED",
    "SUBSCRIPTION_CREATED", "SUBSCRIPTION_UPDATED", "SUBSCRIPTION_INACTIVATED"];
  const review = ["PAYMENT_PARTIALLY_REFUNDED", "PAYMENT_REFUND_IN_PROGRESS", "PAYMENT_CHARGEBACK_REQUESTED",
    "PAYMENT_CHARGEBACK_DISPUTE", "PAYMENT_AWAITING_CHARGEBACK_REVERSAL", "SUBSCRIPTION_DELETED"];
  const webhook = { id: "whk_fixture", enabled: false, interrupted: false, api_version: 3,
    send_type: "SEQUENTIALLY", token_matches: true, configured_events: [...automated, ...review],
    missing_automated_events: [], missing_review_events: [], unknown_events_count: 0 };
  const webhookHealthy = { available: true, contract: "dentalflow-production-webhook-preflight-v2", environment: "production",
    checked_at: healthy.checked_at, configuration_valid: true, credentials_valid: true, listing_complete: true,
    matching_webhooks: 1, webhook_configuration_valid: true, token_verification: "confirmed", webhook_prepared: true, webhooks: [webhook],
    webhook_delivery_verified: false, financial_processing_invoked: false };
  const runWebhook = (body, status = "200", active = false) => {
    fs.writeFileSync(path.join(tmp, "production-preflight.json"), JSON.stringify(active ? activeAccount : healthy));
    return spawnSync("bash", ["-c", webhookScript], { cwd: tmp, encoding: "utf8", timeout: 15_000,
    env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
      BILLING_PRODUCTION_WORKER_TOKEN: "fake-production-worker-fixture-not-a-real-secret-0123456789",
      FIXTURE_BODY: JSON.stringify(body), FIXTURE_STATUS: status,
      FIXTURE_ENDPOINT: "https://dtfipo.lovable.app/api/billing/asaas-worker?check=production-webhook" } });
  };
  const persisted = (body, active = false, runtimeValid = body.webhook_configuration_valid) => ({ ...body,
    expected_webhook_enabled: active, webhook_runtime_configuration_valid: runtimeValid });
  assert.equal(runWebhook(webhookHealthy).status, 0, "Disabled webhook configuration was not confirmed.");
  assert.equal(runWebhook({ ...webhookHealthy, private: "PRIVATE_ERROR_MARKER", webhooks: [{ ...webhook,
    authToken: "PRIVATE_ERROR_MARKER", email: "PRIVATE_ERROR_MARKER", url: "PRIVATE_ERROR_MARKER" }] }).status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(webhookHealthy));
  const activeWebhook = { ...webhookHealthy, webhook_configuration_valid: false, webhook_prepared: false,
    webhooks: [{ ...webhook, enabled: true }] };
  assert.equal(runWebhook(activeWebhook, "200", true).status, 0, "Enabled Production webhook was incorrectly rejected.");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(activeWebhook, true, true));
  assert.notEqual(runWebhook(activeWebhook).status, 0, "Webhook was enabled before runtime activation.");
  assert.notEqual(runWebhook(webhookHealthy, "200", true).status, 0, "Disabled webhook was accepted for active Production.");
  const activeHiddenToken = { ...activeWebhook, token_verification: "requires_delivery",
    webhooks: [{ ...webhook, enabled: true, token_matches: null }] };
  assert.equal(runWebhook(activeHiddenToken, "200", true).status, 0, "Normal token omission broke active configuration verification.");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(activeHiddenToken, true, true));
  for (const fields of [{ enabled: true }, { interrupted: true }, { api_version: 2 }, { send_type: "NON_SEQUENTIALLY" },
    { unknown_events_count: 1 },
    { configured_events: [...automated.slice(1), ...review], missing_automated_events: [automated[0]] }]) {
    const body = { ...webhookHealthy, webhook_configuration_valid: false, webhook_prepared: false, webhooks: [{ ...webhook, ...fields }] };
    assert.notEqual(runWebhook(body).status, 0, "Unprepared webhook was accepted.");
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(body),
      "Valid configuration finding was not preserved for review.");
  }
  const pendingToken = { ...webhookHealthy, webhook_prepared: false, token_verification: "requires_delivery",
    webhooks: [{ ...webhook, token_matches: null }] };
  const pendingResult = runWebhook(pendingToken);
  assert.equal(pendingResult.status, 0, "Normal Asaas token omission was incorrectly treated as a configuration failure.");
  assert(pendingResult.stdout.includes("This GET cannot verify delivery authentication"));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(pendingToken));
  const mismatchedToken = { ...webhookHealthy, webhook_prepared: false, token_verification: "mismatch",
    webhooks: [{ ...webhook, token_matches: false }] };
  assert.notEqual(runWebhook(mismatchedToken).status, 0, "Known token mismatch was accepted.");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8")), persisted(mismatchedToken));
  for (const body of [
    { ...webhookHealthy, listing_complete: false, webhook_configuration_valid: false, token_verification: "not_checked", webhook_prepared: false },
    { ...webhookHealthy, matching_webhooks: 0, webhooks: [], webhook_configuration_valid: false, token_verification: "not_checked", webhook_prepared: false },
    { ...webhookHealthy, matching_webhooks: 2, webhooks: [webhook, webhook], webhook_configuration_valid: false, token_verification: "not_checked", webhook_prepared: false },
  ]) assert.notEqual(runWebhook(body).status, 0, "Incomplete or ambiguous webhook configuration was accepted.");
  for (const body of [
    { ...webhookHealthy, financial_processing_invoked: true },
    { ...webhookHealthy, contract: "dentalflow-production-webhook-preflight-v1" },
    { ...webhookHealthy, token_verification: "PRIVATE_ERROR_MARKER" },
    { ...pendingToken, token_verification: "confirmed", webhook_prepared: true },
    { ...webhookHealthy, matching_webhooks: 99 },
    { ...webhookHealthy, webhooks: [{ ...webhook, enabled: true }] },
    { ...webhookHealthy, webhooks: [{ ...webhook, token_matches: "PRIVATE_ERROR_MARKER" }] },
    { ...webhookHealthy, webhooks: [{ ...webhook, configured_events: ["PRIVATE_ERROR_MARKER"] }] },
    { ...webhookHealthy, webhooks: [{ ...webhook, id: "PRIVATE_ERROR_MARKER" }] },
    { ...webhookHealthy, webhooks: [{ ...webhook, missing_review_events: [review[0]] }] },
  ]) {
    const result = runWebhook(body); assert.notEqual(result.status, 0, "Invalid or financial webhook payload was accepted.");
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert(!fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8").includes("PRIVATE_ERROR_MARKER"));
  }
  for (const body of [{ code: "PRODUCTION_WEBHOOK_STATUS_INVALID", provider_http_status: 200 },
    { code: "PRODUCTION_PROVIDER_UNAVAILABLE", transport_code: "ENOTFOUND" },
    { code: "PRIVATE_ERROR_MARKER", provider_http_status: "PRIVATE_ERROR_MARKER", transport_code: "PRIVATE_ERROR_MARKER" }, null]) {
    const result = runWebhook(body, "502"); assert.notEqual(result.status, 0);
    assert(!`${result.stdout}${result.stderr}`.includes("PRIVATE_ERROR_MARKER"));
    assert(!fs.readFileSync(path.join(tmp, "production-webhook-preflight.json"), "utf8").includes("PRIVATE_ERROR_MARKER"));
  }
  console.log("Production preflight workflow: fixed private GETs, secrets via stdin, runtime/GitHub alignment, staged/active webhook states, safe evidence and financial guards passed (fake HTTP).");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// The independent deployment uses a Linux unit. These tests use mock HTTP
// responses and a temporary loopback listener, never provider credentials.
if (process.platform === "linux") {
  const cwd = path.resolve("ops/independent/production");
  const env = { PATH: process.env.PATH, LANG: "C.UTF-8" };
  for (const [program, args] of [
    ["python3", ["-B", "-m", "unittest", "-v", "test_asaas", "test_https_prelaunch"]],
    [process.execPath, ["--test", "prelaunch.test.mjs"]],
  ]) {
    const run = spawnSync(program, args, {
      cwd, env, stdio: ["ignore", "inherit", "inherit"], timeout: 30000,
    });
    if (run.error) throw run.error;
    assert.equal(run.status, 0, "Independent prelaunch safety tests failed");
  }
}
