import { z } from "zod";

const text = z.string().trim().min(1, "내용을 입력해 주세요.").max(8000);
export const translationSchema = z.object({
  question: text.max(1500),
  options: z.tuple([text.max(1000), text.max(1000), text.max(1000)]),
  answer: z.number().int().min(1).max(3),
  explanation: text,
});
export const questionSchema = z.object({ ko: translationSchema, en: translationSchema })
  .refine((q) => q.ko.answer === q.en.answer, { message: "한·영 정답 번호가 다릅니다.", path: ["en", "answer"] });
export const questionsSchema = z.array(questionSchema).length(4);
export const saveQuizSchema = z.object({ date: z.iso.date(), revision: z.number().int().min(0), questions: questionsSchema });
export const commandSchema = z.object({
  date: z.iso.date(), revision: z.number().int().min(0),
  action: z.enum(["start", "draw", "absent", "answer", "reveal", "next", "finish", "reset"]),
  choice: z.number().int().min(1).max(3).optional(),
});
export type Translation = z.infer<typeof translationSchema>;
export type QuizQuestion = z.infer<typeof questionSchema>;
export type QuizCommand = z.infer<typeof commandSchema>;
export const rosterSchema = z.object({ date: z.iso.date(), revision: z.number().int().min(1), action: z.literal("participants"), ids: z.array(z.string().min(1).max(200)).max(1000) });
export type QuizRoster = { date: string; revision: number; stage: QuizStage; confirmed: boolean; children: { id: string; name: string; grade: number; selected: boolean; reason: "previous_winner" | "winner" | "absent" | null }[] };
export const QUIZ_EFFECTS = ["star", "sheep", "treasure", "balloon", "rocket", "flower", "wave", "rainbow", "spinner", "dice", "coin", "slots", "yut", "friends"] as const;
export type QuizEffect = typeof QUIZ_EFFECTS[number];
export type QuizStage = "draft" | "ready" | "presenter" | "wrong" | "exhausted" | "revealed" | "finished";
export type QuizSummary = { date: string; stage: QuizStage; position: number; revision: number };
export type SavedQuiz = { date: string; revision: number; stage: QuizStage; questions: QuizQuestion[] };
export type QuizView = {
  date: string; revision: number; position: number; stage: QuizStage;
  question?: { ko: Pick<Translation, "question" | "options">; en: Pick<Translation, "question" | "options"> };
  presenter?: { id: string; name: string };
  draw?: { id: string; effect: QuizEffect };
  choice?: number; correct?: boolean;
  solution?: { answer: number; ko: string; en: string };
};
export const emptyTranslation = (): Translation => ({ question: "", options: ["", "", ""], answer: 0, explanation: "" });
export const emptyQuestions = (): QuizQuestion[] => Array.from({ length: 4 }, () => ({ ko: emptyTranslation(), en: emptyTranslation() }));
export function questionProblems(question: QuizQuestion) {
  const result = questionSchema.safeParse(question);
  return result.success ? [] : [...new Set(result.error.issues.map((issue) => {
    const [language, field, option] = issue.path;
    const prefix = language === "ko" ? "한국어" : "English";
    const label = field === "question" ? "질문" : field === "options" ? `보기 ${Number(option) + 1}` : field === "answer" ? "정답" : "해설·구절";
    return `${prefix} ${label}: ${issue.message}`;
  }))];
}
