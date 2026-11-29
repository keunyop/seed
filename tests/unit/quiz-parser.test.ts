import { describe, expect, it } from "vitest";
import { parseQuiz } from "@/lib/quiz/parser";
import { EXAMPLE_KO, EXAMPLE_EN } from "@/lib/quiz/example";
import { questionsSchema, questionProblems } from "@/lib/quiz/schema";

describe("weekly quiz paste", () => {
  it("preserves the exact four bilingual answers, multiline explanations and scripture", () => {
    const { questions } = parseQuiz(EXAMPLE_KO, EXAMPLE_EN);
    expect(questionsSchema.safeParse(questions).success).toBe(true);
    expect(questions.map((q) => q.ko.answer)).toEqual([2, 3, 1, 2]);
    expect(questions.map((q) => q.en.answer)).toEqual([2, 3, 1, 2]);
    expect(questions[2].ko.explanation.split("\n")).toHaveLength(3);
    expect(questions[1].en.explanation).toContain('\n“He guides');
    expect(questions[2].en.explanation).toContain("(Isaiah 40:11)");
    expect(questions[3].ko.explanation).toContain("(이사야 40:8)");
  });
  it("handles English without numbers or grade headings when four boundaries are clear", () => {
    const english = EXAMPLE_EN.replace(/^\d\. (Lower|Upper) Grades.*\n/gm, "");
    const { questions } = parseQuiz(EXAMPLE_KO, english);
    expect(questionsSchema.safeParse(questions).success).toBe(true);
    expect(questions[3].en.question).toContain("Isaiah");
  });
  it("leaves missing numbered English questions empty without sliding later questions", () => {
    const english = EXAMPLE_EN.replace(/2\. Upper Grades[\s\S]*?(?=3\. Lower)/, "");
    const { questions } = parseQuiz(EXAMPLE_KO, english);
    expect(questions[1].en.question).toBe("");
    expect(questions[2].en.question).toContain("shepherd");
    expect(questions[3].en.question).toContain("Isaiah");
  });
  it("uses numbered anchors to place an unnumbered middle block", () => {
    const { questions } = parseQuiz(EXAMPLE_KO, EXAMPLE_EN.replace("2. Upper Grades (Hard)", "Upper Grades (Hard)"));
    expect(questions[1].en.question).toContain("heart");
    expect(questionsSchema.safeParse(questions).success).toBe(true);
  });
  it("does not guess positions of a partial unnumbered set", () => {
    const partial = EXAMPLE_EN.slice(EXAMPLE_EN.indexOf("3. Lower")).replace(/^\d\. (Lower|Upper) Grades.*\n/gm, "");
    const result = parseQuiz(EXAMPLE_KO, partial);
    expect(result.warnings.join()).toContain("불명확");
    expect(result.questions.every((q) => !q.en.question)).toBe(true);
  });
  it("flags missing options, missing questions, and conflicting answers per question", () => {
    const english = EXAMPLE_EN.replace("① Because he was strong\n", "").replace("Answer: ② Because God", "Answer: ① Because God");
    const { questions } = parseQuiz(EXAMPLE_KO, english);
    expect(questionProblems(questions[0]).join()).toContain("보기 1");
    expect(questionProblems(questions[0]).join()).toContain("한·영 정답");
    expect(questionProblems(questions[1])).toEqual([]);
  });
});
