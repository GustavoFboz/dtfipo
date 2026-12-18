import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync} from "node:fs";

test("Chrome · onboarding, copies, renewed review, price and tenant isolation", {
  skip: !process.env.GITHUB_ACTIONS && !process.env.ARCOVYA_BROWSER_TEST,
  timeout: 65000,
}, () => {
  const runner="ops/independent/review/checkout-chrome.ts";
  assert.ok(existsSync(runner));
  const result=execFileSync("bun",[runner],{encoding:"utf8",timeout:55000});
  assert.deepEqual(JSON.parse(result.trim()),{
    signup:3, downloads:3, renewed:1, offers:3, receiptPairs:3, stopped:4, unexpectedRequests:0,
  });
});

test("offline receiver and worker produce a scoped QA fixture without provider access",{
  skip: !process.env.GITHUB_ACTIONS && !process.env.ARCOVYA_BROWSER_TEST,
},()=>{
  const summary=execFileSync("bun",["ops/independent/review/qa-inbox-cycle.mjs"],{encoding:"utf8",timeout:15000});
  assert.deepEqual(JSON.parse(summary),{authRejected:28,repeats:28,processed:28});
});
