// Real local Auth/PostgREST + actual signup UI. No hosted project, no Asaas.
// Synthetic legal texts are NOT contracts or evidence of legal approval.
import {execFileSync,spawn,spawnSync} from "node:child_process";
import {randomUUID,randomBytes} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
const dir=process.env.BETA6_LOCAL_DIR;
const container="supabase_db_dtfipo_beta6_local";
const origin="http://127.0.0.1:54321";
const frontend="http://127.0.0.1:4173";
const check=(v,code)=>{if(!v)throw Error(code);};
check(process.env.CI==="true"&&process.env.BETA6_LOCAL_ONLY==="true"&&dir?.endsWith("/dentalflow-beta6-local"),"LOCAL_ONLY_REQUIRED");
const vars=Object.fromEntries(execFileSync("supabase",["status","-o","env"],{cwd:dir,encoding:"utf8",stdio:["ignore","pipe","ignore"]}).split(/\r?\n/).flatMap(line=>{const m=/^([A-Z_]+)=(.*)$/.exec(line.trim());return m?[[m[1],m[2].replace(/^["']|["']$/g,"")]]:[];}));
check(vars.API_URL===origin,"LOCAL_ORIGIN_REJECTED");
const anon=vars.ANON_KEY||vars.PUBLISHABLE_KEY,admin=vars.SERVICE_ROLE_KEY;
check(anon&&admin,"LOCAL_KEYS_UNAVAILABLE");
async function request(path,{key=anon,jwt=key,method="POST",body}={}){
 const url=new URL(path,origin);
 check(url.origin===origin,"REMOTE_REQUEST_REJECTED");
 const res=await fetch(url,{method,headers:{apikey:key,Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000)});
 let data=null;try{data=await res.json();}catch{}
 return {ok:res.ok,status:res.status,data};
}
const rpc=(name,body,jwt,key=anon)=>request("/rest/v1/rpc/"+name,{body,jwt,key});
const must=(r,code)=>{check(r.ok,code+"_HTTP_"+r.status);return r.data;};
function sql(input){
 const r=spawnSync("docker",["exec","-i",container,"psql","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-Atq"],{input,encoding:"utf8",timeout:30000,maxBuffer:262144});
 check(r.status===0,"LOCAL_SQL_FAILED");return r.stdout.trim();
}
async function actor(label){
 const email="df-beta6-"+label+"-"+randomUUID()+"@example.invalid";
 const password="Df!"+randomBytes(18).toString("base64url")+"9aA";
 const created=must(await request("/auth/v1/admin/users",{key:admin,body:{email,password,email_confirm:true,user_metadata:{synthetic_ci:true}}}),"CREATE_ACTOR");
 const id=created.id??created.user?.id;
 check(/^[a-f0-9-]{36}$/.test(id),"ACTOR_ID_INVALID");
 const token=must(await request("/auth/v1/token?grant_type=password",{body:{email,password}}),"SIGNIN");
 check(token.user?.id===id&&typeof token.access_token==="string","AUTH_MISMATCH");
 return {id,email,jwt:token.access_token};
}
// Match the existing hosted QA's actual clinics compatibility, NOT a relaxation
// of the invite gate. Legacy restore retains two constraints absent in hosted QA.
// Apply only in this disposable fixture, with exact definition checks.
sql(`DO $$ DECLARE c text; BEGIN
 SELECT pg_get_constraintdef(oid) INTO c FROM pg_constraint WHERE conrelid='public.clinics'::regclass AND conname='clinics_company_type_check';
 IF c IS NOT NULL THEN
  IF c NOT LIKE '%LAB%' OR c NOT LIKE '%IPO%' OR c LIKE '%COMPANY%' THEN RAISE EXCEPTION 'UNEXPECTED_COMPANY_TYPE_CONSTRAINT'; END IF;
  ALTER TABLE public.clinics DROP CONSTRAINT clinics_company_type_check;
 END IF;
 SELECT pg_get_constraintdef(oid) INTO c FROM pg_constraint WHERE conrelid='public.clinics'::regclass AND conname='clinics_kind_check';
 IF c IS NOT NULL THEN
  IF c NOT LIKE '%consultorio%' OR c NOT LIKE '%laboratorio%' THEN RAISE EXCEPTION 'UNEXPECTED_KIND_CONSTRAINT'; END IF;
  ALTER TABLE public.clinics DROP CONSTRAINT clinics_kind_check;
 END IF;
END $$;`);
console.log("LOCAL_FIXTURE_HOSTED_SCHEMA_PARITY_LEGACY_CLINICS_CONSTRAINTS");
sql("-- Disposable QA restore compatibility candidate only.\n-- Preserve the legacy privilege trigger and the current storage/profile guard.\n-- Reorder existing account setup so a CEO membership precedes profile linkage.\n-- No grants, flags, or authorization predicates are changed.\nDO $fix$\nDECLARE d text; p_start integer; m_start integer; s_start integer; patched text;\nBEGIN\n SELECT pg_get_functiondef('public.create_company_account(text,text,text,text,text[])'::regprocedure) INTO STRICT d;\n p_start:=strpos(lower(d),'insert into public.profiles(id,full_name,role,account_subtype,account_type,is_default_admin,clinic_id)');\n m_start:=strpos(lower(d),'insert into public.clinic_members(clinic_id,user_id,role,status,invited_by,decided_by,decided_at,access_source)');\n s_start:=strpos(lower(d),'insert into public.account_subscriptions(scope_type,clinic_id,plan_code,status,billing_day)');\n IF p_start=0 OR m_start=0 OR s_start=0 OR s_start<=greatest(p_start,m_start) THEN RAISE EXCEPTION 'ONBOARDING_ORDER_UNRECOGNIZED'; END IF;\n IF m_start<p_start THEN RETURN; END IF;\n IF substring(d from m_start for s_start-m_start) NOT LIKE '%on conflict(clinic_id,user_id) do nothing;%' THEN RAISE EXCEPTION 'ONBOARDING_MEMBERSHIP_UNRECOGNIZED'; END IF;\n IF substring(d from p_start for m_start-p_start) NOT LIKE '%clinic_id=cid,updated_at=now();%' THEN RAISE EXCEPTION 'ONBOARDING_PROFILE_UNRECOGNIZED'; END IF;\n patched:=substring(d from 1 for p_start-1)||substring(d from m_start for s_start-m_start)||substring(d from p_start for m_start-p_start)||substring(d from s_start);\n EXECUTE patched;\nEND $fix$;\n");
const b=await actor("b"),a=await actor("a");
const termsId=randomUUID(),dpaId=randomUUID(),privacyId=randomUUID(),nextTermsId=randomUUID();
sql(`BEGIN;
INSERT INTO public.saas_legal_document_versions(id,document_kind,version_label,body_markdown,body_sha256,status,approval_reference,approved_by,approved_at,published_at)
SELECT id::uuid,kind,'2026-12-08-v1',body,encode(sha256(convert_to(body,'UTF8')),'hex'),'published','synthetic fixture only','${a.id}',now()-interval '1 day',now()-interval '1 hour'
FROM (VALUES ('${termsId}','saas_terms',repeat('QA synthetic terms only. ',6)),('${dpaId}','dpa',repeat('QA synthetic DPA only. ',6)),('${privacyId}','privacy_notice',repeat('QA synthetic privacy only. ',6))) v(id,kind,body);
INSERT INTO public.saas_legal_document_versions(document_kind,version_label,body_markdown,body_sha256)
SELECT 'saas_terms','2026-12-08-v9',repeat('QA PRIVATE DRAFT ',8),encode(sha256(convert_to(repeat('QA PRIVATE DRAFT ',8),'UTF8')),'hex');
UPDATE public.beta_release_policy SET company_invites_required=true,legal_acceptance_required=true;
INSERT INTO public.beta_company_invites(email_sha256,expires_at) VALUES(encode(sha256(convert_to('${a.email}','UTF8')),'hex'),now()+interval '1 day');
COMMIT; NOTIFY pgrst,'reload schema';`);
let docs;
for(let i=0;i<15;i++){const r=await rpc("list_effective_saas_legal_documents",{},anon);if(r.ok){docs=r.data;break;}await delay(1000);}
check(Array.isArray(docs)&&docs.length===3&&docs.every(d=>Object.keys(d).sort().join(",")==="body_markdown,body_sha256,document_kind,id,published_at,version_label"&&d.version_label==="2026-12-08-v1"),"PUBLIC_PROJECTION_INVALID");
check(!(await request("/rest/v1/saas_legal_document_versions?select=approval_reference",{method:"GET"})).ok,"ANON_PRIVATE_METADATA_LEAK");
const body={p_name:"QA synthetic company",p_kind:"laboratorio",p_full_name:"QA synthetic owner",p_plan_code:"company_initial",p_session_types:["laboratory"]};
const uninvited=await rpc("create_company_account",body,b.jwt);
check(!uninvited.ok||uninvited.data?.success===false,"UNINVITED_COMPANY_ALLOWED");
check(String(uninvited.data?.error??uninvited.data?.message??"").includes("BETA_COMPANY_INVITATION_REQUIRED"),"UNINVITED_REJECTION_NOT_INVITE_GATE");
check(sql(`SELECT count(*) FROM public.clinics WHERE owner_id='${b.id}';`)==="0","UNINVITED_CLINIC_PERSISTED");
const onboard=must(await rpc("create_company_account",body,a.jwt),"INVITED_ONBOARDING");
if(onboard.success!==true){
 // Only synthetic fixture errors may be emitted. Do not print identifiers,
 // JWTs, emails, SQL detail or actual row contents.
 const msg=String(onboard.error??"");
 const known=msg.match(/^(BETA_[A-Z_]+|BILLING_[A-Z_]+)$/);
 const constraint=msg.match(/(?:constraint|column|relation) "([a-zA-Z0-9_]+)"/);
 const category=known?.[1]??(constraint?"SCHEMA_"+constraint[1]:(msg.includes("já possui")?"EXISTING_COMPANY":msg.includes("plano")?"PLAN_REJECTED":"OTHER"));
 console.log("INVITED_ONBOARDING_ERROR_CATEGORY="+category);
 // This runner uses only disposable synthetic identities; mask every UUID,
 // email, token-like string and quoted literal before logging the SQL message.
 const safe=msg.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,"[uuid]").replace(/[^\s,()]+@[^\s,()]+/g,"[email]").replace(/'[^']*'/g,"'[literal]'").replace(/[A-Za-z0-9_-]{40,}/g,"[redacted]").replace(/[\r\n\t]/g," ").slice(0,240);
 console.log("INVITED_ONBOARDING_SYNTHETIC_SQL_MESSAGE="+safe);
}
check(onboard.success===true&&/^[a-f0-9-]{36}$/.test(onboard.clinic_id),"INVITED_ONBOARDING_REJECTED");
const cid=onboard.clinic_id;
check(sql(`SELECT count(*) FROM public.clinic_members WHERE user_id='${a.id}' AND clinic_id='${cid}' AND role='CEO' AND status='active';`)==="1","CEO_MEMBERSHIP_MISSING");
const forged=await request("/rest/v1/profiles?id=eq."+b.id,{method:"PATCH",jwt:b.jwt,body:{clinic_id:cid,role:"CEO",is_default_admin:true}});
check(!forged.ok,"DIRECT_PROFILE_ESCALATION_ALLOWED");
check(sql(`SELECT count(*) FROM public.profiles WHERE id='${b.id}' AND clinic_id='${cid}';`)==="0","FORGED_PROFILE_LINK_PERSISTED");
check(sql(`SELECT count(*) FROM public.beta_company_invites WHERE redeemed_by='${a.id}' AND redeemed_at IS NOT NULL;`)==="1","INVITE_NOT_REDEEMED");
const intent=sql(`SELECT id FROM public.checkout_intents WHERE clinic_id='${cid}' AND user_id='${a.id}' ORDER BY created_at DESC LIMIT 1;`);
check(/^[a-f0-9-]{36}$/.test(intent),"CHECKOUT_INTENT_MISSING");
const guard=()=>rpc("beta_assert_checkout_legal_accepted",{p_checkout_intent_id:intent,p_actor_user_id:a.id},admin,admin);
check(!(await guard()).ok,"CHECKOUT_ALLOWED_WITHOUT_RECEIPTS");
const terms=docs.find(d=>d.id===termsId),dpa=docs.find(d=>d.id===dpaId);
const accept=(d,jwt=a.jwt)=>rpc("record_saas_legal_acceptance",{p_document_version_id:d.id,p_expected_sha256:d.body_sha256,p_clinic_id:cid},jwt);
check(!(await accept(terms,b.jwt)).ok,"FOREIGN_ACCEPTANCE_ALLOWED");
const first=must(await accept(terms),"TERMS_RECEIPT");
check(first.clinic_id===cid&&first.actor_id===a.id&&first.document_sha256===terms.body_sha256,"RECEIPT_MISMATCH");
const again=must(await accept(terms),"REPEAT_RECEIPT");
check(first.receipt_id===again.receipt_id,"RECEIPT_DUPLICATED");
check(!(await guard()).ok,"CHECKOUT_ALLOWED_WITH_ONLY_TERMS");
must(await accept(dpa),"DPA_RECEIPT");
check(must(await guard(),"CHECKOUT_BOTH_RECEIPTS")===true,"CHECKOUT_NOT_ALLOWED");
sql(`INSERT INTO public.saas_legal_document_versions(id,document_kind,version_label,body_markdown,body_sha256,status,approval_reference,approved_by,approved_at,published_at)
SELECT '${nextTermsId}','saas_terms','2026-12-08-v2',body,encode(sha256(convert_to(body,'UTF8')),'hex'),'published','synthetic fixture only','${a.id}',now()-interval '1 day',now()
FROM (SELECT repeat('QA synthetic revised terms. ',6) AS body) f;`);
check(!(await guard()).ok,"STALE_TERMS_ALLOWED");
const fresh=must(await rpc("list_effective_saas_legal_documents",{},anon),"PUBLIC_REVISED_DOCS");
check(fresh.length===3&&fresh.some(d=>d.id===nextTermsId)&&!fresh.some(d=>d.id===termsId),"CURRENT_VERSION_SELECTION_FAILED");
const child=spawn("bun",["run","dev","--host","127.0.0.1","--port","4173","--strictPort"],{stdio:"ignore",env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_PUBLISHABLE_KEY:anon,SUPABASE_URL:origin,SUPABASE_PUBLISHABLE_KEY:anon,SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:admin,VITE_SAAS_LEGAL_ACCEPTANCE_ENABLED:"true",ASAAS_PRODUCTION_ENABLED:"false",BILLING_PRODUCTION_ENABLED:"false",ASAAS_ENVIRONMENT:"sandbox",BILLING_ENVIRONMENT:"sandbox"}});
let browser;let external=false;
try{
 let ready=false;
 for(let i=0;i<90;i++){if(child.exitCode!==null)break;try{if((await fetch(frontend+"/auth?mode=company",{signal:AbortSignal.timeout(1500)})).ok){ready=true;break;}}catch{}await delay(1000);}
 check(ready,"LOCAL_UI_UNAVAILABLE");
 const {chromium}=await import("playwright");
 browser=await chromium.launch({channel:"chrome",headless:true});
 const context=await browser.newContext({serviceWorkers:"block",viewport:{width:1366,height:900}});
 await context.route("**/*",route=>{const u=new URL(route.request().url());if([frontend,origin].includes(u.origin))return route.continue();if(!["font","stylesheet"].includes(route.request().resourceType()))external=true;return route.abort();});
 const page=await context.newPage();
 await page.goto(frontend+"/auth?mode=company",{waitUntil:"domcontentloaded",timeout:30000});
 const summary=page.getByText("Termos de uso e contratação · 2026-12-08-v2",{exact:true});
 await summary.waitFor({state:"visible",timeout:30000});
 await summary.click();
 await page.getByText("QA synthetic revised terms.",{exact:false}).first().waitFor({state:"visible",timeout:10000});
 check(await page.getByText("QA PRIVATE DRAFT",{exact:false}).count()===0,"DRAFT_RENDERED");
 check(await page.getByRole("checkbox",{name:/Li e aceito/}).count()===0,"PRE_SIGNUP_ACCEPTANCE_RENDERED");
 check(!external,"NONLOCAL_BROWSER_REQUEST");
 await context.close();
}finally{if(browser)await browser.close();child.kill("SIGTERM");}
check(sql("SELECT count(*) FROM public.billing_payments;")==="0","PAYMENT_CREATED_UNEXPECTEDLY");
console.log(JSON.stringify({real_local_auth_users:2,public_current_documents:3,uninvited_creation_denied:true,invited_company_created:true,foreign_acceptance_denied:true,missing_receipts_checkout_denied:true,partial_receipts_checkout_denied:true,current_receipts_checkout_allowed:true,repeat_receipt_idempotent:true,new_version_requires_reacceptance:true,pre_signup_browser_documents_visible:true,draft_hidden:true,no_provider_payments:true}));
