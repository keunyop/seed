import { z } from "zod";
import type { FamilyChild } from "@/lib/family/types";

export const longAbsenceStatesSchema = z.array(z.object({
  child_id: z.string().min(1),
  is_long_term_absent: z.boolean(),
  consecutive_absence_weeks: z.number().int().nonnegative(),
  as_of_date: z.iso.date(),
}));

export type ChildLongAbsenceState = z.infer<typeof longAbsenceStatesSchema>[number];

export function applyLongAbsenceStates(children: FamilyChild[], states: ChildLongAbsenceState[]) {
  const byId = new Map(states.map((state) => [state.child_id, state]));
  return children.map((child) => {
    const state = byId.get(child.id);
    return state ? {
      ...child,
      isLongTermAbsent: state.is_long_term_absent,
      consecutiveAbsenceWeeks: state.consecutive_absence_weeks,
      longAbsenceAsOfDate: state.as_of_date,
    } : child;
  });
}
