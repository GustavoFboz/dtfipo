// Offline bridge from the application receiver/processor to the guarded QA transaction.
// Run with Bun. No environment keys, HTTP calls, production event or global queue lease.
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {receiveAsaasWebhook,processAsaasInbox} from "../../../src/lib/billing/asaas-webhook.server.ts";
const steps=[
  ["PAYMENT_RECEIVED","RECEIVED"],["PAYMENT_CONFIRMED","CONFIRMED"],
  ["PAYMENT_OVERDUE","OVERDUE"],["PAYMENT_RECEIVED","RECEIVED"],
  ["PAYMENT_CONFIRMED","CONFIRMED"],["SUBSCRIPTION_INACTIVATED","INACTIVE"],
  ["PAYMENT_REFUNDED","REFUNDED"],
];
const environment="sandbox";
const at=(day,delta)=>new Date(Date.parse(day+"T00:00:00Z")+delta*86400000).toISOString().slice(0,10);
const stop=async()=>{throw new Error("UNEXPECTED_OPERATION");};

export async function buildInboxCycle(){
  const webhookToken=randomUUID(),workerToken=randomUUID();
  const day=new Date().toISOString().slice(0,10);
  const tag=randomUUID().replaceAll("-","");
  const rows=[],ids=new Set();
  let authRejected=0,repeats=0;
  for(const amount of [500,27900,44900,74900]){
    const sid=randomUUID(),customer="cus_"+tag+amount,contract="sub_"+tag+amount;
    const externalReference="dentalflow:subscription:"+sid;
    for(const [index,[event,status]] of steps.entries()){
      const step=index+1,subscriptionEvent=step===6;
      const id="evt_"+tag+"_"+amount+"_"+step;
      const snapshot={customer,externalReference,value:amount/100,status};
      const payment={...snapshot,id:(step<=2?"pay_1_":"pay_")+tag+(step<=2?"a":"b")+amount,subscription:contract,dueDate:at(day,step<=2?0:-1)};
      const subscription={...snapshot,id:contract,cycle:"MONTHLY"};
      // Only provider lookups may supply amount and status to the ledger.
      const input={id,event,...(subscriptionEvent?{subscription}:{payment:{...payment,value:0.01,status:"PENDING",description:"never-store"}})};
      const webhook=secret=>new Request("https://example.invalid/api/billing/asaas-webhook",{
        method:"POST",headers:{"content-type":"application/json","asaas-access-token":secret},body:JSON.stringify(input)});
      let message;
      const deps={environment,webhookToken,receive:async v=>{
        assert.equal(v.environment,environment);
        assert.equal(v.eventId,id);assert.equal(v.eventType,event);
        if(ids.has(id)){assert.deepEqual(message,v);repeats++;return;}
        ids.add(id);message=v;
      }};
      assert.equal((await receiveAsaasWebhook(webhook(randomUUID()),deps)).status,401);
      assert.equal(message,undefined);authRejected++;
      for(let n=0;n<2;n++)assert.equal((await receiveAsaasWebhook(webhook(webhookToken),deps)).status,200);
      assert.deepEqual(message.payload,subscriptionEvent?{subscriptionId:contract}:
        {paymentId:payment.id,subscriptionId:contract,customerId:customer,externalReference});
      const received={id:randomUUID(),event_type:event,payload:message.payload,lease_token:randomUUID(),attempt_count:1};
      let claimed=0,health=[];
      async function apply(record,fetched,cents){
        assert.equal(record,received);assert.equal(cents,amount);
        assert.equal(fetched,subscriptionEvent?subscription:payment);
        rows.push({sid,step,cents,event:message.eventType,id:message.eventId,payload:record.payload,
          customer:fetched.customer,contract:subscriptionEvent?fetched.id:fetched.subscription,
          state:fetched.status,invoice:subscriptionEvent?null:fetched.id,due:fetched.dueDate??null});
      }
      const workerDeps={environment,workerToken,
        claim:async()=>{claimed++;return [received];},
        getPayment:async key=>{assert.equal(key,payment.id);return payment;},
        getSubscription:async key=>{assert.equal(key,contract);return subscription;},
        applyPayment:subscriptionEvent?stop:apply,applySubscription:subscriptionEvent?apply:stop,
        listExpiredGrace:async()=>[],claimReconciliation:async()=>[],finish:stop,enqueueRecovery:stop,
        listPaymentsForReconciliation:stop,suspendGrace:stop,
        recordHealth:async(_,state)=>{health.push(state);return true;}};
      const command=env=>new Request("https://example.invalid/api/billing/asaas-worker",{
        method:"POST",headers:{"authorization":"Bearer "+workerToken,"x-billing-environment":env}});
      assert.equal((await processAsaasInbox(command("production"),workerDeps)).status,409);
      assert.equal(claimed,0);
      const res=await processAsaasInbox(command(environment),workerDeps);
      assert.equal(res.status,200);
      const counters=await res.json();
      assert.equal(counters.processed,1);assert.equal(counters.failed,0);assert.equal(counters.monitoringRecorded,true);
      assert.equal(claimed,1);assert.deepEqual(health,["running","ok"]);
    }
  }
  assert.deepEqual([ids.size,authRejected,repeats,rows.length],[28,28,28,28]);
  const raw=readFileSync(new URL("./qa-financial-cycle.sql",import.meta.url),"utf8");
  assert.equal(createHash("sha256").update(raw).digest("hex"),"182d94bb4e1cc9dac838b436bec65e076db69dfa17d448d24ed954810ff2dc58");
  const json=JSON.stringify(rows);
  // Inputs are generated locally only. No untrusted strings may become executable SQL.
  assert.match(json,/^[a-zA-Z0-9_.,:"{}\[\]-]+$/);
  const start=raw.indexOf("        payload := jsonb_build_object");
  const end=raw.indexOf("        if public.billing_receive_asaas_event",start);
  assert.ok(start>0&&end>start);
  const sql=(raw.slice(0,start)+`        select x into strict msg from jsonb_array_elements(fixture) x
           where (x->>'cents')::int=amount and (x->>'step')::int=step;
        if msg->>'id' is distinct from eid or msg->>'event' is distinct from etype
           or msg->>'state' is distinct from state or msg->>'customer' is distinct from customer
           or msg->>'contract' is distinct from contract or msg->>'sid' is distinct from sid::text
           or msg->'payload'->>'subscriptionId' is distinct from contract
           or (step<>6 and (msg->>'invoice' is distinct from invoice or (msg->>'due')::date is distinct from due))
           then raise exception 'QA_WORKER_DRIFT'; end if;
        payload:=msg->'payload';
        eid:=msg->>'id'; etype:=msg->>'event'; state:=msg->>'state';
        if step<>6 then invoice:=msg->>'invoice'; due:=(msg->>'due')::date; end if;
`+raw.slice(end))
    .replace("tag text := replace(gen_random_uuid()::text,'-','');",()=>"tag text := '"+tag+"';\n  fixture jsonb := '"+json+"'::jsonb;\n  msg jsonb;")
    .replace("amount := cfg.monthly_price_cents;",`amount := cfg.monthly_price_cents;
      select (x->>'sid')::uuid into strict sid from jsonb_array_elements(fixture) x
        where (x->>'cents')::int=amount and (x->>'step')::int=1;`)
    .replace("QA_BILLING_CYCLE_OK","QA_INBOX_CYCLE_OK");
  assert.ok(sql.includes("fixture jsonb")&&sql.includes("QA_ONLY")&&sql.trim().endsWith("rollback;"));
  return {sql,authRejected,repeats,processed:rows.length};
}
if(process.argv[1]?.endsWith("/qa-inbox-cycle.mjs")){
  const {sql,...counts}=await buildInboxCycle();
  process.stdout.write(process.argv[2]==="--qa-sql"?sql:JSON.stringify(counts)+"\n");
}
