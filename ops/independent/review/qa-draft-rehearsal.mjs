// Generate a complete QA transaction only. No credentials or network access.
// From the repository root: node ops/independent/review/qa-draft-rehearsal.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const sha = value => createHash('sha256').update(value, 'utf8').digest('hex');
const kinds = ['saas_terms', 'dpa', 'privacy_notice'];
const version = '2026-12-17-v1';
const dir = '../../../docs/saas/legal/arcovya-20261217/';
const baseline = JSON.parse(read(dir+'manifest.json'));
const delim = '$arcovya_draft$';
export function buildTransaction() {
  const template = read('qa-invited-checkout.sql');
  if (sha(template)!=='3dd0a7f540b888bb024bf392ac03c00f1a7937338eb7a2880b9ad95a38e866d1')
    throw Error('REVIEW_QA_TEMPLATE');
  if (baseline.status!=='draft' || baseline.version_label!==version ||
      baseline.documents.length!==3) throw Error('DRAFT_BUNDLE_REQUIRED');
  const contents = kinds.map((kind, index) => {
    const text = read(dir+kind+'.md');
    const meta = baseline.documents[index];
    if (text.includes(delim) || text.includes('$qa$') || text.includes('\0') ||
      text.length<80 || text.length>60000 || !text.includes('Sem vigência') ||
      meta.document_kind!==kind || meta.body_sha256!==sha(text)) throw Error('CHECK_DRAFT_BYTES');
    return text;
  });
  const hashes = contents.map(sha);
  contents.push(contents[0]+'\nRevisão exclusiva do teste de novo aceite em QA.\n');
  const declaration = '  candidate text[]:=array[' +
    contents.map(t=>delim+t+delim).join(',') + '];\n' +
    "  checksums text[]:=array['"+hashes.join("','")+"'];";
  // Only replace known expressions in the pinned template, never in the drafts.
  const sql = template.replaceAll('txt||(i-1)','candidate[i-1]')
    .replaceAll('txt||4','candidate[4]').replaceAll('txt||n','candidate[n]')
    .replace('    set local role anon;',`    if exists(select 1 from generate_series(1,3) j
      where encode(sha256(convert_to(candidate[j],'UTF8')),'hex') is distinct from checksums[j])
      then raise exception 'QA_DOCUMENT_BYTES'; end if;
    set local role anon;`)
    .replace('QA_INVITED_CHECKOUT_OK','QA_DRAFT_REHEARSAL_OK');
  if (!sql.endsWith('rollback;\n') || !sql.includes('QA_DOCUMENT_BYTES') ||
      sql.includes('txt||') || !sql.includes('QA_ROLLBACK_FAILED')) throw Error('QA_GUARDS');
  return sql.replace(/^  txt text:=repeat\(.*$/m,()=>declaration);
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  process.stdout.write(buildTransaction());
