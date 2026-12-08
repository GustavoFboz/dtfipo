import {supabase} from "@/integrations/supabase/client";
import {requireMasterSession,type MasterSessionScope,type MasterSessionCheck} from "@/lib/auth/master-session";
export type AdmissionPolicy={company_invites_required:boolean;new_checkout_intents_paused:boolean};
export type AdmissionReason="incident"|"maintenance"|"pilot_capacity"|"resume_after_review"|"qa_rehearsal";
type RpcName="beta_master_get_admission_policy"|"beta_master_set_admission_policy"|"beta_master_issue_company_invite"|"beta_master_revoke_company_invite";
export const betaAdmissionAdminEnabled=()=>import.meta.env.VITE_SAAS_BETA_ADMISSION_ADMIN_ENABLED==="true";
export function parseAdmissionPolicy(data:unknown):AdmissionPolicy {
 if(!data||typeof data!=="object")throw new Error("BETA_POLICY_UNAVAILABLE");
 const d=data as Partial<AdmissionPolicy>;
 if(typeof d.company_invites_required!=="boolean"||typeof d.new_checkout_intents_paused!=="boolean")throw new Error("BETA_POLICY_UNAVAILABLE");
 return {company_invites_required:d.company_invites_required,new_checkout_intents_paused:d.new_checkout_intents_paused};
}
async function rpc(name:RpcName,args:Record<string,unknown>,scope:MasterSessionScope,isCurrent:MasterSessionCheck){
 if(!betaAdmissionAdminEnabled())throw new Error("BETA_ADMIN_DISABLED");
 if(typeof navigator!=="undefined"&&navigator.onLine===false)throw new Error("BETA_OFFLINE");
 const session=await requireMasterSession(supabase.auth,scope,isCurrent,undefined,true);
 const {data,error}=await supabase.rpc(name as never,args as never).setHeader("Authorization",`Bearer ${session.access_token}`);
 await requireMasterSession(supabase.auth,scope,isCurrent,undefined,true);
 if(error)throw new Error("BETA_ADMIN_REJECTED");
 return data;
}
export async function readAdmissionPolicy(scope:MasterSessionScope,isCurrent:MasterSessionCheck){
 return parseAdmissionPolicy(await rpc("beta_master_get_admission_policy",{},scope,isCurrent));
}
export async function writeAdmissionPolicy(scope:MasterSessionScope,isCurrent:MasterSessionCheck,previous:AdmissionPolicy,next:AdmissionPolicy,reason:AdmissionReason){
 return parseAdmissionPolicy(await rpc("beta_master_set_admission_policy",{p_expected_invites:previous.company_invites_required,p_expected_paused:previous.new_checkout_intents_paused,p_require_invites:next.company_invites_required,p_pause_sales:next.new_checkout_intents_paused,p_reason_code:reason},scope,isCurrent));
}
export async function manageAdmissionInvite(scope:MasterSessionScope,isCurrent:MasterSessionCheck,email:string,operation:"issue"|"revoke",days:number){
 const normalized=email.trim().toLowerCase();
 if(normalized.length>254||!/^\S+@\S+\.\S+$/.test(normalized))throw new Error("BETA_INVITE_INVALID");
 if(operation==="issue"&&(!Number.isInteger(days)||days<1||days>30))throw new Error("BETA_INVITE_INVALID");
 const data=await rpc(operation==="issue"?"beta_master_issue_company_invite":"beta_master_revoke_company_invite",operation==="issue"?{p_email:normalized,p_expires_at:new Date(Date.now()+days*86400000).toISOString()}:{p_email:normalized},scope,isCurrent);
 if(data!==true)throw new Error("BETA_INVITE_NOT_CHANGED");
}
