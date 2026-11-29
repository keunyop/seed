import { z } from "zod";
import { QuizPlayer } from "@/components/quiz/quiz-player";

export default async function QuizPlayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const date = z.iso.date().safeParse(params.date);
  if (!date.success) return <main className="p-8">교사 화면에서 예배 날짜를 선택해 주세요.</main>;
  return <QuizPlayer date={date.data} />;
}
