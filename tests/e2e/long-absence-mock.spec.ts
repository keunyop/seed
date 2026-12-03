import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ORGANIZATION_ID = "00000000-0000-0000-0000-000000000001";
const AS_OF_DATE = "2026-09-09";
const CREATED_AT = "2026-01-01T00:00:00.000Z";

type AbsenceState = {
  child_id: string;
  is_long_term_absent: boolean;
  consecutive_absence_weeks: number;
  as_of_date: string;
};
type Mutation = { table: string; method: string; body: Record<string, unknown> };

async function installMock(page: Page, options: {
  failFirstManual?: boolean;
  failFirstInactive?: boolean;
  inactiveIds?: string[];
  withHistory?: boolean;
} = {}) {
  const states: Record<string, AbsenceState> = Object.fromEntries([
    ["child-present", false, 3],
    ["child-absent", true, 8],
    ["child-other", true, 12],
  ].map(([id, absent, weeks]) => [String(id), {
    child_id: String(id),
    is_long_term_absent: Boolean(absent),
    consecutive_absence_weeks: Number(weeks),
    as_of_date: AS_OF_DATE,
  }]));
  const mutations: Mutation[] = [];
  const unexpectedRequests: string[] = [];
  const records: Record<string, unknown>[] = [];
  const sessions: Record<string, unknown>[] = [];
  const inactiveStates = Object.fromEntries(Object.keys(states).map((childId) => [childId, options.inactiveIds?.includes(childId) ?? false]));
  let shouldFailManual = options.failFirstManual ?? false;
  let shouldFailInactive = options.failFirstInactive ?? false;
  if (options.withHistory) {
    sessions.push({
      id: "session-history", organization_id: ORGANIZATION_ID, ministry_group: "elementary", session_date: "2026-08-30",
      note: "", share_with_pastor: false, saved_at: "2026-08-30T19:00:00.000Z", created_at: CREATED_AT, updated_at: CREATED_AT,
    });
    records.push({
      id: "record-history", organization_id: ORGANIZATION_ID, ministry_group: "elementary", session_id: "session-history",
      child_id: "child-absent", status: "present", qt_completed: true, note: null, created_at: CREATED_AT, updated_at: CREATED_AT,
    });
    states["child-absent"].consecutive_absence_weeks = 1;
  }

  await page.clock.setFixedTime(new Date("2026-09-09T12:00:00-07:00"));
  await page.addInitScript(() => {
    localStorage.setItem("seed-current-teacher-v1:elementary", "teacher-seed");
    localStorage.setItem("seed-current-teacher-v1:awana", "teacher-awana");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (window as Window & { copiedLongAbsenceList?: string }).copiedLongAbsenceList = value;
        },
      },
    });
  });

  await page.route("**/rest/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split("/").at(-1) ?? "";
    const method = request.method();
    const group = url.searchParams.get("ministry_group") === "eq.awana" ? "awana" : "elementary";
    const common = { organization_id: ORGANIZATION_ID, ministry_group: group, created_at: CREATED_AT, updated_at: CREATED_AT };
    const json = (value: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(value) });

    if (method === "GET" && table === "get_child_long_absence_states") {
      const childId = url.searchParams.get("p_child_id");
      return json(childId ? [states[childId]].filter(Boolean) : Object.values(states));
    }

    if (method === "GET") {
      if (url.searchParams.get("organization_id") !== `eq.${ORGANIZATION_ID}` || !url.searchParams.has("ministry_group")) {
        unexpectedRequests.push(`unscoped GET ${table}`);
      }
      if (table === "teachers") return json([{
        ...common, id: group === "awana" ? "teacher-awana" : "teacher-seed", name: "새싹 선생님",
        photo_data_url: null, birth_date: null, birth_month: 1, birth_day: 1, phone: null,
        is_admin: true, is_active: true, sort_order: 0,
      }]);
      if (table === "classes") return json([
        { ...common, id: "class-seed", name: "새싹반", teacher_id: group === "awana" ? "teacher-awana" : "teacher-seed", sort_order: 0 },
        { ...common, id: "class-other", name: "열매반", teacher_id: null, sort_order: 1 },
      ]);
      if (table === "children") {
        const children = group === "awana"
          ? [{ id: "child-awana", name: "어와나아이", classId: "class-seed", active: true }]
          : [
            { id: "child-present", name: "김출석", classId: "class-seed", active: true },
            { id: "child-absent", name: "박장결", classId: "class-seed", active: true },
            { id: "child-other", name: "이장결", classId: "class-other", active: true },
            { id: "child-archived", name: "최보관", classId: "class-seed", active: false },
          ];
        return json(children.map((child, index) => ({
          ...common, id: child.id, name: child.name, class_id: child.classId,
          photo_data_url: null, gender: "unspecified", birth_date: null,
          birth_year: null, birth_month: null, birth_day: null, address: null, email: null,
          registered_at: "2026-01-01", notes: null, is_active: child.active, is_inactive: inactiveStates[child.id] ?? false, sort_order: index,
        })));
      }
      if (table === "attendance_sessions") return json(group === "elementary" ? sessions : []);
      if (table === "attendance_records") return json(group === "elementary" ? records : []);
      if (table === "attendance_memos" || table === "child_parents") return json([]);
      unexpectedRequests.push(`GET ${table}`);
      return json([]);
    }

    const body = request.postDataJSON() as Record<string, unknown>;
    mutations.push({ table, method, body });
    if (method === "POST" && table === "set_child_long_absence") {
      if (shouldFailManual) {
        shouldFailManual = false;
        return json({ message: "temporary failure" }, 500);
      }
      const childId = String(body.p_child_id);
      const state = states[childId];
      if (!state || typeof body.p_is_long_term_absent !== "boolean") return json({ message: "invalid child" }, 400);
      state.is_long_term_absent = body.p_is_long_term_absent;
      if (!body.p_is_long_term_absent) state.consecutive_absence_weeks = 0;
      return json([state]);
    }
    if (method === "POST" && table === "set_child_inactive") {
      if (shouldFailInactive) {
        shouldFailInactive = false;
        return json({ message: "temporary inactive failure" }, 500);
      }
      const childId = String(body.p_child_id);
      if (!(childId in inactiveStates) || typeof body.p_is_inactive !== "boolean") return json({ message: "invalid child" }, 400);
      inactiveStates[childId] = body.p_is_inactive;
      return json([{ child_id: childId, is_inactive: inactiveStates[childId] }]);
    }
    if (method === "POST" && table === "organizations") {
      if (body.id !== ORGANIZATION_ID) unexpectedRequests.push("unexpected organization");
      return json([], 201);
    }
    if (method === "POST" && table === "attendance_sessions") {
      const existing = sessions.find((session) => session.session_date === body.session_date);
      if (existing) return json({ id: existing.id }, 201);
      const session = { ...body, id: `session-${String(body.session_date)}`, created_at: CREATED_AT, updated_at: CREATED_AT };
      sessions.push(session);
      return json({ id: session.id }, 201);
    }
    if (method === "POST" && table === "attendance_records") {
      records.push({ ...body, id: `record-${records.length}`, created_at: CREATED_AT, updated_at: CREATED_AT });
      if (body.status === "present" && states[String(body.child_id)]) {
        states[String(body.child_id)].is_long_term_absent = false;
        states[String(body.child_id)].consecutive_absence_weeks = 0;
      }
      return json([], 201);
    }
    unexpectedRequests.push(`${method} ${table}`);
    return json({ message: "unexpected write" }, 405);
  });
  return { states, inactiveStates, mutations, unexpectedRequests, records };
}

async function expectRosterCheckboxesAtRight(page: Page) {
  for (const name of ["장결포함", "장결"]) {
    const checkbox = page.getByRole("checkbox", { name, exact: true });
    if (await checkbox.count() === 0) continue;
    const bounds = await checkbox.evaluate((input) => {
      const label = input.closest("label")!;
      const labelRect = label.getBoundingClientRect();
      const headerRect = label.parentElement!.getBoundingClientRect();
      return { right: labelRect.right, headerRight: headerRect.right, height: labelRect.height };
    });
    expect(Math.abs(bounds.right - bounds.headerRight)).toBeLessThanOrEqual(2);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
  }
}

async function captureResponsive(page: Page, testInfo: TestInfo, name: string) {
  const viewport = page.viewportSize()!;
  const capture = async () => {
    await expectRosterCheckboxesAtRight(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const imageName = `${name}-${page.viewportSize()!.width}.png`;
    const imagePath = testInfo.outputPath(imageName);
    await page.screenshot({ path: imagePath, fullPage: true });
    await testInfo.attach(imageName, { path: imagePath, contentType: "image/png" });
  };
  await capture();
  if (viewport.width < 600) {
    await page.setViewportSize({ width: 360, height: 800 });
    await expectRosterCheckboxesAtRight(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (testInfo.project.name === "chromium-mobile") await capture();
    await page.setViewportSize(viewport);
  }
}

async function openChild(page: Page, name: string) {
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name, exact: true }) }).click();
  const dialog = page.getByRole("dialog", { name: `${name} 상세정보`, exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("long absence roster and children filters compose with class and name", async ({ page }, testInfo) => {
  const mock = await installMock(page);
  await page.goto("/attendance");
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 1", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "장결포함" })).not.toBeChecked();
  await expect(page.getByRole("heading", { name: "김출석", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "박장결", exact: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "장결포함" }).check();
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 3", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "최보관", exact: true })).toHaveCount(0);
  await captureResponsive(page, testInfo, "long-absence-attendance");
  await page.getByRole("button", { name: "월간 현황", exact: true }).click();
  await page.getByRole("combobox", { name: "반", exact: true }).selectOption("all");
  await expect(page.getByRole("checkbox", { name: "장결포함" })).toBeChecked();
  await expect(page.locator("details")).toHaveCount(3);
  await page.getByRole("checkbox", { name: "장결포함" }).uncheck();
  await expect(page.locator("details")).toHaveCount(1);
  await expect(page.locator("details").getByRole("heading", { name: "김출석", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "반", exact: true }).selectOption("class-other");
  await expect(page.locator("details")).toHaveCount(0);
  await expect(page.getByText("장결을 제외한 아이가 없습니다. 장결포함을 체크해 명단을 확인하세요.")).toBeVisible();
  await page.getByRole("checkbox", { name: "장결포함" }).check();
  await expect(page.locator("details")).toHaveCount(1);
  await expect(page.locator("details").getByRole("heading", { name: "이장결", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "일별 체크", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "장결포함" })).toBeChecked();
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 1", exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "장결포함" }).uncheck();
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 0", exact: true })).toBeVisible();
  await expect(page.getByText("장결을 제외한 아이가 없습니다. 장결포함을 체크해 명단을 확인하세요.")).toBeVisible();

  await page.getByRole("link", { name: "아이들", exact: true }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 3명", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "장결", exact: true })).not.toBeChecked();
  await page.getByRole("checkbox", { name: "장결", exact: true }).check();
  await expect(page.getByRole("heading", { name: "등록된 아이 2명", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "반 필터" }).selectOption("class-other");
  await expect(page.getByRole("heading", { name: "등록된 아이 1명", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "이장결", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "이름 필터" }).fill("박");
  await expect(page.getByText("조건에 맞는 아이가 없습니다.")).toBeVisible();
  await page.getByRole("button", { name: "필터 초기화" }).click();
  await expect(page.getByRole("textbox", { name: "이름 필터" })).toHaveValue("");
  await expect(page.getByRole("checkbox", { name: "장결", exact: true })).not.toBeChecked();
  await expect(page.getByRole("combobox", { name: "반 필터" })).toHaveValue("all");
  await expect(page.getByRole("heading", { name: "박장결", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "이름 필터" }).fill("");
  await captureResponsive(page, testInfo, "long-absence-children");
  await page.getByRole("link", { name: "설정", exact: true }).click();
  const openClass = page.getByRole("button", { name: /상세정보 열기/ }).first();
  await openClass.focus();
  await page.keyboard.press("Enter");
  const classDialog = page.getByRole("dialog");
  await expect(classDialog.getByRole("button", { name: /닫기/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(classDialog.getByRole("textbox", { name: "반 이름" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(openClass).toBeFocused();
  expect(mock.mutations).toEqual([]);
  expect(mock.unexpectedRequests).toEqual([]);
});

test("manual long absence retains a failed draft, retries and persists check and reset", async ({ page }, testInfo) => {
  const mock = await installMock(page, { failFirstManual: true });
  await page.goto("/children");
  let dialog = await openChild(page, "김출석");
  await dialog.getByRole("textbox", { name: "이름", exact: true }).fill("수정 중인 이름");
  await dialog.getByRole("checkbox", { name: "장기결석" }).check();
  await expect(dialog.getByRole("alert")).toContainText("장결 상태를 저장하지 못했습니다.");
  await expect(dialog.getByRole("checkbox", { name: "장기결석" })).toBeChecked();
  await expect(dialog.getByRole("textbox", { name: "이름", exact: true })).toHaveValue("수정 중인 이름");
  expect(mock.states["child-present"].is_long_term_absent).toBe(false);
  await dialog.getByRole("button", { name: "장결 다시 저장" }).click();
  await expect(dialog.getByText("장결 상태가 바로 저장되었습니다.")).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "이름", exact: true })).toHaveValue("수정 중인 이름");
  await captureResponsive(page, testInfo, "long-absence-detail");
  await dialog.getByRole("button", { name: "김출석 상세정보 닫기" }).click();
  await page.reload();
  dialog = await openChild(page, "김출석");
  await expect(dialog.getByRole("checkbox", { name: "장기결석" })).toBeChecked();
  await expect(dialog.getByRole("textbox", { name: "이름", exact: true })).toHaveValue("김출석");
  await dialog.getByRole("checkbox", { name: "장기결석" }).uncheck();
  await expect(dialog.getByText("현재 연속 결석 0주")).toBeVisible();
  await expect(dialog.getByText("장결 상태가 바로 저장되었습니다.")).toBeVisible();
  await dialog.getByRole("button", { name: "김출석 상세정보 닫기" }).click();
  await page.reload();
  dialog = await openChild(page, "김출석");
  await expect(dialog.getByRole("checkbox", { name: "장기결석" })).not.toBeChecked();
  await expect(dialog.getByText("현재 연속 결석 0주")).toBeVisible();
  expect(mock.mutations).toEqual([
    { table: "set_child_long_absence", method: "POST", body: { p_child_id: "child-present", p_is_long_term_absent: true } },
    { table: "set_child_long_absence", method: "POST", body: { p_child_id: "child-present", p_is_long_term_absent: true } },
    { table: "set_child_long_absence", method: "POST", body: { p_child_id: "child-present", p_is_long_term_absent: false } },
  ]);
  expect(mock.unexpectedRequests).toEqual([]);
});

test("attendance clears long absence and resets its count across reload", async ({ page }) => {
  const mock = await installMock(page);
  await page.goto("/attendance");
  await page.getByRole("textbox", { name: "날짜", exact: true }).fill("2026-09-06");
  await page.getByRole("checkbox", { name: "장결포함" }).check();
  const row = page.locator("article").filter({ has: page.getByRole("heading", { name: "박장결", exact: true }) });
  await expect(row.getByLabel("장기결석", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "출석", exact: true }).click();
  await expect(row.getByText("저장됨", { exact: true })).toBeVisible();
  await expect(row.getByLabel("장기결석", { exact: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "장결포함" }).uncheck();
  await expect(page.getByRole("heading", { name: "출석 1 / 전체 2", exact: true })).toBeVisible();
  await row.getByRole("button", { name: "박장결 상세정보" }).click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.getByText("현재 연속 결석 0주")).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "장기결석" })).not.toBeChecked();
  await page.reload();
  await expect(page.getByRole("heading", { name: "박장결", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "아이들", exact: true }).click();
  dialog = await openChild(page, "박장결");
  await expect(dialog.getByRole("checkbox", { name: "장기결석" })).not.toBeChecked();
  await expect(dialog.getByText("현재 연속 결석 0주")).toBeVisible();
  expect(mock.states["child-absent"]).toMatchObject({ is_long_term_absent: false, consecutive_absence_weeks: 0 });
  expect(mock.mutations.map(({ table }) => table)).toEqual(["organizations", "attendance_sessions", "attendance_records"]);
  expect(mock.mutations[0].body).toEqual({ id: ORGANIZATION_ID, slug: "default", name: "밴쿠버한인침례교회", department: "초등부 · AWANA" });
  expect(mock.mutations[2].body).toMatchObject({ organization_id: ORGANIZATION_ID, ministry_group: "elementary", child_id: "child-absent", status: "present" });
  expect(mock.unexpectedRequests).toEqual([]);
});

test("long absence donut opens weekly-style list and copy while AWANA hides the feature", async ({ page }, testInfo) => {
  const mock = await installMock(page);
  await page.goto("/reports");
  const chart = page.getByRole("region", { name: "아이 현황" });
  await expect(chart.getByRole("button", { name: "장결 2명, 명단 보기" })).toBeVisible();
  await captureResponsive(page, testInfo, "long-absence-report");
  const segment = chart.locator("[data-long-absence-segment]");
  const bounds = (await segment.boundingBox())!;
  await segment.click({ position: { x: bounds.width / 2 + 4, y: 2 } });
  const dialog = page.getByRole("dialog", { name: "장결 아이" });
  await expect(dialog.getByText("전체 3명 중 장결 2명")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "아바타", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("img", { name: "박장결 아바타" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "이장결 아바타" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "최보관 아바타" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "목록", exact: true }).click();
  await expect(dialog.getByText("박장결", { exact: true })).toBeVisible();
  await expect(dialog.getByText("새싹반", { exact: true })).toBeVisible();
  await captureResponsive(page, testInfo, "long-absence-report-list");
  await dialog.getByRole("button", { name: "명단 복사" }).click();
  await expect(dialog.getByRole("button", { name: "복사됨" })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { copiedLongAbsenceList?: string }).copiedLongAbsenceList))
    .toBe("장결 아이\n박장결 - 새싹반\n이장결 - 열매반");
  await dialog.getByRole("button", { name: "통계 상세 닫기" }).click();
  await expect(chart.getByRole("button", { name: "장결 2명, 명단 보기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "AWANA", exact: true }).click();
  await expect(page.getByRole("heading", { name: "월별 암송 완료자" })).toBeVisible();
  await expect(chart).toHaveCount(0);
  await page.getByRole("link", { name: "아이들", exact: true }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 1명", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "장결", exact: true })).toHaveCount(0);
  const awanaDialog = await openChild(page, "어와나아이");
  await expect(awanaDialog.getByRole("checkbox", { name: "장기결석" })).toHaveCount(0);
  await expect(awanaDialog.getByRole("checkbox", { name: "비활동", exact: true })).toHaveCount(0);
  await awanaDialog.getByRole("button", { name: "어와나아이 상세정보 닫기" }).click();
  await page.getByRole("link", { name: "출석", exact: true }).click();
  await expect(page.getByRole("heading", { name: "어와나아이", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "장결포함" })).toHaveCount(0);
  expect(mock.mutations).toEqual([]);
  expect(mock.unexpectedRequests).toEqual([]);
});

test("inactive status retries independently and persists while its child stays last outside registration totals", async ({ page }, testInfo) => {
  const mock = await installMock(page, { failFirstInactive: true });
  await page.goto("/children");
  let dialog = await openChild(page, "김출석");
  const longAbsence = dialog.getByRole("checkbox", { name: "장기결석", exact: true });
  const inactive = dialog.getByRole("checkbox", { name: "비활동", exact: true });
  await expect(longAbsence).not.toBeChecked();
  await expect(inactive).not.toBeChecked();
  await dialog.getByRole("textbox", { name: "이름", exact: true }).fill("저장하지 않은 이름");
  await inactive.check();
  await expect(dialog.getByRole("alert")).toContainText("비활동 상태를 저장하지 못했습니다.");
  await expect(inactive).toBeChecked();
  await expect(longAbsence).not.toBeChecked();
  await expect(dialog.getByRole("textbox", { name: "이름", exact: true })).toHaveValue("저장하지 않은 이름");
  expect(mock.inactiveStates["child-present"]).toBe(false);
  await dialog.getByRole("button", { name: "비활동 다시 저장" }).click();
  await expect(dialog.getByText("비활동 상태가 바로 저장되었습니다.")).toBeVisible();
  await expect(dialog.getByText("현재 연속 결석 3주")).toBeVisible();
  await captureResponsive(page, testInfo, "inactive-detail");
  await dialog.getByRole("button", { name: "김출석 상세정보 닫기" }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 2명", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["박장결", "이장결", "김출석"]);
  const inactiveCard = page.getByRole("button").filter({ has: page.getByRole("heading", { name: "김출석", exact: true }) });
  await expect(inactiveCard.getByText("비활동", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "반별", exact: true }).click();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["박장결", "이장결", "김출석"]);
  await captureResponsive(page, testInfo, "inactive-children");
  await page.getByRole("textbox", { name: "이름 필터" }).fill("김출석");
  await expect(page.getByRole("heading", { name: "등록된 아이 0명", exact: true })).toBeVisible();
  await expect(inactiveCard).toBeVisible();
  await page.getByRole("textbox", { name: "이름 필터" }).fill("");

  await page.getByRole("link", { name: "통계", exact: true }).click();
  const chart = page.getByRole("region", { name: "아이 현황" });
  await expect(chart.getByText("전체 아이").locator("..")).toContainText("2명");
  await expect(chart.getByText("활동", { exact: true }).locator("..")).toContainText("0명");
  await expect(chart.getByRole("button", { name: "장결 2명, 명단 보기" })).toBeVisible();
  await expect(chart.getByText("장결을 누르면 아이 명단을 볼 수 있어요.")).toHaveCount(0);

  await page.getByRole("link", { name: "아이들", exact: true }).click();
  await expect(page).toHaveURL(/\/children$/);
  await page.reload();
  dialog = await openChild(page, "김출석");
  await expect(dialog.getByRole("checkbox", { name: "비활동", exact: true })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "장기결석", exact: true })).not.toBeChecked();
  await expect(dialog.getByRole("textbox", { name: "이름", exact: true })).toHaveValue("김출석");
  await dialog.getByRole("checkbox", { name: "비활동", exact: true }).uncheck();
  await expect(dialog.getByText("비활동 상태가 바로 저장되었습니다.")).toBeVisible();
  await dialog.getByRole("button", { name: "김출석 상세정보 닫기" }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 3명", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["김출석", "박장결", "이장결"]);
  dialog = await openChild(page, "김출석");
  await expect(dialog.getByRole("checkbox", { name: "비활동", exact: true })).not.toBeChecked();
  expect(mock.mutations).toEqual([
    { table: "set_child_inactive", method: "POST", body: { p_child_id: "child-present", p_is_inactive: true } },
    { table: "set_child_inactive", method: "POST", body: { p_child_id: "child-present", p_is_inactive: true } },
    { table: "set_child_inactive", method: "POST", body: { p_child_id: "child-present", p_is_inactive: false } },
  ]);
  expect(mock.unexpectedRequests).toEqual([]);
});

test("inactive long absence is excluded from every roster and current donut while historical attendance remains", async ({ page }, testInfo) => {
  const mock = await installMock(page, { inactiveIds: ["child-absent"], withHistory: true });
  await page.goto("/attendance");
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 1", exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "장결포함", exact: true }).check();
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 2", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "박장결", exact: true })).toHaveCount(0);
  await captureResponsive(page, testInfo, "inactive-attendance");
  await page.getByRole("button", { name: "월간 현황", exact: true }).click();
  await page.getByRole("combobox", { name: "반", exact: true }).selectOption("all");
  await expect(page.getByRole("checkbox", { name: "장결포함", exact: true })).toBeChecked();
  await expect(page.locator("details")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "박장결", exact: true })).toHaveCount(0);
  await captureResponsive(page, testInfo, "inactive-monthly");
  await page.getByRole("checkbox", { name: "장결포함", exact: true }).uncheck();
  await expect(page.locator("details")).toHaveCount(1);
  await page.getByRole("link", { name: "아이들", exact: true }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 2명", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["김출석", "이장결", "박장결"]);
  const inactiveCard = page.getByRole("button").filter({ has: page.getByRole("heading", { name: "박장결", exact: true }) });
  await expect(inactiveCard.getByText("비활동", { exact: true })).toBeVisible();
  await expect(inactiveCard.getByText("장결", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "장결", exact: true }).check();
  await expect(page.getByRole("heading", { name: "등록된 아이 1명", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["이장결", "박장결"]);

  await page.getByRole("link", { name: "통계", exact: true }).click();
  const chart = page.getByRole("region", { name: "아이 현황" });
  await expect(chart.getByText("전체 아이").locator("..")).toContainText("2명");
  await expect(chart.getByText("활동", { exact: true }).locator("..")).toContainText("1명");
  await expect(chart.getByRole("button", { name: "장결 1명, 명단 보기" })).toBeVisible();
  await captureResponsive(page, testInfo, "inactive-report");
  await chart.getByRole("button", { name: "장결 1명, 명단 보기" }).click();
  let reportDialog = page.getByRole("dialog", { name: "장결 아이", exact: true });
  await expect(reportDialog.getByRole("img", { name: "이장결 아바타" })).toBeVisible();
  await expect(reportDialog.getByRole("img", { name: "박장결 아바타" })).toHaveCount(0);
  await reportDialog.getByRole("button", { name: "통계 상세 닫기" }).click();
  await page.getByRole("button", { name: "2026년 8월 30일 출석자 1명, 상세 보기" }).click();
  reportDialog = page.getByRole("dialog", { name: "2026년 8월 30일 출석자" });
  await expect(reportDialog.getByRole("img", { name: "박장결 아바타" })).toBeVisible();
  await reportDialog.getByRole("button", { name: "통계 상세 닫기" }).click();
  expect(mock.mutations).toEqual([]);

  await page.getByRole("button", { name: "생일 미입력 3명" }).click();
  reportDialog = page.getByRole("dialog", { name: "생일 미입력 아이" });
  await reportDialog.getByRole("button").filter({ hasText: "박장결" }).click();
  const childDialog = page.getByRole("dialog", { name: "박장결 상세 정보", exact: true });
  await expect(childDialog.getByRole("checkbox", { name: "비활동", exact: true })).toBeChecked();
  await expect(childDialog.getByRole("checkbox", { name: "장기결석", exact: true })).toBeChecked();
  await childDialog.getByRole("checkbox", { name: "비활동", exact: true }).uncheck();
  await expect(childDialog.getByText("비활동 상태가 바로 저장되었습니다.")).toBeVisible();
  await expect(childDialog.getByRole("checkbox", { name: "장기결석", exact: true })).toBeChecked();
  await childDialog.getByRole("button", { name: "박장결 상세 정보 닫기" }).click();
  await reportDialog.getByRole("button", { name: "통계 상세 닫기" }).click();
  await expect(chart.getByText("전체 아이").locator("..")).toContainText("3명");
  await expect(chart.getByRole("button", { name: "장결 2명, 명단 보기" })).toBeVisible();
  expect(mock.mutations).toEqual([
    { table: "set_child_inactive", method: "POST", body: { p_child_id: "child-absent", p_is_inactive: false } },
  ]);
  expect(mock.records).toHaveLength(1);
  expect(mock.records[0]).toMatchObject({ child_id: "child-absent", status: "present" });
  expect(mock.unexpectedRequests).toEqual([]);
});

test("an entirely inactive roster keeps its children available and explains the empty attendance view", async ({ page }, testInfo) => {
  const mock = await installMock(page, { inactiveIds: ["child-present", "child-absent", "child-other"] });
  await page.goto("/attendance");
  await expect(page.getByRole("heading", { name: "출석 0 / 전체 0", exact: true })).toBeVisible();
  await expect(page.getByText("출석 대상 아이가 없습니다.")).toBeVisible();
  await expect(page.getByRole("link", { name: "아이 목록 보기" })).toBeVisible();
  await page.getByRole("checkbox", { name: "장결포함", exact: true }).check();
  await expect(page.locator("article")).toHaveCount(0);
  await expect(page.getByText("출석 대상 아이가 없습니다.")).toBeVisible();
  await captureResponsive(page, testInfo, "inactive-empty-attendance");
  await page.getByRole("button", { name: "월간 현황", exact: true }).click();
  await expect(page.locator("details")).toHaveCount(0);
  await expect(page.getByText("출석 대상 아이가 없습니다.")).toBeVisible();
  await expect(page.getByRole("link", { name: "아이 목록 보기" })).toBeVisible();
  await page.getByRole("link", { name: "아이들", exact: true }).click();
  await expect(page.getByRole("heading", { name: "등록된 아이 0명", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["김출석", "박장결", "이장결"]);
  await expect(page.getByText("비활동", { exact: true })).toHaveCount(3);
  await page.getByRole("link", { name: "통계", exact: true }).click();
  const chart = page.getByRole("region", { name: "아이 현황" });
  await expect(chart.getByText("전체 아이").locator("..")).toContainText("0명");
  await expect(chart.locator("[data-long-absence-segment]")).toHaveCount(0);
  await chart.getByRole("button", { name: "장결 0명, 명단 보기" }).click();
  await expect(page.getByRole("dialog", { name: "장결 아이" }).getByText("장기결석으로 표시된 아이가 없습니다.")).toBeVisible();
  expect(mock.mutations).toEqual([]);
  expect(mock.unexpectedRequests).toEqual([]);
});
