import { render, screen } from "@testing-library/react";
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
