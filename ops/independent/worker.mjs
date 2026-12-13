import { readFileSync } from "node:fs";
import { join } from "node:path";

if (process.env.ASAAS_ENVIRONMENT !== "sandbox" || !process.env.CREDENTIALS_DIRECTORY) {
  throw new Error("Agendamento exclusivo de homologação.");
}
const token = readFileSync(join(process.env.CREDENTIALS_DIRECTORY, "worker"), "utf8").trim();
if (!/^[\x21-\x7e]{32,255}$/.test(token) || token.startsWith("$aact_")) {
  throw new Error("Token do processador inválido.");
}
const response = await fetch("http://127.0.0.1:3080/api/billing/asaas-worker", {
  method: "POST", redirect: "error", signal: AbortSignal.timeout(50000),
  headers: { Authorization: "Bearer " + token, "X-Billing-Environment": "sandbox" }
});
await response.body?.cancel();
if (!response.ok) throw new Error("Processamento pendente. HTTP " + response.status);
console.log("Processamento do Sandbox aceito.");
