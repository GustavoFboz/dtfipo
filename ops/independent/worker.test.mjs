import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the staging timer refuses production and only posts to the local sandbox worker", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "df-sandbox-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const token = randomBytes(32).toString("hex");
  writeFileSync(join(dir, "worker"), token, { mode: 0o600 });
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = { CREDENTIALS_DIRECTORY: dir, ASAAS_ENVIRONMENT: "production" };
  const transport = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "http://127.0.0.1:3080/api/billing/asaas-worker");
    assert.equal(opts.method, "POST");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.headers["X-Billing-Environment"], "sandbox");
    assert.equal(opts.headers.Authorization === "Bearer " + token, true);
    return new Response(null, { status: 204 });
  });
  await assert.rejects(import("./worker.mjs?prod"), /homologação/);
  assert.equal(transport.mock.callCount(), 0);
  process.env.ASAAS_ENVIRONMENT = "sandbox";
  await import("./worker.mjs?qa");
  assert.equal(transport.mock.callCount(), 1);
  transport.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(import("./worker.mjs?offline"), /HTTP 503/);
  writeFileSync(join(dir, "worker"), "invalid");
  await assert.rejects(import("./worker.mjs?bad"), /inválido/);
  assert.equal(transport.mock.callCount(), 2);
});
