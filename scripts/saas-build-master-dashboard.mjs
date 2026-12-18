#!/usr/bin/env node
/**
 * A SINGLE, privacy-minimized master dashboard snapshot. Its only completion
 * percentage is independently accepted beta release stages (not technical
 * effort). Read-only --check fails CI if a stage, formal item, P0 or legal
 * approval has changed since the previous build.
 *
 * --write creates the reviewed client-safe snapshot locally. Nothing in
 * this script touches provider/Cloud/Asaas or authorizes a sale/deployment.
 */
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,resolve,join} from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=relative=>JSON.parse(readFileSync(join(root,relative),"utf8"));
const dest="src/data/saas-master-launch-panel.json";

const sectionTitles=Object.freeze({
 "1":"Eventos e recuperação de pagamentos",
 "2":"Ciclo financeiro e acesso",
 "3":"Arquivos e armazenamento",
 "4":"Segurança, identidade e clínicas",
 "5":"Planos, preços e cancelamentos",
 "6":"Operação, desempenho e LGPD",
 "7":"Produção e liberação comercial",
});
const criterionTitles=Object.freeze({
 "1.1":"Revisão dos eventos financeiros pendentes",
 "1.2":"Proteção contra pagamentos duplicados",
 "1.3":"Recuperação de webhook perdido",
 "2.1":"Renovação, atraso, cancelamento e retorno",
 "2.2":"Preservação de dados durante a cobrança",
 "2.3":"Offline e acesso em Windows e Android",
 "3.1":"Upload, download e exclusão protegidos",
 "3.2":"Concorrência, falhas e reservas de espaço",
 "3.3":"Arquivos reais em todos os aplicativos",
 "4.1":"Cadastro, senha e recuperação de conta",
 "4.2":"MFA, sessões e separação entre clínicas",
 "4.3":"Links privados e proteção de arquivos",
 "5.1":"Histórico e documentos de pagamento",
 "5.2":"Alteração de plano e cancelamento no Asaas",
 "5.3":"Troca futura de plano e limites de espaço",
 "6.1":"Processador financeiro e alertas",
 "6.2":"Backup completo, restauração e incidentes",
 "6.3":"Onboarding, velocidade e capacidade",
 "6.4":"Contratos, privacidade e aceite registrado",
 "7.1":"Conta Asaas aprovada",
 "7.2":"Webhook, segredos e rotina em produção",
 "7.3":"Primeiro pagamento real e liberação de acesso",
 "7.4":"Versão final, rollback e autorização de venda",
});
const gateTitles=Object.freeze({
  "72h-policy":"Regra de acesso offline por até 72 horas",
  "native-compilation":"Instaladores e emuladores de Windows/Android",
  "consistent-entitlement-guard":"Mesmo bloqueio de assinatura em todas as plataformas",
  "physical-device-expiry":"Expiração offline após 72 horas nos aparelhos reais",
  "physical-device-reauth":"Novo login e bloqueio/desbloqueio em aparelhos reais",
  "encrypted-operations-drill":"Ensaio de recuperação cifrada e falha simulada",
  "historical-real-db-offline-restore":"Banco histórico restaurado sem acesso externo",
  "historical-archive-physical-integrity":"Conferência criptográfica dos arquivos históricos",
  "storage-full-copy":"Cópia integral e autenticada do histórico congelado",
  "full-isolated-recovery":"Banco e arquivos completos restaurados juntos",
  "current-runtime-reconciliation":"Conferência da versão atual e plano real de incidente",
  "master-aal2-audit":"Operações administrativas protegidas por MFA",
  "workflow-tenant-presentation-boundary":"Isolamento do fluxo de trabalho por clínica",
  "unowned-patient-attribution":"Procedência dos registros históricos sem clínica",
  "cross-owner-local-cache-regressions":"Cache local não mistura contas e clínicas",
  "positive-control-readonly-qa-harness":"Consulta de teste com controle de acesso positivo",
  "two-company-rls-real-role-disposable":"Banco de teste bloqueia acessos entre clínicas",
  "revocation-and-cross-company-live-probes":"Revogar sessões e negar acessos cruzados no ambiente real",
  "positive-financial-replay":"Recuperar operação financeira autorizada sem duplicar valores",
  "renewal-real-provider":"Renovação real já observada no Sandbox",
  "cancellation-master-mfa":"Cancelamento no Asaas com MFA administrativo",
  "overdue-and-grace":"Atraso e período de tolerância comprovados",
  "refund-dispute-suspension":"Estorno/contestação e suspensão de acesso",
  "reactivation":"Reativação da assinatura após inadimplência",
  "renewal-invariants":"Histórico e período pago preservados na renovação",
  "cancellation-preservation":"Dados e período pago preservados no cancelamento",
  "arrears-refund-preservation":"Preservação dos arquivos durante atraso e estorno",
  "reactivation-preservation":"Conferir dados e período ao reativar o plano",
  "provider-future-schedule":"Troca de plano agendada no Asaas",
  "one-write-audit":"Uma operação autorizada por solicitação",
  "no-early-activation":"Troca futura não altera o plano antes do prazo",
  "future-activation-real":"Aplicação real da troca na próxima vigência",
  "downgrade-quota-enforcement":"Limite de espaço correto depois do downgrade",
  "ambiguous-failure-recovery":"Recuperar falha incerta sem repetir a cobrança",
  "bounded-local-pilot-harness":"Teste local de carga com limites seguros",
  "aggregate-db-readonly-baseline":"Leitura limitada da situação do banco atual",
  "staging-journal-and-fixtures":"Empresas e casos fictícios em banco isolado",
  "database-realtime-baseline":"Medir tempo de resposta e mensagens em staging",
  "native-onboarding-pilot":"Cadastro e arquivos em Windows/Android reais",
  "progressive-capacity-approval":"Aumentar carga com metas de desempenho e reversão",
  "legal-operational-protocol":"Planejamento de privacidade e responsabilidades",
  "internal-terms-privacy-dpa-drafts":"Minutas internas de Termos, Privacidade e DPA",
  "verified-supplier-retention-incident-register":"Inventário técnico de fornecedores e incidentes",
  "dormant-versioned-receipt-contract-verified":"Recibos de aceite por versão testados e desativados",
  "qualified-legal-business-review":"Revisão jurídica, comercial e de privacidade",
  "published-versioned-terms-acceptance":"Publicar termos aprovados e comprovar aceite",
  "shared-web-native-storage-app":"Arquivos incluídos nos aplicativos Web, Windows e Android",
  "private-file-and-quota-contract-in-ci":"Testes de arquivos privados e cotas de espaço",
  "storage-tenant-cache-and-auth-owner-scope":"Arquivos e cache limitados à clínica correta",
  "real-android-storage-journey":"Enviar, abrir e baixar anexos no Android real",
  "real-windows-storage-journey":"Enviar, abrir e baixar anexos no Windows real",
  "offline-expiry-storage-and-owner-physical":"Limpar cache após expiração e troca de conta",
  "manual-release-evidence-guard":"Bloqueio automático de liberação sem evidências",
  "master-release-readiness-disclosure":"Painel informa se vendas estão autorizadas",
  "source-locked-beta-preflight-reproducible":"Conferência de versão e integridade antes do release",
  "production-release-candidate-verified":"Versão final assinada e vinculada ao backend",
  "commercial-and-legal-approvals":"Preços e contratos aprovados para venda",
  "authorized-pilot-and-sales-release":"Primeira turma paga autorizada e monitorada",
});
const legalTitles=Object.freeze({
 L01:"Identificação e regularidade da prestadora",
 L02:"Responsável e canal de privacidade",
 L03:"Responsabilidades e bases legais de saúde",
 L04:"Contratos dos fornecedores e transferência de dados",
 L05:"Prazos de retenção e atendimento de direitos",
 L06:"Preços, cancelamento, reembolso e carência",
 L07:"Revisão jurídica dos documentos",
 L08:"Canal de suporte e resposta a incidentes",
 L09:"Convites e bloqueio de novas vendas",
 L10:"Telemetria e cookies sem dados clínicos",
 L11:"Registro de aceite por versão verificado em QA",
 L12:"Cadastro, cópia e novo aceite testados no Chrome",
 L13:"Operação de incidentes e direitos validada",
});
const p0Titles=Object.freeze({
 "production-billing-lifecycle":"Cobranças, renovação e cancelamento reais",
 "clinical-case-and-tenant-safety":"Casos e privacidade entre clínicas",
 "recoverable-backup-and-rollback":"Cópia recuperável e reversão",
 "approved-contract-and-versioned-consent":"Termos e DPA aprovados/aceitos",
 "deployment-source-and-environment-parity":"Versão correta no servidor",
 "privacy-safe-beta-observability":"Monitoramento sem dados de pacientes",
 "support-invitations-and-emergency-stop":"Suporte, convites e parada de novas vendas",
 "owner-authorized-paid-pilot":"Sua autorização final de lançamento",
});
const upcoming=Object.freeze({
 "5":"Verificar o vínculo da empresa exclusiva, acompanhar a primeira entrega e obter autorização antes de emitir qualquer cobrança.",
 "6":"Validar fornecedores e canais de suporte, aprovar os documentos e conferir as telas na Web hospedada.",
 "7":"Comparar os arquivos publicados, reverter a aplicação em homologação e conferir a restauração do banco e dos anexos.",
 "8":"Conferir oito requisitos, autorizar e publicar o beta por convite.",
});

function requireValid(ok,label){if(!ok)throw Error("MASTER_DASHBOARD_"+label);}
function enumStatus(value,all,label){requireValid(all.includes(value),label);return value;}
/**
 * Per-round QA receipts are optional in the canonical step's checkpoint.
 * A new completed provider/hosted substep is shown only after a reviewed,
 * sanitized repository evidence URL was saved to that canonical record.
 * No manual counter is kept in the UI.
 */
function verifiedSubstep(step,id){
 const reviews=step.checkpoint?.verified_substeps ?? [];
 requireValid(Array.isArray(reviews),"SUBSTEP_RECEIPTS_INVALID");
 const ids=new Set();
 for(const record of reviews){
  requireValid(record && typeof record.id==="string" &&
    Array.isArray(record.evidence) && record.evidence.length>=1 &&
    record.evidence.every(url=>typeof url==="string" &&
      /^https:\/\/github\.com\/GustavoFboz\/dtfipo\/(actions\/runs\/\d+|pull\/\d+|issues\/\d+)(?:#issuecomment-\d+)?$/.test(url)),
    "SUBSTEP_EVIDENCE_INVALID");
  requireValid(!ids.has(record.id),"SUBSTEP_EVIDENCE_DUPLICATED");
  ids.add(record.id);
 }
 const allowed=step.id===5?["provider-1","provider-2","provider-3","provider-4","provider-5"]
  :step.id===6?["security-review"]
  :step.id===7?["hosted-1","hosted-2","hosted-3","hosted-4"]: [];
 requireValid(reviews.every(record=>allowed.includes(record.id)),"UNKNOWN_SUBSTEP_RECEIPT");
 return ids.has(id)?"done":"pending";
}
// Only fixed labels and trusted source links can reach the shared Web/native UI.
// Never copy database payloads, public issue text, invoice URLs or private receipts.
function validBrowserReview(step) {
 const b=step.checkpoint?.independent_review?.browser_review;
 return b?.date==="2026-12-18" && b.source_sha==="f1af29a359c4d2325dfe750b9dfa3dc36a78dc7c" &&
   b.run==="https://github.com/GustavoFboz/dtfipo/actions/runs/50310942884" &&
   step.evidence.includes(b.run) && step.evidence.includes("https://github.com/GustavoFboz/dtfipo/pull/321") &&
   b.evidence_file==="docs/saas/evidence/checkout-and-inbox-20261218.md" &&
   b.signup_documents===3 && b.downloads_verified===3 && b.new_review===1 &&
   b.offers===3 && b.receipt_pairs===3 && b.negative_cases===4 &&
   b.unexpected_requests===0 && b.production_enabled===false && b.provider_called===false;
}

function validQaAcceptance(r){
 const a=r?.qa_acceptance;
 return r?.receipt_guard_installed===true && a?.date==="2026-12-17" &&
   a.synthetic_companies===2 && a.versions_accepted===2 && a.receipts===2 &&
   a.denials===8 && a.duplicate_idempotent===true && a.automatic_receipts===0 &&
   a.rollback_verified===true && a.retained_fixtures===0 && a.production_read_only===true &&
   a.evidence_file==="docs/saas/evidence/acceptance-and-restrictions-20261217.md";
}
function hostedQaFacts(step){
 const q=step.checkpoint?.hosted_qa_transaction;
 if(q?.date!=="2026-12-17" || q.evidence_file!=="docs/saas/evidence/qa-cycle-20261217.md" ||
    q.fixtures_kept!==0 || q.rollback_verified!==true || q.provider_contacted!==false ||
    q.commercial_database_read_only!==true || q.hosted_browser_tested!==false) return [];
 if(step.id===4 && q.cases_created_opened_edited===2 && q.idempotent_retries===4 &&
    q.foreign_operations_denied===10)
   return ["Banco de QA em 17/12. Duas empresas criaram, abriram e editaram casos. Dez acessos cruzados foram negados. Falta repetir nas telas hospedadas."];
 if(step.id===5 && q.simulated_contracts===4 && q.events_processed===28 &&
    q.duplicate_events_denied===28 && q.invalid_requests_denied===32)
   return ["Banco de QA em 17/12. Quatro contratos simulados e 28 eventos processados. O sistema recusou 28 repetições e 32 solicitações inválidas, sem chamar o Asaas."];
 if(step.id===6 && q.documents_visible===3 && q.invitation_redeemed===1 && q.receipt_checks===6 &&
    q.allowed_with_current_receipts===2 && q.total_denied===7)
   return ["Banco de QA em 17/12. O convite válido permitiu o cadastro. A mudança dos termos exigiu novo aceite e a pausa impediu o envio ao provedor. Os documentos eram fictícios."];
 return [];
}
function reviewedFacts(step) {
 const facts=hostedQaFacts(step);
 const r=step.checkpoint?.independent_review;
 if(!r || r.evidence_file!=="docs/saas/evidence/independent-controls-20261215.md") return facts;
 if(step.id===5) {
   const bridge=r.internal_cycle_20261218;
   if(bridge?.qa_result==="QA_INBOX_CYCLE_OK" && bridge.contracts===4 && bridge.processed===28 &&
      bridge.wrong_token===28 && bridge.environment_mismatch===28 && bridge.duplicate_events_rejected===28 &&
      bridge.invalid_database_operations===32 && bridge.network_to_provider===false && bridge.remaining_rows===0 &&
      bridge.production_confirmed===false && bridge.evidence_file==="docs/saas/evidence/checkout-and-inbox-20261218.md")
     facts.push("Em 18/12, o receptor e o processador trataram 28 eventos simulados. O banco de QA recusou 28 repetições. Nenhuma cobrança emitida.");
   if(r.legacy_reconciled===true && r.legacy_retained===true)
     facts.push("Contrato anterior conciliado e preservado. O Lovable segue responsável pelo contrato legado.");
   if(r.commercial_registration_accepted===true && r.commercial_webhook_enabled===false &&
      r.authenticated_delivery_confirmed===false)
     facts.push("Webhook comercial cadastrado e desativado. A entrega autenticada ainda precisa de confirmação.");
   if(r.commercial_registration_accepted===true && r.commercial_webhook_enabled===true &&
      r.legacy_retained===true && r.both_hooks_unpenalized===true && r.authenticated_delivery_confirmed===false)
     facts.push("Arcovya e DentalFlow ativos no Asaas, sem eventos penalizados na consulta. Falta comprovar a primeira entrega autenticada ao Arcovya.");
   if(r.bank_account_review==="APPROVED" && r.invoice_links_distinct===4 &&
      r.bank_review_at==="2026-12-15T19:33:00-04:00" && r.contract_identity_rechecked_in_bank_review===false)
     facts.push("Cadastro bancário aprovado e quatro links distintos na auditoria de 15/12. A identidade do contrato foi conferida em uma consulta anterior.");
   if(r.production_worker_manual_cycle_ok===true && r.production_worker_scheduled===false)
     facts.push("O processador comercial concluiu um ciclo manual. O agendamento permanece desligado.");
   const queue=r.queue_check;
   if(queue?.date==="2026-12-17" && queue.qa_events===24 && queue.processed===14 &&
      queue.ignored===9 && queue.dead_letter===1 && queue.possible_local_matches===0 &&
      queue.production_payments===0 && queue.production_events===0 && queue.review_closed===false)
     facts.push("Em 17/12, o Sandbox tinha um aviso de atraso sem assinatura para revisão. Nenhum vínculo foi encontrado no QA. O banco comercial seguia sem eventos ou pagamentos.");
   const trial=r.qa_temporary_reservation;
   if(r.pilot_scope==="offline_only" && r.pilot_amount_cents===500 && r.pilot_max_payments===1 &&
      r.pilot_automatic===false && r.pilot_issued===false && r.pilot_company_bound===false &&
      r.real_activation_authorized===false && r.sale_authorized===false && r.commercial_checkout_paused===true &&
      trial?.attempts===12 && trial.matched===1 && trial.refused===11 && trial.retry_blocked===true &&
      trial.rolled_back===true)
     facts.push("Ensaio de um Pix manual de R$ 5,00 em QA. Uma reserva simulada passou e 11 tentativas foram recusadas. Empresa por vincular, sem emissão real.");
 }
 if(step.id===6){
   if(validBrowserReview(step))
     facts.push("Chrome em 18/12. Três documentos antes do cadastro, três cópias íntegras e novo aceite após mudança de versão. Ensaio com minutas e sem publicação.");
   if(validQaAcceptance(r))
     facts.push("Duas empresas fictícias em QA. Cada versão exigiu um novo aceite. Oito operações foram recusadas e a reversão foi confirmada.");
   if(r.invite_and_pause_verified===true)
     facts.push("O servidor recusou a entrada sem convite e a abertura de novos checkouts.");
   if(r.receipt_guard_installed===true && r.legal_documents_published===false)
     facts.push("A proteção do recibo está instalada. Nenhuma versão jurídica foi publicada.");
 }
 if(step.id===7){
   if(r.restricted_commercial_host===true && r.operator_mfa_confirmed===true && r.qa_isolated===true)
     facts.push("HTTPS comercial restrito, homologação separada e conta Master com MFA.");
   if(r.reported_web_auth_case_upload===true && r.storage_metadata_match===true && r.storage_read_success===true)
     facts.push("Login, caso e envio confirmados no teste. O objeto privado corresponde ao registro e foi lido com sucesso.");
   const c=r.catalog_review;
   if(c?.groups===16 && c.stable_in_both_environments===true &&
      c.cross_environment_rejected===true && c.isolated_copy_compared===false &&
      c.matching_public_policies===342 && c.matching_storage_policies===31 &&
      c.private_commercial_functions===4 && c.courtesy_checks_validated===3)
     facts.push("Conferimos 16 grupos de estrutura e permissões em cada banco. As 342 políticas do aplicativo e as 31 de arquivos coincidem. A cópia isolada ainda precisa ser comparada.");
   if(step.status==="done" && r.hosted_scoped_acceptance===true && r.hosted_rollback_verified===true && r.host_parity_verified===true)
     facts.push("Publicação restrita confirmada. A reversão isolada na VPS e a recuperação lógica dos dois bancos passaram, com conferência do SHA-256 dos anexos. A recuperação integral dos serviços gerenciados permanece em aberto.");
   if(r.hosted_rollback_verified===false && r.full_restore_verified===false)
     facts.push("Faltam a reversão da versão hospedada e a prova de recuperação do banco e dos anexos.");
 }
 return facts;
}

function aggregateSteps(step,legal,p0){
 if(step.status==="done")return [{id:"accepted-scope",title:"Aceite da etapa registrado (escopo delimitado)",status:"done"}];
 if(step.id===5){
  const evidence=step.checkpoint?.technical_disposable_finance_verified;
  return [
   {id:"synthetic-finance",title:"Ensaios locais de pagamentos, falhas e duplicidade",status:evidence?"done":"pending"},
   ...[
    "Segunda mensalidade no Asaas Sandbox",
    "Webhook e processamento único no Sandbox",
    "Atraso, suspensão, regularização e cancelamento no Sandbox",
    "Preço, plano e forma de pagamento na oferta comercial",
    "Cancelamento e parada de novas vendas reais",
   ].map((title,i)=>({id:"provider-"+(i+1),title,status:verifiedSubstep(step,"provider-"+(i+1))}))
  ];
 }
 if(step.id===6){
  return [
   {id:"legal-drafts",title:"Minutas internas de Termos, Privacidade e DPA",status:step.checkpoint?.legal_lgpd_internal_drafts?"done":"pending"},
   {id:"security-review",title:"Verificação da interface e dos controles na versão hospedada",status:verifiedSubstep(step,"security-review")==="done"?"done":"prepared"},
   ...legal.blocking_decisions.map(x=>({id:x.id,title:legalTitles[x.id],status:x.state==="verified"?"done":"pending"}))
  ];
 }
 if(step.id===7){
  return [
   {id:"local-rollback",title:"Ensaio de reversão A→B→A em servidor local descartável",status:step.checkpoint?.ephemeral_host_rollback?"done":"pending"},
   ...[
    "Hospedagem de testes, contas, banco e anexos separados",
    "Versão servida, login e casos funcionando no mesmo servidor",
    "Publicar e voltar à versão anterior no servidor de testes",
    "Integridade do backup, dos anexos e do código implantado",
   ].map((title,i)=>({id:"hosted-"+(i+1),title,status:verifiedSubstep(step,"hosted-"+(i+1))}))
  ];
 }
 if(step.id===8){
  return [
   ...p0.checks.map(x=>({id:x.id,title:p0Titles[x.id],status:x.status==="verified"?"done":"pending"})),
   {id:"launch",title:"Publicar somente com autorização expressa, sem afetar clientes atuais",status:"pending"},
  ];
 }
 throw Error("MASTER_DASHBOARD_UNKNOWN_STAGE");
}

export function buildMasterDashboard({plan,implementation,technical,p0,legal}){
 requireValid(plan?.schema==="dentalflow-beta-eight-executions-v1"&&
   plan.steps?.length===8&&["not_published","published"].includes(plan.release_state),
   "BETA_SOURCE_INVALID");
 requireValid(implementation?.schema==="dentalflow-saas-implementation-evidence-v1"&&
   implementation.denominator===23&&technical?.sales_release_status==="blocked",
   "PROTOCOL_SOURCE_INVALID");
 requireValid(p0?.schema==="dentalflow-paid-beta-prelaunch-evidence-v1"&&p0.checks?.length===8&&
   legal?.schema==="dentalflow-beta6-legal-approval-register-v1"&&
   legal.blocking_decisions?.length===13,"APPROVAL_SOURCE_INVALID");
 const official=new Set(implementation.official_acceptance.accepted_ids);
 const remaining=new Set(implementation.remaining_ids);
 requireValid(official.size===implementation.official_acceptance.accepted_ids.length&&
   official.size+remaining.size===23,"FORMAL_COUNT_INVALID");
 const criteria=Object.keys(criterionTitles);
 requireValid(criteria.length===23&&criteria.every(id=>official.has(id)||remaining.has(id)),
   "FORMAL_IDS_INVALID");
 requireValid(p0.checks.every(x=>!!p0Titles[x.id]&&["pending","verified"].includes(x.status))&&
   new Set(p0.checks.map(x=>x.id)).size===8,"P0_IDS_INVALID");
 requireValid(legal.blocking_decisions.every(x=>!!legalTitles[x.id]&&
   ["pending","verified"].includes(x.state))&&
   new Set(legal.blocking_decisions.map(x=>x.id)).size===13,"LEGAL_IDS_INVALID");
 for(let i=0;i<8;i++){
   const step=plan.steps[i];
   requireValid(step.id===i+1 && ["done","pending","blocked"].includes(step.status),"STAGES_INVALID");
   if(step.status==="done") requireValid(step.evidence.length>0,"UNEVIDENCED_COMPLETE");
 }
 const done=plan.steps.filter(x=>x.status==="done").length;
 const p0Verified=p0.checks.filter(x=>x.status==="verified").length;
 requireValid(p0.checks.every(x=>x.status!=="verified" || (Array.isArray(x.evidence)&&x.evidence.length>0)),"UNSUPPORTED_P0_APPROVAL");
 const admission=legal.blocking_decisions.find(x=>x.id==="L09");
 if(admission?.state==="verified"){
   requireValid(admission.owner_role==="engineering_security" &&
    admission.evidence==="docs/saas/evidence/independent-controls-20261215.md" &&
    legal.beta_invite_gate_server_enforced===true && legal.new_sales_emergency_stop_tested===true &&
    plan.steps[5].checkpoint?.independent_review?.invite_and_pause_verified===true &&
    plan.steps[5].checkpoint?.independent_review?.evidence_file===admission.evidence,
    "ADMISSION_RECEIPT_REQUIRED");
 }
 const versions=legal.blocking_decisions.find(x=>x.id==="L11");
 if(versions?.state==="verified"){
   const review=plan.steps[5].checkpoint?.independent_review;
   requireValid(versions.owner_role==="engineering_legal" && validQaAcceptance(review) &&
    versions.evidence===review.qa_acceptance.evidence_file &&
    plan.steps[5].evidence.includes("https://github.com/GustavoFboz/dtfipo/pull/315"),
    "VERSIONED_RECEIPT_PROOF_REQUIRED");
 }
 const browser=legal.blocking_decisions.find(x=>x.id==="L12");
 if(browser?.state==="verified"){
   requireValid(browser.owner_role==="qa" && versions?.state==="verified" && validBrowserReview(plan.steps[5]) &&
     browser.evidence===plan.steps[5].checkpoint.independent_review.browser_review.evidence_file,
     "BROWSER_REVIEW_PROOF_REQUIRED");
 }
 const legalVerified=legal.blocking_decisions.filter(x=>x.state==="verified").length;
 if(plan.steps[7].status==="done" || plan.release_state==="published"){
  requireValid(done===8&&p0Verified===8&&plan.beta_approval_status==="approved"&&
    plan.release_state==="published"&&typeof plan.release_url==="string"&&
    /^https:\/\//.test(plan.release_url),"UNAUTHORIZED_PUBLICATION");
 }
 if(plan.steps[7].status!=="done"){
  requireValid(plan.release_state==="not_published"&&plan.beta_approval_status!=="approved",
    "FALSE_RELEASE_STATE");
 }
 const stages=plan.steps.map(x=>({
   id:x.id,
   title:x.name,
   status:x.status,
   brief:x.status==="done"?"Etapa concluída dentro do escopo registrado.":x.definition_of_done,
   verification:reviewedFacts(x),
   substeps:aggregateSteps(x,legal,p0),
   next_action:x.status==="done"?null:upcoming[String(x.id)],
   requires_owner:x.status==="done"?false:[5,6,7,8].includes(x.id),
 }));
 const protocol_sections=Object.entries(sectionTitles).map(([group,title])=>({
  group: Number(group),title,
  items:criteria.filter(id=>id.startsWith(group+".")).map(id=>{
   const isDone=official.has(id);
   const gates=implementation.reviewed_partial_gates[id]??[];
   requireValid(isDone?gates.length===0:gates.length>0,"FORMAL_GATE_INVALID");
   requireValid(isDone || gates.every(g=>!!gateTitles[g.id]),"GATE_TRANSLATION_REQUIRED");
   return {
    id,title:criterionTitles[id],
    status:isDone?"done":gates.some(x=>x.complete)?"partial":"pending",
    completed_checks:isDone?1:gates.filter(x=>x.complete).length,
    total_checks:isDone?1:gates.length,
    substeps:isDone?[]:gates.map(g=>({
      id:g.id,
      title:gateTitles[g.id] ?? g.description,
      status:g.complete?"done":"pending"
    })),
   };
  })
 }));
 return {
   schema:"dentalflow-saas-unified-master-dashboard-v2",
   recorded_at:plan.recorded_at,
   primary:{
     percent:Number((done/8*100).toFixed(2)),
     completed:done,
     total:8,
     label:"Caminho comprovado até o beta",
     release_state:plan.release_state,
     approval_status:plan.beta_approval_status,
     sales_authorized:false,
   },
   other_controls:{
     technical_implementation:{completed:technical.completed_implementation_criteria,
       total:technical.total_items,recorded_at:technical.recorded_at,
       deferred_external_checks:technical.deferred_validation_gates},
     formal_accepted:{completed:official.size,total:23},
     p0:{completed:p0Verified,total:8},
     legal:{completed:legalVerified,total:13},
   },
   next_advances:stages.filter(x=>x.status!=="done").sort((a,b)=>Number(b.id===7)-Number(a.id===7)).slice(0,3)
     .map(x=>({stage:x.id,title:x.title,action:x.next_action})),
   stages,protocol_sections,
   disclaimers:[
     "O percentual considera apenas as etapas oficiais de lançamento já comprovadas.",
     "Aceites formais e verificações externas não são convertidos automaticamente em etapas concluídas.",
     "Preparado em PR ou testado com dados fictícios não significa publicado.",
     "Este painel é informativo. A liberação comercial depende de decisão separada."
   ],
   source_files:[
     "docs/saas/BETA-RELEASE-8-EXECUTIONS.json",
     "docs/saas/evidence/independent-controls-20261215.md",
     "docs/saas/IMPLEMENTATION-PROGRESS.json",
     "docs/saas/PAID-BETA-READINESS.json",
     "docs/saas/legal/BETA6-LEGAL-APPROVAL-REGISTER.json",
     "src/data/saas-protocol-progress.json",
   ],
 };
}

function fromRepo(){
 return buildMasterDashboard({
  plan:read("docs/saas/BETA-RELEASE-8-EXECUTIONS.json"),
  implementation:read("docs/saas/IMPLEMENTATION-PROGRESS.json"),
  technical:read("src/data/saas-protocol-progress.json"),
  p0:read("docs/saas/PAID-BETA-READINESS.json"),
  legal:read("docs/saas/legal/BETA6-LEGAL-APPROVAL-REGISTER.json"),
 });
}
const invoked=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(invoked){
 try{
  const result=JSON.stringify(fromRepo(),null,2)+"\n";
  if(process.argv.includes("--write")){
   writeFileSync(join(root,dest),result,"utf8");
   console.log("MASTER_DASHBOARD_UPDATED_FROM_OFFICIAL_SOURCES");
  }else if(process.argv.includes("--check")){
   requireValid(readFileSync(join(root,dest),"utf8")===result,"SNAPSHOT_STALE_RUN_WRITE");
   console.log("MASTER_DASHBOARD_MATCHES_OFFICIAL_SOURCES");
  }else process.stdout.write(result);
 }catch(error){
  console.error(error instanceof Error?error.message:"MASTER_DASHBOARD_FAILED");
  process.exitCode=1;
 }
}
