import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { caseDetailQuery, caseListQuery, caseMatchesList } from "./case-queries";

test("active list requests share a pending read and a fresh result", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
  let reads = 0;
  const read = () => client.fetchQuery({ ...caseListQuery("active"), queryFn: async () => { reads++; return []; } });
  await Promise.all([read(), read(), read()]);
  await read();
  expect(reads).toBe(1);
  client.clear();
});

test("period, status, and full details have distinct identities", () => {
  expect(caseListQuery("all").queryKey).toEqual(caseListQuery("all", "", "").queryKey);
  const range = caseListQuery("finished", "2026-11-01", "2026-11-30").queryKey;
  expect(range).not.toEqual(caseListQuery("finished").queryKey);
  expect(caseMatchesList(range, { status: "finished", entry_date: "2026-11-30" })).toBe(true);
  expect(caseMatchesList(range, { status: "finalizado", entry_date: "2026-12-01" })).toBe(false);
  expect(caseMatchesList(range, { status: "pendente", entry_date: "2026-11-05" })).toBe(false);
  expect(caseDetailQuery("a").queryKey).not.toEqual(caseDetailQuery("b").queryKey);
  expect(caseDetailQuery("a").queryKey).not.toEqual(caseListQuery("active").queryKey);
});

test("a realtime finish removes the active row and refreshes only the matching destination", async () => {
  const { applyCasePatchToCache } = await import("../hooks/use-cases-realtime");
  const client = new QueryClient();
  const active = caseListQuery("active").queryKey;
  const finished = caseListQuery("finished").queryKey;
  const november = caseListQuery("finished", "2026-11-01", "2026-11-30").queryKey;
  client.setQueryData(active, [{ id: "example", status: "em_andamento", entry_date: "2026-12-01" }]);
  client.setQueryData(finished, []);
  client.setQueryData(november, []);
  applyCasePatchToCache(client, { id: "example", status: "finalizado" });
  expect(client.getQueryData(active)).toEqual([]);
  expect(client.getQueryState(finished).isInvalidated).toBe(true);
  expect(client.getQueryState(november).isInvalidated).toBe(false);
  client.clear();
});
