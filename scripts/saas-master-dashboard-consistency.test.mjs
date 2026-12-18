import "../ops/independent/review/checkout-browser.test.mjs";
import "../ops/independent/review/qa-draft-rehearsal.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildMasterDashboard} from "./saas-build-master-dashboard.mjs";

const read=path=>JSON.parse(readFileSync(path,"utf8"));
const ui=read("src/data/saas-master-launch-panel.json");
const sources={
 plan:read("docs/saas/BETA-RELEASE-8-EXECUTIONS.json"),
 implementation:read("docs/saas/IMPLEMENTATION-PROGRESS.json"),
 technical:read("src/data/saas-protocol-progress.json"),
 p0:read("docs/saas/PAID-BETA-READINESS.json"),
 legal:read("docs/saas/legal/BETA6-LEGAL-APPROVAL-REGISTER.json"),
};
const copy=()=>structuredClone(sources);

test("single Master dashboard snapshot always matches source stage/formal/P0/legal counts",()=>{
 const built=buildMasterDashboard(copy());
 assert.deepEqual(ui,built);
 assert.equal(ui.schema,"dentalflow-saas-unified-master-dashboard-v2");
 assert.equal(ui.primary.percent,ui.primary.completed/ui.primary.total*100);
 assert.equal(ui.primary.completed,sources.plan.steps.filter(x=>x.status==="done").length);
 assert.equal(ui.other_controls.formal_accepted.completed,sources.implementation.official_acceptance.accepted_ids.length);
 assert.equal(ui.other_controls.p0.completed,sources.p0.checks.filter(x=>x.status==="verified").length);
 assert.equal(ui.other_controls.legal.completed,sources.legal.blocking_decisions.filter(x=>x.state==="verified").length);
 assert.equal(ui.other_controls.technical_implementation.completed,sources.technical.completed_implementation_criteria);
 assert.deepEqual(ui.stages.map(s=>s.id),[1,2,3,4,5,6,7,8]);
 assert.equal(ui.protocol_sections.reduce((n,x)=>n+x.items.length,0),23);
 assert.equal(ui.protocol_sections.length,7);
 assert.equal(ui.stages[5].substeps.filter(x=>/^L\d\d$/.test(x.id)).length,13);
 assert.equal(ui.stages[7].substeps.length,9);
});

test("partial financial and legal preparation cannot inflate the unique launch percentage",()=>{
 const {primary,stages,other_controls}=buildMasterDashboard(copy());
 assert.equal(primary.sales_authorized,false);
 assert.equal(stages[4].status,sources.plan.steps[4].status);
 assert.equal(stages[5].status,sources.plan.steps[5].status);
 assert.equal(other_controls.formal_accepted.total,23);
 assert.equal(other_controls.p0.total,8);
 assert.equal(other_controls.legal.total,13);
 assert.ok(stages[4].substeps.some(x=>x.status==="done"));
 assert.ok(stages[5].substeps.some(x=>x.status==="prepared"));
 assert.ok(stages[4].substeps.some(x=>x.status==="pending"));
 assert.ok(stages[5].substeps.some(x=>x.status==="pending"));
});

test("a single newly accepted phase advances only this primary figure and keeps sales locked",()=>{
 const data=copy();
 const phase=data.plan.steps[5];
 assert.notEqual(phase.status,"done");
 phase.status="done";
 phase.evidence.push("https://github.com/GustavoFboz/dtfipo/actions/runs/123456");
 const simulated=buildMasterDashboard(data);
 assert.equal(simulated.primary.completed,sources.plan.steps.filter(x=>x.status==="done").length+1);
 assert.equal(simulated.primary.percent,(simulated.primary.completed/8)*100);
 assert.equal(simulated.primary.sales_authorized,false);
 assert.equal(simulated.other_controls.p0.completed,0);
});

test("individual real Sandbox/hosting substeps update each round without pretending the whole phase passed",()=>{
 const data=copy();
 data.plan.steps[4].checkpoint.verified_substeps=[
  {id:"provider-1",evidence:["https://github.com/GustavoFboz/dtfipo/actions/runs/123456"]},
 ];
 data.plan.steps[6].status="pending";
 data.plan.steps[6].checkpoint.independent_review.hosted_scoped_acceptance=false;
 data.plan.steps[6].checkpoint.verified_substeps=[
  {id:"hosted-1",evidence:["https://github.com/GustavoFboz/dtfipo/issues/241#issuecomment-123"]},
 ];
 const updated=buildMasterDashboard(data);
 assert.equal(updated.stages[4].substeps.find(x=>x.id==="provider-1").status,"done");
 assert.equal(updated.stages[6].substeps.find(x=>x.id==="hosted-1").status,"done");
 assert.equal(updated.stages[4].status,"pending");
 assert.equal(updated.stages[6].status,"pending");
 assert.equal(updated.primary.completed,4);
 assert.equal(updated.primary.percent,50);
 assert.equal(updated.stages[6].verification.some(t=>t.includes("recuperação lógica")),false);
 assert.equal(updated.primary.sales_authorized,false);
});

test("an arbitrary link or duplicate cannot turn a substep green",()=>{
 const data=copy();
 data.plan.steps[4].checkpoint.verified_substeps=[
  {id:"provider-1",evidence:["https://example.invalid/fake-proof"]},
 ];
 assert.throws(()=>buildMasterDashboard(data),/SUBSTEP_EVIDENCE_INVALID/);
 data.plan.steps[4].checkpoint.verified_substeps=[
  {id:"provider-1",evidence:["https://github.com/GustavoFboz/dtfipo/actions/runs/123"]},
  {id:"provider-1",evidence:["https://github.com/GustavoFboz/dtfipo/actions/runs/123"]},
 ];
 assert.throws(()=>buildMasterDashboard(data),/SUBSTEP_EVIDENCE_DUPLICATED/);
});

test("false completed stage or unaudited 100% are rejected",()=>{
 const missing=copy();
 missing.plan.steps[4].status="done";
 missing.plan.steps[4].evidence=[];
 assert.throws(()=>buildMasterDashboard(missing),/UNEVIDENCED_COMPLETE/);
 const unapproved=copy();
 for(const stage of unapproved.plan.steps){stage.status="done";stage.evidence.push("https://github.com/example/evidence");}
 assert.throws(()=>buildMasterDashboard(unapproved),/UNAUTHORIZED_PUBLICATION/);
});

test("no false P0 review or premature release can go through the display source",()=>{
 const fake=copy();
 fake.p0.checks[0].status="verified";
 fake.p0.checks[0].evidence=[];
 assert.throws(()=>buildMasterDashboard(fake),/UNSUPPORTED_P0_APPROVAL/);
 const released=copy();
 released.plan.release_state="published";
 released.plan.release_url="https://example.org";
 assert.throws(()=>buildMasterDashboard(released),/UNAUTHORIZED_PUBLICATION/);
});

test("the clean UI has one visually displayed percentage, stages, substeps and 23 original items",()=>{
 const source=readFileSync("src/components/master/MasterSaasProtocolProgress.tsx","utf8");
 assert.ok(source.includes("saas-master-launch-panel.json"));
 assert.ok(source.includes("release.primary.percent"));
 assert.ok(source.includes("release.next_advances"));
 assert.ok(source.includes("release.stages.map"));
 assert.ok(source.includes("stage.substeps.map"));
 assert.ok(source.includes("release.protocol_sections.map"));
 assert.ok(source.includes("criterion.substeps.map"));
 assert.ok(source.includes("release.other_controls.formal_accepted.completed"));
 assert.ok(source.includes("release.other_controls.legal.completed"));
 assert.equal((source.match(/<span className="ml-0\.5 text-2xl text-slate-400">%<\/span>/g)||[]).length,1);
 assert.equal(source.includes("progress.overall_progress_percent"),false);
 assert.ok(!source.includes("94.06"));
 assert.ok(!source.includes("56,52"));
});

test("operational proof is scoped and cannot count as approval or disclose payloads",()=>{
 const data=copy();
 data.plan.steps[6].checkpoint.independent_review.private_note="SYNTHETIC_PRIVATE_TEST";
 const dash=buildMasterDashboard(data);
 assert.equal(JSON.stringify(dash).includes("SYNTHETIC_PRIVATE_TEST"),false);
 assert.equal(dash.stages[6].verification.length,4);
 assert.equal(dash.stages[6].status,"done");
 assert.equal(dash.primary.percent,62.5);
 assert.equal(dash.stages[6].substeps[0].id,"accepted-scope");
 assert.equal(dash.other_controls.legal.completed,3);
 assert.equal(dash.primary.sales_authorized,false);
 assert.equal(dash.primary.approval_status,"pending");
 assert.equal(dash.next_advances[0].stage,5);
 for(const field of ["beta_invite_gate_server_enforced","new_sales_emergency_stop_tested"]){
   const d=copy(); d.legal[field]=false;
   assert.throws(()=>buildMasterDashboard(d),/ADMISSION_RECEIPT_REQUIRED/);
 }
 data.legal.blocking_decisions.find(x=>x.id==="L09").evidence=null;
 assert.throws(()=>buildMasterDashboard(data),/ADMISSION_RECEIPT_REQUIRED/);
});

test("a catalog baseline never certifies rollback, stored bytes or a release",()=>{
 const data=copy();
 data.plan.steps[6].status="pending";
 data.plan.steps[6].checkpoint.verified_substeps=data.plan.steps[6].checkpoint.verified_substeps.filter(x=>x.id!=="hosted-4");
 data.plan.steps[6].checkpoint.independent_review.hosted_scoped_acceptance=false;
 const findFact=dashboard=>dashboard.stages[6].verification.some(x=>x.includes("16 grupos"));
 const dashboard=buildMasterDashboard(data);
 assert.ok(findFact(dashboard));
 assert.equal(dashboard.stages[6].substeps.find(x=>x.id==="hosted-4").status,"pending");
 assert.equal(dashboard.primary.sales_authorized,false);
 for(const key of Object.keys(data.plan.steps[6].checkpoint.independent_review.catalog_review)){
    const incomplete=structuredClone(data);
    delete incomplete.plan.steps[6].checkpoint.independent_review.catalog_review[key];
    assert.equal(findFact(buildMasterDashboard(incomplete)),false);
 }
});

test("hosted evidence keeps the tested scope separate from final sales and managed recovery",()=>{
 const data=copy();
 const phase=data.plan.steps[6];
 const scope=phase.checkpoint.hosted_acceptance_scope;
 assert.equal(scope.revision,data.plan.audited_code_sha);
 assert.equal(scope.logical_database_restore,true);
 assert.equal(scope.object_hash_verification,true);
 assert.equal(scope.isolated_rollback_checks,3*scope.frontend_assets_checked);
 assert.ok(scope.frontend_assets_checked>0);
 for(const flag of ["production_sales_authorized","managed_services_restore_verified",
   "live_qa_pointer_changed","authenticated_rollback_verified"]) assert.equal(scope[flag],false);
 assert.equal(phase.checkpoint.independent_review.full_restore_verified,false);
 assert.deepEqual(phase.checkpoint.verified_substeps.map(x=>x.id),
   ["hosted-1","hosted-2","hosted-3","hosted-4"]);
 for(const item of phase.checkpoint.verified_substeps){
   assert.ok(item.evidence.length>0 && item.evidence.every(e=>phase.evidence.includes(e)));
 }
 phase.status="pending";
 const partial=buildMasterDashboard(data);
 assert.equal(partial.stages[6].verification.some(x=>x.includes("recuperação lógica")),false);
 assert.equal(partial.primary.percent,50);
 assert.equal(partial.primary.sales_authorized,false);
});

test("active hooks and a simulated reservation prove neither receipt nor a sale",()=>{
 const d=copy();
 const stage=d.plan.steps[4];
 const review=stage.checkpoint.independent_review;
 const a=buildMasterDashboard(d);
 const facts=a.stages[4].verification.join(" ");
 assert.match(facts,/Falta comprovar a primeira entrega/);
 assert.match(facts,/ciclo manual/);
 assert.match(facts,/Cadastro bancário aprovado/);
 assert.match(facts,/11 tentativas/);
 assert.doesNotMatch(facts,/cadastrado e desativado/);
 assert.equal(a.stages[4].status,"pending");
 assert.equal(a.primary.sales_authorized,false);
 assert.equal(a.primary.percent,62.5);
 for(const id of ["provider-4","provider-5"])
   assert.equal(a.stages[4].substeps.find(s=>s.id===id).status,"pending");
 for(const key of Object.keys(review.qa_temporary_reservation)){
   const incomplete=copy();
   delete incomplete.plan.steps[4].checkpoint.independent_review.qa_temporary_reservation[key];
   assert.ok(!buildMasterDashboard(incomplete).stages[4].verification.join(" ").includes("11 tentativas"));
 }
 review.bank_account_review="PENDING";
 assert.doesNotMatch(buildMasterDashboard(d).stages[4].verification.join(" "),/Cadastro bancário aprovado/);
 review.production_worker_manual_cycle_ok=false;
 review.commercial_webhook_enabled=false;
 review.pilot_issued=true;
 assert.doesNotMatch(buildMasterDashboard(d).stages[4].verification.join(" "),/11 tentativas|ciclo manual|Arcovya e DentalFlow ativos/);
});

test("QA versioned receipt requires the complete test, rollback and evidence",()=>{
 const data=copy();
 for(const field of Object.keys(data.plan.steps[5].checkpoint.independent_review.qa_acceptance)){
   const incomplete=copy();
   delete incomplete.plan.steps[5].checkpoint.independent_review.qa_acceptance[field];
   assert.throws(()=>buildMasterDashboard(incomplete),/VERSIONED_RECEIPT_PROOF_REQUIRED/);
 }
 data.legal.blocking_decisions.find(x=>x.id==="L11").evidence=null;
 assert.throws(()=>buildMasterDashboard(data),/VERSIONED_RECEIPT_PROOF_REQUIRED/);
 const release=buildMasterDashboard(copy());
 assert.match(release.stages[5].verification.join(" "),/Oito operações/);
 assert.equal(release.stages[5].status,"pending");
 assert.equal(release.primary.sales_authorized,false);
 assert.equal(release.other_controls.p0.completed,0);
});

test("transactional hosted QA receipts never authorize sales or stand in for deployed UI",()=>{
 const data=copy();
 const ui=buildMasterDashboard(data);
 for(const i of [3,4,5]){
   assert.match(ui.stages[i].verification.join(" "),/Banco de QA em 17\/12/);
   for(const field of Object.keys(data.plan.steps[i].checkpoint.hosted_qa_transaction)){
     const missing=copy();
     delete missing.plan.steps[i].checkpoint.hosted_qa_transaction[field];
     const partial=buildMasterDashboard(missing);
     assert.doesNotMatch(partial.stages[i].verification.join(" "),/Banco de QA em 17\/12/);
     assert.deepEqual(partial.primary,ui.primary);
     assert.deepEqual(partial.other_controls,ui.other_controls);
   }
 }
 assert.equal(ui.primary.sales_authorized,false);
 assert.equal(ui.stages[4].status,"pending");
 assert.equal(ui.stages[5].status,"pending");
});

test("hosted QA receipt lists exact checksums of the manual rollback scripts",async()=>{
 const {createHash}=await import("node:crypto");
 const proof=readFileSync("docs/saas/evidence/qa-cycle-20261217.md","utf8");
 for(const file of ["qa-financial-cycle.sql","qa-clinical-boundary.sql","qa-invited-checkout.sql"]){
   const sql=readFileSync("ops/independent/review/"+file,"utf8").replace(/\r\n/g,"\n");
   const digest=createHash("sha256").update(sql).digest("hex");
   assert.ok(proof.includes("| "+file+" | `"+digest+"` |"));
   assert.match(sql,/df_qa_onboarding_backup/);
   assert.match(sql,/exception when sqlstate 'ZQ0/);
   assert.match(sql,/rollback;\s*$/);
   assert.doesNotMatch(sql,/\b(commit|truncate|drop)\b|net\.http/i);
 }
});

test("the Chrome result is independent of live billing and rejects incomplete evidence",()=>{
 const dashboard=buildMasterDashboard(copy());
 assert.equal(dashboard.stages[5].substeps.find(s=>s.id==="L12").status,"done");
 assert.equal(dashboard.stages[5].status,"pending");
 assert.equal(dashboard.primary.sales_authorized,false);
 const data=copy();
 for(const key of Object.keys(data.plan.steps[5].checkpoint.independent_review.browser_review)){
   const broken=copy();
   delete broken.plan.steps[5].checkpoint.independent_review.browser_review[key];
   assert.throws(()=>buildMasterDashboard(broken),/BROWSER_REVIEW_PROOF_REQUIRED/);
 }
 data.legal.blocking_decisions.find(c=>c.id==="L12").evidence=null;
 assert.throws(()=>buildMasterDashboard(data),/BROWSER_REVIEW_PROOF_REQUIRED/);
 const example=copy();
 example.plan.steps[4].checkpoint.independent_review.internal_cycle_20261218.production_confirmed=true;
 assert.doesNotMatch(buildMasterDashboard(example).stages[4].verification.join(" "),/28 eventos simulados/);
});
