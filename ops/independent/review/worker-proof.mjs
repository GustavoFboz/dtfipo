// For an isolated empty-queue rehearsal only. No activation, credentials or network.
// Supply {before,after} via stdin. Each value is a row of worker-proof.sql.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

function timestamp(value) {
  if (typeof value !== "string") return NaN;
  const match=/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?(?:Z|\+00(?::?00)?)$/.exec(value);
  if(!match) return NaN;
  const iso=match[1]+"T"+match[2]+".000Z";
  const ms=Date.parse(iso);
  return Number.isFinite(ms) && new Date(ms).toISOString()===iso ?
    ms*1000 + Number((match[3]||"").padEnd(6,"0")) : NaN;
}

export function assessEmptyCycle(before,after) {
  const blocked = reason => ({verified:false,reason});
  if(![before,after].every(x=>x && x.rows===1 && x.restricted===true &&
     x.events===0 && x.payments===0)) return blocked("REVIEW_SCOPE");
  if(after.ok!==true) return blocked("HEALTH_NOT_OK");
  const [old,start,finish,healthy,first,last]=[before.last_healthy_at,after.started_at,
    after.finished_at,after.last_healthy_at,before.observed_at,after.observed_at].map(timestamp);
  if(!(old<=first && first<start && start<=finish && start<=healthy && healthy<=finish &&
    finish<=last && last-first<=300e6)) return blocked("NO_NEW_COMPLETED_CYCLE");
  return {verified:true,reason:"NEW_EMPTY_HEALTH_RECORD_ONLY"};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  let result;
  try {
    const {before,after}=JSON.parse(readFileSync(0,"utf8"));
    result=assessEmptyCycle(before,after);
  } catch { result={verified:false,reason:"INVALID_INPUT"}; }
  console.log(JSON.stringify(result));
  if(!result.verified) process.exitCode=1;
}
