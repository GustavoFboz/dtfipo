import { useQuery } from "@tanstack/react-query";
import type { CaseRow } from "@/lib/types";
import { caseDetailQuery } from "@/lib/case-queries";
import { CaseLoadDialog } from "./CaseLoadDialog";
import { NewCaseDialog } from "./NewCaseDialog";

type Props = {
  caseRow: CaseRow | null;
  requestedId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditCaseDialog({ caseRow, requestedId, open, onOpenChange }: Props) {
  const id = requestedId ?? caseRow?.id ?? null;
  const detail = useQuery({ ...caseDetailQuery(id), enabled: open && !!id });
  if (!id || !open) return null;
  if (!detail.data) return <CaseLoadDialog open={open} onOpenChange={onOpenChange}
    loading={detail.isPending} retry={() => void detail.refetch()} />;

  return (
    <NewCaseDialog
      editCase={detail.data}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
}
