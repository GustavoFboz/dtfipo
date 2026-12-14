// Intentionally has no backend, billing, user or storage access.
// A 200 here is a readiness probe only. It cannot acknowledge an Asaas event.
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

export function createPrelaunch(env) {
  if (Object.keys(env).some(k => /^(?:BILLING_|ASAAS_|SUPABASE_|VITE_|LOVABLE_|RESEND_|DATABASE_URL|NODE_OPTIONS|NODE_PATH)/.test(k))) {
    throw new Error("Unexpected application environment in prelaunch");
  }
  const server = createServer({ maxHeaderSize: 8192, requestTimeout: 10000, headersTimeout: 5000 }, (req, res) => {
    const reply = (status, content, headers = {}) => {
      res.writeHead(status, {
        "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "Connection": "close", ...headers
      });
      res.end(content);
    };
    if (req.headers.host !== "arcovya.com.br") return reply(421, "");
    const read = req.method === "GET" || req.method === "HEAD";
    if (read && req.url === "/_health") return reply(200, "arcovya-prelaunch-v1\n");
    if (read && req.url === "/") return reply(503, "Serviço em preparação.\n", {"Retry-After": "3600"});
    if (req.url === "/api/billing/asaas-webhook") {
      if (req.method !== "POST") return reply(405, "", { Allow: "POST" });
      return reply(503, "", { "Retry-After": "300" });
    }
    return reply(404, "");
  });
  server.on("clientError", (_error, socket) => socket.destroy());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createPrelaunch(process.env);
  server.listen(3081, "127.0.0.1");
  process.once("SIGTERM", () => server.close());
}
