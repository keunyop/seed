import { Check, Diamond } from "lucide-react";
import { ATTENDANCE_DIAMOND_COUNT, ATTENDANCES_PER_DIAMOND } from "@/lib/family/stats";

type AttendanceDiamondProgressProps = {
  childName: string;
  progress: number;
};

export function AttendanceDiamondProgress({ childName, progress }: AttendanceDiamondProgressProps) {
  const attendanceCount = Math.max(
    0,
    Math.min(ATTENDANCE_DIAMOND_COUNT * ATTENDANCES_PER_DIAMOND, Math.floor(progress)),
  );
  const completedDiamonds = Math.floor(attendanceCount / ATTENDANCES_PER_DIAMOND);
  const partialAttendances = attendanceCount % ATTENDANCES_PER_DIAMOND;
  const progressLabel = [
    `${childName} 출석 ${attendanceCount}회`,
    `다이아몬드 ${completedDiamonds}개 완성`,
    partialAttendances > 0 ? `다음 다이아몬드 ${partialAttendances}/${ATTENDANCES_PER_DIAMOND}` : "",
  ].filter(Boolean).join(", ");

  return (
    <span
      aria-label={progressLabel}
      className="inline-flex shrink-0 items-center gap-1"
      role="img"
    >
      {Array.from({ length: ATTENDANCE_DIAMOND_COUNT }, (_, index) => {
        const filledAttendances = Math.max(
          0,
          Math.min(ATTENDANCES_PER_DIAMOND, attendanceCount - index * ATTENDANCES_PER_DIAMOND),
        );

        return (
          <span aria-hidden="true" className="relative h-5 w-5 shrink-0" key={index}>
            <Diamond className="absolute inset-0 h-5 w-5 fill-white stroke-[2.25] text-silver" />
            {filledAttendances > 0 ? (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${(filledAttendances / ATTENDANCES_PER_DIAMOND) * 100}%` }}
              >
                <Diamond className="absolute inset-0 h-5 w-5 max-w-none fill-current stroke-[2.25] text-sky-blue" />
              </span>
            ) : null}
            {filledAttendances === ATTENDANCES_PER_DIAMOND ? (
              <Check className="absolute left-1 top-1 h-3 w-3 stroke-[3] text-[#075985]" />
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
