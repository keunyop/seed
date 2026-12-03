import { expect, test, type Locator, type Page } from "@playwright/test";
import { EXAMPLE_EN, EXAMPLE_KO } from "../../lib/quiz/example";
import { parseQuiz } from "../../lib/quiz/parser";
import type { QuizCommand, QuizEffect, QuizView } from "../../lib/quiz/schema";
import { QUIZ_EFFECTS } from "../../lib/quiz/schema";

async function installQuizMock(page: Page, extraChildren = 0) {
  // UI verification only. Real candidate selection, transactions and ACLs are
  // verified by the isolated PostgreSQL suite, not duplicated by this mock.
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json:
    new URL(route.request().url()).pathname.endsWith("/teachers")
      ? [{ id: "quiz-teacher", name: "퀴즈 선생님", is_active: true, is_admin: false }]
      : [],
  }));
  const questions = parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions;
  let saved = false;
  let revision = 0;
  let position = 1;
  let stage: QuizView["stage"] = "draft";
  let drawCount = 0;
  let currentDraw: QuizView["draw"];
  let choice: number | undefined;
  let participantIds: string[] | null = null;
  const participants = [
    { id: "lower-1", name: "참여친구", grade: 1, reason: null },
    { id: "lower-2", name: "지난주오답", grade: 2, reason: null },
    { id: "upper-1", name: "결석친구", grade: 4, reason: null },
    { id: "upper-2", name: "지난주정답", grade: 5, reason: "previous_winner" },
    ...Array.from({ length: extraChildren }, (_, i) => ({ id: `extra-${i}`, name: `테스트친구${i + 1}`, grade: i % 6 + 1, reason: null })),
  ];
  const roster = () => ({ date: "2026-11-29", revision, stage, confirmed: participantIds !== null, children: participants.map(c => ({ ...c, selected: !c.reason && (participantIds === null || participantIds.includes(c.id)) })) });
  const commands: string[] = [];
  const effects: QuizEffect[] = [...QUIZ_EFFECTS, "sheep", "star"];
  function view(): QuizView {
    const q = questions[position - 1];
    return { date: "2026-11-29", revision, position, stage,
      ...(stage !== "draft" && stage !== "finished" ? { question: { ko: { question: q.ko.question, options: q.ko.options }, en: { question: q.en.question, options: q.en.options } } } : {}),
      ...(currentDraw ? { draw: currentDraw, presenter: { id: `synthetic-${drawCount}`, name: `친구${drawCount}` } } : {}),
      ...(choice ? { choice, correct: choice === q.ko.answer } : {}),
      ...(stage === "revealed" ? { solution: { answer: q.ko.answer, ko: q.ko.explanation, en: q.en.explanation } } : {}),
    };
  }
  await page.route("**/api/quiz?**", (route) => {
    expect(route.request().headers()["x-seed-teacher-id"]).toBe("quiz-teacher");
    if (new URL(route.request().url()).searchParams.get("mode") === "list") {
      return route.fulfill({ json: saved ? [{ date: "2026-11-29", revision, stage, position }] : [] });
    }
    if (new URL(route.request().url()).searchParams.get("mode") === "participants") return route.fulfill({ json: roster() });
    const edit = new URL(route.request().url()).searchParams.get("mode") === "edit";
    return route.fulfill({ json: saved ? edit ? { date: "2026-11-29", revision, stage, questions } : view() : null });
  });
  await page.route("**/api/quiz", async (route) => {
    expect(route.request().headers()["x-seed-teacher-id"]).toBe("quiz-teacher");
    const body = route.request().postDataJSON();
    if (body.action === "participants") {
      expect(body.revision).toBe(revision);
      expect(body.ids).not.toContain("upper-2");
      participantIds = body.ids; revision++;
      return route.fulfill({ json: roster() });
    }
    if (route.request().method() === "PUT") {
      expect(body.questions).toEqual(questions);
      saved = true; revision++;
      return route.fulfill({ json: { date: body.date, revision, stage, questions } });
    }
    const command = body as QuizCommand;
    if (command.revision !== revision) return route.fulfill({ json: { ...view(), conflict: true } });
    commands.push(command.action);
    revision++;
    if (command.action === "start") stage = "ready";
    if (command.action === "draw" || command.action === "absent") {
      drawCount++; currentDraw = { id: `draw-${drawCount}`, effect: effects[(drawCount - 1) % effects.length] }; stage = "presenter"; choice = undefined;
    }
    if (command.action === "answer") { choice = command.choice; stage = choice === questions[position - 1].ko.answer ? "revealed" : "wrong"; }
    if (command.action === "next") { position++; stage = "ready"; currentDraw = undefined; choice = undefined; }
    if (command.action === "finish") stage = "finished";
    if (command.action === "reset") {
      participantIds = null;
      stage = "draft"; position = 1; currentDraw = undefined; choice = undefined;
      return route.fulfill({ json: { date: "2026-11-29", revision, stage, questions } });
    }
    return route.fulfill({ json: view() });
  });
  return { commands, selectedIds: () => participantIds };
}

async function readAllPages(section: Locator) {
  let text = "";
  for (let count = 0; count < 100; count++) {
    const viewport = section.locator(".qt-page-viewport");
    await expect.poll(() => viewport.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    text += await section.locator(".qt-page-text:not(.qt-page-measure)").textContent();
    const next = section.getByRole("button", { name: "다음 해설 페이지" });
    if (await next.isDisabled()) return text;
    await next.click();
  }
  throw new Error("Explanation pagination did not finish");
}

test("admin roster defaults, deselection, previous winner reason and saved selection", async ({ page }, testInfo) => {
  const mock = await installQuizMock(page, 24);
  await page.goto("/quiz");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByLabel("예배 날짜").fill("2026-11-29");
  await page.getByRole("button", { name: "주간 퀴즈 열기" }).click();
  await page.getByRole("button", { name: "첫 주 예시 불러오기" }).click();
  await page.getByLabel("한국어 원문").fill(EXAMPLE_KO + "\n");
  await expect(page.getByRole("button", { name: "네 문항 저장", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "네 문항으로 미리보기" }).click();
  await page.getByRole("button", { name: "네 문항 저장", exact: true }).click();
  await page.getByRole("button", { name: "4번 고학년 정답 ②" }).click();
  await expect(page.getByLabel("4번 한국어 질문")).toBeVisible();
  await expect(page.getByLabel("1번 한국어 질문")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("admin-editor.png"), fullPage: true });
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  const modal = page.getByRole("dialog", { name: "참여 아이들" });
  await expect(modal.getByRole("checkbox", { name: "참여친구 1학년", exact: true })).toBeChecked();
  await expect(modal.getByRole("checkbox", { name: "지난주오답 2학년", exact: true })).toBeChecked();
  const winner = modal.getByRole("checkbox", { name: "지난주정답 5학년", exact: true });
  await expect(winner).not.toBeChecked(); await expect(winner).toBeDisabled();
  await expect(modal.getByText("지난주 정답자", { exact: true })).toBeVisible();
  const search = modal.getByRole("searchbox");
  await search.fill("참여친구");
  const filteredGroup = modal.getByRole("checkbox", { name: "저학년 검색 결과 전체 선택" });
  await filteredGroup.focus();
  await page.keyboard.press("Space");
  await expect(modal.getByText("26명 참여", { exact: true })).toBeVisible();
  await search.fill("없는이름");
  await expect(modal.getByText("검색 결과가 없어요.")).toHaveCount(2);
  await search.fill("");
  const lowerGroup = modal.getByRole("checkbox", { name: "저학년 전체 선택" });
  await expect(lowerGroup).toHaveJSProperty("indeterminate", true);
  await lowerGroup.check();
  await modal.getByRole("checkbox", { name: "결석친구 4학년", exact: true }).uncheck();
  await expect(modal.getByText("26명 참여", { exact: true })).toBeVisible();
  expect(await modal.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  const proceed = modal.getByRole("button", { name: "참여 확정 · 상영하기" });
  expect(await proceed.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("participants.png") });
  await modal.getByRole("button", { name: "참여 확정 · 상영하기" }).click();
  await expect(page.getByRole("button", { name: "시작", exact: true })).toBeVisible();
  expect(mock.selectedIds()).toHaveLength(26);
  expect(mock.selectedIds()).toEqual(expect.arrayContaining(["lower-1", "lower-2"]));
  expect(mock.selectedIds()).not.toContain("upper-1");
  expect(mock.selectedIds()).not.toContain("upper-2");
  await page.getByRole("link", { name: "← 편집", exact: true }).click();
  await page.getByRole("button", { name: "2026-11-29 시작 전" }).click();
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  await expect(modal.getByRole("checkbox", { name: "결석친구 4학년", exact: true })).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
});

test("teacher paste, preview, save, four bilingual questions and recover after refresh", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const mock = await installQuizMock(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/quiz");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByLabel("예배 날짜").fill("2026-11-29");
  await page.getByRole("button", { name: "주간 퀴즈 열기" }).click();
  await page.getByLabel("한국어 원문").fill(EXAMPLE_KO);
  await page.getByLabel("영어 원문").fill(EXAMPLE_EN);
  await page.getByRole("button", { name: "네 문항으로 미리보기" }).click();
  await expect(page.getByLabel("3번 한국어 해설과 성경 구절")).toHaveValue(/\n.*\n\(이사야 40:11\)/);
  await expect(page.getByLabel("4번 English 정답")).toHaveValue("2");
  await page.getByRole("button", { name: "네 문항 저장", exact: true }).click();
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  await page.getByRole("button", { name: "참여 확정 · 상영하기" }).click();
  if (testInfo.project.name === "chromium-desktop") await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByRole("button", { name: "시작", exact: true }).click();
  const actualEffects: string[] = [];
  for (let i = 0; i < 4; i++) {
    await expect(page.locator(".qt-meta")).toContainText(`${i + 1}/4`);
    await expect(page.locator(".qt-meta")).toContainText(i % 2 ? "Grades 4–6" : "Grades 1–3");
    await page.getByRole("button", { name: "발표자 뽑기", exact: true }).click();
    const animation = page.getByTestId("quiz-draw");
    await expect(animation).toBeVisible();
    actualEffects.push((await animation.getAttribute("data-effect"))!);
    if (testInfo.project.name === "chromium-desktop") {
      await page.waitForTimeout(2100); // Capture the actual name-reveal moment of each timed effect.
      await page.screenshot({ path: testInfo.outputPath(`draw-${i}.png`) });
    }
    await expect(animation).toBeHidden({ timeout: 6000 });
    if (testInfo.project.name === "chromium-desktop") {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.screenshot({ path: testInfo.outputPath(`question-${i}-720p.png`) });
      expect(await page.locator(".qt-options").evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight)).toBe(true);
      expect(await page.locator(".qt-actions").evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight)).toBe(true);
    }
    for (const option of await page.locator(".qt-option").all()) {
      expect(await option.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    if (i === 0) {
      await page.reload();
      await expect(page.locator(".qt-presenter")).toContainText("친구1");
      await expect(page.getByTestId("quiz-draw")).toBeHidden();
    }
    const answer = [2, 3, 1, 2][i];
    await page.getByRole("button", { name: new RegExp(`^보기 ${answer}:`) }).dblclick();
    await expect(page.getByTestId("quiz-celebration")).toBeVisible();
    if (i === 0) await page.screenshot({ path: testInfo.outputPath("confetti.png") });
    await expect(page.locator(".qt-explanation")).toBeVisible();
    const solution = page.getByRole("dialog");
    await expect(solution).toBeVisible();
    expect(await solution.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    const question = parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions[i];
    expect(await readAllPages(page.getByRole("region", { name: "한국어 해설", exact: true }))).toBe(question.ko.explanation);
    expect(await readAllPages(page.getByRole("region", { name: "English explanation", exact: true }))).toBe(question.en.explanation);
    if (i === 3) {
      await page.getByRole("button", { name: "English", exact: true }).click();
      await expect(page.locator(".qt-page-nav span")).toHaveText(/^1 \/ /);
      expect(await readAllPages(page.getByRole("region", { name: "English explanation", exact: true }))).toContain("Isaiah 40:8");
      await expect(page.locator(".qt-celebrate")).toBeHidden();
      await page.screenshot({ path: testInfo.outputPath("scripture.png"), fullPage: true });
    }
    expect(await page.locator(".qt-stage").evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await solution.getByRole("button", { name: i === 3 ? "마치기" : "다음 문제", exact: true }).click();
  }
  expect(new Set(actualEffects).size).toBe(4);
  expect(mock.commands.filter((command) => command === "answer")).toHaveLength(4);
  await expect(page.getByRole("heading", { name: "오늘도 말씀과 함께 자랐어요!" })).toBeVisible();
  await page.getByRole("link", { name: "교사 화면으로 돌아가기" }).click();
  await expect(page.getByRole("button", { name: "2026-11-29 완료" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("quiz-library.png") });
  await page.getByRole("button", { name: "2026-11-29 완료" }).click();
  await expect(page.getByLabel("1번 한국어 질문")).toBeDisabled();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "진행 리셋", exact: true }).click();
  expect(mock.commands).not.toContain("reset");
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("다음 주 제외도 취소");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "진행 리셋", exact: true }).click();
  await expect(page.getByRole("button", { name: "2026-11-29 시작 전" })).toBeVisible();
  await expect(page.getByLabel("1번 한국어 질문")).toBeEnabled();
  await expect(page.getByLabel("4번 English 해설과 성경 구절")).toHaveValue(parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions[3].en.explanation);
  expect(mock.commands.filter((command) => command === "reset")).toHaveLength(1);
  await page.reload();
  await page.getByRole("button", { name: "2026-11-29 시작 전" }).click();
  await expect(page.getByRole("button", { name: "상영 화면 열기 →" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("absent redraw, wrong answer and reduced motion keep answers hidden", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const mock = await installQuizMock(page);
  await page.goto("/quiz");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByLabel("예배 날짜").fill("2026-11-29");
  await page.getByRole("button", { name: "주간 퀴즈 열기" }).click();
  await page.getByRole("button", { name: "첫 주 예시 불러오기" }).click();
  await page.getByRole("button", { name: "네 문항 저장", exact: true }).click();
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  await page.getByRole("button", { name: "참여 확정 · 상영하기" }).click();
  await page.getByRole("button", { name: "시작", exact: true }).click();
  await page.getByRole("button", { name: "발표자 뽑기", exact: true }).click();
  await expect(page.getByTestId("quiz-draw")).toBeHidden({ timeout: 1000 });
  await page.getByRole("button", { name: "안 왔어요 · 다시 뽑기" }).click();
  await expect(page.getByTestId("quiz-draw")).toBeHidden({ timeout: 1000 });
  await expect(page.locator(".qt-presenter")).toContainText("친구2");
  await page.getByRole("button", { name: /^보기 1:/ }).click();
  await expect(page.locator(".qt-feedback")).toContainText("좋은 도전");
  await expect(page.locator(".qt-explanation")).toBeHidden();
  await page.getByRole("button", { name: "다른 친구 뽑기" }).click();
  await expect(page.getByTestId("quiz-draw")).toBeHidden({ timeout: 1000 });
  await expect(page.locator(".qt-presenter")).toContainText("친구3");
  expect(mock.commands).toEqual(["start", "draw", "absent", "answer", "draw"]);
  await page.getByRole("link", { name: "← 편집", exact: true }).click();
  await page.getByRole("button", { name: "2026-11-29 진행 중 · 1/4" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "진행 리셋", exact: true }).click();
  await expect(page.getByRole("button", { name: "2026-11-29 시작 전" })).toBeVisible();
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  await page.getByRole("button", { name: "참여 확정 · 상영하기" }).click();
  await expect(page.getByRole("button", { name: "시작", exact: true })).toBeVisible();
  await expect(page.locator(".qt-presenter")).toBeHidden();
});

test("fourteen distinct draw scenes, synthesized audio, mute and correct celebration", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  if (testInfo.project.name === "chromium-desktop") await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    // Observe the real Web Audio implementation rather than replacing playback.
    if (typeof OscillatorNode === "undefined") return;
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      const count = Number(sessionStorage.getItem("quiz-audio-starts") ?? 0);
      sessionStorage.setItem("quiz-audio-starts", String(count + 1));
      return original.apply(this, args);
    };
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = createGain.call(this);
      const meter = this.createAnalyser();
      gain.connect(meter);
      const samples = new Float32Array(meter.fftSize);
      const until = performance.now() + 2500;
      const sample = () => {
        meter.getFloatTimeDomainData(samples);
        const peak = Math.max(...samples.map(Math.abs));
        sessionStorage.setItem("quiz-audio-peak", String(Math.max(peak, Number(sessionStorage.getItem("quiz-audio-peak") ?? 0))));
        if (performance.now() < until) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      return gain;
    };
  });
  await installQuizMock(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/quiz");
  // Playwright WebKit on Windows does not expose Web Audio. Verify its silent
  // fallback; Chromium below exercises actual oscillator scheduling and mute.
  const supportsAudio = await page.evaluate(() => typeof AudioContext !== "undefined");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByLabel("예배 날짜").fill("2026-11-29");
  await page.getByRole("button", { name: "주간 퀴즈 열기" }).click();
  await page.getByRole("button", { name: "첫 주 예시 불러오기" }).click();
  await page.getByRole("button", { name: "네 문항 저장", exact: true }).click();
  await page.getByRole("button", { name: "상영 화면 열기 →" }).click();
  await page.getByRole("button", { name: "참여 확정 · 상영하기" }).click();
  await page.getByRole("button", { name: "시작", exact: true }).click();
  const audioCount = () => page.evaluate(() => Number(sessionStorage.getItem("quiz-audio-starts") ?? 0));
  expect(await audioCount()).toBe(0); // No sound from loading/start alone.
  if (supportsAudio) {
    await page.getByRole("button", { name: "소리 끄기" }).click();
    await page.getByRole("button", { name: "소리 켜기" }).click();
    await expect.poll(audioCount).toBe(2); // Immediate confirmation, no quiz mutation.
  }
  const effects: string[] = [];
  for (let i = 0; i < QUIZ_EFFECTS.length; i++) {
    const before = await audioCount();
    if (i === QUIZ_EFFECTS.length - 1 && supportsAudio) await page.getByRole("button", { name: "소리 끄기" }).click();
    await page.getByRole("button", { name: i === 0 ? "발표자 뽑기" : "안 왔어요 · 다시 뽑기", exact: true }).click();
    const draw = page.getByTestId("quiz-draw");
    await expect(draw).toBeVisible();
    effects.push((await draw.getAttribute("data-effect"))!);
    if (supportsAudio && i < QUIZ_EFFECTS.length - 1) await expect.poll(audioCount).toBeGreaterThan(before);
    else expect(await audioCount()).toBe(before);
    if (i >= 4 && testInfo.project.name === "chromium-desktop") {
      await page.waitForTimeout(2100);
      await page.screenshot({ path: testInfo.outputPath(`new-effect-${i}.png`) });
    }
    await expect(draw).toBeHidden({ timeout: 6000 });
  }
  expect(effects).toEqual(QUIZ_EFFECTS);
  if (supportsAudio) expect(await page.evaluate(() => Number(sessionStorage.getItem("quiz-audio-peak")))).toBeGreaterThan(0.01);
  await page.getByRole("button", { name: "소리 켜기" }).click();
  if (supportsAudio) await expect(page.getByRole("button", { name: "소리 끄기" })).toBeVisible();
  else {
    await expect(page.getByRole("button", { name: "소리 켜기" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".qt-stage [role=alert]")).toContainText("소리를 지원하지 않아요");
  }
  const beforeCorrect = await audioCount();
  await page.getByRole("button", { name: /^보기 2:/ }).click();
  await expect(page.getByTestId("quiz-celebration")).toBeVisible();
  await expect(page.locator(".qt-confetti i")).toHaveCount(72);
  if (supportsAudio) await expect.poll(audioCount).toBeGreaterThan(beforeCorrect);
  else expect(await audioCount()).toBe(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "말씀 보기" })).toBeFocused();
  await page.getByRole("button", { name: "말씀 보기" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("quiz-celebration")).toBeHidden();
  if (supportsAudio) expect(await audioCount()).toBeGreaterThan(0);
  const restoredCount = await audioCount();
  await expect(page.locator(".qt-correct")).toBeVisible();
  expect(await audioCount()).toBe(restoredCount);
  expect(errors).toEqual([]);
});
