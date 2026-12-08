import {useRef,useState} from "react";
import {MasterMfaChallenge} from "./MasterMfaChallenge";
import type {MasterSessionScope,MasterSessionCheck} from "@/lib/auth/master-session";
import {betaAdmissionAdminEnabled,readAdmissionPolicy,writeAdmissionPolicy,manageAdmissionInvite,type AdmissionPolicy,type AdmissionReason} from "@/lib/beta-admission-admin";
export function MasterBetaAdmission({scope,isCurrent}:{scope:MasterSessionScope;isCurrent:MasterSessionCheck}){
 if(!betaAdmissionAdminEnabled())return null;
 return <AdmissionControls key={scope.generation} scope={scope} isCurrent={isCurrent}/>;
}
function AdmissionControls({scope,isCurrent}:{scope:MasterSessionScope;isCurrent:MasterSessionCheck}){
 const [opened,setOpened]=useState(false);
 const [current,setCurrent]=useState<AdmissionPolicy|null>(null);
 const [next,setNext]=useState<AdmissionPolicy|null>(null);
 const [reason,setReason]=useState<AdmissionReason>("maintenance");
 const [confirmed,setConfirmed]=useState(false);
 const [email,setEmail]=useState("");
 const [days,setDays]=useState(7);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const running=useRef(false);
 const revision=useRef(0);
 const execute=async(action:()=>Promise<void>)=>{
  if(running.current||!isCurrent(scope))return;
  running.current=true;setBusy(true);setMessage("");
  try{await action();}catch{if(isCurrent(scope)){setCurrent(null);setNext(null);setConfirmed(false);setMessage("Operação não confirmada. Consulte novamente o estado antes de repetir.");}}
  finally{running.current=false;if(isCurrent(scope))setBusy(false);}
 };
 const refresh=()=>execute(async()=>{
  const data=await readAdmissionPolicy(scope,isCurrent);
  if(isCurrent(scope)){setCurrent(data);setNext(data);setConfirmed(false);setMessage("Estado conferido no servidor.");}
 });
 const save=()=>execute(async()=>{
  if(!current||!next||!confirmed)return;
  const data=await writeAdmissionPolicy(scope,isCurrent,current,next,reason);
  if(isCurrent(scope)){setCurrent(data);setNext(data);setConfirmed(false);setMessage("Política atualizada e registrada na auditoria.");}
 });
 const invite=(operation:"issue"|"revoke")=>execute(async()=>{
  await manageAdmissionInvite(scope,isCurrent,email,operation,days);
  if(isCurrent(scope)){setEmail("");setMessage(operation==="issue"?"Convite registrado. O sistema não enviou um e-mail automaticamente.":"Convite não utilizado revogado.");}
 });
 return <section className="rounded-xl border bg-white p-5 dark:bg-slate-900">
  <h2 className="font-semibold">Adesões ao beta</h2>
  <p className="mt-2 text-sm">Controle de convites e novas contratações. Não cancela assinaturas nem links de pagamento já emitidos.</p>
  {!opened?<button type="button" className="mt-3 text-teal-700 underline" onClick={()=>setOpened(true)}>Abrir controles protegidos</button>:<>
    {!current&&!busy&&<MasterMfaChallenge key={revision.current} scope={scope} isCurrent={isCurrent} onVerified={()=>void refresh()}/>}
    {current&&next&&<div className="mt-4 space-y-3 text-sm">
      <p>Estado confirmado: {current.company_invites_required?"cadastros por convite":"cadastro aberto"} · {current.new_checkout_intents_paused?"novas contratações pausadas":"novas contratações habilitadas"}</p>
      <label className="flex gap-2"><input type="checkbox" disabled={busy} checked={next.company_invites_required} onChange={e=>{setNext({...next,company_invites_required:e.target.checked});setConfirmed(false);}}/>Exigir convite para novas empresas</label>
      <label className="flex gap-2"><input type="checkbox" disabled={busy} checked={next.new_checkout_intents_paused} onChange={e=>{setNext({...next,new_checkout_intents_paused:e.target.checked});setConfirmed(false);}}/>Pausar novas contratações</label>
      <label className="block">Motivo<select value={reason} disabled={busy} onChange={e=>{setReason(e.target.value as AdmissionReason);setConfirmed(false);}} className="ml-2 rounded border bg-transparent p-2">
        <option value="maintenance">Manutenção</option><option value="incident">Incidente</option><option value="pilot_capacity">Capacidade do piloto</option><option value="resume_after_review">Retomada após revisão</option><option value="qa_rehearsal">Ensaio de QA</option>
      </select></label>
      <label className="flex gap-2"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>Confirmo a alteração da política de novas adesões.</label>
      <button type="button" disabled={busy||!confirmed||(next.company_invites_required===current.company_invites_required&&next.new_checkout_intents_paused===current.new_checkout_intents_paused)} onClick={()=>void save()} className="rounded bg-teal-700 px-4 py-2 text-white disabled:opacity-50">Salvar política</button>
      <hr/><label className="block">E-mail da empresa convidada<input type="email" value={email} maxLength={254} disabled={busy} onChange={e=>setEmail(e.target.value)} className="mt-1 block w-full rounded border bg-transparent p-2"/></label>
      <label className="block">Validade em dias<input type="number" min={1} max={30} value={days} disabled={busy} onChange={e=>setDays(Number(e.target.value))} className="ml-2 w-24 rounded border bg-transparent p-2"/></label>
      <button type="button" disabled={busy||!email.trim()} className="rounded border px-3 py-2 disabled:opacity-50" onClick={()=>void invite("issue")}>Registrar convite</button>{" "}
      <button type="button" disabled={busy||!email.trim()} className="rounded border px-3 py-2 disabled:opacity-50" onClick={()=>void invite("revoke")}>Revogar convite não utilizado</button>
    </div>}
    {busy&&<p role="status" className="mt-3 text-sm">Consultando servidor…</p>}
    {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
    <button type="button" disabled={busy} className="mt-3 text-sm underline" onClick={()=>{revision.current++;setOpened(false);setCurrent(null);setNext(null);setConfirmed(false);setEmail("");setMessage("");}}>Fechar controles</button>
  </>}
 </section>;
}
