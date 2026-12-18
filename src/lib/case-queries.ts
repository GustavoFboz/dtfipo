import { queryOptions } from "@tanstack/react-query";
import { fetchCases, fetchCaseById } from "@/lib/api";

type Scope = NonNullable<Parameters<typeof fetchCases>[0]>;

export function caseListQuery(scope: Scope, startDate?: string, endDate?: string) {
  const filters = startDate || endDate ? { startDate, endDate } : undefined;
  return queryOptions({
    queryKey: filters ? ["cases", scope, filters] : ["cases", scope],
    queryFn: () => fetchCases(scope, filters, "list"),
  });
}

export function caseDetailQuery(id: string | null) {
  return queryOptions({
    queryKey: ["case", id, "detail"],
    queryFn: () => fetchCaseById(id!),
    enabled: !!id,
    placeholderData: () => undefined,
    refetchOnMount: true,
    staleTime: 30_000,
  });
}

export function caseMatchesList(key: readonly unknown[], row: { status: string; entry_date: string }) {
  const filters = key[2] as { startDate?: string; endDate?: string } | undefined;
  if (filters?.startDate && row.entry_date < filters.startDate) return false;
  if (filters?.endDate && row.entry_date > filters.endDate) return false;
  switch (key[1]) {
    case "active": return ["em_andamento", "active"].includes(row.status);
    case "finished": return ["finalizado", "finished"].includes(row.status);
    case "archived": return row.status === "arquivado";
    case "deleted": return row.status === "cancelado";
    case "solicitacoes": return row.status === "pendente";
    default: return true;
  }
}
