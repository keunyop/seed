import userEvent from "@testing-library/user-event";
﻿import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AttendanceDiamondProgress } from "./attendance-diamond-progress";

function getFillWidths() {
  return Array.from(screen.getByRole("img").querySelectorAll<HTMLElement>("span[style]")).map(
    (element) => parseFloat(element.style.width),
  );
}

describe("AttendanceDiamondProgress", () => {
  it.each([
    [0, 0, 0], [1, 0, 1], [6, 0, 6], [7, 1, 0], [8, 1, 1],
    [14, 2, 0], [21, 3, 0], [27, 3, 6], [28, 4, 0], [35, 4, 0],
  ])("shows progress and completion checks at %i attendances", (count, completed, partial) => {
    render(<AttendanceDiamondProgress childName="테스트" progress={count} />);

    const name = `테스트 출석 ${Math.min(count, 28)}회, 다이아몬드 ${completed}개 완성`
      + (partial ? `, 다음 다이아몬드 ${partial}/7` : "");
    const progress = screen.getByRole("img", { name });
    expect(progress).toBeVisible();
    expect(progress.children).toHaveLength(4);
    expect(progress.firstElementChild).toHaveClass("h-5", "w-5");
    const widths = getFillWidths();
    expect(widths.slice(0, completed)).toEqual(Array(completed).fill(100));
    expect(widths).toHaveLength(completed + (partial ? 1 : 0));
    if (partial) expect(widths.at(-1)).toBeCloseTo(partial / 7 * 100);
    expect(progress.querySelectorAll(".lucide-check")).toHaveLength(completed);
  });

  it("removes the completion check when attendance is undone", () => {
    const { rerender } = render(<AttendanceDiamondProgress childName="테스트" progress={7} />);
    expect(screen.getByRole("img").querySelectorAll(".lucide-check")).toHaveLength(1);

    rerender(<AttendanceDiamondProgress childName="테스트" progress={6} />);
    expect(screen.getByRole("img", { name: /다음 다이아몬드 6\/7/ }).querySelectorAll(".lucide-check")).toHaveLength(0);
    expect(getFillWidths()[0]).toBeCloseTo(6 / 7 * 100);
  });
});


describe("attendance diamond details", () => {
  it("shows every diamond count and updates the open tooltip", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AttendanceDiamondProgress childName="테스트" progress={10} />);
    const trigger = screen.getByRole("button", { name: "테스트 다이아몬드 진행도 보기" });
    await user.click(trigger);
    let tooltip = screen.getByRole("tooltip");
    expect(within(tooltip).getByText("7/7")).toBeVisible();
    expect(within(tooltip).getByText("3/7")).toBeVisible();
    expect(within(tooltip).getAllByText("0/7")).toHaveLength(2);
    expect(within(tooltip).getByText("다음 완성까지 4회 출석")).toBeVisible();
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
    rerender(<AttendanceDiamondProgress childName="테스트" progress={28} />);
    tooltip = screen.getByRole("tooltip");
    expect(within(tooltip).getAllByText("7/7")).toHaveLength(4);
    expect(within(tooltip).getByText("다이아몬드 4개 모두 완성!")).toBeVisible();
  });

  it("supports hover into the tooltip and dismisses when leaving", async () => {
    const user = userEvent.setup();
    render(<AttendanceDiamondProgress childName="테스트" progress={0} />);
    const trigger = screen.getByRole("button");
    await user.hover(trigger);
    const tooltip = screen.getByRole("tooltip");
    expect(within(tooltip).getAllByText("0/7")).toHaveLength(4);
    await user.hover(tooltip);
    await new Promise((resolve) => setTimeout(resolve, 220));
    expect(tooltip).toBeVisible();
    await user.unhover(tooltip);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  });

  it("opens on keyboard focus and supports Escape, Enter and focus exit", async () => {
    const user = userEvent.setup();
    render(<><AttendanceDiamondProgress childName="테스트" progress={6} /><button>다음</button></>);
    await user.tab();
    expect(screen.getByRole("tooltip")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /진행도 보기/ })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("tooltip")).toBeVisible();
    await user.tab();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("toggles on touch and closes on an outside press without reopening on focus", () => {
    render(<AttendanceDiamondProgress childName="테스트" progress={1} />);
    const trigger = screen.getByRole("button");
    fireEvent.pointerDown(trigger, { pointerType: "touch" });
    fireEvent.focus(trigger);
    fireEvent.click(trigger);
    expect(screen.getByRole("tooltip")).toBeVisible();
    fireEvent.click(trigger);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("keeps separate children details independent", async () => {
    const user = userEvent.setup();
    render(<><AttendanceDiamondProgress childName="첫째" progress={2} /><AttendanceDiamondProgress childName="둘째" progress={5} /></>);
    await user.click(screen.getByRole("button", { name: "첫째 다이아몬드 진행도 보기" }));
    await user.click(screen.getByRole("button", { name: "둘째 다이아몬드 진행도 보기" }));
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
    expect(within(screen.getByRole("tooltip")).getByText("5/7")).toBeVisible();
  });
});
