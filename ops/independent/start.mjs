import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import process from "node:process";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
if (Number(process.versions.node.split(".")[0]) < 22) throw Error("Use Node.js 22 ou 24.");
if (existsSync("staging.env")) process.loadEnvFile("staging.env");
const config = JSON.parse(readFileSync("public-config.json", "utf8"));
const target = "https://mylgxndzyojzvbitotal.supabase.co";
const env = process.env;
if (config.url !== target || (env.SUPABASE_URL && env.SUPABASE_URL !== target) ||
    !/^sb_publishable_[\w-]{20,}$/.test(config.key)) throw Error("Projeto de homologação inválido.");
if ((env.ASAAS_ENVIRONMENT && env.ASAAS_ENVIRONMENT !== "sandbox") ||
    env.ASAAS_PRODUCTION_ENABLED === "true" || env.ASAAS_PLAN_CHANGES_PRODUCTION_ENABLED === "true" ||
    Object.keys(env).some(k => /^(ASAAS|BILLING)_PRODUCTION_(API_KEY|WEBHOOK_TOKEN|WORKER_TOKEN|REPLAY_TOKEN)$/.test(k) && env[k]) ||
    (env.ASAAS_API_KEY && !env.ASAAS_API_KEY.startsWith("$aact_hmlg_"))) throw Error("Produção bloqueada nesta versão.");
const origin = env.DF_PUBLIC_ORIGIN;
if (origin && (!/^https:\/\/[a-z0-9.-]+$/.test(origin) || new URL(origin).origin !== origin ||
    /\.(lovable\.app|supabase\.co)$/.test(origin))) throw Error("Endereço de homologação inválido.");
const port = env.PORT || "3080";
if (!/^[0-9]{4,5}$/.test(port) || +port < 1024 || +port > 65535) throw Error("Porta local inválida.");
if (env.SUPABASE_SERVICE_ROLE_KEY && !env.SUPABASE_SERVICE_ROLE_KEY.startsWith("sb_secret_")) throw Error("Use a chave de servidor nova do projeto de homologação.");
Object.assign(env,{NODE_ENV:"production",DF_INDEPENDENT:"true",SUPABASE_URL:target,
  SUPABASE_PUBLISHABLE_KEY:config.key, ASAAS_ENVIRONMENT:"sandbox",ASAAS_PRODUCTION_ENABLED:"false",
  ASAAS_PLAN_CHANGES_PRODUCTION_ENABLED:"false",HOST:"127.0.0.1",NITRO_HOST:"127.0.0.1",PORT:port,NITRO_PORT:port});
delete env.LOVABLE_API_KEY;
if (!env.SUPABASE_SERVICE_ROLE_KEY) console.warn("Modo parcial. Administração e cobrança exigem configuração privada.");
await import("./server/index.mjs");
