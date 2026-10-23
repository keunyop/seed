import { expect, test } from "@playwright/test";

const ORGANIZATION_ID = "00000000-0000-0000-0000-000000000001";

test("mobile WebKit saves attendance rows immediately and memo separately", async ({ page }) => {
  const mutations: Array<{ method: string; table: string; body: unknown }> = [];
  let shouldFailRecordUpsert = true;
  let shouldFailNoteUpsert = true;
  await page.clock.setFixedTime(new Date("2026-07-13T12:00:00-07:00"));

  await page.route("**/rest/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split("/").at(-1) ?? "";
    const method = request.method();
    if (method !== "OPTIONS") {
      const header = ["GET", "HEAD"].includes(method) ? "accept-profile" : "content-profile";
      expect(request.headers()[header]).toBe("seed");
    }
    let body: unknown = null;
    try {
      body = request.postDataJSON();
    } catch {
      body = null;
    }

    if (method !== "GET") {
      mutations.push({ method, table, body });
    }

    const json = (value: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(value),
      });

    if (method === "GET") {
      if (table === "get_child_long_absence_states") {
      return json(["child-ios"].map((child_id) => ({
        child_id, is_long_term_absent: false, consecutive_absence_weeks: 0, as_of_date: "2026-09-09",
      })));
    }

    if (table === "teachers") {
        const isAwanaRequest = url.searchParams.get("ministry_group") === "eq.awana";
        return json([
          {
            id: isAwanaRequest ? "teacher-awana" : "teacher-ios",
            organization_id: ORGANIZATION_ID,
            name: isAwanaRequest ? "어와나 선생님" : "아이폰 선생님",
            photo_data_url: null,
            birth_date: null,
            birth_month: 1,
            birth_day: 1,
            phone: null,
            is_admin: true,
            is_active: true,
            sort_order: 0,
            created_at: "2026-06-28T00:00:00.000Z",
            updated_at: "2026-06-28T00:00:00.000Z",
          },
        ]);
      }

      if (table === "classes") {
        const isAwanaRequest = url.searchParams.get("ministry_group") === "eq.awana";
        return json([
          {
            id: "class-ios",
            organization_id: ORGANIZATION_ID,
            name: "아이폰반",
            teacher_id: isAwanaRequest ? "teacher-awana" : "teacher-ios",
            sort_order: 0,
            created_at: "2026-06-28T00:00:00.000Z",
            updated_at: "2026-06-28T00:00:00.000Z",
          },
          {
            id: "class-other",
            organization_id: ORGANIZATION_ID,
            name: "다른반",
            teacher_id: null,
            sort_order: 1,
            created_at: "2026-06-28T00:00:00.000Z",
            updated_at: "2026-06-28T00:00:00.000Z",
          },
        ]);
      }

      if (table === "children") {
        return json([
          {
            id: "child-ios",
            organization_id: ORGANIZATION_ID,
            class_id: "class-ios",
            name: "아이폰테스트",
            photo_data_url: null,
            gender: "unspecified",
            birth_date: null,
            birth_year: null,
            birth_month: null,
            birth_day: null,
            address: null,
            email: null,
            registered_at: null,
            notes: null,
            is_active: true,
            sort_order: 0,
            created_at: "2026-06-28T00:00:00.000Z",
            updated_at: "2026-06-28T00:00:00.000Z",
          },
        ]);
      }

      if (table === "attendance_sessions") {
        return json(
          ["2026-08-28", "2026-09-11", "2026-09-18", "2026-09-25", "2026-10-02", "2026-10-09", "2026-10-16"].map((sessionDate, index) => ({
            id: `session-awana-${index + 1}`,
            organization_id: ORGANIZATION_ID,
            session_date: sessionDate,
            note: "",
            share_with_pastor: false,
            saved_at: `${sessionDate}T18:00:00.000Z`,
            created_at: `${sessionDate}T18:00:00.000Z`,
            updated_at: `${sessionDate}T18:00:00.000Z`,
          })),
        );
      }

      if (table === "attendance_records") {
        return json(
          ["2026-08-28", "2026-09-11", "2026-09-18", "2026-09-25", "2026-10-02", "2026-10-09", "2026-10-16"].map((sessionDate, index) => ({
            id: `record-awana-${index + 1}`,
            organization_id: ORGANIZATION_ID,
            session_id: `session-awana-${index + 1}`,
            child_id: "child-ios",
            status: "present",
            qt_completed: false,
            note: null,
            created_at: `${sessionDate}T18:00:00.000Z`,
            updated_at: `${sessionDate}T18:00:00.000Z`,
          })),
        );
      }

      if (table === "attendance_memos") {
        return json([]);
      }

      return json([]);
    }

    if (table === "attendance_sessions" && method === "POST") {
      return json({ id: "11111111-1111-4111-8111-111111111111" }, 201);
    }

    const isNoteOnlyRecordUpsert =
      table === "attendance_records" &&
      method === "POST" &&
      typeof body === "object" &&
      body !== null &&
      "note" in body;

    if (isNoteOnlyRecordUpsert && shouldFailNoteUpsert) {
      shouldFailNoteUpsert = false;
      return json({ message: "temporary note failure" }, 500);
    }

    if (table === "attendance_records" && method === "POST" && shouldFailRecordUpsert) {
      shouldFailRecordUpsert = false;
      return json({ message: "temporary failure" }, 500);
    }

    return json([], method === "POST" ? 201 : 200);
  });

  await page.setViewportSize(test.info().project.name === "chromium-desktop"
    ? { width: 1280, height: 800 }
    : { width: 390, height: 844 });
  await page.goto("/attendance");
  let loginDialog = page.getByRole("dialog", { name: "선생님 로그인" });
  await expect(loginDialog).toBeVisible();
  const loginGroupSelector = loginDialog.getByRole("group", { name: "로그인 부서 선택" });
  await expect(loginGroupSelector.getByRole("button", { name: "초등부" })).toHaveAttribute("aria-pressed", "true");
  await loginGroupSelector.getByRole("button", { name: "AWANA" }).click();
  loginDialog = page.getByRole("dialog", { name: "선생님 로그인" });
  await expect(loginDialog).toBeVisible();
  await expect(loginDialog.getByRole("button", { name: "AWANA" })).toHaveAttribute("aria-pressed", "true");
  await expect(loginDialog.getByRole("option", { name: "어와나 선생님" })).toHaveCount(1);
  await loginDialog.getByRole("button", { name: "초등부" }).click();
  loginDialog = page.getByRole("dialog", { name: "선생님 로그인" });
  await expect(loginDialog.getByRole("option", { name: "아이폰 선생님" })).toHaveCount(1);
  await expect(loginDialog.getByLabel("비밀번호")).toBeDisabled();
  await loginDialog.getByRole("button", { name: "로그인" }).click();
  await expect(page.getByRole("heading", { name: "출석 체크" })).toBeVisible();

  const classSelect = page.getByRole("combobox", { name: "반", exact: true });
  await expect(classSelect).toHaveClass(/border-duo-green/);
  await expect(page.getByText("현재 선택 반", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "이번 주 메모" })).toHaveCount(0);

  const row = page.locator("article").filter({ hasText: "아이폰테스트" });
  await row.getByRole("button", { name: "출석" }).click();
  await expect(row.getByText("저장 실패")).toBeVisible();
  await expect(row.getByRole("button", { name: "출석" })).toHaveAttribute("aria-pressed", "true");

  await row.getByRole("button", { name: "다시 저장" }).click();
  await expect(row.getByText("저장됨")).toBeVisible();

  await row.getByRole("button", { name: "큐티" }).click();
  await expect(row.getByRole("button", { name: "큐티" })).toHaveAttribute("aria-pressed", "true");
  await expect(row.getByText("저장됨")).toBeVisible();

  const childNote = row.getByRole("textbox", { name: "아이 메모", exact: true });
  await childNote.fill("다음 주 교재 전달");
  await row.getByRole("button", { name: "아이폰테스트 아이 메모 저장" }).click();
  await expect(row.getByText("저장하지 못했습니다. 입력 내용은 남아 있습니다.")).toBeVisible();
  await expect(childNote).toHaveValue("다음 주 교재 전달");
  await row.getByRole("button", { name: "아이폰테스트 아이 메모 다시 저장" }).click();
  await expect(row.getByText("아이 메모 저장됨")).toBeVisible();

  const savedNoteInsert = mutations
    .filter(
      (item) =>
        item.method === "POST" &&
        item.table === "attendance_records" &&
        typeof item.body === "object" &&
        item.body !== null &&
        "note" in item.body,
    )
    .at(-1);
  expect(savedNoteInsert?.body).toEqual({
    organization_id: ORGANIZATION_ID,
    ministry_group: 'elementary',
    session_id: "11111111-1111-4111-8111-111111111111",
    child_id: "child-ios",
    note: "다음 주 교재 전달",
  });

  const savedRecordInsert = mutations
    .filter(
      (item) =>
        item.method === "POST" &&
        item.table === "attendance_records" &&
        typeof item.body === "object" &&
        item.body !== null &&
        !("note" in item.body),
    )
    .at(-1);
  expect(savedRecordInsert?.body).toEqual({
    organization_id: ORGANIZATION_ID,
    ministry_group: 'elementary',
    session_id: "11111111-1111-4111-8111-111111111111",
    child_id: "child-ios",
    status: "present",
    qt_completed: true,
  });
  expect(mutations.some((item) => item.method !== "GET" && ["teachers", "classes", "children", "child_parents"].includes(item.table))).toBe(
    false,
  );

  const recordMutationCountBeforeMemoSave = mutations.filter(
    (item) => item.method === "POST" && item.table === "attendance_records",
  ).length;
  await classSelect.selectOption("class-ios");
  await expect(classSelect).toHaveValue("class-ios");
  const memoCard = page.locator("section").filter({ has: page.getByRole("heading", { name: "이번 주 메모" }) });
  await memoCard.getByRole("textbox", { name: "이번 주 메모 내용" }).fill("아이폰반 작성 중");
  await classSelect.selectOption("all");
  await expect(classSelect).toHaveValue("all");
  await expect(page.getByRole("heading", { name: "이번 주 메모" })).toHaveCount(0);
  await classSelect.selectOption("class-other");
  await expect(classSelect).toHaveValue("class-other");
  await expect(memoCard.getByRole("textbox", { name: "이번 주 메모 내용" })).toHaveValue("");
  await memoCard.getByRole("textbox", { name: "이번 주 메모 내용" }).fill("다른반 작성 중");
  await classSelect.selectOption("class-ios");
  await expect(classSelect).toHaveValue("class-ios");
  await expect(memoCard.getByRole("textbox", { name: "이번 주 메모 내용" })).toHaveValue("아이폰반 작성 중");
  await classSelect.selectOption("class-other");
  await expect(memoCard.getByRole("textbox", { name: "이번 주 메모 내용" })).toHaveValue("다른반 작성 중");
  await classSelect.selectOption("class-ios");
  await memoCard.getByRole("textbox", { name: "이번 주 메모 내용" }).fill("메모만 저장");
  await memoCard.getByLabel("비밀").check();
  await memoCard.getByRole("button", { name: "저장" }).click();
  await expect(memoCard.getByText("메모 저장됨")).toBeVisible();

  const recordMutationCountAfterMemoSave = mutations.filter(
    (item) => item.method === "POST" && item.table === "attendance_records",
  ).length;
  expect(recordMutationCountAfterMemoSave).toBe(recordMutationCountBeforeMemoSave);
  expect(
    mutations
      .filter((item) => item.method === "POST" && item.table === "attendance_memos")
      .at(-1)?.body,
  ).toMatchObject({
    organization_id: ORGANIZATION_ID,
    ministry_group: 'elementary',
    class_id: "class-ios",
    teacher_id: "teacher-ios",
    note: "메모만 저장",
    is_secret: true,
  });

  await page.getByRole("button", { name: "월간 현황" }).click();
  await expect(page.getByRole("heading", { name: "주일별 한눈에 보기" })).toBeVisible();
  await page.getByRole("textbox", { name: "월", exact: true }).fill("2026-07");
  const monthlyChild = page.locator("details").filter({ hasText: "아이폰테스트" });
  await monthlyChild.locator("summary").click();
  const pastAttendanceButton = monthlyChild.getByRole("button", {
    name: "아이폰테스트 7월 5일 출석",
  });
  await pastAttendanceButton.click();
  await expect(pastAttendanceButton).toHaveAttribute("aria-pressed", "true");
  await expect(monthlyChild.getByText("저장됨").last()).toBeVisible();

  const monthlyOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(monthlyOverflow).toBe(false);

  await page.getByRole("button", { name: /^7월 5일/ }).first().click();
  await expect(page.getByRole("textbox", { name: "날짜", exact: true })).toHaveValue("2026-07-05");
  await expect(page.getByRole("button", { name: "일별 체크" })).toHaveAttribute("aria-pressed", "true");

  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);

  await page.getByRole('button', { name: 'AWANA' }).click();
  await expect(page.getByRole('heading', { name: '선생님 로그인' })).toBeVisible();
  await page.getByRole('button', { name: '로그인' }).click();

  const awanaRow = page.locator('article').filter({ hasText: '아이폰테스트' });
  const awanaDateInput = page.getByRole('textbox', { name: '날짜', exact: true });
  await expect(awanaDateInput).toHaveValue('2026-09-04');
  await expect(awanaDateInput).toHaveAttribute('min', '2026-09-04');
  await expect(
    awanaRow.getByRole('img', { name: '아이폰테스트 출석 6회, 다이아몬드 0개 완성, 다음 다이아몬드 6/7' }),
  ).toBeVisible();
  const diamondTrigger = awanaRow.getByRole('button', { name: '아이폰테스트 다이아몬드 진행도 보기' });
  const mutationsBeforeDetails = mutations.length;
  if (test.info().project.name === 'chromium-desktop') {
    await diamondTrigger.hover();
    await expect(page.getByRole('tooltip').getByText('6/7')).toBeVisible();
    await page.getByRole('tooltip').hover();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await diamondTrigger.focus();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await diamondTrigger.click();
  } else {
    await diamondTrigger.tap();
  }
  await expect(page.getByRole('tooltip').getByText('6/7')).toBeVisible();
  await expect(page.getByRole('tooltip').getByText('다음 완성까지 1회 출석')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('awana-progress-tooltip.png') });
  await diamondTrigger.click();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await diamondTrigger.click();
  await page.getByRole('heading', { name: '출석 체크', exact: true }).click();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(mutations.length).toBe(mutationsBeforeDetails);
  await expect(awanaRow.getByRole('textbox', { name: '아이 메모', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '이번 주 메모' })).toHaveCount(0);
  await awanaRow.getByRole('button', { name: '출석' }).click();
  await expect(awanaRow.getByRole('img', { name: '아이폰테스트 출석 7회, 다이아몬드 1개 완성' })).toBeVisible();
  await expect(awanaRow.getByRole('img').locator('.lucide-check')).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('awana-daily-diamonds.png') });
  await expect(awanaRow.getByRole('button', { name: '암송' })).toBeVisible();
  await awanaRow.getByRole('button', { name: '암송' }).click();
  await expect(awanaRow.getByText('저장됨')).toBeVisible();
  expect(
    mutations
      .filter((item) => item.method === 'POST' && item.table === 'attendance_records')
      .at(-1)?.body,
  ).toMatchObject({ ministry_group: 'awana' });

  await page.getByRole('button', { name: '전체 현황' }).click();
  await expect(page.getByRole('heading', { name: '아이별 전체 현황' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: '월', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^8월 28일/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^9월 4일/ })).toBeVisible();

  const awanaOverviewChild = page.locator('details').filter({ hasText: '아이폰테스트' });
  await expect(awanaOverviewChild.getByRole('img', { name: '아이폰테스트 출석 7회, 다이아몬드 1개 완성' })).toBeVisible();
  await expect(awanaOverviewChild.getByRole('img').locator('.lucide-check')).toHaveCount(1);
  await awanaOverviewChild.locator('summary').screenshot({ path: test.info().outputPath('awana-overview-diamonds.png') });
  const overviewDiamondTrigger = awanaOverviewChild.getByRole('button', { name: '아이폰테스트 다이아몬드 진행도 보기' });
  await overviewDiamondTrigger.click();
  await expect(awanaOverviewChild).not.toHaveAttribute('open');
  await expect(page.getByRole('tooltip').getByText('7/7')).toBeVisible();
  await overviewDiamondTrigger.click();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await overviewDiamondTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(awanaOverviewChild).not.toHaveAttribute('open');
  await page.keyboard.press('Escape');
  await awanaOverviewChild.getByRole('heading', { name: '아이폰테스트' }).click();
  await expect(awanaOverviewChild).toHaveAttribute('open');
  const awanaPastAttendance = awanaOverviewChild.getByRole('button', { name: '아이폰테스트 9월 4일 출석' });
  await awanaPastAttendance.click();
  await expect(awanaPastAttendance).toHaveAttribute('aria-pressed', 'false');
  await expect(awanaOverviewChild.getByRole('img', { name: /출석 6회.*6\/7/ })).toBeVisible();
  await expect(awanaOverviewChild.getByRole('img').locator('.lucide-check')).toHaveCount(0);
  await expect(awanaOverviewChild.getByText('저장됨').last()).toBeVisible();
  await awanaPastAttendance.click();
  await expect(awanaOverviewChild.getByRole('img', { name: /출석 7회/ }).locator('.lucide-check')).toHaveCount(1);

  if (test.info().project.name !== 'chromium-desktop') {
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await awanaOverviewChild.locator('summary').screenshot({ path: test.info().outputPath('awana-overview-360.png') });
    await page.getByRole('button', { name: '일별 체크' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    const rowBounds = await awanaRow.boundingBox();
    const attendanceBounds = await awanaRow.getByRole('button', { name: '출석', exact: true }).boundingBox();
    const recitationBounds = await awanaRow.getByRole('button', { name: '암송', exact: true }).boundingBox();
    const diamondsBounds = await awanaRow.getByRole('img', { name: /다이아몬드/ }).boundingBox();
    for (const bounds of [rowBounds, attendanceBounds, recitationBounds, diamondsBounds]) {
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
    }
    await diamondTrigger.tap();
    const tooltipBounds = await page.getByRole('tooltip').boundingBox();
    const triggerBounds = await diamondTrigger.boundingBox();
    expect(triggerBounds!.height).toBeGreaterThanOrEqual(44);
    expect(triggerBounds!.width).toBeGreaterThanOrEqual(44);
    expect(tooltipBounds!.x).toBeGreaterThanOrEqual(0);
    expect(tooltipBounds!.x + tooltipBounds!.width).toBeLessThanOrEqual(360);
    expect(tooltipBounds!.y).toBeGreaterThanOrEqual(0);
    expect(tooltipBounds!.y + tooltipBounds!.height).toBeLessThanOrEqual(800);
    await page.screenshot({ path: test.info().outputPath('awana-progress-tooltip-360.png') });
    await diamondTrigger.tap();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('awana-daily-360.png') });
  }

  const awanaOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(awanaOverflow).toBe(false);

  await page.reload();
  await expect(page.getByRole('button', { name: 'AWANA' })).toHaveAttribute('aria-pressed', 'true');
});
