"use client";

import { ChevronRight } from "lucide-react";
import { useId, useRef } from "react";

type LongAbsenceChartProps = {
  totalCount: number;
  longAbsentCount: number;
  onSelect: () => void;
};

export function LongAbsenceChart({ totalCount, longAbsentCount, onSelect }: LongAbsenceChartProps) {
  const titleId = useId();
  const legendRef = useRef<HTMLButtonElement>(null);
  const otherCount = totalCount - longAbsentCount;
  const absentPercent = totalCount > 0 ? (longAbsentCount / totalCount) * 100 : 0;

  function selectSegment() {
    // The native legend button is also the keyboard entry point and modal return target.
    legendRef.current?.focus();
    onSelect();
  }

  return (
    <section aria-labelledby={titleId} className="rounded-[12px] border-2 border-cloud-gray p-4 sm:p-6">
      <h2 className="text-xl font-extrabold text-almost-black" id={titleId}>아이 현황</h2>
      <p className="mt-1 text-sm font-bold text-graphite">현재 등록된 초등부 아이</p>

      <div className="mt-5 flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-8">
        <div className="relative h-44 w-44 shrink-0">
          <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 192 192">
            <circle
              className={totalCount > 0 ? "stroke-duo-green" : "stroke-cloud-gray"}
              cx="96"
              cy="96"
              fill="none"
              r="72"
              strokeWidth="26"
            />
            {longAbsentCount > 0 ? (
              <circle
                className="cursor-pointer stroke-sky-blue transition-colors hover:stroke-sky-blue-text"
                cx="96"
                cy="96"
                data-long-absence-segment=""
                fill="none"
                onClick={selectSegment}
                pathLength="100"
                r="72"
                strokeDasharray={`${absentPercent} 100`}
                strokeWidth="26"
                transform="rotate(-90 96 96)"
              />
            ) : null}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-sm font-bold text-graphite">전체 아이</span>
            <span className="mt-1 text-3xl font-extrabold tabular-nums text-almost-black">
              {totalCount}<span className="ml-1 text-base">명</span>
            </span>
          </div>
        </div>

        <div className="grid w-full max-w-72 gap-2">
          <div className="flex min-h-12 items-center gap-3 px-3">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-duo-green" />
            <span className="flex-1 text-sm font-bold text-charcoal">장결 제외</span>
            <span className="text-lg font-extrabold tabular-nums text-almost-black">{otherCount}명</span>
          </div>
          <button
            aria-haspopup="dialog"
            aria-label={`장결 ${longAbsentCount}명, 명단 보기`}
            className="flex min-h-12 items-center gap-3 rounded-[12px] border-2 border-sky-blue/30 bg-sky-blue/5 px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-blue-text"
            onClick={onSelect}
            ref={legendRef}
            type="button"
          >
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-sky-blue" />
            <span className="flex-1 text-sm font-extrabold text-sky-blue-text">장결</span>
            <span className="text-lg font-extrabold tabular-nums text-sky-blue-text">{longAbsentCount}명</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-sky-blue-text" />
          </button>
          <p className="px-3 text-xs font-bold leading-relaxed text-graphite">
            {totalCount === 0 ? "등록된 아이가 없습니다." : "장결을 누르면 아이 명단을 볼 수 있어요."}
          </p>
        </div>
      </div>
    </section>
  );
}
