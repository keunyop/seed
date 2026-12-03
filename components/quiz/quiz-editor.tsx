"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PressableButton } from "@/components/ui/pressable-button";
import { parseQuiz } from "@/lib/quiz/parser";
import { EXAMPLE_EN, EXAMPLE_KO } from "@/lib/quiz/example";
import { emptyQuestions, questionProblems, questionsSchema, type QuizSummary, type SavedQuiz, type Translation } from "@/lib/quiz/schema";
import { useQuizRequest } from "@/lib/quiz/client";
import { QuizParticipants } from "./quiz-participants";
import "./quiz-admin.css";

const fieldClass = "mt-1 w-full min-w-0 rounded-xl border-2 border-cloud-gray bg-white p-3 text-base text-almost-black";
const subscribeHydration = () => () => {};

function TranslationEditor({ language, number, value, onChange, disabled }: {
  language: "ko" | "en"; number: number; value: Translation; onChange: (value: Translation) => void; disabled: boolean;
}) {
  const prefix = `${number}번 ${language === "ko" ? "한국어" : "English"}`;
  return <fieldset className="grid min-w-0 gap-3" disabled={disabled}>
    <legend className="mb-2 font-bold">{language === "ko" ? "한국어" : "English"}</legend>
    <label>질문<textarea aria-label={`${prefix} 질문`} className={fieldClass} rows={3} value={value.question} onChange={(e) => onChange({ ...value, question: e.target.value })} /></label>
    {value.options.map((option, index) => <label key={index}>{"①②③"[index]} 보기
      <textarea aria-label={`${prefix} 보기 ${index + 1}`} className={fieldClass} rows={2} value={option} onChange={(e) => {
        const options = [...value.options] as Translation["options"]; options[index] = e.target.value; onChange({ ...value, options });
      }} />
    </label>)}
    <label>정답<select aria-label={`${prefix} 정답`} className={fieldClass} value={value.answer} onChange={(e) => onChange({ ...value, answer: Number(e.target.value) })}>
      <option value={0}>정답을 선택하세요</option>{[1, 2, 3].map((n) => <option value={n} key={n}>{"①②③"[n - 1]}</option>)}
    </select></label>
    <label>해설과 성경 구절<textarea aria-label={`${prefix} 해설과 성경 구절`} className={fieldClass} rows={7} value={value.explanation} onChange={(e) => onChange({ ...value, explanation: e.target.value })} /></label>
  </fieldset>;
}

export function QuizEditor({ initialDate }: { initialDate: string }) {
  const quizRequest = useQuizRequest();
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [date, setDate] = useState(initialDate);
  const [loadedDate, setLoadedDate] = useState("");
  const [questions, setQuestions] = useState(emptyQuestions);
  const [ko, setKo] = useState("");
  const [en, setEn] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const [stage, setStage] = useState("draft");
  const [dirty, setDirty] = useState(false);
  const [needsPreview, setNeedsPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [library, setLibrary] = useState<QuizSummary[]>([]);
  const [listLoaded, setListLoaded] = useState(false);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState("");
  const [participants, setParticipants] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState(0);
  const lock = useRef(false);
  const listRequest = useRef(0);
  const readonly = stage !== "draft";

  const refreshList = useCallback(async (signal?: AbortSignal) => {
    const requestId = ++listRequest.current;
    setListBusy(true); setListError("");
    try {
      const items = await quizRequest<QuizSummary[]>("/api/quiz?mode=list", { signal });
      if (!signal?.aborted && requestId === listRequest.current) { setLibrary(items); setListLoaded(true); }
    } catch (e) {
      if (!signal?.aborted && requestId === listRequest.current) setListError(e instanceof Error ? e.message : "목록을 불러오지 못했어요.");
    } finally { if (!signal?.aborted && requestId === listRequest.current) setListBusy(false); }
  }, [quizRequest]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void refreshList(controller.signal), 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [refreshList]);

  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);

  async function load(selectedDate = date) {
    if (lock.current || !selectedDate) return;
    if (dirty && !window.confirm("저장하지 않은 편집을 버리고 선택한 날짜를 열까요?")) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const saved = await quizRequest<SavedQuiz | null>(`/api/quiz?date=${selectedDate}&mode=edit`);
      setQuestions(saved?.questions ?? emptyQuestions()); setRevision(saved?.revision ?? 0); setStage(saved?.stage ?? "draft");
      setDate(selectedDate); setLoadedDate(selectedDate); setDirty(false); setKo(""); setEn(""); setWarnings([]);
      setActiveQuestion(0); setNeedsPreview(false);
      setMessage(saved ? "불러왔습니다." : "원문을 붙여넣어 주세요.");
      void refreshList();
    } catch (e) { setError(e instanceof Error ? e.message : "불러오지 못했습니다."); }
    finally { lock.current = false; setBusy(false); }
  }

  async function save() {
    if (lock.current || date !== loadedDate || needsPreview) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const saved = await quizRequest<SavedQuiz>("/api/quiz", { method: "PUT", body: JSON.stringify({ date, revision, questions }) });
      setRevision(saved.revision); setQuestions(saved.questions); setDirty(false); setWarnings([]); setMessage("저장했습니다.");
      void refreshList();
    } catch (e) { setError(e instanceof Error ? e.message : "저장하지 못했습니다. 입력은 남아 있습니다."); }
    finally { lock.current = false; setBusy(false); }
  }

  async function reset() {
    if (lock.current || !readonly || date !== loadedDate) return;
    if (!window.confirm("진행·추첨·정답 기록을 지우고 1번부터 다시 시작할까요?\n문제는 유지되며 정답자의 다음 주 제외도 취소됩니다.")) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const saved = await quizRequest<SavedQuiz>("/api/quiz", { method: "POST", body: JSON.stringify({ date, revision, action: "reset" }) });
      setRevision(saved.revision); setStage(saved.stage); setQuestions(saved.questions);
      setDirty(false); setKo(""); setEn(""); setWarnings([]); setMessage("리셋했습니다.");
      void refreshList();
    } catch (e) { setError(e instanceof Error ? e.message : "리셋하지 못했어요. 퀴즈를 다시 열어 주세요."); }
    finally { lock.current = false; setBusy(false); }
  }

  function importText(korean = ko, english = en) {
    const parsed = parseQuiz(korean, english);
    setNeedsPreview(false);
    setQuestions(parsed.questions); setWarnings(parsed.warnings); setDirty(true); setMessage("");
  }
  return <main className="qa-admin">
    <header className="qa-heading"><div><Link className="font-bold text-[#0b79b7]" href="/attendance">← 출석부</Link>
      <h1>주간 QT 퀴즈</h1></div><span className="qa-admin-badge">교사 관리</span></header>
    <div className="qa-stats">{[["전체 퀴즈", library.length], ["시작 전", library.filter(q => q.stage === "draft").length], ["진행 중", library.filter(q => !["draft", "finished"].includes(q.stage)).length], ["완료", library.filter(q => q.stage === "finished").length]].map(([label, count]) => <div key={label}><span>{label}</span><strong>{listLoaded ? count : "—"}</strong></div>)}</div>
    <div className="qa-workspace"><aside className="qa-sidebar">
    <section aria-labelledby="quiz-library-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3"><h2 id="quiz-library-title" className="text-xl font-bold">등록된 퀴즈</h2>
        <button className="min-h-11 px-3 font-bold text-[#0b79b7] disabled:opacity-50" disabled={listBusy || busy} onClick={() => void refreshList()}>목록 새로고침</button></div>
      {listError ? <p role="alert" className="text-red-800">{listError}</p> : null}
      {listBusy && !listLoaded ? <p role="status">목록을 불러오는 중…</p> : null}
      {listLoaded && !listError && !library.length ? <p>등록된 퀴즈가 없어요.</p> : null}
      <div className="grid gap-2">{library.map((item) => <button key={item.date} disabled={busy} aria-pressed={loadedDate === item.date && date === item.date}
        className={`flex min-h-16 items-center justify-between gap-3 rounded-xl border-2 p-3 text-left disabled:opacity-50 ${loadedDate === item.date && date === item.date ? "border-duo-green bg-duo-green-light" : "border-cloud-gray bg-white"}`}
        onClick={() => void load(item.date)}>
        <strong>{item.date}</strong><span className="text-sm">{item.stage === "draft" ? "시작 전" : item.stage === "finished" ? "완료" : `진행 중 · ${item.position}/4`}</span>
      </button>)}</div>
    </section>
    <div className="qa-new-quiz">
      <label className="min-w-0">예배 날짜<input type="date" aria-label="예배 날짜" className={fieldClass} value={date} disabled={busy || !hydrated} onChange={(e) => setDate(e.target.value)} /></label>
      <PressableButton disabled={busy || !date} onClick={() => void load()}>주간 퀴즈 열기</PressableButton>
    </div></aside><div className="qa-content">
    {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p> : null}
    {message ? <p role="status" className="rounded-xl bg-duo-green-light p-4">{message}</p> : null}
    {busy ? <p role="status">처리 중…</p> : null}
    {loadedDate && loadedDate === date ? <>
      <div className="qa-editor-heading"><div><span className="qa-eyebrow">예배 퀴즈</span><h2>{loadedDate}</h2></div><span className="qa-state">{dirty ? "저장 전 변경 있음" : stage === "draft" ? "시작 전" : stage === "finished" ? "완료" : "진행 중"}</span></div>
      <div className="qa-editor-actions">
        {!readonly ? <PressableButton disabled={busy || needsPreview || !questionsSchema.safeParse(questions).success} onClick={() => void save()}>네 문항 저장</PressableButton> : null}
        {revision > 0 && !dirty ? <button disabled={busy} className="inline-flex min-h-12 items-center rounded-xl border-2 border-sky-blue px-5 font-bold" onClick={() => setParticipants(true)}>상영 화면 열기 →</button> : <p>{needsPreview ? "변경한 원문을 미리보기로 반영해 주세요." : "저장한 뒤 상영할 수 있습니다."}</p>}
      </div>
      {readonly ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 p-4"><p>{stage === "finished" ? "완료" : "진행 중"} · 문제 수정 불가</p>
        <button disabled={busy} className="min-h-12 rounded-xl border-2 border-red-200 bg-white px-4 font-bold text-red-800 disabled:opacity-50" onClick={() => void reset()}>진행 리셋</button></div> : <details key={loadedDate} open={revision === 0 || undefined} className="qa-import">
        <summary>한·영 원문 가져오기</summary><section className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">한·영 원문 붙여넣기</h2>
          <PressableButton disabled={busy} onClick={() => { setKo(EXAMPLE_KO); setEn(EXAMPLE_EN); importText(EXAMPLE_KO, EXAMPLE_EN); }}>첫 주 예시 불러오기</PressableButton></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label>한국어 네 문제<textarea aria-label="한국어 원문" className={fieldClass} rows={10} value={ko} disabled={busy} onChange={(e) => { setKo(e.target.value); setDirty(true); setNeedsPreview(true); }} /></label>
          <label>English · four questions<textarea aria-label="영어 원문" className={fieldClass} rows={10} value={en} disabled={busy} onChange={(e) => { setEn(e.target.value); setDirty(true); setNeedsPreview(true); }} /></label>
        </div><PressableButton disabled={busy} onClick={() => importText()}>네 문항으로 미리보기</PressableButton>
      </section></details>}
      {warnings.length ? <div role="status" className="space-y-2 rounded-xl bg-amber-50 p-4">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      <nav aria-label="문항 선택" className="qa-question-tabs">{questions.map((question, index) => <button key={index} aria-pressed={activeQuestion === index} onClick={() => setActiveQuestion(index)}><strong>{index + 1}번</strong><span>{index % 2 ? "고학년" : "저학년"}</span><small>{questionProblems(question).length ? "입력 필요" : `정답 ${"①②③"[question.ko.answer - 1]}`}</small></button>)}</nav>
      {questions.map((question, index) => {
        const problems = questionProblems(question);
        return <section hidden={activeQuestion !== index} aria-labelledby={`question-${index}`} className="qa-question-editor rounded-xl border-2 border-cloud-gray p-4 sm:p-6" key={index}>
          <h2 id={`question-${index}`} className="mb-4 font-heading-ko text-3xl">{index + 1}번 · {index % 2 === 0 ? "저학년 · 1–3학년" : "고학년 · 4–6학년"}</h2>
          {problems.length ? <ul className="mb-4 list-inside list-disc rounded-xl bg-red-50 p-3 text-red-800" aria-label={`${index + 1}번 수정할 항목`}>{problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
          <div className="grid gap-6 md:grid-cols-2">{(["ko", "en"] as const).map((language) => <TranslationEditor key={language} language={language} number={index + 1} value={question[language]} disabled={readonly || busy} onChange={(value) => {
            setQuestions((current) => current.map((q, i) => i === index ? { ...q, [language]: value } : q)); setDirty(true);
          }} />)}</div>
        </section>;
      })}
    </> : <div className="qa-empty"><span>▦</span><h2>퀴즈를 선택하세요</h2><p>목록에서 선택하거나 예배 날짜로 새로 만드세요.</p></div>}
    </div></div>
    {participants ? <QuizParticipants date={loadedDate} onClose={() => setParticipants(false)} onSaved={setRevision} /> : null}
  </main>;
}
