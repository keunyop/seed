import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useCallback, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LongAbsenceChart } from "./long-absence-chart";
import { ReportDetailModal } from "./report-detail-modal";

describe("LongAbsenceChart", () => {
  it("shows an empty roster without an invalid chart segment and keeps the empty list available", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { container } = render(<LongAbsenceChart longAbsentCount={0} onSelect={onSelect} totalCount={0} />);

    expect(screen.getByRole("region", { name: "아이 현황" })).toBeVisible();
    expect(screen.getByText("등록된 아이가 없습니다.")).toBeVisible();
    expect(container.querySelector("[data-long-absence-segment]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "장결 0명, 명단 보기" }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("uses the long-absence share of the total and opens the list from the segment or keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { container } = render(<LongAbsenceChart longAbsentCount={3} onSelect={onSelect} totalCount={8} />);
    const segment = container.querySelector("[data-long-absence-segment]");
    const legend = screen.getByRole("button", { name: "장결 3명, 명단 보기" });

    expect(screen.getByText("5명")).toBeVisible();
    expect(segment).toHaveAttribute("stroke-dasharray", "37.5 100");
    await user.click(segment!);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(legend).toHaveFocus();
    expect(legend).toHaveAttribute("aria-haspopup", "dialog");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(2);
    await user.keyboard(" ");
    expect(onSelect).toHaveBeenCalledTimes(3);
  });

  it("fills the complete ring when all children are long absent", () => {
    const { container } = render(<LongAbsenceChart longAbsentCount={5} onSelect={vi.fn()} totalCount={5} />);

    expect(screen.getByText("0명")).toBeVisible();
    expect(screen.getByRole("button", { name: "장결 5명, 명단 보기" })).toBeVisible();
    expect(container.querySelector("[data-long-absence-segment]")).toHaveAttribute("stroke-dasharray", "100 100");
  });

  it("returns focus to the keyboard action after a pointer selection opens and closes the existing report modal", async () => {
    const user = userEvent.setup();

    function Harness() {
      const [open, setOpen] = useState(false);
      const onClose = useCallback(() => setOpen(false), []);
      return (
        <>
          <LongAbsenceChart longAbsentCount={1} onSelect={() => setOpen(true)} totalCount={2} />
          {open ? (
            <ReportDetailModal
              copyText="장결 아이"
              emptyMessage="명단 없음"
              items={[]}
              onClose={onClose}
              title="장결 아이"
            />
          ) : null}
        </>
      );
    }

    const { container } = render(<Harness />);
    await user.click(container.querySelector("[data-long-absence-segment]")!);
    expect(screen.getByRole("dialog", { name: "장결 아이" })).toBeVisible();
    expect(screen.getByRole("button", { name: "통계 상세 닫기" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "장결 1명, 명단 보기" })).toHaveFocus();
  });
});
