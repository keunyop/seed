"use client";

import { useFamilyOpenStore } from "@/components/domain/use-family-open-store";

export function LongAbsenceNotice() {
  const { ministryGroup, longAbsenceError } = useFamilyOpenStore();
  if (ministryGroup !== "elementary" || !longAbsenceError) return null;
  return (
    <div className="mt-4 rounded-[12px] bg-[#ffe8e6] p-4 text-sm font-bold text-[#b3261e]" role="alert">
      <p>{longAbsenceError}</p>
      <button className="mt-2 min-h-11 rounded-[12px] border-2 border-[#ffc3bd] bg-white px-3 font-extrabold" onClick={() => window.location.reload()} type="button">다시 불러오기</button>
    </div>
  );
}
