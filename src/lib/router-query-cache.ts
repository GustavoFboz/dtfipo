// Each SSR request owns a QueryClient. A finite deadline retains the cache
// and keeps Node alive after the HTTP server has drained.
export function routerQueryGcTime(desktop: boolean, server = typeof window === "undefined") {
  if (server) return Infinity;
  return desktop ? 30 * 60_000 : 15 * 60_000;
}
