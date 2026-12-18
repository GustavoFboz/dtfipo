// This loopback rehearsal builds the actual signup and checkout components.
// Enable acceptance exclusively in the fixture build. Do not load .env values into it.
import {resolve,join} from "node:path";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";

const browser=Bun.which("google-chrome")??Bun.which("chromium");
if(!browser)throw new Error("Chrome required");
const dir=import.meta.dir;
const built=await Bun.build({
  entrypoints:[join(dir,"checkout-dom.tsx")],target:"browser",format:"esm",
  define:{"import.meta.env.VITE_SAAS_LEGAL_ACCEPTANCE_ENABLED":JSON.stringify("true"),"process.env.NODE_ENV":JSON.stringify("production")},
  plugins:[{name:"isolate-checkout",setup(b){
    b.onResolve({filter:/^(@\/integrations\/supabase\/client|@\/lib\/subscriptions|@tanstack\/react-router)$/},
      ()=>({path:join(dir,"checkout-fixtures.ts")}));
  }}],
});
if(!built.success||built.outputs.length!==1) throw new Error("Browser build failed "+built.logs.map(x=>x.message).join(" ").slice(0,300));
const bundle=await built.outputs[0].text();
const root=resolve("docs/saas/legal/arcovya-20261217");
const read=(file:string)=>readFileSync(join(root,file),"utf8");
const manifest=JSON.parse(read("manifest.json"));
if(manifest.status!=="draft"||manifest.documents.length!==3) throw new Error("Unexpected document source");
const docs=manifest.documents.map((d:any,i:number)=>({
  ...d,id:"32000000-0000-4000-8000-"+String(i+1).padStart(12,"0"),version_label:manifest.version_label,
  body_markdown:read(d.document_kind+".md"),published_at:"2020-01-01T00:00:00Z",
}));
const profile=mkdtempSync(join(tmpdir(),"arcovya-browser-"));
const token=crypto.randomUUID();
let finish:(data:any)=>void;
const result=new Promise<any>(r=>{finish=r;});
let unexpectedRequests=0;
const server=Bun.serve({hostname:"127.0.0.1",port:0,maxRequestBodySize:2048,async fetch(req){
  const path=new URL(req.url).pathname;
  if(path==="/"+token) return new Response('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/ui.js"></script></body></html>',{headers:{
    "Content-Type":"text/html; charset=utf-8",
    "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self' blob:; base-uri 'none'; form-action 'none'",
  }});
  if(path==="/ui.js")return new Response(bundle,{headers:{"Content-Type":"text/javascript; charset=utf-8"}});
  if(path==="/docs")return Response.json(docs);
  if(req.method==="POST"&&path==="/"+token+"/finish"&&req.headers.get("origin")===new URL(req.url).origin){
    finish(await req.json()); return new Response("ok");
  }
  unexpectedRequests++;
  return new Response("",{status:404});
}});
const child=Bun.spawn([browser,"--headless=new","--disable-gpu","--no-first-run","--disable-background-networking",
  "--user-data-dir="+profile,"--window-size=390,844","http://127.0.0.1:"+server.port+"/"+token],{stdout:"ignore",stderr:"ignore"});
let timer;
try {
  const check=await Promise.race([result,child.exited.then(code=>{throw new Error("Chrome exit "+code);}),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Chrome test timeout")),32000);})]);
  if(check.failure)throw new Error("Browser assertion: "+String(check.failure).slice(0,110));
  console.log(JSON.stringify({...check,unexpectedRequests}));
}finally{
  clearTimeout(timer);
  child.kill();
  await child.exited;
  server.stop(true);
  rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
