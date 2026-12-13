import { useStageRequirements } from "@/lib/stage-requirements";
import type { CaseRow } from "@/lib/types";

/** Server-authoritative component editing permissions; no administrator bypass. */
export function useCanEditImplantComponents(caseRow: CaseRow) {
  const r = useStageRequirements(caseRow);
  return { canEdit: r.canEditImplantComponents, requires: r.hasImplantRequirement, isAdmin: r.isAdmin, isResponsible: r.isResponsible, hasAssignees: r.hasAssignees, stage: r.stage };
}
