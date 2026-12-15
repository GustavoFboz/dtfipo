// Offline comparison of the restricted catalog snapshot. Never approves a release.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const kinds = Object.freeze([
  "admission_settings", "bucket_settings", "column_grants", "columns",
  "constraints", "enums", "execution", "indexes", "policies_public",
  "policies_storage", "realtime", "relations", "routines", "schema_access",
  "table_access", "triggers",
]);

function requireValid(condition) {
  if (!condition) throw Error("RESTORE_REFERENCE_INVALID");
}

export function reference(environment, rows) {
  requireValid(["commercial", "qa"].includes(environment));
  requireValid(Array.isArray(rows) && rows.length === kinds.length);
  const seen = new Map();
  for (const row of rows) {
    requireValid(row && typeof row === "object" &&
      Object.keys(row).sort().join(",") === "entries,kind,sha256" &&
      kinds.includes(row.kind) && !seen.has(row.kind) &&
      Number.isSafeInteger(row.entries) && row.entries > 0 &&
      typeof row.sha256 === "string" && /^[a-f0-9]{64}$/.test(row.sha256));
    seen.set(row.kind, [row.kind, row.entries, row.sha256]);
  }
  const canonical = kinds.map(k => seen.get(k));
  const value = JSON.stringify(["arcovya-catalog-pg17-v1", environment, canonical]);
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function compare(environment, expected, rows) {
  requireValid(typeof expected === "string" && /^[a-f0-9]{64}$/.test(expected));
  const actual = reference(environment, rows);
  return {
    catalog_matches: actual === expected,
    categories: kinds.length,
    data_restore_verified: false,
    object_content_verified: false,
    sales_authorized: false,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [environment, expected] = process.argv.slice(2);
    requireValid(process.argv.length === 3 || process.argv.length === 4);
    const input = readFileSync(0, "utf8");
    requireValid(input.length < 32768);
    const rows = JSON.parse(input);
    if (expected === undefined) {
      console.log(reference(environment, rows));
    } else {
      const result = compare(environment, expected, rows);
      console.log(JSON.stringify(result));
      process.exitCode = result.catalog_matches ? 0 : 1;
    }
  } catch {
    console.error("RESTORE_REFERENCE_INVALID");
    process.exitCode = 2;
  }
}
