// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/quiz/server", () => ({ createQuizServerClient: mocks.client }));
import { GET, POST, PUT } from "@/app/api/quiz/route";
import { parseQuiz } from "@/lib/quiz/parser";
import { EXAMPLE_EN, EXAMPLE_KO } from "@/lib/quiz/example";

const request = (method: string, body: unknown, origin = "http://localhost:3000") => new NextRequest("http://localhost:3000/api/quiz", {
  method, headers: { origin, "content-type": "application/json", "x-seed-teacher-id": "selected-teacher" }, body: JSON.stringify(body),
});
const readRequest = (mode: string, teacher = "selected-teacher") => new NextRequest(`http://localhost:3000/api/quiz?date=2026-11-29&mode=${mode}`, { headers: { "x-seed-teacher-id": teacher } });
beforeEach(() => { vi.resetAllMocks(); mocks.client.mockReturnValue({ rpc: mocks.rpc }); mocks.rpc.mockResolvedValue({ data: {}, error: null }); });
describe("quiz HTTP boundaries", () => {
  it("reads the participant roster and validates ID lists before writing", async () => {
    await GET(readRequest("participants"));
    expect(mocks.rpc).toHaveBeenCalledWith("qt_roster", { p_date: "2026-11-29", p_teacher: "selected-teacher" });
    await POST(request("POST", { date: "2026-11-29", revision: 3, action: "participants", ids: ["child-1"] }));
    expect(mocks.rpc).toHaveBeenCalledWith("qt_set_roster", { p_date: "2026-11-29", p_teacher: "selected-teacher", p_revision: 3, p_ids: ["child-1"] });
    mocks.rpc.mockClear();
    expect((await POST(request("POST", { date: "2026-11-29", revision: 3, action: "participants", ids: [null] }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires a selected teacher without introducing a password or session", async () => {
    expect((await GET(readRequest("edit", ""))).status).toBe(400);
    expect((await GET(readRequest("edit", "invalid teacher"))).status).toBe(400);
    expect(mocks.client).not.toHaveBeenCalled();
    expect((await GET(readRequest("edit"))).status).toBe(200);
  });
  it("passes the declared header selection to the scoped RPC, ignoring a body teacher ID", async () => {
    await POST(request("POST", { date: "2026-11-29", revision: 2, action: "draw", teacher: "forged" }));
    expect(mocks.rpc).toHaveBeenCalledWith("qt_command", expect.objectContaining({ p_teacher: "selected-teacher", p_revision: 2 }));
  });
  it("rejects cross-origin requests before database access and rejects invalid choice", async () => {
    expect((await POST(request("POST", {}, "https://other.example"))).status).toBe(403);
    expect(mocks.client).not.toHaveBeenCalled();
    expect((await POST(request("POST", { date: "2026-11-29", revision: 2, action: "answer", choice: 4 }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("does not ask for the answer key when loading the projector", async () => {
    await GET(readRequest("play"));
    expect(mocks.rpc).toHaveBeenCalledWith("qt_read", { p_date: "2026-11-29", p_teacher: "selected-teacher", p_edit: false });
  });
  it("lists saved quizzes without requiring a date or requesting questions", async () => {
    await GET(new NextRequest("http://localhost:3000/api/quiz?mode=list", { headers: { "x-seed-teacher-id": "selected-teacher" } }));
    expect(mocks.rpc).toHaveBeenCalledWith("qt_list", { p_teacher: "selected-teacher" });
  });
  it("sends an explicit reset through the same origin and teacher checks", async () => {
    expect((await POST(request("POST", { date: "2026-11-29", revision: 20, action: "reset" }))).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("qt_reset", { p_date: "2026-11-29", p_teacher: "selected-teacher", p_revision: 20 });
    mocks.rpc.mockClear();
    expect((await POST(request("POST", { date: "2026-11-29", revision: 20, action: "reset" }, "https://other.example"))).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects a teacher outside the active elementary roster when the database refuses", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "QUIZ_FORBIDDEN" } });
    expect((await GET(readRequest("edit", "awana-teacher"))).status).toBe(403);
    expect((await POST(request("POST", { date: "2026-11-29", revision: 2, action: "draw" }))).status).toBe(403);
  });
  it("validates bilingual answers before saving", async () => {
    const questions = parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions;
    questions[0].en.answer = 1;
    expect((await PUT(request("PUT", { date: "2026-11-29", revision: 0, questions }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("returns an actionable conflict without exposing raw database messages", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "QUIZ_CONFLICT sensitive detail" } });
    const result = await PUT(request("PUT", { date: "2026-11-29", revision: 0, questions: parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions }));
    expect(result.status).toBe(409);
    expect(JSON.stringify(await result.json())).not.toContain("sensitive");
  });
});
