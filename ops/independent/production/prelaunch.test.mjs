import test from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { createPrelaunch } from "./prelaunch.mjs";

test("rejects inherited application configuration, including sandbox", () => {
  for (const name of ["ASAAS_ENVIRONMENT","ASAAS_PRODUCTION_API_KEY","BILLING_WORKER_TOKEN",
    "SUPABASE_SERVICE_ROLE_KEY","RESEND_API_KEY","DATABASE_URL","VITE_SUPABASE_URL","LOVABLE_API_KEY"]) {
    assert.throws(() => createPrelaunch({ [name]: "synthetic" }), /Unexpected application/);
  }
});

test("real loopback listener exposes only a nonfinancial readiness marker", async t => {
  const s = createPrelaunch({});
  s.listen(0, "127.0.0.1");
  await once(s,"listening");
  t.after(() => s.close());
  const probe = (method, path, host = "arcovya.com.br") => new Promise((resolve,reject) => {
    const r = request({host:"127.0.0.1",port:s.address().port,path,method,
      headers:{Host:host,"asaas-access-token":"synthetic-should-never-echo"}}, res => {
        let body = "";
        res.on("data", chunk => body += chunk);
        res.on("end", () => resolve([res.statusCode, body, res.headers["cache-control"]]));
      });
    r.on("error",reject);
    r.end(method === "POST" ? "synthetic" : "");
  });
  assert.deepEqual(await probe("GET","/_health"),[200,"arcovya-prelaunch-v1\n","no-store"]);
  assert.equal((await probe("HEAD","/_health"))[0],200);
  assert.equal((await probe("GET","/_health","qa.arcovya.com.br"))[0],421);
  assert.equal((await probe("GET","/"))[0],503);
  assert.deepEqual(await probe("POST","/api/billing/asaas-webhook"),[503,"","no-store"]);
  assert.equal((await probe("GET","/api/billing/asaas-webhook"))[0],405);
  for (const path of ["/auth","/restore.sql","/api/billing/asaas-worker","/api/billing/asaas-replay",
    "/api/billing/asaas-webhook?event=test","/api/billing/checkout","/_health?x=1"]) {
    for (const method of ["GET","POST"]) assert.equal((await probe(method,path))[0],404);
  }
});
test("QA origin, worker and credentials cannot be inherited by the vhost or unit", () => {
  for (const f of ["arcovya-http.conf","arcovya-https.conf","arcovya-prelaunch.service"]) {
    const cfg=readFileSync(new URL(f,import.meta.url),"utf8");
    assert.doesNotMatch(cfg,/3080|qa\.arcovya|EnvironmentFile|dentalflow|default_server|lovable|\$http_host/i);
  }
});
