import { createHash } from "node:crypto";

// The pin is the digest of the public commercial Supabase origin, never a key.
// A server config copied from QA cannot select the destination through a request.
const commercialOriginDigest = "cfb3dccf9356b7349f4133b320da1174f49746f61ebcecf91154cc8f85730bbd";
const providerKeys = new Set([
  "ASAAS_PRODUCTION_WEBHOOK_TOKEN", "ASAAS_PRODUCTION_ENABLED",
  "ASAAS_PLAN_CHANGES_PRODUCTION_ENABLED", "ASAAS_ENVIRONMENT", "ASAAS_USER_AGENT",
]);

/** Explicit opt-in for receiving only. This cannot build an Asaas client.
 * The expected digest parameter is for offline tests. The route uses the pinned default. */
export function receiptOnlyConfig(
  request: Request,
  source: Record<string, string | undefined>,
  expectedDigest = commercialOriginDigest,
) {
  const database = source.SUPABASE_URL ?? "";
  const token = source.ASAAS_PRODUCTION_WEBHOOK_TOKEN ?? "";
  if (
    source.ARCOVYA_ASAAS_RECEIPT_ONLY !== "true" ||
    source.DF_INDEPENDENT !== "true" ||
    source.DF_PUBLIC_ORIGIN !== "https://arcovya.com.br" ||
    request.url !== "https://arcovya.com.br/api/billing/asaas-webhook" ||
    request.method !== "POST" ||
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(database) ||
    createHash("sha256").update(database).digest("hex") !== expectedDigest ||
    source.ASAAS_ENVIRONMENT !== "production" ||
    source.ASAAS_PRODUCTION_ENABLED !== "false" ||
    (source.ASAAS_PLAN_CHANGES_PRODUCTION_ENABLED ?? "false") !== "false" ||
    Object.keys(source).some((key) => /^(ASAAS_|BILLING_)/.test(key) && !providerKeys.has(key) && !!source[key]) ||
    token.length < 32 || token.length > 255 || /[^\x21-\x7e]/.test(token) ||
    token.startsWith("$aact_") || token.startsWith("sb_") ||
    token === source.SUPABASE_SERVICE_ROLE_KEY || token === source.SUPABASE_PUBLISHABLE_KEY
  ) throw new Error("RECEIPT_ONLY_CONFIGURATION_INVALID");
  return { environment: "production" as const, webhookToken: token };
}

// The existing SQL function returns true on insert and false on a duplicate.
// Neither null, a missing response nor a database error confirms persistence.
export function assertInboxReceipt(result: { data: unknown; error: unknown }) {
  if (result.error != null || typeof result.data !== "boolean") throw new Error("INBOX_WRITE_FAILED");
}
