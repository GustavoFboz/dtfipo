// Pinned Bun, only in the temporary unprivileged build home.
import { createHash } from "node:crypto";
import { writeFileSync, chmodSync, mkdtempSync, rmSync, renameSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const version = "1.3.14";
const name = "@oven/bun-linux-x64-baseline";
const registry = "https://registry.npmjs.org";
const target = process.argv[2];
if (process.platform !== "linux" || process.arch !== "x64" || !target) throw Error("Plataforma de compilacao nao suportada");
const tmp = mkdtempSync(join(target, ".bun-"));
try {
  const get = async url => {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error("Download Bun HTTP " + response.status);
    return response;
  };
  const meta = await (await get(registry + "/@oven%2fbun-linux-x64-baseline/" + version)).json();
  const expected = registry + "/@oven/bun-linux-x64-baseline/-/bun-linux-x64-baseline-" + version + ".tgz";
  if (meta.name !== name || meta.version !== version || meta.dist?.tarball !== expected || !/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(meta.dist?.integrity ?? "")) throw Error("Metadados inesperados do Bun");
  const bytes = Buffer.from(await (await get(expected)).arrayBuffer());
  if ("sha512-" + createHash("sha512").update(bytes).digest("base64") !== meta.dist.integrity) throw Error("Integridade SHA512 do Bun reprovada");
  const archive = join(tmp, "bun.tgz");
  writeFileSync(archive, bytes, { mode: 0o600 });
  const binary = execFileSync("tar", ["-xOzf", archive, "package/bin/bun"], { maxBuffer: 200 * 1024 * 1024 });
  const dest = join(tmp, "bun");
  writeFileSync(dest, binary, { mode: 0o700 });
  chmodSync(dest, 0o700);
  if (execFileSync(dest, ["--version"], { encoding: "utf8" }).trim() !== version) throw Error("Versao do Bun inesperada");
  renameSync(dest, join(target, "bun"));
  console.log("BUN_BOOTSTRAP_OK " + version);
} finally { rmSync(tmp, { recursive: true, force: true }); }
