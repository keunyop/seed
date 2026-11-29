"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PressableButton } from "@/components/ui/pressable-button";
import { parseQuiz } from "@/lib/quiz/parser";
import { EXAMPLE_EN, EXAMPLE_KO } from "@/lib/quiz/example";
import { emptyQuestions, questionProblems, questionsSchema, type QuizQuestion, type Translation } from "@/lib/quiz/schema";
import { useQuizRequest } from "@/lib/quiz/client";

type SavedQuiz = { date: string; revision: number; stage: string; questions: QuizQuestion[] };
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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const readonly = stage !== "draft";

  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);

  async function load() {
    if (lock.current || !date) return;
    if (dirty && !window.confirm("저장하지 않은 편집을 버리고 선택한 날짜를 열까요?")) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const saved = await quizRequest<SavedQuiz | null>(`/api/quiz?date=${date}&mode=edit`);
      setQuestions(saved?.questions ?? emptyQuestions()); setRevision(saved?.revision ?? 0); setStage(saved?.stage ?? "draft");
      setLoadedDate(date); setDirty(false); setKo(""); setEn(""); setWarnings([]);
      setMessage(saved ? "저장된 주간 퀴즈를 열었습니다." : "새 주간 퀴즈입니다. 원문을 붙여넣거나 첫 주 예시를 불러오세요.");
    } catch (e) { setError(e instanceof Error ? e.message : "불러오지 못했습니다."); }
    finally { lock.current = false; setBusy(false); }
  }

  async function save() {
    if (lock.current || date !== loadedDate) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const saved = await quizRequest<SavedQuiz>("/api/quiz", { method: "PUT", body: JSON.stringify({ date, revision, questions }) });
      setRevision(saved.revision); setQuestions(saved.questions); setDirty(false); setMessage("네 문항을 저장했습니다. 상영 화면에서 시작하세요.");
    } catch (e) { setError(e instanceof Error ? e.message : "저장하지 못했습니다. 입력은 남아 있습니다."); }
    finally { lock.current = false; setBusy(false); }
  }

  function importText(korean = ko, english = en) {
    const parsed = parseQuiz(korean, english);
    setQuestions(parsed.questions); setWarnings(parsed.warnings); setDirty(true); setMessage("");
  }
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 pb-24">
    <div><Link className="font-bold text-[#0b79b7]" href="/attendance">← 출석부</Link>
      <h1 className="mt-4 font-heading-ko text-4xl">주간 QT 퀴즈</h1>
      <p className="mt-2 text-graphite">교사용 문제 편집 · 정답표가 있는 이 화면은 예배 전에 준비해 주세요.</p></div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0">교회 현지 예배 날짜<input type="date" aria-label="예배 날짜" className={fieldClass} value={date} disabled={busy || !hydrated} onChange={(e) => setDate(e.target.value)} /></label>
      <PressableButton disabled={busy || !date} onClick={() => void load()}>주간 퀴즈 열기</PressableButton>
    </div>
    {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p> : null}
    {message ? <p role="status" className="rounded-xl bg-duo-green-light p-4">{message}</p> : null}
    {busy ? <p role="status">불러오거나 저장하는 중입니다…</p> : null}
    {loadedDate && loadedDate === date ? <>
      {readonly ? <p className="rounded-xl border-2 p-4">시작한 퀴즈의 문제는 변경할 수 없습니다. 상영 화면에서 이어서 진행하세요.</p> : <section className="space-y-4 rounded-xl border-2 border-cloud-gray p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">한·영 원문 붙여넣기</h2>
          <PressableButton disabled={busy} onClick={() => { setKo(EXAMPLE_KO); setEn(EXAMPLE_EN); importText(EXAMPLE_KO, EXAMPLE_EN); }}>첫 주 예시 불러오기</PressableButton></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label>한국어 네 문제<textarea aria-label="한국어 원문" className={fieldClass} rows={10} value={ko} disabled={busy} onChange={(e) => { setKo(e.target.value); setDirty(true); }} /></label>
          <label>English · four questions<textarea aria-label="영어 원문" className={fieldClass} rows={10} value={en} disabled={busy} onChange={(e) => { setEn(e.target.value); setDirty(true); }} /></label>
        </div><PressableButton disabled={busy} onClick={() => importText()}>네 문항으로 미리보기</PressableButton>
      </section>}
      {warnings.length ? <div role="status" className="space-y-2 rounded-xl bg-amber-50 p-4">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      {questions.map((question, index) => {
        const problems = questionProblems(question);
        return <section aria-labelledby={`question-${index}`} className="rounded-xl border-2 border-cloud-gray p-4 sm:p-6" key={index}>
          <h2 id={`question-${index}`} className="mb-4 font-heading-ko text-3xl">{index + 1}번 · {index % 2 === 0 ? "저학년 · 1–3학년" : "고학년 · 4–6학년"}</h2>
          {problems.length ? <ul className="mb-4 list-inside list-disc rounded-xl bg-red-50 p-3 text-red-800" aria-label={`${index + 1}번 수정할 항목`}>{problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
          <div className="grid gap-6 md:grid-cols-2">{(["ko", "en"] as const).map((language) => <TranslationEditor key={language} language={language} number={index + 1} value={question[language]} disabled={readonly || busy} onChange={(value) => {
            setQuestions((current) => current.map((q, i) => i === index ? { ...q, [language]: value } : q)); setDirty(true);
          }} />)}</div>
        </section>;
      })}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-xl border-2 border-cloud-gray bg-white p-4">
        {!readonly ? <PressableButton disabled={busy || !questionsSchema.safeParse(questions).success} onClick={() => void save()}>네 문항 저장</PressableButton> : null}
        {revision > 0 && !dirty ? <Link className="inline-flex min-h-12 items-center rounded-xl border-2 border-sky-blue px-5 font-bold" href={`/quiz/play?date=${date}`}>상영 화면 열기 →</Link> : <p>저장한 뒤 상영할 수 있습니다.</p>}
      </div>
    </> : null}
  </main>;
}
