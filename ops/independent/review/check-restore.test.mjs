import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { kinds, reference, compare } from "./check-restore.mjs";

const rows = kinds.map((kind,i) => ({kind, entries:i+1, sha256:"a".repeat(64)}));
const expected = reference("commercial",rows);
const script = fileURLToPath(new URL("./check-restore.mjs", import.meta.url));

test("fingerprints have a stable category order and never approve data, storage or sales",()=>{
  assert.deepEqual(compare("commercial",expected,[...rows].reverse()),{
    catalog_matches:true, categories:16, data_restore_verified:false,
    object_content_verified:false, sales_authorized:false,
  });
  assert.equal(compare("qa",expected,rows).catalog_matches,false);
  assert.throws(()=>reference("other",rows));
});

test("a different policy, private routine or entry count changes the reference",()=>{
  for (const row of rows) {
    for (const delta of [{entries:row.entries+1},{sha256:"b".repeat(64)}]) {
      const altered = rows.map(r => r===row ? {...r,...delta} : r);
      assert.equal(compare("commercial",expected,altered).catalog_matches,false);
    }
  }
});

test("invalid or incomplete input fails closed",()=>{
  for (const delta of [
    {entries:0},{entries:2.25},{entries:"1"},{kind:"unknown"},{kind:rows[1].kind},
    {sha256:"A".repeat(64)},{sha256:"a".repeat(63)},{extra:true}
  ]) assert.throws(()=>reference("commercial",[{...rows[0],...delta},...rows.slice(1)]));
  for(const input of [null,[],rows.slice(1),[...rows,rows[0]]])
    assert.throws(()=>reference("qa",input));
  assert.throws(()=>compare("qa","",rows));
});

test("the offline CLI distinguishes drift from invalid input without logging raw values",()=>{
  const cli = (args,input) => spawnSync(process.execPath,[script,...args],{input,encoding:"utf8"});
  assert.equal(cli(["commercial"],JSON.stringify(rows)).stdout.trim(),expected);
  assert.equal(cli(["commercial",expected],JSON.stringify(rows)).status,0);
  assert.equal(cli(["qa",expected],JSON.stringify(rows)).status,1);
  const result = cli(["commercial",expected],"SYNTHETIC_PRIVATE_MARKER");
  assert.equal(result.status,2);
  assert.equal(result.stdout,"");
  assert.equal(result.stderr.trim(),"RESTORE_REFERENCE_INVALID");
});

test("the reviewed query is read-only and touches no clinical, Auth, billing or object rows",()=>{
  const sql = readFileSync(new URL("./schema-fingerprint.sql",import.meta.url),"utf8")
    .replace(/^--.*$/gm,"").trim();
  assert.match(sql,/^begin read only;/);
  assert.match(sql,/rollback;$/);
  assert.doesNotMatch(sql,/\b(insert into|delete from|update public|create table|copy |execute |alter table|pg_read_file)\b/i);
  assert.deepEqual([...new Set(Array.from(sql.matchAll(/\b(?:from|join)\s+((?:public|auth|storage)\.\w+)/gi),m=>m[1]))].sort(),
    ["public.beta_release_policy","storage.buckets"]);
  assert.ok(sql.includes("private_ns"));
});
