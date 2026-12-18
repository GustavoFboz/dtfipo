import {useEffect,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {legalAcceptanceEnabled,listEffectiveLegalDocuments,legalVersionSet,legalDocumentSelectionKey,type ApprovedLegalDocument} from "@/lib/saas-legal-acceptance";
const names={saas_terms:"Termos de uso e contratação",privacy_notice:"Aviso de privacidade",dpa:"Contrato de tratamento de dados"} as const;
function DocumentCopy({doc}:{doc:ApprovedLegalDocument}) {
  const [file,setFile]=useState<{key:string;href:string}>();
  const key=legalDocumentSelectionKey(doc);
  useEffect(()=>{
    if (typeof URL.createObjectURL!=="function" || typeof URL.revokeObjectURL!=="function") return;
    // Preserve the exact published UTF-8 bytes. No third-party document viewer.
    const href=URL.createObjectURL(new Blob([doc.body_markdown],{type:"text/plain;charset=utf-8"}));
    setFile({key,href});
    return ()=>URL.revokeObjectURL(href);
  },[key,doc.body_markdown]);
  return <div className="mt-3 space-y-2">
    {file?.key===key
      ? <a className="inline-block underline underline-offset-4" download={`Arcovya-${doc.document_kind}-${doc.version_label}.txt`} href={file.href}>Baixar cópia desta versão</a>
      : <p>Selecione o texto acima para copiar.</p>}
    <p className="break-all text-xs">SHA-256 <code>{doc.body_sha256}</code></p>
  </div>;
}

export function LegalDocumentReview({documents,selected,onSelect,disabled=false,title="Documentos vigentes"}:{disabled?:boolean;title?:string;documents:ApprovedLegalDocument[];selected?:readonly string[];onSelect?:(key:string,checked:boolean)=>void}){
  return <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
    <p className="text-sm font-medium">{title}</p>
    {documents.length===0?<p className="text-xs">Nenhum documento publicado está disponível.</p>:documents.map(doc=>{
      const key=legalDocumentSelectionKey(doc);
      return <div key={key} className="space-y-2 text-xs">
        <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">{names[doc.document_kind]} · {doc.version_label}</summary>
          <div className="mt-3 max-h-72 overflow-auto select-text whitespace-pre-wrap break-words">{doc.body_markdown}</div>
          <DocumentCopy doc={doc}/>
        </details>
        {doc.document_kind==="privacy_notice" && <p>Este aviso explica o uso dos dados. A leitura não registra um aceite.</p>}
        {onSelect&&doc.document_kind!=="privacy_notice"?<label className="flex items-start gap-2">
          <input type="checkbox" disabled={disabled} checked={selected?.includes(key)??false} onChange={e=>onSelect(key,e.target.checked)}/>
          Li e aceito esta versão de {names[doc.document_kind]} em nome da empresa.
        </label>:null}
      </div>;
    })}
  </div>;
}
export function usePublicLegalDocuments(active=true){
  const enabled=active && legalAcceptanceEnabled();
  const query=useQuery({
    queryKey:["public-effective-legal-documents"],
    queryFn:()=>listEffectiveLegalDocuments(true),
    enabled,staleTime:0,retry:false,
  });
  const ready=!enabled || (query.isSuccess && !query.isFetching && query.data.length===3);
  async function confirmDisplayedVersions(){
    if(!enabled)return;
    if(!ready || !query.data)throw new Error("Consulte os documentos vigentes antes de continuar.");
    const displayed=legalVersionSet(query.data);
    const latest=await query.refetch();
    if(!latest.isSuccess || !latest.data || latest.isFetching)
      throw new Error("Não foi possível confirmar os documentos. Tente novamente.");
    if(displayed!==legalVersionSet(latest.data))
      throw new Error("Os documentos mudaram. Confira as novas versões antes de continuar.");
  }
  return {enabled,ready,query,confirmDisplayedVersions};
}
export function PublicLegalDocuments({state}:{state:ReturnType<typeof usePublicLegalDocuments>}){
  const {enabled,query}=state;
  if(!enabled)return null;
  if(query.isPending)return <p role="status" className="text-xs">Consultando documentos vigentes…</p>;
  if(query.isError)return <div role="alert" className="text-xs">
    Não foi possível confirmar os documentos vigentes.{" "}
    <button type="button" className="underline" disabled={query.isFetching} onClick={()=>void query.refetch()}>Tentar novamente</button>
  </div>;
  return <LegalDocumentReview documents={query.data}/>;
}
