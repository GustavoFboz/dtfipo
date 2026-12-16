import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reviewPixPilot, reviewPixReceipt } from "./pix-pilot.mjs";

function sample() {
  const ids = {
    clinic:"11111111-1111-4111-8111-111111111111", owner:"22222222-2222-4222-8222-222222222222",
    subscription:"33333333-3333-4333-8333-333333333333", customer:"cus_fixture",
  };
  const policy = { ...ids, purpose:"review-single-pix", currency:"BRL", cents:500, consumedAt:null,
    validFrom:100, expiresAt:200, dueDate:"2030-05-17" };
  const clock = { now:150, businessDate:"2030-05-16" };
  const inventory = {
    environment:"production", origin:"https://arcovya.com.br", salesPaused:true, inviteOnly:true,
    workerScheduled:false, legacyPreserved:true, excluded:["cus_previous","44444444-4444-4444-8444-444444444444"],
    candidate:{ ...ids, pilotOnly:true, master:false, courtesy:false, existingCharges:0,
      existingCheckouts:0, externalSubscription:null, otherCustomerLinks:0, pendingOperations:0,
      ambiguousWrite:false, companyReference:"dentalflow:company:" + ids.clinic },
  };
  const proposed = { customer:ids.customer, externalReference:"dentalflow:subscription:" + ids.subscription,
    billingType:"PIX", value:5, cycle:"MONTHLY", nextDueDate:policy.dueDate, maxPayments:1,
    pixAutomaticAuthorizationMode:"DISABLED" };
  const binding = { ...ids, environment:"production",
    invoice:"pay_fixture", contract:"sub_fixture", dueDate:policy.dueDate };
  const payment = { id:binding.invoice, customer:ids.customer, subscription:binding.contract,
    externalReference:proposed.externalReference, invoiceUrl:"https://www.asaas.com/i/fixture",
    value:5, dueDate:policy.dueDate, status:"RECEIVED", deleted:false, billingType:"PIX" };
  const readback = { environment:"production", complete:true, hasMore:false, totalCount:1,
    customer:{id:ids.customer, externalReference:inventory.candidate.companyReference, deleted:false},
    subscription:{ ...proposed,id:binding.contract,deleted:false },
    payments:[payment], payment:{...payment} };
  const event = { environment:"production", authenticated:true, persisted:true, provider:"asaas",
    source:"webhook", provider_event_id:"evt_fixture",deliveryId:"evt_fixture", status:"processed",
    event_type:"PAYMENT_RECEIVED", distinctLedgerEntries:1, ledgerPaymentId:binding.invoice,
    payload:{paymentId:binding.invoice,subscriptionId:binding.contract,
      customerId:ids.customer,externalReference:proposed.externalReference} };
  const reservation = structuredClone({policy,inventory,clock,proposed,issueApproved:true,
    committed:true,consumedAt:clock.now});
  return { policy,inventory,clock,proposed,binding,readback,event,reservation };
}
const preview = x=>reviewPixPilot(x.policy,x.inventory,x.clock,x.proposed);
const receipt = x=>reviewPixReceipt(x.binding,x.readback,x.event,x.reservation);
const locked = { issue:false,grantAccess:false,openSales:false };
function denyEach(operation, select, mutations) {
  for (const [key,values] of Object.entries(mutations)) {
    for (const value of [undefined,...values]) {
      const x=sample();
      select(x)[key]=value;
      assert.throws(()=>operation(x),/^[A-Z_]+$|^Error: [A-Z_]+$/,key);
    }
  }
}
test("single manual Pix draft and matching receipt never issue, unlock or grant access",()=>{
  const x=sample();
  assert.deepEqual(preview(x),{ ...locked,scopeMatches:true,cents:500,maxPayments:1,automatic:false });
  assert.deepEqual(receipt(x),{ ...locked,receiptMatches:true });
  assert.deepEqual(x,sample());
  assert.doesNotMatch(JSON.stringify([preview(x),receipt(x)]),/fixture|cus_|sub_|pay_/);
});
test("wrong policy, time, identity, protected account or open sales fail closed",()=>{
  denyEach(preview,x=>x.policy,{
    purpose:["issue"],currency:["USD"],cents:[0,499,501,"500"],consumedAt:[150],
    clinic:["other"],owner:["other"],subscription:["other"],customer:["cus_other"],
    dueDate:["2030-02-30","2030-05-15"],validFrom:[151],expiresAt:[150],
  });
  denyEach(preview,x=>x.inventory,{
    environment:["sandbox"],origin:["https://qa.arcovya.com.br"],salesPaused:[false],inviteOnly:[false],
    workerScheduled:[true],legacyPreserved:[false],excluded:[[],["cus_fixture"],[sample().policy.owner]],
  });
  denyEach(preview,x=>x.inventory.candidate,{
    master:[true],courtesy:[true],pilotOnly:[false],externalSubscription:["sub_previous"],
    existingCharges:[1],existingCheckouts:[1],pendingOperations:[1],ambiguousWrite:[true],
    otherCustomerLinks:[1],owner:[sample().policy.clinic],subscription:[sample().policy.owner],
    clinic:[sample().policy.owner],customer:["cus_previous"],companyReference:["dentalflow:company:other"],
  });
});
test("reject cents drift, automatic enrollment, second installment and any extra parameter",()=>{
  denyEach(preview,x=>x.proposed,{
    value:[0,4.99,5.01,"5",NaN],billingType:["CREDIT_CARD","UNDEFINED"],maxPayments:[0,2,"1"],
    pixAutomaticAuthorizationMode:["ENABLED",null],nextDueDate:["2030-05-18"],cycle:["YEARLY"],
    customer:["cus_previous"],externalReference:["other"],
  });
  for (const field of ["creditCard","callback","split","fine","interest","discount","endDate"]) {
    const x=sample();
    x.proposed[field]={};
    assert.throws(()=>preview(x),/DRAFT/);
  }
});
test("a second charge, incomplete provider inventory or foreign subscription blocks confirmation",()=>{
  denyEach(receipt,x=>x.readback,{environment:["sandbox"],complete:[false],totalCount:[0,2,"1"],hasMore:[true],
    payments:[[],Array(2).fill(sample().readback.payment)]});
  denyEach(receipt,x=>x.readback.subscription,{id:["sub_previous"],customer:["cus_previous"],
    billingType:["UNDEFINED"],externalReference:["other"],maxPayments:[2,null,"1"],cycle:["YEARLY"],
    pixAutomaticAuthorizationMode:["ENABLED",null],value:[5.01],deleted:[true]});
  denyEach(receipt,x=>x.readback.customer,{id:["cus_other"],externalReference:["other"],deleted:[true]});
  for(const side of [x=>x.readback.payments[0],x=>x.readback.payment]) {
    denyEach(receipt,side,{id:["pay_other"],customer:["cus_previous"],subscription:["sub_previous"],
      value:[4.99,5.01],dueDate:["2030-05-18"],status:["PENDING","REFUNDED"],deleted:[true],
      externalReference:["other"],invoiceUrl:["https://sandbox.asaas.com/i/fixture",
        "https://www.asaas.com/i/other","https://www.asaas.com/i/fixture?extra=1"],
      billingType:["CREDIT_CARD"]});
  }
});
test("only a persisted webhook projection bound to its delivery and ledger matches",()=>{
  denyEach(receipt,x=>x.event,{environment:["sandbox"],authenticated:[false],persisted:[false],
    status:["ignored","received","failed"],provider:["other"],source:["recovery"],
    provider_event_id:["evt_other"],deliveryId:["evt_other"],ledgerPaymentId:["pay_other"],
    distinctLedgerEntries:[0,2],event_type:["PAYMENT_CONFIRMED","PAYMENT_CREATED"]});
  denyEach(receipt,x=>x.event.payload,{paymentId:["pay_other"],customerId:["cus_other"],
    subscriptionId:["sub_other"],externalReference:["other"]});
  const x=sample();
  x.event.deliveryId=x.event.provider_event_id="evt_reconcile_fixture";
  assert.throws(()=>receipt(x),/RECEIPT/);
});
test("settlement remains bound to the independently reserved identities and original window",()=>{
  denyEach(receipt,x=>x.reservation,{issueApproved:[false],committed:[false],consumedAt:[0,151]});
  denyEach(receipt,x=>x.binding,{owner:[sample().policy.clinic],clinic:[sample().policy.owner],
    customer:["cus_previous"],subscription:[sample().policy.owner],dueDate:["2030-05-18"]});
  denyEach(receipt,x=>x.reservation.inventory.candidate,{master:[true],courtesy:[true],pilotOnly:[false]});
  denyEach(receipt,x=>x.reservation.inventory,{excluded:[["sub_fixture"],["pay_fixture"]]});
  denyEach(receipt,x=>x.reservation.policy,{expiresAt:[150],cents:[501]});
  const x=sample();
  delete x.reservation;
  assert.throws(()=>receipt(x),/RESERVATION/);
});
test("the dry comparison has no transports and the database exercise writes only to temporary tables",()=>{
  const source=readFileSync(new URL("./pix-pilot.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(source,/\b(fetch|process|require|axios|supabase|XMLHttpRequest)\b|node:(fs|net|http)/);
  const sql=readFileSync(new URL("../review/pix-pilot-rehearsal.sql",import.meta.url),"utf8");
  assert.match(sql,/\nbegin;[\s\S]*consumed_at is null[\s\S]*rollback;\s*$/i);
  assert.doesNotMatch(sql,/\b(public\.|alter\b|delete\b|truncate\b|drop\s+table|dblink\b|grant\b)/i);
  for(const [,relation] of sql.matchAll(/^\s*(?:insert into|update)\s+(\S+)/gmi))
    assert.match(relation,/^pg_temp\.arcovya_pix_(?:reservation|results)$/);
});
