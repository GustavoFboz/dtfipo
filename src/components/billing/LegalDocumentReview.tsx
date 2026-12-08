import {useQuery} from "@tanstack/react-query";
import {legalAcceptanceEnabled,listEffectiveLegalDocuments,legalDocumentSelectionKey,type ApprovedLegalDocument} from "@/lib/saas-legal-acceptance";
const names={saas_terms:"Termos de uso e contratação",privacy_notice:"Aviso de privacidade",dpa:"Contrato de tratamento de dados"} as const;
export function LegalDocumentReview({documents,selected,onSelect}:{documents:ApprovedLegalDocument[];selected?:readonly string[];onSelect?:(key:string,checked:boolean)=>void}){
  return <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
    <p className="text-sm font-medium">Documentos vigentes</p>
    {documents.length===0?<p className="text-xs">Nenhum documento publicado está disponível.</p>:documents.map(doc=>{
      const key=legalDocumentSelectionKey(doc);
      return <div key={key} className="space-y-2 text-xs">
        <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">{names[doc.document_kind]} · {doc.version_label}</summary>
          <div className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words">{doc.body_markdown}</div>
        </details>
        {onSelect&&doc.document_kind!=="privacy_notice"?<label className="flex items-start gap-2">
          <input type="checkbox" checked={selected?.includes(key)??false} onChange={e=>onSelect(key,e.target.checked)}/>
          Li e aceito esta versão de {names[doc.document_kind]} em nome da empresa.
        </label>:null}
      </div>;
    })}
  </div>;
}
export function PublicLegalDocuments(){
  const enabled=legalAcceptanceEnabled();
  const query=useQuery({queryKey:["public-effective-legal-documents"],queryFn:()=>listEffectiveLegalDocuments(true),enabled,staleTime:0,retry:false});
  if(!enabled)return null;
  if(query.isPending)return <p className="text-xs">Consultando documentos vigentes…</p>;
  if(query.isError)return <p role="alert" className="text-xs">Não foi possível consultar os documentos vigentes.</p>;
  return <LegalDocumentReview documents={query.data??[]}/>;
}
