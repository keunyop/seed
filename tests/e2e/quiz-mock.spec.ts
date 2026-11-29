import { expect, test, type Page } from "@playwright/test";
import { EXAMPLE_EN, EXAMPLE_KO } from "../../lib/quiz/example";
import { parseQuiz } from "../../lib/quiz/parser";
import type { QuizCommand, QuizEffect, QuizView } from "../../lib/quiz/schema";

async function installQuizMock(page: Page) {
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
  const commands: string[] = [];
  const effects: QuizEffect[] = ["star", "sheep", "treasure", "balloon", "sheep", "star"];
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
    const edit = new URL(route.request().url()).searchParams.get("mode") === "edit";
    return route.fulfill({ json: saved ? edit ? { date: "2026-11-29", revision, stage, questions } : view() : null });
  });
  await page.route("**/api/quiz", async (route) => {
    expect(route.request().headers()["x-seed-teacher-id"]).toBe("quiz-teacher");
    const body = route.request().postDataJSON();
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
    return route.fulfill({ json: view() });
  });
  return { commands };
}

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
  await page.getByRole("link", { name: "상영 화면 열기 →" }).click();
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
      await page.setViewportSize({ width: 1920, height: 1080 });
    }
    if (i === 0) {
      await page.reload();
      await expect(page.locator(".qt-presenter")).toContainText("친구1");
      await expect(page.getByTestId("quiz-draw")).toBeHidden();
    }
    const answer = [2, 3, 1, 2][i];
    await page.getByRole("button", { name: new RegExp(`^보기 ${answer}:`) }).dblclick();
    await expect(page.locator(".qt-explanation")).toBeVisible();
    await expect(page.getByRole("button", { name: "다음 문제", exact: true }).or(page.getByRole("button", { name: "마치기", exact: true }))).toBeVisible();
    if (i === 3) {
      await page.getByRole("button", { name: "말씀 보기", exact: true }).click();
      await page.getByRole("button", { name: "English", exact: true }).click();
      await expect(page.locator(".qt-scripture")).toContainText("Isaiah 40:8");
      await expect(page.locator(".qt-celebrate")).toBeHidden();
      await page.screenshot({ path: testInfo.outputPath("scripture.png"), fullPage: true });
    }
    expect(await page.locator(".qt-stage").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByRole("button", { name: i === 3 ? "마치기" : "다음 문제", exact: true }).click();
  }
  expect(new Set(actualEffects).size).toBe(4);
  expect(mock.commands.filter((command) => command === "answer")).toHaveLength(4);
  await expect(page.getByRole("heading", { name: "오늘도 말씀과 함께 자랐어요!" })).toBeVisible();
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
  await page.getByRole("link", { name: "상영 화면 열기 →" }).click();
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
});
