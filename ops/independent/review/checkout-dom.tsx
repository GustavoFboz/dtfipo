import React from "react";
import {createRoot} from "react-dom/client";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import {Route} from "../../../src/routes/auth";
import {BillingCheckoutPanel} from "../../../src/components/billing/BillingCheckoutPanel";
import {id,state,plans} from "./checkout-fixtures";

const root=document.getElementById("root")!;
const main=createRoot(root);
const queryClient=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}});
const render=(view:React.ReactNode)=>main.render(<QueryClientProvider client={queryClient}>{view}</QueryClientProvider>);
const nodes=(selector:string)=>Array.from(root.querySelectorAll<HTMLElement>(selector));
const boxes=()=>nodes('input[type="checkbox"]') as HTMLInputElement[];
const button=(text:string)=>nodes("button").find(b=>b.textContent?.includes(text)) as HTMLButtonElement|undefined;
const submit=()=>button("Continuar para o pagamento");
const link=()=>button("Abrir pagamento seguro");
const check=(ok:unknown,label:string)=>{if(!ok)throw new Error(label);};
const sleep=(n:number)=>new Promise(r=>setTimeout(r,n));
async function wait(fn:()=>unknown,label:string){
  for(let n=0;n<250;n++){if(fn())return;await sleep(12);}
  throw new Error(label);
}
const copyLinks=()=>nodes("a[download]") as HTMLAnchorElement[];
const enabled=()=>!!submit()&&!submit()!.disabled;
const choose=async()=>{
  check(boxes().length===2&&boxes().every(b=>!b.checked)&&submit()?.disabled,"unchecked");
  boxes()[0].click();
  await wait(()=>boxes()[0].checked,"first review");
  check(submit()?.disabled,"partial consent");
  boxes()[1].click();
  await wait(enabled,"second review");
};
async function show(index:number,clinic:number) {
  const p=plans[index];
  render(<BillingCheckoutPanel clinicId={id(clinic)} plan={{...p,features:{},description:null,display_order:index}}
    sessions={["laboratory"]}/>);
  await wait(()=>boxes().length===2&&!!submit()&&root.textContent?.includes("Fixture")&&
    root.textContent.includes(p.name)&&root.textContent.includes(String(p.monthly_price_cents/100)),"plan "+index);
  check(root.textContent?.includes("Assinatura mensal")&&root.textContent?.includes("meios de pagamento")&&
    root.textContent.includes(p.max_members+" membros")&&root.textContent.includes(p.storage_bytes/2**30+" GB"),"monthly offer");
}
async function run(){
  let signup=0,downloads=0,renewed=0,offers=0,receiptPairs=0,stopped=0;
  state.docs=await (await fetch("/docs")).json();
  const Auth=(Route as any).component;
  render(<Auth/>);
  await wait(()=>copyLinks().length===3&&button("Criar empresa")?.disabled===false,"signup");
  check(boxes().length===0&&!state.receipts.length,"automatic receipt");
  for(const p of plans){
    const card=button(p.name);
    check(card && !card.disabled && card.textContent?.includes(String(p.monthly_price_cents/100)+",00/mês"),"catalog");
    signup++;
  }
  for(const a of copyLinks()){
    const details=a.closest("details")!;
    check(details.compareDocumentPosition(button("Criar empresa")!)&Node.DOCUMENT_POSITION_FOLLOWING,"order");
    details.querySelector("summary")!.click();
    const doc=state.docs.find(d=>a.download==="Arcovya-"+d.document_kind+"-"+d.version_label+".txt");
    check(details.open&&details.innerText.includes(doc.body_sha256)&&a.href.startsWith("blob:"),"disclosure");
    const bytes=await (await fetch(a.href)).arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
    check(hash===doc.body_sha256&&new TextDecoder().decode(bytes)===doc.body_markdown,"copy");
    downloads++;
  }
  await show(0,10);
  await choose();
  const changed=state.docs.find(d=>d.document_kind==="saas_terms");
  changed.id=id(44);
  changed.version_label="2026-12-17-v2";
  submit()!.click();
  await wait(()=>state.errors===1&&!!submit()&&boxes().every(b=>!b.checked)&&root.textContent?.includes("2026-12-17-v2"),"renewal");
  check(state.receipts.length===0&&state.intents===0&&state.handoffs===0,"stale request");
  renewed++;
  for(let i=0;i<3;i++){
    if(i)await show(i,10);
    await choose();
    const action=submit()!;
    action.click();action.click();
    await wait(()=>link()&&copyLinks().length===3,"payment link "+i);
    check(state.intents===i+1&&state.handoffs===i+1&&boxes().length===0,"duplicate");
    const ids=state.docs.filter(d=>d.document_kind!=="privacy_notice").map(d=>d.id);
    check(state.receipts.length===(i+1)*2&&ids.every(key=>state.receipts.slice(-2).includes(key)),"two receipts");
    receiptPairs++;
    check(root.textContent?.includes("pagamento pendente")&&root.textContent.includes("03/01/2027")&&
      root.textContent.includes("Documentos deste pedido"),"receipt copy");
    offers++;
  }
  await show(0,11);
  await choose();
  state.amountOffset=1;
  submit()!.click();
  await wait(()=>state.errors===2&&enabled(),"one cent");
  check(state.handoffs===3&&!link(),"price changed");
  state.amountOffset=0;stopped++;
  state.wrongLink=true;
  submit()!.click();
  await wait(()=>state.errors===3&&enabled(),"wrong link");
  check(state.handoffs===4&&!link(),"foreign payment");
  stopped++;state.wrongLink=false;
  let unblock!:()=>void;
  state.delayed=new Promise<void>(r=>{unblock=r;});
  submit()!.click();
  await wait(()=>state.intents===6,"delayed");
  await show(1,12);
  unblock();
  await sleep(80);
  check(state.handoffs===4&&boxes().every(b=>!b.checked)&&!link(),"stale tenant");
  stopped++;
  state.foreign=true;
  render(<BillingCheckoutPanel clinicId={id(13)} plan={{...plans[2],features:{},description:null,display_order:2}} sessions={["clinic"]}/>);
  await wait(()=>root.textContent?.includes("Confira a empresa selecionada"),"foreign profile");
  check(!root.textContent?.includes("Foreign")&&!link()&&!submit(),"company isolation");
  stopped++;
  return {signup,downloads,renewed,offers,receiptPairs,stopped};
}
const send=(result:unknown)=>fetch(location.pathname+"/finish",{method:"POST",body:JSON.stringify(result)});
run().then(send,error=>send({failure:String(error.message).slice(0,100)}));
