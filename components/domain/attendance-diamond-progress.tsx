"use client";

import { Check, Diamond } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ATTENDANCE_DIAMOND_COUNT, ATTENDANCES_PER_DIAMOND } from "@/lib/family/stats";

type AttendanceDiamondProgressProps = {
  childName: string;
  progress: number;
};

export function AttendanceDiamondProgress({ childName, progress }: AttendanceDiamondProgressProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(false);
  const pointerFocusRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();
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
  const fills = Array.from({ length: ATTENDANCE_DIAMOND_COUNT }, (_, index) =>
    Math.max(0, Math.min(ATTENDANCES_PER_DIAMOND, attendanceCount - index * ATTENDANCES_PER_DIAMOND)),
  );

  function cancelClose() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }

  function close() {
    cancelClose();
    pinnedRef.current = false;
    setIsOpen(false);
  }

  function leaveHover() {
    cancelClose();
    if (!pinnedRef.current && document.activeElement !== triggerRef.current) {
      closeTimerRef.current = setTimeout(() => setIsOpen(false), 180);
    }
  }

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    if (!trigger || !tooltip) return;

    function position() {
      if (!trigger || !tooltip) return;
      const anchor = trigger.getBoundingClientRect();
      const box = tooltip.getBoundingClientRect();
      const left = Math.max(8, Math.min(anchor.left + anchor.width / 2 - box.width / 2, window.innerWidth - box.width - 8));
      const top = anchor.top >= box.height + 8
        ? anchor.top - box.height - 8
        : Math.min(anchor.bottom + 8, window.innerHeight - box.height - 8);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${Math.max(8, top)}px`;
      tooltip.style.visibility = "visible";
    }

    function dismiss() {
      pinnedRef.current = false;
      setIsOpen(false);
    }
    function outsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !trigger?.contains(event.target) && !tooltip?.contains(event.target)) dismiss();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        dismiss();
      }
    }

    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", outsidePointer);
    document.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", outsidePointer);
      document.removeEventListener("keydown", escape, true);
    };
  }, [isOpen, attendanceCount]);

  return (
    <>
      <button
        aria-describedby={isOpen ? tooltipId : undefined}
        aria-expanded={isOpen}
        aria-label={`${childName} 다이아몬드 진행도 보기`}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-1 transition-colors hover:bg-sky-blue/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-blue-text aria-expanded:bg-sky-blue/10"
        onBlur={() => { pointerFocusRef.current = false; close(); }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          cancelClose();
          pinnedRef.current = !pinnedRef.current;
          setIsOpen(pinnedRef.current);
        }}
        onFocus={() => {
          if (!pointerFocusRef.current) {
            cancelClose();
            setIsOpen(true);
          }
          pointerFocusRef.current = false;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") event.stopPropagation();
        }}
        onPointerDown={() => { pointerFocusRef.current = true; }}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") {
            cancelClose();
            setIsOpen(true);
          }
        }}
        onPointerLeave={leaveHover}
        ref={triggerRef}
        type="button"
      >
        <span aria-label={progressLabel} className="inline-flex shrink-0 items-center gap-1" role="img">
          {fills.map((filledAttendances, index) => (
            <span aria-hidden="true" className="relative h-5 w-5 shrink-0" key={index}>
              <Diamond className="absolute inset-0 h-5 w-5 fill-white stroke-[2.25] text-silver" />
              {filledAttendances > 0 ? (
                <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${filledAttendances / ATTENDANCES_PER_DIAMOND * 100}%` }}>
                  <Diamond className="absolute inset-0 h-5 w-5 max-w-none fill-current stroke-[2.25] text-sky-blue" />
                </span>
              ) : null}
              {filledAttendances === ATTENDANCES_PER_DIAMOND ? (
                <Check className="absolute left-1 top-1 h-3 w-3 stroke-[3] text-[#075985]" />
              ) : null}
            </span>
          ))}
        </span>
      </button>
      {isOpen ? createPortal(
        <div
          className="fixed z-[100] w-64 max-w-[calc(100vw-16px)] rounded-xl border-2 border-sky-blue/30 bg-white p-3 text-almost-black"
          id={tooltipId}
          onClick={(event) => { event.preventDefault(); event.stopPropagation(); }}
          onPointerEnter={cancelClose}
          onPointerLeave={leaveHover}
          ref={tooltipRef}
          role="tooltip"
          style={{ visibility: "hidden" }}
        >
          <p className="text-sm font-extrabold">출석 다이아몬드</p>
          <div className="mt-2 grid grid-cols-4 gap-1 text-center">
            {fills.map((count, index) => (
              <div className="rounded-lg bg-sky-blue/5 py-2" key={index}>
                <p className="text-xs font-bold text-charcoal">{index + 1}번째</p>
                <p className="mt-1 text-base font-extrabold tabular-nums text-sky-blue-text">{count}/{ATTENDANCES_PER_DIAMOND}</p>
                <p className="mt-1 text-xs font-bold text-charcoal">{count === ATTENDANCES_PER_DIAMOND ? "완성" : count > 0 ? "진행 중" : "대기"}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs font-bold text-charcoal">
            {completedDiamonds === ATTENDANCE_DIAMOND_COUNT
              ? "다이아몬드 4개 모두 완성!"
              : `다음 완성까지 ${ATTENDANCES_PER_DIAMOND - partialAttendances}회 출석`}
          </p>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
