import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { routerQueryGcTime } from "../src/lib/router-query-cache.ts";

export function checkRouterCache() {
  const router = readFileSync(new URL("../src/router.tsx", import.meta.url), "utf8");
  assert.match(router, /gcTime:\s*routerQueryGcTime\(desktop\)/);
  assert.equal(routerQueryGcTime(false), Infinity, "SSR must not hold a 15-minute GC timer");
  assert.equal(routerQueryGcTime(true, true), Infinity);
  assert.equal(routerQueryGcTime(false, false), 900_000, "Web cache lifetime");
  assert.equal(routerQueryGcTime(true, false), 1_800_000, "Desktop cache lifetime");
}
