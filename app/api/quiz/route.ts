import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createQuizServerClient } from "@/lib/quiz/server";
import { selectedQuizTeacher } from "@/lib/quiz/authorization";
import { commandSchema, rosterSchema, saveQuizSchema } from "@/lib/quiz/schema";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "QUIZ_TEACHER_REQUIRED") return json({ message: "Seed에서 초등부 선생님을 선택해 주세요." }, 400);
  if (message === "QUIZ_NOT_CONFIGURED") return json({ message: "퀴즈 서버 설정을 확인해 주세요." }, 503);
  return json({ message: "퀴즈를 처리하지 못했습니다. 연결을 확인한 뒤 현재 상태를 다시 불러와 주세요." }, 500);
}
function databaseFailure(error: { message: string; code?: string }) {
  if (error.code === "42501") return json({ message: "초등부 교사 권한을 확인해 주세요." }, 403);
  if (error.message.includes("QUIZ_ROSTER_REQUIRED")) return json({ message: "교사 화면에서 참여 명단을 확인해 주세요." }, 409);
  if (error.message.includes("QUIZ_INVALID_ROSTER")) return json({ message: "참여 명단이 바뀌었어요. 명단을 다시 불러와 주세요." }, 400);
  if (error.message.includes("QUIZ_CONFLICT")) return json({ message: "다른 화면에서 저장했거나 이미 시작한 주차입니다. 입력을 복사해 보관한 뒤 주간 퀴즈를 다시 열어 주세요." }, 409);
  if (error.message.includes("QUIZ_INVALID")) return json({ message: "네 문항의 질문·보기·정답·해설을 확인해 주세요." }, 400);
  if (error.message.includes("QUIZ_TRANSITION")) return json({ message: "현재 단계에서는 사용할 수 없습니다. 현재 상태를 다시 불러와 주세요." }, 409);
  return failure(error);
}

export async function GET(request: NextRequest) {
  try {
    const teacher = selectedQuizTeacher(request);
    const mode = request.nextUrl.searchParams.get("mode");
    if (mode === "list") {
      const { data, error } = await createQuizServerClient().rpc("qt_list", { p_teacher: teacher });
      return error ? databaseFailure(error) : json(data);
    }
    const date = z.iso.date().safeParse(request.nextUrl.searchParams.get("date"));
    if (!date.success) return json({ message: "예배 날짜를 선택해 주세요." }, 400);
    if (mode === "participants") {
      const { data, error } = await createQuizServerClient().rpc("qt_roster", { p_date: date.data, p_teacher: teacher });
      return error ? databaseFailure(error) : json(data);
    }
    if (mode !== "edit" && mode !== "play") return json({ message: "조회 화면을 확인해 주세요." }, 400);
    const { data, error } = await createQuizServerClient().rpc("qt_read", { p_date: date.data, p_teacher: teacher, p_edit: mode === "edit" });
    return error ? databaseFailure(error) : json(data);
  } catch (error) { return failure(error); }
}

async function mutate(request: NextRequest, save: boolean) {
  try {
    if (request.headers.get("origin") !== request.nextUrl.origin) return json({ message: "같은 Seed 화면에서 다시 시도해 주세요." }, 403);
    const teacher = selectedQuizTeacher(request);
    const raw = await request.text();
    if (raw.length > 120_000) return json({ message: "문제 원문이 너무 깁니다." }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ message: "요청 내용을 확인해 주세요." }, 400); }
    const client = createQuizServerClient();
    if (save) {
      const parsed = saveQuizSchema.safeParse(body);
      if (!parsed.success) return json({ message: "문항별 질문·보기·정답·해설과 날짜를 확인해 주세요." }, 400);
      const { date, revision, questions } = parsed.data;
      const { data, error } = await client.rpc("qt_save", { p_date: date, p_teacher: teacher, p_revision: revision, p_questions: questions });
      return error ? databaseFailure(error) : json(data);
    }
    if (typeof body === "object" && body !== null && "action" in body && body.action === "participants") {
      const parsed = rosterSchema.safeParse(body);
      if (!parsed.success) return json({ message: "참여 명단을 확인해 주세요." }, 400);
      const { date, revision, ids } = parsed.data;
      const { data, error } = await client.rpc("qt_set_roster", { p_date: date, p_teacher: teacher, p_revision: revision, p_ids: ids });
      return error ? databaseFailure(error) : json(data);
    }
    const parsed = commandSchema.safeParse(body);
    if (!parsed.success) return json({ message: "현재 퀴즈 화면에서 다시 시도해 주세요." }, 400);
    const { date, revision, action, choice } = parsed.data;
    if (action === "reset") {
      const { data, error } = await client.rpc("qt_reset", { p_date: date, p_teacher: teacher, p_revision: revision });
      return error ? databaseFailure(error) : json(data);
    }
    const { data, error } = await client.rpc("qt_command", { p_date: date, p_teacher: teacher, p_revision: revision, p_action: action, p_choice: choice });
    return error ? databaseFailure(error) : json(data);
  } catch (error) { return failure(error); }
}
export const PUT = (request: NextRequest) => mutate(request, true);
export const POST = (request: NextRequest) => mutate(request, false);
