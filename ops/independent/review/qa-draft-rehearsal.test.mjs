import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {buildTransaction} from "./qa-draft-rehearsal.mjs";

const read = p => readFileSync(new URL(p,import.meta.url),"utf8");
const root="../../../docs/saas/";
const sha = x => createHash("sha256").update(x,"utf8").digest("hex");

test("pinned documents enter a QA transaction only, with a separate replacement and no automatic receipt",()=>{
  const sql=buildTransaction();
  assert.equal(sha(sql),"7ff33b013d1bbc4af2dfc85c9120ce2bd88401a6070e2528496d76146f13612a");
  const bodies=sql.split("$arcovya_draft$").filter((_,i)=>i%2);
  assert.equal(bodies.length,4);
  assert.notEqual(bodies[0],bodies[3]);
  assert.match(bodies[1],/Acordo de tratamento/);
  assert.match(bodies[2],/Aviso de privacidade/);
  for(const k of ["QA_FRESH_POLICY_REQUIRED","QA_AUTOMATIC_RECEIPT","QA_ROLLBACK_FAILED","QA_DOCUMENT_BYTES","BETA_LEGAL_ACCEPTANCE_REQUIRED","BETA_NEW_CHECKOUTS_PAUSED"]) assert.ok(sql.includes(k));
  assert.doesNotMatch(sql,/\bcommit\b|https?:\/\/|@(?:gmail|outlook)\./i);
  assert.match(sql,/rollback;\s*$/);
});

test("anonymous offers are monthly company prices, independent of the sandbox fixture",()=>{
  const terms=read(root+"legal/arcovya-20261217/saas_terms.md");
  for(const [name,price,areas,members] of [["Inicial",279,1,8],["Crescimento",449,2,20],["Avançado",749,3,50]]){
    assert.ok(terms.includes("Empresa "+name+" · R$ "+price+",00 por mês · "+areas+" "+(areas===1?"sessão":"sessões")+" · até "+members+" membros"));
  }
  assert.doesNotMatch(terms,/R\$\s*5\b/);
  const sql=read("catalog-before-login.sql");
  assert.match(sql,/set local role anon;/i);
  assert.match(sql,/is_active=true and account_scope='company'/i);
});

test("audit reads distinguish environments, provider, tenant, renewal, inbox and recovery",()=>{
  for(const f of ["asaas-cycle-audit.sql","catalog-before-login.sql"]){
    const sql=read(f);
    assert.match(sql,/begin read only;/i);
    assert.match(sql,/rollback;\s*$/i);
    assert.doesNotMatch(sql,/\b(update|insert|delete|truncate|grant|create|commit)\b/i);
  }
  const sql=read("asaas-cycle-audit.sql");
  for(const k of ["e.provider_environment=p.env","s.clinic_id=p.clinic_id","ci.subscription_id=p.sid","p.provider='asaas'","ledger_rows=1","period_start=previous_end","'reconciliation'","'dead_letter'","e.processed_at is not null"]) assert.ok(sql.includes(k));
});

test("operational evidence cannot approve terms, billing or sales",()=>{
  const steps=JSON.parse(read(root+"BETA-RELEASE-8-EXECUTIONS.json"));
  const legal=JSON.parse(read(root+"legal/BETA6-LEGAL-APPROVAL-REGISTER.json"));
  assert.equal(steps.release_state,"not_published");
  assert.equal(legal.publication_authorized,false);
  assert.equal(legal.customer_acceptances_issued,false);
  assert.equal(legal.external_billing_authorized,false);
  assert.deepEqual(steps.steps.filter(x=>x.status==="done").map(x=>x.id),[1,2,3,4,7]);
});

import {assessEmptyCycle} from "./worker-proof.mjs";
test("a skipped unit or stale healthy record cannot pass as a new worker cycle",()=>{
  const t=n=>"2026-12-17 03:00:0"+n+".123456+00";
  const before={rows:1,events:0,payments:0,restricted:true,ok:true,last_healthy_at:t(1),observed_at:t(2)};
  const after={...before,started_at:t(3),finished_at:t(4),last_healthy_at:t(4),observed_at:t(5)};
  assert.equal(assessEmptyCycle(before,after).verified,true);
  for(const delta of [{started_at:t(0)},{last_healthy_at:t(1)},{ok:false},{ok:null},{rows:0},{rows:2},
    {payments:1},{events:1},{restricted:false},{observed_at:t(3)},{finished_at:null},{started_at:""},
    {observed_at:"2026-12-17 03:16:00+00"},{started_at:"2026-02-30 00:00:00+00"}]){
    assert.equal(assessEmptyCycle(before,{...after,...delta}).verified,false);
  }
  assert.equal(assessEmptyCycle(before,before).verified,false);
  assert.equal(assessEmptyCycle(null,after).verified,false);
});
